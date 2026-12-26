// Measures every blow of every foe and boss: when it flashes, in which colour, when it bites and whether the bite is of that colour, how long it takes.
//   node tools/moves.mjs [--json file]     she stands still in front of him and every blow that reaches her is written down, not felt
//   import { measure } from './moves.mjs'   await measure({ foes: { four: ['wu'] }, bosses: { four: ['stab'], 'four@lei': ['dan'] } }) -> rows; nothing said: everybody the code knows
import { writeFile } from 'node:fs/promises';
import { boot, RING } from './headless.mjs';

export async function measure({ foes: HOME, bosses: MOVES } = {}) {
  const G = await boot({ also: RING }),
    { g } = G,
    { ring } = globalThis,
    rows = [];
  g.render = () => {};
  let now = 0,
    log = [];
  const Fx = Object.getPrototypeOf(g.fx),
    glint = Fx.glint;
  Fx.glint = function (x, y, c, r) {
    log.push({ t: now, k: 'glint', red: c[1] < 0.5 });
    return glint.call(this, x, y, c, r);
  };
  function listen(p) {
    p.hurt = function (d, dir, src, red) {
      log.push({ t: now, k: 'bite', red: !!red, d, by: (src && (src.kind || src.name)) || '?' });
      return null;
    };
  }
  const step = () => {
    const n = g.haz.length;
    g.update(1 / 60);
    now += 1 / 60;
    if (g.haz.length > n) log.push({ t: now, k: 'throw' }); // something has left his hand
  };
  const tell = (id, who, move, from, to, mark = null) => {
    const L = log.filter((e) => e.t >= from - 0.001),
      lights = L.filter((e) => e.k === 'glint'),
      bites = L.filter((e) => e.k === 'bite').filter((e, i, a) => !i || e.t - a[i - 1].t > 0.09);
    rows.push({
      id,
      who,
      move,
      mark,
      thrown: L.filter((e) => e.k === 'throw').map((e) => +(e.t - from).toFixed(2)),
      flash: lights.map((e) => ({ t: +(e.t - from).toFixed(2), red: e.red })),
      time: +(to - from).toFixed(2),
      lights: lights.map((e) => `${(e.t - from).toFixed(2)}${e.red ? '红' : '白'}`),
      bites: bites.map((e) => {
        const q = lights.filter((l) => l.t <= e.t).at(-1);
        return {
          t: +(e.t - from).toFixed(2),
          red: e.red,
          d: Math.round(e.d),
          lead: q ? +(e.t - q.t).toFixed(2) : null,
          same: q ? q.red === e.red : null,
        };
      }),
    });
  };

  // told to do one thing (try/ring.js). From how far away: the first distance at which it reaches her
  for (const c of ring.cast().filter((q) => q.sort === 'foe' && (!HOME || Object.values(HOME).flat().includes(q.key))))
    for (const { id: m } of c.moves) {
      let best = null;
      for (const dist of [150, 280, 520, 90, 400]) {
        globalThis.__seed(5);
        const { back } = ring.enter(g, { who: [[c.key, 1]], dist, move: { [c.key]: m } }),
          p = g.player,
          X = p.x,
          { e } = back[0];
        listen(p);
        let from = null,
          to = null,
          mark = null; // the floor says where before it comes (pool.js, hazards.js)
        const do0 = e.do;
        e.do = function (...a) {
          if (from === null) {
            from = now;
            log = [];
          } else if (to === null) to = now;
          return do0.apply(this, a);
        };
        for (let i = 0; i < 60 * 9 && to === null && !e.gone; i++) {
          // 斫 waits for a seam: she has to leave him one
          if (m === 'snip' && !p.seams.length)
            p.seams.push({ a: [X - 90, p.cy], b: [X + 60, p.cy], t: 0, hits: new Set() });
          p.x = X;
          step();
          if (from !== null && to === null && mark === null && g.haz.some((h) => h.wait > 0))
            mark = +(now - from).toFixed(2);
        }
        delete p.hurt;
        if (from === null) continue;
        tell(c.dream ? c.dream.id : '-', c.key, m, from, to || now, mark);
        const r = rows.pop();
        if (!best || (!best.bites.length && r.bites.length)) best = r;
        if (r.bites.length) break;
      }
      if (best) rows.push(best);
      else console.log('没出招', c.key, m);
    }

  const BIG = ring.cast().filter((q) => q.sort !== 'foe'),
    todo = MOVES
      ? Object.entries(MOVES).map(([k, L]) => [BIG.find((q) => q.key === k.split('@').at(-1)), L])
      : BIG.map((q) => [q, q.moves.map((v) => v.id)]);
  for (const [c, L] of todo)
    for (const m of L) {
      globalThis.__seed(5);
      const { boss: b } = ring.enter(g, { who: [[c.key, 1]], phase: 1, move: { [c.key]: m } }),
        p = g.player,
        X = (b.mid || (b.lock[0] + b.lock[1]) / 2) - 150;
      if (g.lesson) g.lesson.hold = () => false;
      b.since = 1e9;
      b.left = b.G.n;
      b.toldFaces = 1;
      listen(p);
      p.reset(X, 0);
      let from = null,
        end = 0,
        mark = null;
      const m0 = b[m];
      b[m] = function* (...a) {
        if (from === null) {
          from = now;
          log = [];
        }
        yield* m0.apply(this, a);
        if (!end) end = now;
      };
      b.next(0.05);
      const x = m in NEAR ? X + NEAR[m] : X;
      if (m in CLOSE) b.x = X + CLOSE[m];
      for (let i = 0; i < 60 * 12 && !end; i++) {
        p.x = x;
        step();
        // the first moment the ground or the air shows where it will be
        if (
          from !== null &&
          mark === null &&
          ['mark', 'floor', 'drop', 'aim', 'level_', 'rains', 'fan'].some((k) => b[k] && b[k].length !== 0)
        )
          mark = +(now - from).toFixed(2);
      }
      for (let i = 0; i < 30; i++) step();
      if (from === null) console.log('没出招', c.key, m, b.st);
      else tell(c.dream.id, b.name, m, from, end || now, mark);
      delete p.hurt;
    }

  return rows;
}

// how far from the middle she stands, and he from her, for the blows that would pass her by
const NEAR = { faces: 150 },
  CLOSE = { heng: 190, lun: 210, fu: 190 };

if (process.argv[1] && process.argv[1].endsWith('moves.mjs')) {
  const rows = await measure();
  for (const r of rows)
    console.log(
      r.id.padEnd(5),
      r.who.padEnd(9),
      r.move.padEnd(14),
      `${r.time}s`.padEnd(7),
      '闪',
      r.lights.join(' ') || '-',
      '| 中',
      r.bites
        .map((b) => `${b.t}${b.red ? '红' : '白'}${b.d}(${b.lead ?? '-'}${b.same === false ? '≠' : ''})`)
        .join(' ') || '-',
    );
  const i = process.argv.indexOf('--json');
  if (i > 0) await writeFile(process.argv[i + 1], JSON.stringify(rows, null, 1));
  process.exit(0);
}
