// Keep only the characters the game really says.  node tools/font.mjs   (needs: npm i --no-save subset-font)
import { readFile, writeFile, readdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  load = createRequire(path.join(process.env.SUBSET_FONT || root, 'x.js')),
  subset = load('subset-font');
let text = await readFile(path.join(root, 'index.html'), 'utf8');
for (const f of await readdir(path.join(root, 'src'), { recursive: true }))
  if (/\.js(on)?$/.test(f)) text += await readFile(path.join(root, 'src', f), 'utf8');
const chars = [...new Set(text)].filter((c) => c >= ' ').join(''),
  out = await subset(await readFile(path.join(root, 'assets/font/mashan.ttf')), chars, { targetFormat: 'woff2' });
await writeFile(path.join(root, 'assets/font/mashan.woff2'), out);
console.log([...chars].length + ' 字, ' + (out.length / 1024).toFixed(0) + ' KB');
