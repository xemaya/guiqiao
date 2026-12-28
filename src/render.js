// Frame: painted layers -> background buffer -> (water mirrors it) -> play plane triangles -> bloom -> grade / ink world -> brush strokes.
import { initGL, program, target, texture } from './gl.js';
import { Batch, M, STRIDE } from './batch.js';
import { SH } from './shaders.js';
import { SHEETS } from './figure.js';
import { clamp } from './util.js';
import { CLASSIC, bufferSize } from './detail.js';

// A trial can preload all sixteen sheets. Only borrow a slot that no triangle
// in this draw actually uses, including copied figures and their solid masks.
// As in the vertex shader only the last vertex determines the flat material.
function usedSheets(b) {
  let used = 0;
  for (let i = 2 * STRIDE + 10; i < b.n * STRIDE; i += 3 * STRIDE) {
    const mat = b.d[i];
    if (mat >= 16) used |= 1 << (((mat - 16) >> 3) * 4 + (mat & 3));
  }
  return used;
}
function lastFree(used) {
  return 31 - Math.clz32(~used & ((1 << SHEETS.length) - 1));
}

export const HALF_H = 376,
  CAM_Y = 116; // world units from the middle of the screen to its edge; camera height above the path
export class Renderer {
  constructor(canvas, profile = CLASSIC) {
    this.canvas = canvas;
    const gl = (this.gl = initGL(canvas));
    if (!gl) return;
    this.P = {};
    for (const k in SH) this.P[k] = program(gl, SH[k][0], SH[k][1], k);
    this.back = new Batch(60000);
    this.main = new Batch(110000);
    this.mirror = new Batch(50000);
    this.over = new Batch(4000);
    this.vao = gl.createVertexArray();
    this.vbo = gl.createBuffer();
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    [
      [4, 0],
      [2, 16],
      [4, 24],
      [2, 40],
    ].forEach(([n, o], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, n, gl.FLOAT, false, STRIDE * 4, o);
    });
    this.empty = gl.createVertexArray();
    this.tex = {};
    this.pending = new Map();
    this.waiting = [];
    this.decoding = 0;
    this.seats = {};
    this.quality = 1;
    this.detail = profile;
    this.maxSide = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), gl.getParameter(gl.MAX_TEXTURE_SIZE));
    this.resize();
  }

  async load(names, url, onProgress) {
    let done = 0;
    await Promise.all(
      names.map(async (n) => {
        if (!this.tex[n]) {
          // The court and bank share paintings and may be requested together.
          if (!this.pending.has(n)) {
            const task = this.readPainting(n, url).finally(() => this.pending.delete(n));
            this.pending.set(n, task);
          }
          await this.pending.get(n);
        }
        onProgress?.(++done / names.length);
      }),
    );
  }

  async readPainting(n, url) {
    // Bound the number of full-size decoded sheets, including concurrent calls.
    if (this.decoding >= 6) await new Promise((resolve) => this.waiting.push(resolve));
    else this.decoding++;
    let img;
    try {
      const res = await fetch(url(n));
      if (!res.ok) throw new Error(n + ' HTTP ' + res.status);
      img = await createImageBitmap(await res.blob(), {
        premultiplyAlpha: 'premultiply',
        colorSpaceConversion: 'none',
        imageOrientation: 'flipY',
      });
      this.tex[n] = this.upload(img);
    } finally {
      img?.close?.();
      if (this.waiting.length) this.waiting.shift()();
      else this.decoding--;
    }
  }

  release(n) {
    if (!this.tex[n]) return;
    this.gl.deleteTexture(this.tex[n].tex);
    delete this.tex[n];
  }

  upload(img) {
    return texture(this.gl, img);
  }

  // every painted person, for the shader that draws them
  sheets(batch) {
    SHEETS.forEach((n, i) => (this.seats['uA' + i] = this.cast(n)));
    const marks = batch?.stamped && this.tex['close/strikes'];
    const ink = batch?.brushed && this.tex.blade_ink;
    const objects = batch?.relics && this.tex['close/relics'];
    let used = marks || ink || objects ? usedSheets(batch) : 0;
    const strike = marks ? lastFree(used) : -1;
    if (strike >= 0) {
      used |= 1 << strike;
      this.seats['uA' + strike] = marks.tex;
    }
    this.seats.uStrike = strike;
    const slot = ink ? lastFree(used) : -1;
    if (slot >= 0) {
      used |= 1 << slot;
      this.seats['uA' + slot] = ink.tex;
    }
    this.seats.uBrush = slot;
    // Props have a split-draw fallback. Leave the existing ink and
    // strike reservations intact even in an almost-full cast.
    const relic = objects ? lastFree(used) : -1;
    if (relic >= 0) this.seats['uA' + relic] = objects.tex;
    this.seats.uRelic = relic;
    return this.seats;
  }

  cast(n) {
    const t = this.tex['cast_' + n];
    if (t) return t.tex;
    if (!this.none) {
      const gl = this.gl;
      this.none = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.none);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    }
    return this.none;
  }

  setDetail(profile, view) {
    this.detail = profile;
    if (!this.resize(view)) this.onResize?.();
  }

  resize(view) {
    const gl = this.gl,
      c = this.canvas,
      w = view?.width || c.clientWidth || innerWidth || 1280,
      h = view?.height || c.clientHeight || innerHeight || 720;
    const {
      w: W,
      h: H,
      samples,
    } = bufferSize(
      w,
      h,
      view?.dpr || devicePixelRatio,
      this.quality,
      this.detail.native,
      this.detail.native ? this.maxSide : Infinity,
    );
    if (this.W === W && this.H === H && samples === this.samples) return;
    this.samples = samples;
    this.W = c.width = W;
    this.H = c.height = H;
    this.asp = W / H;
    // Tall narrow windows still see enough of the path.
    this.halfH = HALF_H * Math.max(1, 1.5 / this.asp);
    this.releaseTargets();
    this.onResize?.();
    return true;
  }

  releaseTargets() {
    for (const t of [this.bg, this.ms, this.sc, ...(this.bl || [])]) t?.free();
    this.bg = this.ms = this.sc = this.bl = null;
  }

  // The portrait never uses these. Also coalesce a burst of resizes into
  // one allocation on the first frame that actually uses that size.
  makeTargets() {
    const { gl, W, H, samples } = this;
    this.bg = target(gl, W, H);
    this.ms = samples ? target(gl, W, H, { samples }) : null;
    this.sc = target(gl, W, H);
    this.bl = [];
    let a = W >> 1,
      b = H >> 1;
    for (let i = 0; i < 6 && b > 8; i++) {
      this.bl.push(target(gl, a, b));
      a >>= 1;
      b >>= 1;
    }
  }

  get halfW() {
    return this.halfH * this.asp;
  }

  full(p, vals) {
    const gl = this.gl;
    p.use(vals);
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  to(t) {
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, t ? t.fbo : null);
    gl.viewport(0, 0, t ? t.w : this.W, t ? t.h : this.H);
  }

  camP(p) {
    const c = this.cam,
      z = 1 + (c.zoom - 1) * p;
    return [c.x * p, CAM_Y + (c.y - CAM_Y) * p, z, c.roll * Math.min(1, 0.4 + p * 0.6)];
  }

  pageTexture(cv) {
    const gl = this.gl,
      t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return { tex: t, free: () => gl.deleteTexture(t) };
  }

  page(P, x, y, w, h, p, o) {
    const cp = this.camP(p),
      hw = (this.halfW / cp[2]) * 1.05;
    if (x > cp[0] + hw || x + w < cp[0] - hw) return;
    const gl = this.gl;
    this.P.page.use({
      uTex: P.tex.tex,
      uRect: [x, y, w, h],
      uCamP: cp,
      uRes: [this.halfW, this.halfH],
      uRev: o.rev,
      uAlpha: o.alpha,
      uSeed: o.seed,
      uCol: o.col || [0, 0, 0],
      uMist: o.mist || [0, 0, 0, 0],
    });
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  // a painted layer. x,y = its lower-left corner in the layer's own space, p = parallax
  sprite(name, x, y, w, h, p, o = {}) {
    const t = this.tex[name];
    if (!t) return;
    const cp = this.camP(p),
      hw = (this.halfW / cp[2]) * 1.06,
      hh = (this.halfH / cp[2]) * 1.1;
    if (x > cp[0] + hw || x + w < cp[0] - hw || y > cp[1] + hh || y + h < cp[1] - hh) return;
    const gl = this.gl,
      P = this.P.sprite;
    P.use({
      uRect: [x, y, w, h],
      uCamP: cp,
      uRes: [this.halfW, this.halfH],
      uUV: o.uv || [0, 0, 1, 1],
      uFlip: o.flip ? 1 : 0,
      uTex: t.tex,
      uTint: o.tint || [1, 1, 1, 1],
      uFog: o.fog || [0, 0, 0, 0],
      uT: this.t,
      uSway: o.sway || 0,
      uBias: o.blur || 0,
      uAlpha: o.alpha === undefined ? 1 : o.alpha,
      uBase: o.base || 0,
      uEdge: o.flank ? -1 : o.edge || 0,
      uSeed: o.seed || 0,
      uGlow: o.glow || 0,
    });
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  mist(x, y, w, h, p, col, scale = 0.002) {
    const gl = this.gl;
    this.P.mist.use({
      uRect: [x, y, w, h],
      uCamP: this.camP(p),
      uRes: [this.halfW, this.halfH],
      uCol: col,
      uT: this.t,
      uScale: scale,
    });
    gl.bindVertexArray(this.empty);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  tris(b, env, flipY = -9999, P = this.P.batch) {
    if (!b.n) return;
    const gl = this.gl;
    gl.bindVertexArray(this.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vbo);
    // A subarray is a view. Give WebGL only the live vertices in one call
    // instead of first allocating the batch's worst-case capacity per draw.
    gl.bufferData(gl.ARRAY_BUFFER, b.d.subarray(0, b.n * STRIDE), gl.STREAM_DRAW);
    P.use({
      uCam: [this.cam.x, this.cam.y, this.cam.zoom, this.cam.roll],
      uRes: [this.halfW, this.halfH],
      uT: this.t,
      uFlipY: flipY,
      uSun: env.sun,
      uKeyC: env.key,
      uSkyC: env.sky,
      uGndC: env.gnd,
      uRimC: env.rim,
      uPaint: [this.detail.rim, this.detail.lod],
      uInk: env.ink || 0,
      uLose: this.lose || [0, 0],
      ...(P === this.P.over
        ? {
            uBristles: this.tex.blade_ink?.tex || this.cast('empty'),
            uGuard: b.guard,
          }
        : this.sheets(b)),
    });
    const swapStrike = b.stamped && this.seats.uStrike < 0 && this.tex['close/strikes'];
    const swapRelic = b.relics && this.seats.uRelic < 0 && this.tex['close/relics'];
    if (P === this.P.batch && (swapStrike || swapRelic)) {
      // All sixteen casts can be present in the practice room. Let the
      // extra atlas borrow slot zero only across its own triangle runs.
      let start = 0,
        active = null;
      for (let i = 0; i < b.n; i += 3) {
        const mat = b.d[(i + 2) * STRIDE + 10];
        const next = (mat === M.RELIC && swapRelic) || ((mat === M.STRIKE || mat === M.RETURN) && swapStrike) || null;
        if (next === active) continue;
        if (i > start) gl.drawArrays(gl.TRIANGLES, start, i - start);
        active = next;
        start = i;
        P.set({
          uA0: active ? active.tex : this.seats.uA0,
          uStrike: active && active === swapStrike ? 0 : this.seats.uStrike,
          uRelic: active && active === swapRelic ? 0 : this.seats.uRelic,
        });
      }
      if (b.n > start) gl.drawArrays(gl.TRIANGLES, start, b.n - start);
    } else gl.drawArrays(gl.TRIANGLES, 0, b.n);
  }

  // f: { cam, t, env, scene(r) paints background, near(r) paints things right behind the actors, fore(r) in front, fx{} }
  frame(f) {
    if (!this.bg) this.makeTargets();
    const gl = this.gl;
    this.cam = f.cam;
    this.t = f.t;
    // SH.post reads scene alpha as ink coverage during a paper transition.
    this.inkPass = f.fx.ink > 0.001 || f.fx.paper > 0.001;
    const e = f.env,
      V = { uCam: [f.cam.x, f.cam.y, f.cam.zoom, f.cam.roll], uRes: [this.halfW, this.halfH] };
    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.to(this.bg);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    f.scene(this);
    this.to(this.ms || this.sc);
    gl.disable(gl.BLEND);
    this.full(this.P.blit, { uTex: this.bg.tex, uMul: 1 });
    if (e.water !== undefined && e.water > -9000) {
      this.full(this.P.water, {
        ...V,
        uTex: this.bg.tex,
        uWL: e.water,
        uWake: f.fx.wake || [0, 0, 0],
        uT: this.t,
        uRip: e.ripple,
        uSunX: e.sunX,
        uDeep: e.deep,
        uKey: [...e.key.slice(0, 3), e.glint],
      });
    }
    gl.enable(gl.BLEND);
    if (e.water !== undefined && e.water > -9000) {
      this.tris(this.back, e, e.water);
      this.tris(this.mirror, e, e.water);
    }
    f.near && f.near(this);
    this.tris(this.back, e);
    this.tris(this.main, e);
    f.fore && f.fore(this);
    if (this.ms) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms.fbo);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.sc.fbo);
      gl.blitFramebuffer(0, 0, this.W, this.H, 0, 0, this.W, this.H, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    gl.disable(gl.BLEND);
    let src = this.sc;
    this.bl.forEach((t, i) => {
      this.to(t);
      this.full(this.P.down, { uTex: src.tex, uPx: [1 / src.w, 1 / src.h], uThr: i ? 0 : f.fx.thr || 0.85 });
      src = t;
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
    for (let i = this.bl.length - 1; i > 0; i--) {
      this.to(this.bl[i - 1]);
      this.full(this.P.up, { uTex: this.bl[i].tex, uPx: [1 / this.bl[i].w, 1 / this.bl[i].h], uMul: 0.85 });
    }
    gl.disable(gl.BLEND);
    this.to(null);
    const x = f.fx,
      H = x.hull || [];
    const planes = new Float32Array(30);
    const n = Math.min(H.length, 10);
    for (let i = 0; i < n; i++) {
      const a = H[i],
        b = H[(i + 1) % H.length],
        dx = b[0] - a[0],
        dy = b[1] - a[1],
        l = Math.hypot(dx, dy) || 1;
      planes[i * 3] = -dy / l;
      planes[i * 3 + 1] = dx / l;
      planes[i * 3 + 2] = (-dy / l) * a[0] + (dx / l) * a[1];
    }
    this.full(this.P.post, {
      ...V,
      uTex: this.sc.tex,
      uBloom: this.bl[0].tex,
      uFinish: [this.detail.bloom, this.detail.grain],
      uT: this.t,
      uInk: x.ink || 0,
      uPaper: x.paper || 0,
      uWaterline: e.water ?? -9999,
      uFlash: x.flash || 0,
      uFlashC: x.flashC || [1, 1, 1],
      uAb: x.ab || 0,
      uAsp: this.asp,
      uSat: x.sat === undefined ? 1 : x.sat,
      uExp: (e.exp || 1) * (x.exp || 1),
      uVig: x.vig === undefined ? 0.55 : x.vig,
      uHurt: clamp(x.hurt || 0),
      uFade: x.fade || 0,
      uDark: x.dark || 0,
      uLift: e.lift || [0, 0, 0],
      uGain: e.gain || [1, 1, 1],
      uFocus: x.focus || [0.5, 0.45],
      uHull: planes,
      uHullN: n,
      uHullA: x.hullA || 0,
    });
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    this.tris(this.over, e, -9999, this.P.over);
  }

  clear() {
    this.back.reset();
    this.main.reset();
    this.mirror.reset();
    this.over.reset();
  }
}
