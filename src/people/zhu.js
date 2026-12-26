// 宵烛: a lamp that has grown into a person. Near her one sees a woman made of lamplight; far away only the light, round and perfectly still.
// It never flickers: whatever flashes on this road is somebody's blade.
// Poses: stand, fly, sit. The lamp is painted in her hand; the light round it is drawn here.
import { clamp, damp, lerp, sign, smooth, hex } from '../util.js';
import { M } from '../batch.js';
import { stamp, frameOf } from '../figure.js';
import { fadeHem } from '../drawings/parts.js';
import { cutout } from '../drawings/cutout.js';
import { Person, tone } from './person.js';

const FIRE = [1, 0.62, 0.24, 1],
  WARM = [1, 0.7, 0.34, 1],
  RED = hex(0xb02418);

// She goes with 蝶 at her back, and is seen only when there is something to say or something to light: the rest of the way nobody stands in the picture.
const BACK = 146, // how far behind her
  STAY = 1.8; // so long she is still there after the last word

export class Zhu extends Person {
  constructor(g, o) {
    super(g, 'zhu', { pose: 'stand', gap: 0.075, w: 26, ...o });
    this.vx = 0;
    this.vy = 0;
    this.tx = this.x;
    this.ty = this.y;
    this.near = 1; // 1: a person, 0: a light
    this.lit = 1; // how high the wick is turned
    this.want = 1;
    this.pale = 0; // what the broken pillars have taken of her, 0 to 1
    this.back = false; // she goes along behind
    this.dist = BACK; // and so far
    this.asked = false; // somebody wants a word of her
    this.stay = 0;
    this.sits = false;
    this.way = 1; // where the two of them are going: 1 to the right
    this.turned = 0;
  }

  // up there, as a light
  perch(x, y, now) {
    this.stand(x, y, true, now);
  }

  // down here, beside her
  come(x, y, now) {
    this.stand(x, y, false, now);
  }

  stand(x, y, far, now) {
    this.back = false;
    this.tx = x;
    this.ty = y;
    this.far = far;
    if (now) {
      this.jump();
      this.alpha = 1;
    } else this.rise();
    this.here = 1;
  }

  // along with her, behind her back. She is seen while she is asked for, and goes out by herself. now: she is not seen at all
  follow(now) {
    this.back = true;
    this.far = false;
    this.stay = now ? 0 : STAY;
    if (now) this.alpha = this.here = 0;
  }

  // somebody begins to talk with her, or is done
  ask(yes) {
    this.asked = yes;
  }

  // a place at 蝶's back
  behind(d = this.dist) {
    return this.g.player.x - this.way * d;
  }

  // out of nothing: first the light, at her back, and then whoever carries it
  rise() {
    if (this.alpha > 0.04) return;
    const p = this.g.player;
    this.x = this.behind(BACK + 60);
    this.y = Math.max(0, p.y) * 0.8 + 70;
    this.vx = this.vy = 0;
    this.near = 0;
    this.alpha = 0.05;
  }

  jump() {
    this.x = this.tx;
    this.y = this.ty;
    this.vx = this.vy = 0;
    this.near = this.far ? 0 : 1;
  }

  act(dt) {
    const g = this.g,
      p = g.player;
    // a step back is no turning round
    this.turned = Math.abs(p.vx) > 120 && sign(p.vx) !== this.way ? this.turned + dt : 0;
    if (this.turned > 0.5) this.way = -this.way;
    if (this.back) {
      this.tx = this.behind();
      this.ty = Math.max(0, p.y) * 0.8 + 34;
      const hot = !g.talk.on && g.hot(); // a fight: out of the way
      this.stay = hot ? 0 : this.asked ? STAY : this.stay - dt;
      if (this.stay > 0) this.rise();
      this.here = this.stay > 0 ? 1 : 0;
    }
    // she drifts there, never faster than somebody can follow with the eye
    const k = 1 - Math.exp(-(this.back ? 3.4 : 1.7) * dt);
    this.vx = damp(this.vx, ((this.tx - this.x) * k) / Math.max(dt, 1e-4), 9, dt);
    this.vy = damp(this.vy, ((this.ty - this.y) * k) / Math.max(dt, 1e-4), 9, dt);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    const go = Math.abs(this.vx) > 60;
    this.f = this.back && go ? sign(this.vx) : sign(p.x - this.x);
    this.pose = go || Math.abs(this.vy) > 60 ? 'fly' : this.sits ? 'sit' : 'stand';
    const light = this.back ? !this.here : this.far && Math.hypot(this.tx - this.x, this.ty - this.y) < 160;
    this.near = damp(this.near, light ? 0 : 1, 2.4, dt);
    this.lit = damp(this.lit, this.want, 5, dt);
    this.lift = this.painted ? Math.sin(this.t * 1.7) * 4 : 0;
  }

