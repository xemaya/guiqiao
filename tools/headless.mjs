// Runs the whole game in node: no window, no sound, no graphics card. Everything the game would have sent to them is hashed instead,
// so two builds can be compared number by number. Used by tools/compare.mjs and tests/play.test.mjs.
import * as esbuild from 'esbuild';
import { detailOptions } from './detail-art.mjs';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

// ---- a running hash (FNV-1a over 32-bit words)
class Hash {
  constructor() {
    this.h = 0x811c9dc5;
    this.f = new Float32Array(1);
    this.u = new Uint32Array(this.f.buffer);
  }

  word(w) {
    this.h = Math.imul(this.h ^ (w | 0), 0x01000193) >>> 0;
  }

  num(v) {
    this.f[0] = v;
    this.word(this.u[0]);
  }

  str(s) {
    for (let i = 0; i < s.length; i++) this.word(s.charCodeAt(i));
  }

  add(v) {
    if (typeof v === 'number') this.num(v);
    else if (typeof v === 'string') this.str(v);
    else if (v === null || v === undefined || typeof v === 'boolean') this.word(v ? 1 : 0);
    else if (ArrayBuffer.isView(v) || Array.isArray(v)) for (let i = 0; i < v.length; i++) this.num(v[i]);
    else if (v.label) this.str(v.label);
    else this.word(7);
  }
}

// ---- what stands in for the graphics card
function fakeGL(marks) {
  const consts = new Map();
  let ids = 0;
  const thing = (kind) => ({ kind, label: kind, id: ++ids });
  const uniformsOf = (src) =>
    [...src.matchAll(/uniform\s+(\w+)\s+([^;]+);/g)].flatMap(([, type, names]) =>
      names.split(',').map((n) => {
        const [, name, size] = /(\w+)\s*(?:\[(\d+)\])?/.exec(n.trim());
        return { type, name: size ? name + '[0]' : name, size: +(size || 1) };
      }),
    );
  const TYPES = {
    float: 'FLOAT',
    vec2: 'FLOAT_VEC2',
    vec3: 'FLOAT_VEC3',
    vec4: 'FLOAT_VEC4',
    int: 'INT',
    bool: 'BOOL',
    sampler2D: 'SAMPLER_2D',
  };
  let bound = null;
  const num = (k) => {
    if (!consts.has(k)) consts.set(k, consts.size + 1);
    return consts.get(k);
  };
  const special = {
    getExtension: () => null,
    createShader: (t) => ({ ...thing('shader'), t }),
    shaderSource: (s, src) => {
      s.src = src;
      marks.画面.str(src);
    },
    getShaderParameter: () => true,
    createProgram: () => ({ ...thing('program'), src: '' }),
    attachShader: (p, s) => {
      p.src += s.src;
      p.label = 'program' + p.id;
    },
    getProgramParameter: (p, k) =>
      k === num('ACTIVE_UNIFORMS')
        ? (p.list = [...new Map(uniformsOf(p.src).map((u) => [u.name, u])).values()]).length
        : true,
    getActiveUniform: (p, i) => ({ name: p.list[i].name, size: p.list[i].size, type: num(TYPES[p.list[i].type]) }),
    getUniformLocation: (p, name) => ({ label: name }),
    getParameter: (p) => (p === num('MAX_TEXTURE_SIZE') || p === num('MAX_RENDERBUFFER_SIZE') ? 8192 : 4),
    createTexture: () => thing('texture'),
    createFramebuffer: () => thing('framebuffer'),
    createRenderbuffer: () => thing('renderbuffer'),
    createVertexArray: () => thing('array'),
    createBuffer: () => thing('buffer'),
    bindTexture: (_, t) => {
      bound = t;
      marks.画面.add(t);
    },
    texImage2D: (...a) => {
      const img = a[a.length - 1];
      if (bound && img && img.name) bound.label = img.name;
    },
    bufferSubData: (_, __, data, from, n) => {
      const m = marks.画面;
      for (let i = from; i < from + n; i++) m.num(data[i]);
    },
  };
  return new Proxy(
    {},
    {
      get(o, k) {
        if (k in o) return o[k];
        if (typeof k !== 'string') return undefined;
        if (k === 'aniso') return null;
        if (special[k]) return special[k];
        if (/^[A-Z]/.test(k)) return num(k);
        return (o[k] = (...a) => {
          marks.画面.str(k);
          for (const v of a) marks.画面.add(v);
        });
      },
    },
  );
}

