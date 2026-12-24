// Pasted after bot.js: plays a stretch of the game with nothing coming out of the speakers and keeps what would have been heard.
//   await hear('a', { id: 'ding', boss: true, sec: 8, does: { 1: 'dash', 1.2: 'dash', 1.4: 'dash', 1.6: 'sheath' } })
// writes .shots/a.jpg: not a picture but raw sound, 16 bit, stereo, 48 kHz (ffmpeg -f s16le -ar 48000 -ac 2 -i a.jpg a.wav)
// only: 'music' leaves the effects out, 'sfx' leaves the music out. Comes back with what was called when, and how hard the limiter pressed.
window.hear = async (name, { id = 'four', boss = false, sec = 8, does = {}, only = '', seed = 7, hot = true } = {}) => {
  const g = bot.g,
    SR = 48000,
    real = [g.snd, Math.random];
  let z = seed;
  Math.random = () => {
    z = (z + 0x6d2b79f5) | 0;
    let t = Math.imul(z ^ (z >>> 15), 1 | z);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const c = new OfflineAudioContext(2, SR * sec, SR),
    s = new real[0].constructor();
  s.wire(c);
  // stopped between two frames it is not "running", yet everything has to sound as it does live
  let asked = false;
  Object.defineProperty(s, 'offline', { get: () => (asked = !asked) });
  const wasDoing = [];
  let frame = 0;
  const play = s.play;
  s.play = function (n, x) {
    wasDoing.push([+(frame / 60).toFixed(3), n, typeof x === 'object' ? '' : x]);
    asked = false;
    play.call(this, n, x);
  };
  if (boss) bot.boss(id);
  else {
    bot.play(null, id);
    g.advance(0.5);
  }
  const cue = real[0].want,
    src = g.dream.cues && g.dream.cues[cue] ? g.dream.cues[cue].src : cue;
  s.buf[src] = await c.decodeAudioData(await (await fetch(`/assets/music/${src}.mp3`)).arrayBuffer());
  g.snd = s;
  s.music(cue);
  if (hot) s.heat = 1;
  if (only === 'music') {
    s.fx.gain.value = 0;
    s.rev.disconnect();
  }
  if (only === 'sfx') s.cue.g.disconnect();
  g.god = true;
  g.held = true;
  const squeeze = [],
    N = Math.floor(sec * 60) - 1,
    todo = Object.entries(does).map(([t, k]) => [Math.round(t * 60), k]);
  for (let f = 1; f < N; f++)
    c.suspend(f / 60).then(() => {
      frame = f;
      for (const [t, k] of todo) if (t === f) typeof k === 'function' ? k(g) : g.player.press(k);
      if (hot) s.heat = 1;
      g.player.wings = g.player.maxWings || g.player.wings;
      try {
        g.update(1 / 60);
      } catch (e) {
        wasDoing.push(['error', e.message]);
      }
      squeeze.push(+s.lim.reduction.toFixed(1));
      c.resume();
    });
  const r = await c.startRendering();
  [g.snd, Math.random] = real;
  const [L, R] = [0, 1].map((k) => r.getChannelData(k)),
    d = new Int16Array(L.length * 2);
  let peak = 0;
  for (let i = 0; i < L.length; i++) {
    peak = Math.max(peak, Math.abs(L[i]), Math.abs(R[i]));
    d[2 * i] = Math.max(-1, Math.min(1, L[i])) * 32767;
    d[2 * i + 1] = Math.max(-1, Math.min(1, R[i])) * 32767;
  }
  const body = await new Promise((k) => {
    const f = new FileReader();
    f.onload = () => k(f.result);
    f.readAsDataURL(new Blob([d.buffer]));
  });
  await fetch('/__shot?name=' + name, { method: 'POST', body });
  return { cue, src, peak: +peak.toFixed(2), squeeze, log: wasDoing };
};