  // where the lamp is
  lamp() {
    if (this.g.scn?.seated) return [this.x - 31, this.y + 24];
    const n = this.near;
    if (this.painted && this.rig) {
      const [x, y] = this.rig.j.tip;
      return [lerp(this.x, x, n), lerp(this.y + 62, y, n)];
    }
    const s = Math.sin(this.t * 1.4) * 3 * n;
    return [this.x + this.f * (34 * n + s), this.y + 62 + 62 * n];
  }

  light(b) {
    const a = this.alpha * this.lit * (1 - this.pale * 0.35),
      [x, y] = this.lamp(),
      n = this.near;
    b.glow(x, y, 120 + (1 - n) * 100, FIRE, (0.6 - n * 0.24) * a);
    b.glow(x, y, 44 + (1 - n) * 18, [1, 0.74, 0.36, 1], (1.1 - n * 0.25) * a);
    // far away: a disc with an edge, so that nobody takes it for a star or a spark
    if (n < 0.98) b.disc(x, y, 15 * (1 - n), [1, 0.76, 0.4, a * (1 - n)], M.GLOW, 1.1, 22);
  }

  // a painting while she is near, and only the light when she is not. What the pillars take of her goes from the hem upwards
  paint(b) {
    const from = b.n,
      k = this.pale * 0.6 + (1 - this.near) * 0.9;
    if (this.near < 0.03) return;
    // On the cliff the seated painting already fades as a whole. Applying
    // the standing hem mask here would erase her body and the lamp beside her.
    if (this.g.scn?.seated) {
      cutout(b, 'sky', 'rest.lamp', this.x, this.y + 48, 120, undefined, {
        alpha: this.alpha * 0.65,
      });
      return;
    }
    this.rig.draw(b, this.alpha * smooth(0, 0.7, this.near));
    if (k > 0.01) fadeHem(b, from, this.rig.y, 152 * this.scale, k);
  }

  sketch(b, at) {
    const n = this.near,
      a = this.alpha * n * (1 - this.pale * 0.4);
    if (a < 0.03) return;
    const go = this.pose === 'fly',
      q = frameOf('foes', go ? 'fan.glide' : 'fan.dance'),
      s = 0.4,
      bob = Math.sin(this.t * 1.7) * 5,
      lean = go ? clamp(this.vx / 900, -0.22, 0.22) : 0,
      hem = this.pale * 0.5; // it begins at the hem
    // her shape is borrowed from the dancers of the town, and filled with light
    const to = (x, y, w) => {
      const u = (x - q.o[0]) * s * this.f,
        v = (q.o[1] - y) * s,
        sw = Math.sin(this.t * 2.2 + y * 0.02) * 5 * w;
      return [this.x + u + v * lean - sw, this.y + v + bob + sw * 0.4];
    };
    stamp(b, 'foes', go ? 'fan.glide' : 'fan.dance', to, { tint: [0.98, 0.7, 0.4, 1], alpha: a * 0.94, e: 0 });
    stamp(b, 'foes', go ? 'fan.glide' : 'fan.dance', to, { solid: tone(WARM, 1), alpha: a * (0.1 - hem * 0.08) });
    this.lantern(b, a, bob);
  }

  // in her hand, on a short stick
  lantern(b, a, bob) {
    const [x, y0] = this.lamp(),
      y = y0 + bob * 0.5,
      sw = Math.sin(this.t * 1.9) * 0.1,
      c = Math.cos(sw),
      s = Math.sin(sw),
      q = (u, v) => [x + u * c - v * s, y + u * s + v * c];
    b.tube(
      [
        [this.x + this.f * 12, this.y + 112 + bob],
        [x - this.f * 4, y + 34],
        [x, y + 26],
      ],
      [1.4, 1.2, 0.8],
      tone([0.2, 0.07, 0.03], a),
      M.BODY,
      0.05,
    );
    b.shape(
      [q(-9, 18), q(9, 18), q(15, 8), q(15, -8), q(9, -18), q(-9, -18), q(-15, -8), q(-15, 8)],
      [1, 0.6, 0.26, a],
      M.PAPER,
      0.9 * this.lit,
      6,
      x,
      y,
    );
    b.tube([q(-9, 19), q(9, 19)], [2, 2], tone(RED, a), M.BODY, 0.1);
    b.tube([q(-9, -19), q(9, -19)], [2, 2], tone(RED, a), M.BODY, 0.1);
    // the tassel. One day somebody will smooth it
    const w = Math.sin(this.t * 2.6) * 4 - this.vx * 0.02;
    b.tube([q(0, -20), q(w * 0.4, -32), q(w, -50)], [1.6, 3, 1], tone(RED, a), M.BODY, 0.12);
  }
}