// ---- what stands in for the page
function fakePage(marks, gl) {
  const ctx2d = (cv) =>
    new Proxy(
      { canvas: cv, font: '10px x' },
      {
        get(o, k) {
          if (k in o) return o[k];
          if (k === 'measureText')
            return (s) => {
              const px = +(/(\d+(?:\.\d+)?)px/.exec(o.font) || [0, 10])[1];
              return {
                width: px * [...s].length,
                actualBoundingBoxAscent: px * 0.8,
                actualBoundingBoxDescent: px * 0.2,
              };
            };
          if (k === 'getImageData') return (x, y, w, h) => ({ data: new Uint8ClampedArray(w * h * 4) });
          if (k === 'createLinearGradient' || k === 'createRadialGradient') return () => ({ addColorStop() {} });
          return (...a) => {
            marks.界面.str(String(k));
            for (const v of a) marks.界面.add(v);
          };
        },
        set(o, k, v) {
          o[k] = v;
          return true;
        },
      },
    );
  class Element {
    constructor(tag = 'div') {
      this.tag = tag;
      this.children = [];
      this.kids = new Map();
      this.own = new Set();
      this.html = '';
      this.width = 300;
      this.height = 150;
      const on = this.own;
      this.style = new Proxy(
        { setProperty() {} },
        {
          set: (o, k, v) => {
            o[k] = v;
            return true;
          },
        },
      );
      this.classList = {
        add: (...c) => {
          for (const k of c)
            if (!on.has(k)) {
              on.add(k);
              marks.界面.str('+' + k);
            }
        },
        remove: (...c) => {
          for (const k of c) if (on.delete(k)) marks.界面.str('-' + k);
        },
        toggle: (k, v = !on.has(k)) => {
          this.classList[v ? 'add' : 'remove'](k);
          return v;
        },
        contains: (k) => on.has(k),
      };
    }
    get innerHTML() {
      return this.html;
    }
    set innerHTML(s) {
      this.html = String(s);
      this.kids.clear();
      this.children = [];
      marks.界面.str(this.html);
    }
    get textContent() {
      return this.html;
    }
    set textContent(s) {
      this.html = String(s);
      marks.界面.str(this.html);
    }
    get className() {
      return [...this.own].join(' ');
    }
    set className(s) {
      this.own.clear();
      for (const k of String(s).split(' ')) if (k) this.own.add(k);
      marks.界面.str(String(s));
    }
    get firstChild() {
      return this.querySelector(':first');
    }
    get dataset() {
      return (this.data ??= {});
    }
    get clientWidth() {
      return 1280;
    }
    get clientHeight() {
      return 720;
    }
    get offsetWidth() {
      return 100;
    }
    querySelector(s) {
      if (!this.kids.has(s)) this.kids.set(s, new Element());
      return this.kids.get(s);
    }
    querySelectorAll(s) {
      const tag = /button$/.test(s) ? /<button([^>]*)>/g : /<(u|b|span)\b([^>]*)>/g;
      return [...this.html.matchAll(tag)].map((m) => {
        const e = new Element(tag === s ? 'button' : 'x');
        const d = /data-a="([^"]*)"/.exec(m[0]);
        if (d) e.dataset.a = d[1];
        return e;
      });
    }
    append(...e) {
      this.children.push(...e);
    }
    insertBefore(e) {
      this.children.push(e);
    }
    remove() {}
    animate() {
      return {};
    }
    addEventListener() {}
    setAttribute() {}
    getContext(k) {
      return k === 'webgl2' ? gl : (this.c2 ??= ctx2d(this));
    }
    toDataURL() {
      return '';
    }
    load() {}
    pause() {}
    play() {
      return Promise.resolve();
    }
  }
  const byId = new Map();
  return {
    getElementById: (id) => {
      if (!byId.has(id)) byId.set(id, new Element(id === 'c' ? 'canvas' : 'div'));
      return byId.get(id);
    },
    createElement: (t) => new Element(t),
    addEventListener() {},
    hidden: false,
    head: new Element('head'),
    body: new Element('body'),
    fonts: { load: async () => [], ready: Promise.resolve() },
  };
}

// ---- start the game and hand it over. marks: 动作 how everyone moved, 画面 every number sent to the card, 界面 every word on the page, 声音 every sound asked for, 开机 the shaders and the order the pictures were loaded in
// also: a line of code that goes into the build after the game, for tools that need something the page itself does not show
// boot({ also: RING }): globalThis.ring puts her in front of anybody (try/ring.js), globalThis.__seed begins the dice anew
export const RING =
  "import * as ring from '../tools/try/ring.js'; import { seed } from './util.js'; globalThis.ring = ring; globalThis.__seed = seed;";
