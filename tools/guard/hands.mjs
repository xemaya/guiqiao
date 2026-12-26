// Use this scanner’s bot.js even when measuring a different checkout. Give all hands the same key interface and clock.
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

export const ROOT = fileURLToPath(new URL('../../', import.meta.url));

export async function practice(root = ROOT) {
  const { boot, RING } = await import(pathToFileURL(path.join(root, 'tools/headless.mjs'))),
    base = await boot({ also: RING }),
    botScript = new vm.Script(await readFile(new URL('../bot.js', import.meta.url), 'utf8'), { filename: 'bot.js' });
  return {
    cast: ring.cast().filter((c) => c.sort !== 'foe'),
    async enter(key, seed) {
      // A new game per bout. In particular, Hui's name and the previous player's buttons are not carried over.
      for (const k of Object.keys(base.store)) delete base.store[k];
      base.reseed();
      base.seedWorld(seed);
      const g = (globalThis.__g = new base.g.constructor(base.g.canvas, base.g.r.detail));
      botScript.runInThisContext();
      while (g.mode === 'boot') await new Promise((resolve) => setImmediate(resolve));
      await g.paintings();
      base.seedWorld(seed);
      const { boss } = ring.enter(g, { who: [[key, 1]], dist: 560, tries: 0, phase: 1 });
      if (g.god || g.tries || !boss || boss.hp !== boss.maxHp || g.player.hp !== g.player.maxHp)
        throw Error(key + ' 入场条件不符');
      return { g, b: boss, bot: globalThis.bot };
    },
  };
}
