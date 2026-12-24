// Renders every effect offline (nothing is played) and reports peak, loudness of the first 150 ms, and length.
(async () => {
  const S = window.__g.snd.constructor,
    names = Object.getOwnPropertyNames(S.prototype)
      .filter((n) => n[0] === '_')
      .map((n) => n.slice(1));
  const out = await Promise.all(
    names.map(async (n) => {
      const c = new OfflineAudioContext(2, 44100 * 3, 44100),
        s = new S();
      s.wire(c);
      s.offline = true;
      try {
        s.play(n, n === 'swing' ? 2 : n === 'land' ? 0.8 : n === 'click' ? 3 : 1);
      } catch (e) {
        return n + ' ERR ' + e.message;
      }
      const d = (await c.startRendering()).getChannelData(0);
      let pk = 0,
        last = 0,
        e = 0,
        N = 6615;
      for (let i = 0; i < d.length; i++) {
        const a = Math.abs(d[i]);
        if (a > pk) pk = a;
        if (a > 0.004) last = i;
      }
      for (let i = 0; i < N; i++) e += d[i] * d[i];
      return `${n} ${pk.toFixed(2)} ${Math.sqrt(e / N).toFixed(3)} ${(last / 44100).toFixed(2)}s`;
    }),
  );
  return out.join(' | ');
})();
