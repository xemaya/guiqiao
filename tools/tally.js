// Pasted after auto.js: runs a dream with the auto player and says where the boss's life went and how he spent his time.
window.tally = (id, o) => {
  const D = {},
    ST = {},
    MV = {},
    g = __g,
    U = g.update;
  let boss = null,
    hu = {};
  const P = g.player,
    H = Object.getPrototypeOf(P).hurt;
  P.hurt = function (d, a, s, r) {
    const q = H.call(this, d, a, s, r),
      k = String(q) + (g.bossFoe ? ':B' : ':F');
    hu[k] = (hu[k] || 0) + 1;
    return q;
  };
  g.update = function (d) {
    const b = this.bossFoe;
    if (b && b !== boss) {
      boss = b;
      const h = b.hurtBy;
      b.hurtBy = function (v) {
        const w = (new Error().stack.split('\n')[2] || '').trim().split(' ')[1];
        D[w] = [(D[w] || [0, 0])[0] + 1, Math.round((D[w] || [0, 0])[1] + v)];
        return h.call(this, v);
      };
    }
    if (b && !b.over) {
      ST[b.st + b.phase] = Math.round(((ST[b.st + b.phase] || 0) + d) * 100) / 100;
      if (b.st === 'fight' && b.last1 !== b.__l) {
        b.__l = b.last1;
        MV[b.last1] = (MV[b.last1] || 0) + 1;
      }
    }
    return U.call(this, d);
  };
  const r = auto(id, o);
  delete g.update;
  delete P.hurt;
  return JSON.stringify({ log: r.log, hits: r.hits, lost: r.lost, foils: r.foils, threads: r.threads, D, ST, MV, hu });
};
