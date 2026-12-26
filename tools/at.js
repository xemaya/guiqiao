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
  memory.set('guiqiao.v1', JSON.stringify({ id, x: +(x || 0), y: 0, reach: id, stat: {} }));
  memory.set('guiqiao.book', JSON.stringify({ runs: 0, seen: { learn: 1 }, slips: {} }));
}
await import('../src/main.js');
