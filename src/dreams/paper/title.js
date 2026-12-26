// The picture behind the menu, once a night has been dreamt to its end. k: she sits where he sat, and far away a lamp is walking. l: morning, nobody on the bridge.
import { SEAT } from './place.js';

export default function title(g, how) {
  const p = g.player,
    S = g.beats,
    page = g.rules.find((r) => r.crack),
    find = (k) => S.things.find((q) => k in q);
  // a night broken off at the half inch leaves him kneeling there: not behind the menu
  g.bossFoe = g.arena = null;
  g.foes.length = 0;
  g.rules.find((r) => r.halfway).on = false;
  Object.assign(page, { torn: 0, pull: 0, shake: 0, hush: 1 });
  Object.assign(page.mouth, { a: 0, to: 0 });
  p.reset(how === 'k' ? SEAT + 20 : SEAT - 250, 0);
  find('at').to = 0;
  find('at').a = 0;
  if (how === 'k') {
    p.f = -1;
    p.to('flourish');
    p.rig.play('fl', [[1e6, 'down', {}, {}]]);
    p.atk = { t0: 99, t1: 0, next: 99, end: 1e9 };
    page.torn = 0.4;
    page.mark = page.seam();
    page.show('tai', true);
    page.hold(SEAT - 40, 46);
    S.put(new Far(g, SEAT + 760));
    return;
  }
  p.hide = true;
  page.scene.dawn = 1;
  S.put(new Rail(g, SEAT + 60, 236));
}

// a light, a long way off, that walks
class Far {
  constructor(g, x) {
    Object.assign(this, { g, x, x0: x, t: 0 });
  }

  update(dt) {
    this.t += dt;
    this.x = this.x0 + Math.sin(this.t * 0.07) * 150;
  }

  draw(b) {
    const y = 172 + Math.abs(Math.sin(this.t * 2.2)) * 2.4;
    b.glow(this.x, y, 46, [0.95, 0.5, 0.14, 1], 0.34);
    b.glow(this.x, y, 9, [1, 0.7, 0.34, 1], 1.2);
    b.quad(this.x - 5, y - 4, 3.4, 15, 0, [0.35, 0.3, 0.32, 0.55], 1, 0);
  }
}

// a butterfly sits on the rail, and after a while it does not
class Rail {
  constructor(g, x, y) {
    Object.assign(this, { g, x, y, t: 0 });
  }

  update(dt) {
    this.t += dt;
    const f = this.t - 9;
    if (f < 0) return;
    this.x += dt * (90 + f * 40);
    this.y += dt * (60 + Math.sin(f * 3) * 70);
  }

  draw() {}

  front(b) {
    if (this.t > 22) return;
    const go = this.t > 9;
    this.g.fx.butterfly(
      b,
      this.x,
      this.y,
      12,
      go ? this.t * 13 : 0.6 + Math.sin(this.t * 1.5) * 0.6,
      go ? 0.2 : 0.08,
      [0.24, 0.72, 0.92, 1],
      0.5,
    );
  }
}
