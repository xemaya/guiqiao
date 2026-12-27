// Keyboard first; a gamepad works too.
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
  constructor(on, menu = () => false) {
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
      this.device = 'keys';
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
      this.down.clear();
      this.h = {};
      this.on('blur');
    });
  }

  fire(k) {
    if (k === 'u') this.on('jump', k);
    this.on(k);
  }

  poll() {
    const h = this.h;
    let x = axis(h.r, h.l),
      y = axis(h.u, h.d),
      j = !!h.jump || y > 0,
      hit = !!h.atk;
    const p = navigator.getGamepads ? [...navigator.getGamepads()].find((g) => g && g.connected) : null;
    if (p) {
      const b = (i) => p.buttons[i] && p.buttons[i].pressed;
      const ax = p.axes[0] || 0,
        ay = -(p.axes[1] || 0);
      if (Math.abs(ax) > 0.3) x = ax > 0 ? 1 : -1;
      if (Math.abs(ay) > 0.5) y = ay > 0 ? 1 : -1;
      if (b(14)) x = -1;
      if (b(15)) x = 1;
      if (b(12)) y = 1;
      if (b(13)) y = -1;
      j = j || b(0);
      hit = hit || b(2);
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
        this.device = 'pad';
        if (this.menu()) this.on(dir, 'pad');
      }
      this.dir = dir;
      const now = {
        jump: b(0),
        atk: b(2),
        dash: b(1) || b(7),
        sheath: b(3) || b(5),
        ult: b(11),
        drink: b(4) || b(6),
        skipLesson: b(8),
        pause: b(9),
      };
      for (const k in now) {
        if (now[k] && !this.pad[k]) {
          this.device = 'pad';
          this.on(k, 'pad');
        }
        this.pad[k] = now[k];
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
