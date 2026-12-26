// The game from any place on, to look at something without playing all the way there: http://localhost:5240/at?four@15700 , then 续梦.
// Her own save is neither read nor written.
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
if (id !== 'learn' || x) {
  // A chapter preview starts with the seals and techniques the road there provides.
  const { ORDER, placeOf } = await import('../src/dreams/index.js');
  const index = placeOf(id);
  const level = ORDER[index]?.level();
  const [sx, sy] = level?.start || [0, 0];
  const start = x === undefined ? { x: sx, y: sy } : { x: Number(x), y: 0 };
  const previous = ORDER.slice(0, Math.max(0, index));
  const combat = {
    pillars: previous.reduce((bits, d) => (d.pillar ? bits | (1 << (d.pillar - 1)) : bits), 0),
    heavy: previous.some((d) => d.id === 'ding'),
    butterfly: previous.some((d) => d.id === 'kun') || (id === 'kun' && start.x > level.edge),
  };
  memory.set('guiqiao.v1', JSON.stringify({ id, ...start, reach: id, stat: {}, combat }));
  memory.set('guiqiao.book', JSON.stringify({ runs: 0, seen: { learn: 1 }, slips: {} }));
}
await import('../src/main.js');