export async function boot({ seed = 20261224, store = {}, also = '', hd = process.env.GUIQIAO_CLASSIC !== '1' } = {}) {
  const marks = { 动作: new Hash(), 画面: new Hash(), 界面: new Hash(), 声音: new Hash(), 开机: new Hash() },
    gl = fakeGL(marks);
  let s = seed;
  Math.random = () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const set = (k, v) => Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true });
  set('window', globalThis);
  set('document', fakePage(marks, gl));
  set('innerWidth', 1280);
  set('innerHeight', 720);
  set('devicePixelRatio', 1);
  set('navigator', { getGamepads: () => [] });
  set('addEventListener', () => {});
  set('requestAnimationFrame', () => 0);
  set('location', { hash: '', search: '', href: 'http://localhost/' });
  set('localStorage', {
    getItem: (k) => store[k] ?? null,
    setItem: (k, v) => {
      store[k] = String(v);
    },
    removeItem: (k) => {
      delete store[k];
    },
  });
  set('fetch', async (u) => ({
    ok: true,
    blob: async () => ({ name: path.basename(String(u)) }),
    arrayBuffer: async () => new ArrayBuffer(8),
  }));
  set('createImageBitmap', async (b) => ({ width: 2048, height: 1024, name: b.name, close() {} }));
  const built = await esbuild.build({
    ...detailOptions(hd),
    stdin: {
      resolveDir: path.join(ROOT, 'src'),
      loader: 'js',
      contents: "import './main.js'; import {seed as __s} from './util.js'; globalThis.__seedWorld = __s;" + (also || ''),
    },
    bundle: true,
    format: 'iife',
    target: 'es2022',
    loader: { '.json': 'json', '.css': 'text' },
    write: false,
  });
  vm.runInThisContext(built.outputFiles[0].text, { filename: 'game.js' });
  // Rebooting with a second save or difficulty in the same test process
  // must not redeclare the first controller's script-local constants.
  for (const f of ['bot', 'auto']) {
    const source = await readFile(path.join(ROOT, 'tools', f + '.js'), 'utf8');
    vm.runInThisContext(`{\n${source}\n}`, { filename: f + '.js' });
  }
  await globalThis.bot.ready();
  const g = globalThis.__g,
    play = g.snd.play;
  g.snd.play = function (name, x) {
    marks.声音.str(name);
    marks.声音.add(typeof x === 'number' ? x : 0);
    return play.call(this, name, x);
  };
  const music = g.snd.music;
  g.snd.music = function (name, ...a) {
    marks.声音.str('music ' + name);
    return music.call(this, name, ...a);
  };
  marks.开机.h = marks.画面.h;
  marks.画面.h = 0x811c9dc5; // shaders and the order pictures arrive in are a column of their own
  s = seed;
  return {
    g,
    marks,
    auto: globalThis.auto,
    bot: globalThis.bot,
    store,
    seedWorld: globalThis.__seedWorld,
    reseed: () => {
      s = seed;
    },
  };
}

// let someone watch: every step is hashed, every `every`th step is drawn as well; a mark is kept each five seconds
export function watch({ g, marks }, every = 20) {
  const update = g.update,
    trail = [];
  let n = 0;
  g.update = function (dt) {
    const r = update.call(this, dt),
      p = this.player,
      m = marks.动作,
      b = this.bossFoe;
    for (const v of [
      p.x,
      p.y,
      p.vx,
      p.vy,
      p.hp,
      p.wings,
      p.seams.length,
      this.foes.length,
      this.haz.length,
      this.cam.x,
      this.cam.y,
      this.cam.zoom,
      b ? b.x : 0,
      b ? b.hp : 0,
    ])
      m.num(v);
    m.str(String(p.st));
    m.str(String(b && b.st));
    m.str(this.mode);
    for (const e of this.foes) {
      m.num(e.x);
      m.num(e.y);
      m.num(e.hp || 0);
    }
    if (++n % every === 0) this.render(1 / 60);
    if (n % 300 === 0) trail.push(Object.values(marks).map((q) => q.h));
    return r;
  };
  return {
    stop() {
      delete g.update;
      trail.push(Object.values(marks).map((q) => q.h));
      return trail;
    },
    keys: Object.keys(marks),
  };
}
