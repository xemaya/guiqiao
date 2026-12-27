// Keyboard first; a gamepad works too.
import { connectedPad, isDualSense, readButtons, rawSony } from './controller.js';
import { Haptics } from './haptics.js';
const MAP = {
  KeyA: 'l',
  ArrowLeft: 'l',
  KeyD: 'r',
  ArrowRight: 'r',
  KeyW: 'u',
  ArrowUp: 'u',
  KeyS: 'd',
  ArrowDown: 'd',
  Space: 'jump',
  KeyJ: 'atk',
  KeyX: 'atk',
  KeyK: 'dash',
  KeyC: 'dash',
  ShiftLeft: 'dash',
  ShiftRight: 'dash',
  KeyL: 'sheath',
  KeyU: 'ult',
  KeyH: 'drink',
  KeyE: 'drink',
  KeyI: 'drink',
  KeyV: 'sheath',
  Enter: 'ok',
  Escape: 'pause',
  KeyP: 'pause',
  KeyM: 'mute',
};

// Preserve the last physical direction across a brief overlap when turning.
// A key bound twice (e.g. A and ←) stays down until both switches are up.
const axis = (a, b) => (a && b ? Math.sign(a - b) : +!!a - +!!b);

export class Input {
  constructor(on, menu = () => false, preferences = {}, changed = null) {
    this.preferences = preferences;
    this.changed = changed;
    this.controller = null;
    this.profile =
      new URLSearchParams(globalThis.location?.search || '').get('pad') === 'ps5'
        ? 'ps5'
        : preferences.padLayout || 'auto';
    this.ps5 = this.profile === 'ps5';
    this.haptics = new Haptics(this);
    this.unfocused = false;
    this.menu = menu;
    this.device = 'keys';
    this.h = {};
    this.order = 0;
    this.down = new Map();
    this.on = on;
    this.pad = {};
    this.x = 0;
    this.y = 0;
    this.jump = false;
    this.atk = false;
    addEventListener('keydown', (e) => {
      const k = MAP[e.code];
      if (!k || e.metaKey || e.ctrlKey) return;
      e.preventDefault();
      if (e.repeat) return;
      if (this.device === 'pad') {
        this.device = 'keys';
        this.haptics.stop();
        this.changed?.();
      }
      this.down.set(e.code, ++this.order);
      this.h[k] = this.order;
      this.fire(k);
    });
    addEventListener('keyup', (e) => {
      const k = MAP[e.code];
      if (!k) return;
      this.down.delete(e.code);
      if (!this.h[k]) return;
      this.h[k] = 0;
      for (const [code, t] of this.down) if (MAP[code] === k) this.h[k] = Math.max(t, this.h[k]);
    });
    addEventListener('blur', () => {
      this.unfocused = true;
      this.haptics.stop();
      this.down.clear();
      this.h = {};
      this.on('blur');
    });
    addEventListener('focus', () => {
      this.unfocused = false;
    });
    addEventListener('gamepaddisconnected', (e) => {
      if (this.controller && this.controller.index === e.gamepad.index) this.connect(null);
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.haptics.stop();
    });
    addEventListener('pagehide', () => this.haptics.stop());
  }

  layout(value) {
    this.preferences.padLayout = this.profile = value;
    this.connect(this.controller);
  }

  connect(pad) {
    this.haptics.reconnect();
    // Changing profiles while confirming a setting cannot spend that
    // same physical press a second time using its new meaning.
    const changing = !!this.controller;
    this.controller = pad;
    this.ps5 = this.profile === 'ps5' || (this.profile === 'auto' && isDualSense(pad));
    this.pad = changing && pad ? readButtons(pad, this.ps5, {}) : {};
    this.dir = '';
    if (!pad) {
      this.device = 'keys';
      this.atk = this.jump = false;
    }
    this.changed?.();
  }

  usePad() {
    if (this.device !== 'pad') {
      this.device = 'pad';
      this.changed?.();
    }
  }

  fire(k) {
    if (k === 'u') this.on('jump', k);
    this.on(k);
  }

  poll(p = connectedPad(this.controller?.index)) {
    const h = this.h;
    let x = axis(h.r, h.l),
      y = axis(h.u, h.d),
      j = !!h.jump || y > 0,
      hit = !!h.atk;
    if (!!p !== !!this.controller || p?.index !== this.controller?.index || p?.id !== this.controller?.id)
      this.connect(p);
    else this.controller = p;
    if (p) {
      const raw = this.ps5 && rawSony(p);
      const b = (i) => !raw && !!p.buttons?.[i]?.pressed;
      const ax = p.axes?.[0] || 0,
        ay = -(p.axes?.[1] || 0);
      if (Math.abs(ax) > 0.3) x = ax > 0 ? 1 : -1;
      if (Math.abs(ay) > 0.5) y = ay > 0 ? 1 : -1;
      if (b(14)) x = -1;
      if (b(15)) x = 1;
      if (b(12)) y = 1;
      if (b(13)) y = -1;
      const now = readButtons(p, this.ps5, this.pad);
      j = j || now.jump;
      hit = hit || now.atk;
      const dir =
        b(12) || ay > 0.58
          ? 'u'
          : b(13) || ay < -0.58
            ? 'd'
            : b(14) || ax < -0.58
              ? 'l'
              : b(15) || ax > 0.58
                ? 'r'
                : '';
      if (dir && dir !== this.dir) {
        this.usePad();
        if (this.menu()) this.on(dir, 'pad');
      }
      this.dir = dir;
      const previous = this.pad;
      this.pad = now;
      for (const k in now) {
        if (now[k] && !previous[k]) {
          this.usePad();
          this.on(k, 'pad');
        }
      }
    } else if (this.dir || this.device === 'pad') {
      this.pad = {};
      this.dir = '';
      this.device = 'keys';
    }
    this.x = x;
    this.y = y;
    this.jump = j;
    this.atk = hit;
    return this;
  }
}
