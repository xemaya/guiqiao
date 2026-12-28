// The game from any place on, to look at something without playing all the way there: http://localhost:5240/at?four@15700 , then 续梦.
// Her own save is neither read nor written.
// /at?ze@rain returns to the pool with the mast already down.
// /at?learn alone is a game nobody has played yet: 入梦 begins with the opening.
const memory = new Map();
Object.defineProperty(window, 'localStorage', {
  value: {
    getItem: (k) => memory.get(k) ?? null,
    setItem: (k, v) => memory.set(k, String(v)),
    removeItem: (k) => memory.delete(k),
  },
});
const [, id = 'four', x] = /^\?(\w+)(?:@(-?\d+))?/.exec(location.search) || [];
const rain = location.search.split('&')[0] === '?ze@rain';
if (id !== 'learn' || x) {
  // A chapter preview starts with the seals and techniques the road there provides.
  const { ORDER, placeOf } = await import('../src/dreams/index.js');
  const index = placeOf(id);
  const level = ORDER[index]?.level();
  const [sx, sy] = level?.start || [0, 0];
  const start = x === undefined ? { x: sx, y: sy } : { x: Number(x), y: 0 };
  if (rain) start.x = level.end + 1280 - 244;
  const atBridge = id === 'paper' && location.search.split('&')[0] === '?paper@half';
  if (atBridge) start.x = ORDER[index].half.x;
  const told = atBridge ? Object.fromEntries(ORDER[index].half.told.map((k) => ['paper.' + k, -1])) : undefined;
  const previous = ORDER.slice(0, Math.max(0, index));
  const combat = {
    pillars: previous.reduce((bits, d) => (d.pillar ? bits | (1 << (d.pillar - 1)) : bits), 0),
    heavy: previous.some((d) => d.id === 'ding'),
    butterfly: previous.some((d) => d.id === 'kun') || (id === 'kun' && start.x > level.edge),
  };
  memory.set('guiqiao.v1', JSON.stringify({ id, ...start, reach: id, stat: {}, combat, told }));
  memory.set('guiqiao.book', JSON.stringify({ runs: 0, seen: { learn: 1 }, slips: {} }));
}
// Just like the chapter, this switch exists only in the in-memory preview.
if (new URLSearchParams(location.search).get('challenge') === '1') {
  const book = JSON.parse(memory.get('guiqiao.book') || '{}');
  memory.set('guiqiao.book', JSON.stringify({ ...book, challenge: true }));
}
await import('../src/main.js');
if (new URLSearchParams(location.search).get('mute') === '1') window.__g.snd.muted = true;
if (rain) {
  // This branch exists only in /at. Run the actual home beat rather than
  // restoring made-up save flags or replaying the boss after the checkpoint.
  const g = window.__g,
    start = g.flow.start.bind(g.flow);
  g.flow.start = (a) => {
    g.flow.start = start;
    start(a);
    if (a !== 'go' || g.dream.id !== 'ze') return;
    g.level.boss = null;
    g.scn.force = 4;
    g.snd.music('calm');
    g.beat('over');
  };
}
