// Keep the expensive bundle per worker. Everything that a player can carry out
// of the previous fight, including a fractional time scale, belongs to one seed.
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { ALL } from '../src/save.js';
import { RING, boot } from './headless.mjs';

// Match the order statistic in tests/bosses.test.mjs, including even samples.
export function mid(values) {
  return values.length ? [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)] : NaN;
}

export async function boutRoom() {
  const base = await boot({ also: RING });
  const script = async (name) =>
    new vm.Script(await readFile(new URL(name, import.meta.url), 'utf8'), { filename: name });
  const [botScript, duelScript] = await Promise.all([script('bot.js'), script('duel.js')]);
  duelScript.runInThisContext();

  async function fresh(seed) {
    for (const key of Object.keys(base.store)) delete base.store[key];
    base.reseed();
    base.seedWorld(seed);
    const g = (globalThis.__g = new base.g.constructor(base.g.canvas, base.g.r.detail));
    botScript.runInThisContext();
    // No browser loop to poll at 50 ms intervals in this runner.
    while (g.mode === 'boot') await new Promise((ready) => setImmediate(ready));
    await g.paintings();
    return g;
  }

  return async (id, options, named = false) => {
    const { tries = 0, seed, foes, mid } = options;
    const hui = !foes && !mid && id === 'paper';
    // Seven nails are the sole boss progress kept on a class, even across
    // Game instances. Use the normal first encounter to clear the old nails.
    if (!foes && !mid && id === 'qiao' && tries) ring.enter(await fresh(seed), { who: [['qiao', 1]], tries: 0 });
    const g = await fresh(seed);
    if (hui && named) g.save.tell('paper.named', ALL);
    base.reseed();
    const watch = (f, game) => {
      if (f || foes) return;
      const boss = game.bossFoe;
      if (game.tries !== tries || game.god || (hui && boss.named !== named) || (id === 'qiao' && !mid && boss.marks_))
        throw Error(id + ' 试打入场状态不符');
    };
    const result = globalThis.duel(id, { ...options, watch });
    return { ...result, tries, ...(hui && { namedAtStart: named }) };
  };
}
