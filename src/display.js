import { connectedPad } from './controller.js';

// The display clock only owns automatic playback. Tools still drive tick,
// advance and render by hand. All timestamps here are RAF milliseconds.
const elapsed = (now, last) => Math.min(0.05, Math.max(0, now - (last ?? now)) / 1000);

export class Display {
  constructor(game) {
    this.g = game;
    this.frame = this.frame.bind(this);
    document.addEventListener('visibilitychange', () => {
      this.reset();
      const ctx = game.snd.ctx;
      if (document.hidden && ctx?.state === 'running' && !game.snd.offline) {
        this.suspended = ctx;
        ctx.suspend().catch(() => {});
      } else if (!document.hidden) {
        // Only resume a context we suspended. In particular, do not unlock
        // audio on the first visit or during a manual capture.
        if (ctx && this.suspended === ctx) ctx.resume().catch(() => {});
        this.suspended = null;
        this.redraw();
      }
    });
    addEventListener('gamepadconnected', () => this.request());
    this.reset();
  }

  get stopped() {
    return this.g.held || document.hidden;
  }

  // Visibility, a manual hold and a change of mode all start a new clock.
  // Never repay the time away as a large movement or a slow GPU frame.
  reset() {
    this.last = this.painted = this.next = null;
    this.idle = 0;
    this.dirty ||= this.g.mode !== 'pause';
    if (this.stopped) {
      if (this.pending != null) globalThis.cancelAnimationFrame?.(this.pending);
      this.pending = null;
    } else this.request();
  }

  request() {
    if (this.pending == null && !this.stopped) this.pending = requestAnimationFrame(this.frame);
  }

  // A resized canvas loses its pixels even when the world is paused.
  redraw() {
    this.dirty = true;
    this.request();
  }

  // Count from the target time, not the next available refresh. At 144 Hz,
  // e.g., drawing every third refresh would only give 48 frames per second.
  due(now, fps) {
    const period = 1000 / fps;
    if (this.next == null || this.dirty || this.rate !== fps) this.next = now;
    this.rate = fps;
    if (now + 1 < this.next) return false;
    this.next = (now - this.next >= period ? now : this.next) + period;
    return true;
  }

  frame(now) {
    this.pending = null;
    if (this.stopped) return;
    const g = this.g;
    if (g.mode === 'pause') {
      // The menu is DOM. With no controller, keyboard, mouse, resize and
      // asynchronous chapter loads can all wake us without a polling loop.
      if (!this.due(now, 30)) return this.request();
      if (this.dirty) g.render(0);
      this.dirty = false;
      const pad = connectedPad(g.input.controller?.index);
      if (pad) {
        g.input.poll(pad);
        this.request();
      }
      return;
    }

    this.request();
    const real = elapsed(now, this.last);
    if (g.mode === 'play') {
      // Even between pictures poll the pad, run the combat clock and keep
      // the existing 120 Hz integrator. Input or danger ends idle immediately.
      this.last = now;
      g.update(real);
      if (g.mode !== 'play') return;
      const p = g.player,
        i = g.input;
      const still =
        !i.x && !i.y && !i.jump && !i.atk &&
        p.st === 'idle' && !p.vx && !p.vy &&
        !g.haz.length && !g.waves.length && !g.lesson && !g.pro &&
        !g.cam.view && !g.cam.look && g.free();
      this.idle = still ? this.idle + real : 0;
      const quiet = this.idle >= 8;
      if (!this.due(now, quiet ? 30 : 60)) return;
      // The simulation caps long steps to protect a single input. Pace
      // needs the real paint interval to notice that 12 fps became 18.
      const cost = (now - (this.painted ?? now)) / 1000;
      const dt = elapsed(now, this.painted);
      this.painted = now;
      if (!quiet && !g.fast && cost > 0 && cost <= 0.2) g.pace.step(cost);
      this.dirty = false;
      g.render(dt);
      return;
    }

    const title = g.mode === 'title',
      screen = g.ui.titleScreen;
    const leaving = title && screen?.leaving !== undefined;
    const results = g.mode === 'end' && g.menu.btns;
    if (!this.due(now, (title && !leaving) || results ? 30 : 60)) return;
    this.last = now;
    const portrait = title && !g.book.end && g.r.tex['opening/portrait'];
    // The title portrait covers an entire unloaded level. The results cover
    // the world too, but only once the closing fade and the credits are over.
    if (portrait || results) {
      g.input.poll();
      g.t += real;
      g.snd.update(real, g);
      if (portrait && (this.dirty || !screen?.reduced || leaving)) g.render(real);
    } else g.tick(real);
    this.dirty = false;
  }
}
