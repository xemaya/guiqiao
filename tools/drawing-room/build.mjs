// node tools/drawing-room/build.mjs [output.html] — a self-contained, offline viewer.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { courtTextures, hollowTextures } from '../../src/drawings/grove.js';
const dir = fileURLToPath(new URL('.', import.meta.url));
const file = resolve(process.argv[2] || '.shots/drawing-room.html');
const assets = {};
for (const key of [
  ...courtTextures,
  ...hollowTextures,
  'cast_people',
  'cast_valley',
  'ground_bone',
  'ground_wood',
  'far_ribs',
  'far_winter',
  'far_grove',
]) {
  const bytes = await readFile(resolve(dir, '../../assets/art/' + key + '.webp'));
  assets[key] = 'data:image/webp;base64,' + bytes.toString('base64');
}
const app = await build({
  entryPoints: [resolve(dir, 'view.js')],
  bundle: true,
  target: 'es2022',
  write: false,
  format: 'iife',
  minify: true,
});
const html = await readFile(resolve(dir, 'room.html'), 'utf8');
await mkdir(dirname(file), { recursive: true });
await writeFile(
  file,
  html.replace('/* app */', () => 'const assets=' + JSON.stringify(assets) + ';' + app.outputFiles[0].text),
);
console.log(file);
