// The camera: follows her, leans ahead, keeps an arena in view, and shakes when something heavy lands.
import { clamp, lerp, damp, wob } from './util.js';
import { CAM_Y } from './render.js';

export class Camera {
  constructor() {
    // what the painter reads: where it looks, how close, how far it is tilted, how fast it moves sideways
    Object.assign(this, { x: 0, y: CAM_Y, zoom: 1, roll: 0, vx: 0 });
    // sx sy: a push that dies away; sh: how much it trembles; tz: closer for a moment, while the blade goes home
    Object.assign(this, { sx: 0, sy: 0, sh: 0, tz: 1 });
    this.look = null; // [x, how much, how far up]: somebody wants this place seen
    this.view = null; // a wide view for a while: { a → b, z zoom, t left of T, rest: for how much of it the picture stays at a }
  }

  // a new place: no travelling there
  cut(x) {
    Object.assign(this, { x: x + 200, y: CAM_Y, zoom: 1, roll: 0, vx: 0, look: null, view: null });
  }

  shake(a, kx = 0, ky = 0) {
    this.sh = Math.min(26, Math.max(this.sh, a));
    this.sx += kx;
    this.sy += ky;
  }

  // where it would like to be
  aim(g, real) {
    const p = g.player,
      lv = g.level,
      bf = g.bossFoe;
    let tx = p.x + p.f * 90 + p.vx * 0.2,
      ty = CAM_Y + Math.max(0, p.y - 60) * 0.7 + (lv.low ? Math.min(0, p.y) * 0.72 : 0),
      z = 1;
    if (bf && !bf.gone && bf.zoom) {
      z = bf.zoom;
      ty += 40;
    }
    if (g.arena) tx = lerp(tx, (g.arena.lock[0] + g.arena.lock[1]) / 2, 0.25);
    if (g.talk.on && bf) {
      z = 1.12;
      ty = CAM_Y + 14;
      tx = lerp(p.x, bf.x, 0.5);
    }
    if (this.look) {
      tx = lerp(tx, this.look[0], this.look[1]);
      ty += this.look[2] || 0;
    }
    const V = this.view;
    if (V) {
      V.t -= real;
      tx = lerp(V.a, V.b, clamp((1 - V.t / V.T - (V.rest || 0.17)) / 0.7));
      z = V.z;
      ty = CAM_Y + (1 / z - 1) * 170;
      if (V.t <= 0 || p.dead) this.view = null;
    }
    if (bf && !bf.over && !V && !this.look && !g.talk.on && g.mode === 'play') {
      if (bf.frameDuel && bf.st !== 'intro' && !g.seq && !g.combat?.ultimate && !p.dead)
        ({ tx, ty, z } = bf.frameDuel(g));
      // Both ends of the drum beat matter. Frame the short stage rather
      // than whipping the camera across the player during a crossing.
      if (bf.k === 'lei' && bf.st !== 'intro') {
        const span = (bf.stage[1] - bf.stage[0]) / 2 + 105;
        z = Math.min(0.9, g.r.halfW / span);
        tx = bf.mid;
        ty += 54;
      }
      if (bf.spot?.peak && !g.seq && !g.combat?.ultimate) {
        // The shadow carries the red cue on the raised sleeve. Leave
        // the ground mark above the title and the sleeve below the HUD.
        const top = Math.max(bf.spot.peak, p.y + 172);
        z = Math.min(z, g.r.halfH / (top * 0.5 + 142));
        ty = top * 0.5 - 68;
        tx = lerp(p.x, bf.spot.x, 0.38);
      }
      // Follow the crouch early, keeping the hanging body and the entire
      // landing shadow visible together, including a second leap.
      if (bf.roll) {
        z = Math.min(z, g.r.halfH / 528);
        ty = Math.max(ty, 329);
        tx = lerp(p.x, bf.roll.x, 0.45);
      }
    }
    // The judge and his six paper doubles form one comparison. Keep the
    // whole row and both ends of the walkable stage in view, including
    // while the judge speaks. Release the framing once the masks are gone.
    if (bf?.k === 'nong' && !bf.over && !V && !g.seq && (bf.st === 'intro' || bf.men.some((q) => !q.gone))) {
      const [a, b] = bf.stage;
      const span = (b - a) / 2 + 54;
      z = Math.min(z, g.r.halfW / span);
      const room = Math.max(0, g.r.halfW / z - span);
      tx = clamp(tx, bf.mid - room, bf.mid + room);
    }
    if (g.mode === 'title') {
      tx = p.x + 230 + Math.sin(g.t * 0.1) * 30;
      z = 1.16;
      ty = CAM_Y - 6;
    }
    return { tx, ty, z, V };
  }

  update(g, real) {
    const p = g.player,
      lv = g.level,
      { tx: want, ty, z, V } = this.aim(g, real);
    // The horns of the jade ox overhang the stop under its feet.
    // This is a framing margin only. The room still owns the bounds.
    const hw = g.r.halfW / this.zoom,
      extra = g.bossFoe?.cameraMargin ?? 120,
      [b0, b1] = g.arena ? [g.arena.lock[0] - extra, g.arena.lock[1] + extra] : [lv.x0 - 60, lv.x1 + 60];
    const tx = b1 - b0 > hw * 2 ? clamp(want, b0 + hw, b1 - hw) : (b0 + b1) / 2;
    const from = this.bx === undefined || Math.abs(this.bx - tx) > 1600 ? tx : this.bx;
    this.bx = damp(from, tx, V ? 6.5 : g.seq ? 2 : 5.2, real);
    this.by = damp(this.by === undefined ? ty : this.by, ty, 4.6, real);
    this.zoom = damp(this.zoom, z * this.tz, this.tz > 1 ? 9 : 5, real);
    if (
      g.bossFoe?.frameDuel &&
      !g.bossFoe.over &&
      !V &&
      !this.look &&
      !g.seq &&
      !g.talk.on &&
      !g.combat?.ultimate &&
      p.y > 90
    ) {
      // A second vertical dash can outrun the smoothed lead. Keep her
      // crown and the feet on the paper in view, then ease back as usual.
      this.zoom = Math.min(this.zoom, g.r.halfH / (p.y * 0.5 + 184));
      this.by = Math.max(this.by, p.y + 216 - g.r.halfH / this.zoom);
    }
    this.vx = (this.bx - from) / Math.max(real, 0.001);
    this.sh = damp(this.sh, 0, 9, real);
    this.sx = damp(this.sx, 0, 11, real);
    this.sy = damp(this.sy, 0, 11, real);
    const s = this.sh,
      t = g.t * 38;
    this.x = this.bx + this.sx + wob(t, 1) * s;
    this.y = this.by + this.sy + wob(t, 7) * s;
    this.roll = damp(this.roll, clamp(-p.vx * 0.000006 + wob(t, 3) * s * 0.0009, -0.02, 0.02), 12, real);
  }

  // a place in the world as a place on the screen, both 0..1, upwards
  project(r, x, y) {
    return [((x - this.x) * this.zoom) / r.halfW / 2 + 0.5, ((y - this.y) * this.zoom) / r.halfH / 2 + 0.5];
  }
}
