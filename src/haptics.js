// The game owns the rhythm. A controller receives only a short pulse at
// each real contact, never a wall-clock replay of a whole animation.
// [duration (ms), low-frequency motor, high-frequency motor]
const beats = {
  dash: [31, 0.085, 0.23],
  parry: [43, 0.21, 0.46],
  strike: [69, 0.53, 0.28],
  precise: [55, 0.38, 0.85],
  hurt: [76, 0.51, 0.13],
  click: [32, 0.25, 0.62],
  light: [37, 0.14, 0.38],
  return: [43, 0.17, 0.47],
  heavy: [88, 0.67, 0.49],
  seal: [132, 0.93, 0.67],
  test: [135, 0.46, 0.62],
};

const dual = (device) =>
  typeof device?.playEffect === 'function' && (!device.effects?.length || device.effects.includes('dual-rumble'));

function actuator(pad) {
  try {
    const d = pad?.vibrationActuator;
    if (dual(d) || typeof d?.pulse === 'function') return d;
  } catch {}
  try {
    return pad?.hapticActuators?.find((d) => dual(d) || typeof d?.pulse === 'function') || null;
  } catch {
    return null;
  }
}

export class Haptics {
  constructor(input) {
    this.input = input;
    this.version = 0;
    this.failed = false;
    this.active = null;
    this.tail = null;
  }

  get level() {
    const v = this.input.preferences.rumble;
    return v === 0 || v === 1 ? v : 2;
  }

  get available() {
    return !this.failed && !!actuator(this.input.controller);
  }

  // Disconnects, visibility changes and switches to the keyboard cancel
  // the mechanical tail too. A late Promise belongs to the previous pad.
  stop() {
    const d = this.active;
    this.version++;
    this.active = this.tail = null;
    if (!d) return;
    try {
      const cancel = d.reset
        ? d.reset()
        : d.pulse
          ? d.pulse(0, 0)
          : d.playEffect('dual-rumble', { duration: 0, strongMagnitude: 0, weakMagnitude: 0 });
      Promise.resolve(cancel).catch(() => {});
    } catch {}
  }

  reconnect() {
    this.stop();
    this.failed = false;
  }

  play(name, count = 0) {
    const test = name === 'test';
    if (!test && this.input.device !== 'pad') return false;
    if (!this.level || this.input.unfocused || document.hidden || (this.failed && !test)) return false;
    const d = actuator(this.input.controller);
    if (!d) return false;
    this.tail = null;
    if (!this.send(d, beats[name])) return false;
    // The collar comes to a dry stop first. Only a cut through a target
    // (or a working mechanism) answers it, once, however many lines cross.
    if (name === 'click' && count > 0) {
      const n = Math.min(count, 4);
      this.tail = { after: 0.066, beat: [48 + 14 * n, 0.24 + 0.107 * n, 0.18 + 0.042 * n] };
    }
    return true;
  }

  advance(real) {
    const q = this.tail;
    if (!q || (q.after -= real) > 0) return;
    this.tail = null;
    if (
      q.after < -0.1 ||
      this.input.device !== 'pad' ||
      !this.level ||
      this.failed ||
      document.hidden ||
      this.input.unfocused
    )
      return;
    const d = actuator(this.input.controller);
    if (d) this.send(d, q.beat);
  }

  send(device, beat) {
    if (!beat) return false;
    const [duration, low, high] = beat;
    const scale = this.level === 1 ? 0.48 : 1;
    const id = ++this.version;
    this.active = device;
    const failed = () => {
      if (id !== this.version) return;
      this.failed = true;
      this.active = this.tail = null;
      this.input.changed?.();
    };
    try {
      const pulse = dual(device)
        ? device.playEffect('dual-rumble', {
            duration,
            startDelay: 0,
            strongMagnitude: low * scale,
            weakMagnitude: high * scale,
          })
        : device.pulse(Math.max(low, high) * scale, duration);
      this.failed = false;
      Promise.resolve(pulse).then((result) => {
        if (id !== this.version) return;
        if (result === false || result === 'not-supported' || result === 'invalid-parameter' || result === 'error')
          return failed();
        this.active = null;
      }, failed);
      return true;
    } catch {
      failed();
      return false;
    }
  }
}
