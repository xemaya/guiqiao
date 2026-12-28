// Locations in the original ink paintings, in pixels. Left hand holding
// the paper, right hand at the sword, blade tip, and the planted feet.
// In the last exchange the right hand itself is the point to watch.
import { Figure } from '../../figure.js';
import { clamp, lerp, smooth } from '../../util.js';
const poses = {
  draw: [
    [307, 254],
    [28, 94],
    [132, 2],
    [21, 471],
    [286, 466],
  ],
  strike: [
    [48, 235],
    [338, 87],
    [456, 2],
    [21, 461],
    [265, 453],
  ],
  wind: [
    [42, 227],
    [142, 146],
    [204, 2],
    [74, 461],
  ],
  stand: [
    [21, 207],
    [82, 269],
    [208, 407],
    [67, 451],
  ],
  thrust: [
    [110, 211],
    [351, 103],
    [536, 99],
    [24, 407],
    [277, 403],
  ],
  slam: [
    [71, 157],
    [362, 213],
    [507, 347],
    [24, 398],
    [336, 389],
  ],
  empty: [
    [82, 275],
    [81, 274],
    [79, 290],
    [72, 425],
  ],
  turn: [
    [36, 190],
    [325, 190],
    [363, 166],
    [53, 419],
    [319, 416],
  ],
  block: [
    [40, 244],
    [306, 86],
    [318, 43],
    [32, 419],
    [245, 416],
  ],
  catch: [
    [97, 203],
    [346, 151],
    [362, 147],
    [33, 381],
    [336, 379],
  ],
  hurt: [
    [26, 229],
    [244, 177],
    [272, 196],
    [22, 372],
    [244, 362],
  ],
  // The fist gripping the last fraction of blade takes over at the bridge.
  hear: [[202, 242]],
  rest: [[202, 242]],
  last: [[159, 149]],
  bow: [[307, 143]],
  kneel: [[320, 143]],
  open: [[307, 164]],
  release: [[302, 126]],
};

export class HuiFigure extends Figure {
  // Rotate the sword arm about the shoulder. Keep the hand and both
  // ends of the blade rigid. Only the cloth between wrist and chest yields.
  to(q, m, px, py, w = 0) {
    const a = this.arm;
    if (!a || m !== this.m || this.move !== 'bind') return super.to(q, m, px, py, w);
    const weight = smooth(177, 298, px) * smooth(285, 143, py);
    const [x, y] = super.to(q, m, px, py, w * (1 - weight));
    const u = (x - a.x) * this.f,
      v = y - a.y;
    return [x + weight * this.f * (u * (a.c - 1) - v * a.s), y + weight * (u * a.s + v * (a.c - 1))];
  }

  meet(other, q, m) {
    // Both swords bear on the middle of the steel. Follow her breathing
    // and the slight give in the elbows, including a mirroring at either wall.
    const [h, t] = [other.j.hF, other.j.tip];
    const k = 0.54 + 0.06 * Math.sin(this.mt * 15);
    const X = lerp(h[0], t[0], k),
      Y = lerp(h[1], t[1], k);
    const [cx, cy] = super.to(q, m, 170, 137);
    const [, , tip] = poses.strike,
      hand = poses.strike[1];
    const [x, y] = super.to(q, m, lerp(hand[0], tip[0], 0.55), lerp(hand[1], tip[1], 0.55));
    const dx = (x - cx) * this.f,
      dy = y - cy,
      len = Math.hypot(dx, dy);
    const rise = clamp((Y - cy) / len, -0.72, 0.72);
    const angle = Math.asin(rise) - Math.atan2(dy, dx);
    const offset = this.f * (X - cx) - len * Math.sqrt(1 - rise * rise);
    m.x += offset;
    this.arm = { x: cx + this.f * offset, y: cy, c: Math.cos(angle), s: Math.sin(angle) };
    this.cross = [X, Y];
    this.oldT = 0;
  }

  place() {
    this.arm = this.cross = null;
    const name = this.names[this.fr] || this.fr,
      q = this.frame();
    const pins = poses[name];
    if (!q || !pins) return super.place();
    const [left, right, tip, foot, other] = pins,
      m = this.m;
    const point = ([x, y]) => this.to(q, m, x, y);
    if (foot && !this.air) {
      // Walking is a transfer of weight. Keep one sole on the stage, even
      // while the other leg, hair and sleeve follow the change of direction.
      const floor = Math.min(point(foot)[1], other ? point(other)[1] : Infinity);
      m.y += this.y - floor - 1;
    }
    if (this.move === 'h' && right) this.oldT = 0;
    if (this.move === 'bind' && this.against && name === 'strike') this.meet(this.against, q, m);
    super.place();
    const j = this.j;
    j.grip = point(left);
    if (right) {
      j.hF = point(right);
      j.tip = point(tip);
      j.wd = Math.atan2(j.tip[1] - j.hF[1], j.tip[0] - j.hF[0]);
    }
  }
}

// Follow a pair of people, not the direction of the last button pressed.
// Keep room for the next pass behind the player and the falling inscriptions.
export function duelFrame(h, g) {
  const p = g.player,
    x = p.x,
    y = h.x,
    half = g.r.halfW,
    top = g.r.halfH;
  const folding = h.fold;
  const edge = folding
    ? y + folding.dir * folding.length
    : (h.scriptName?.x ?? (h.order?.stage === 'lift' ? h.order.x : (h.order?.crane?.x ?? y)));
  const low = Math.min(x, y, edge),
    high = Math.max(x, y, edge);
  const wide =
    h.order ||
    h.scene ||
    h.roads.length ||
    h.aims ||
    h.strings ||
    h.last === 'ming' ||
    h.last === 'guo' ||
    h.last === 'lang';
  const hand = h.phase === 3;
  const zoom = hand
    ? h.disarming
      ? 1.56
      : 1.48
    : h.order
      ? 1.03
      : h.revealing || h.reeling
        ? 1.36
        : folding
          ? 1.07
          : wide
            ? 1.06
            : 1.19;
  const margin = h.scriptName ? 135 : hand ? 172 : wide ? 305 : 240;
  const poised = h.aims || h.roads.length || h.home;
  const flight = p.st === 'dash' && p.d?.[1] > 0 ? p.d[1] * (p.dl - p.dgone) : 0;
  const rise = Math.max((p.vy || 0) * 0.15, flight, 0);
  const highStep = Math.max(poised ? 413 : 0, p.y + rise);
  const z = Math.min(
    zoom,
    top / (highStep * 0.5 + 211),
    Math.max(0.76, half / ((high - low) * 0.5 + margin)),
    top / (h.last === 'ming' && !hand ? 314 : 245),
  );
  // Preserve the space between the feet and the name plate on short screens.
  // Frame the red roads before she cuts upwards. The aftershock may
  // begin while she is still rising, so delay the close-up until she lands.
  const ty = Math.max(hand ? 100 : h.scriptName ? 153 : wide && !folding ? 143 : 112, highStep * 0.5 + 35);
  return { tx: (low + high) * 0.5 + (x - y) * 0.045, ty, z };
}
