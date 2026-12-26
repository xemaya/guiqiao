// A scene played live on the game's own screen. To film.js it is a film like any other: it has a time, stands still when told to, and ends.
// what = { id, Scene: draws the moment t with at(t), long: seconds, art: [pictures], takes: [figures that move], times: [[from, to]] of the lines said in it, music, seam }
// Its pictures and takes are in assets/live/<id>/, its sound is assets/music/<music>.mp3. How one is made: docs/过场配方.md
import { Stage, Take } from './stage.js';
import { texture } from '../gl.js';
import { clamp } from '../util.js';

const SEAM = [0.187, 0.982, 0.0886, 0], // the line along which the game is cut away: its normal, and how far from the middle
  WIDE = [1.6, 1.9]; // width / height a scene is made for; what is left of the window stays black
export const DARK = '#05070b';

// what was on the screen is cut in two and falls apart; the scene is seen between the halves
export function cut(t, seam = SEAM) {
  const go = clamp((t - 0.2) / 0.75);
  return go < 1 ? { cut: 0.02 + clamp(t / 0.16), seam, slide: go * go * (1.7 - 0.2 * go) } : {};
}

export class Live {
  constructor(g, what) {
    this.g = g;
    this.what = what;
    this.duration = what.long;
    this.currentTime = 0;
    this.ready = false;
    this.error = globalThis.VideoDecoder ? null : new Error('no decoder'); // an old browser: nobody has to wait to find that out
    this.gone = false;
  }

  // shaders and files, while the curtain is down anyway
  prepare() {
    return (this.getting ||= this.guard(async () => {
      if (this.error) return;
      const { id, art, takes } = this.what;
      this.st = new Stage(this.g.r.gl);
      this.st.takes = {};
      this.files = {};
      await Promise.all(
        [...art.map((n) => n + '.webp'), ...takes.map((n) => n + '.take')].map(async (f) => {
          const r = await fetch(`assets/live/${id}/${f}`);
          if (!r.ok) throw new Error('no ' + f);
          this.files[f] = await r.blob();
        }),
      );
    }));
  }

  // everything is laid out ready for the card, one thing after another, so that nobody notices while she walks. rest: milliseconds between two of them
  load(rest = 0) {
    this.rest = rest;
    return (this.loading ||= this.guard(async () => {
      await this.prepare();
      if (this.gone || this.error) return;
      const { st, files } = this,
        { art, takes, music, Scene } = this.what,
        wait = () => new Promise((r) => setTimeout(r, this.rest));
      for (const n of art) {
        if (this.gone || this.error) return;
        const im = await createImageBitmap(files[n + '.webp'], {
          premultiplyAlpha: 'premultiply',
          colorSpaceConversion: 'none',
          imageOrientation: 'flipY',
        });
        if (!this.gone) st.tex[n] = texture(st.gl, im);
        im.close();
        await wait();
      }
      for (const n of takes) {
        if (this.gone || this.error) return;
        await (st.takes[n] = new Take(st, n)).read(await files[n + '.take'].arrayBuffer());
        await wait();
      }
      this.files = null;
      if (music) this.g.snd.fetch(music);
      this.sc = new Scene(st);
      this.ready = !this.gone;
    }));
  }

  // whatever goes wrong: the scene is not played, and the game goes on without it
  async guard(f) {
    try {
      await f();
    } catch (e) {
      this.error = e;
      this.free();
    }
  }

  // ---- what film.js does with a film
  // what is on the screen now is what will be cut open
  play() {
    if (!this.on) {
      this.on = true;
      this.size();
      this.g.render(0); // it is only there right after it was drawn
      this.st.keep();
    }
    this.was = this.wall = this.told = 0;
    this.from = this.currentTime;
    this.going = true;
    return Promise.resolve();
  }

  pause() {
    this.going = false;
  }

  // it keeps to the clock on the wall, not to the pictures: a slow machine sees fewer of them, and the sound stays with them
  step(real) {
    const n = performance.now(),
      d = this.was ? (n - this.was) / 1000 : 0;
    this.was = n;
    this.wall += Math.min(d, 0.5);
    this.told += real; // more than went by on the wall when a tool turns the clock by hand
    if (this.going) this.currentTime = Math.min(this.duration, this.from + Math.max(this.wall, this.told));
    try {
      this.draw();
    } catch (e) {
      this.error = e;
      this.currentTime = this.duration; // it is over
    }
  }

  size() {
    const { W, H } = this.g.r,
      a = clamp(W / H, ...WIDE),
      w = Math.min(W, Math.round(H * a));
    this.st.size(w, Math.min(H, Math.round(w / a)), W, H);
  }

  draw() {
    this.size();
    this.sc.open = this.st.held ? cut(this.currentTime, this.what.seam) : {};
    this.sc.at(Math.min(this.currentTime, this.duration - 0.001));
    if (this.st.held && this.currentTime > 1) this.st.drop();
  }

  // the set is taken down
  free() {
    this.gone = true;
    this.ready = false;
    this.files = null;
    if (this.st) this.st.free();
    this.st = this.sc = null;
  }
}
