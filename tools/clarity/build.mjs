// Self-contained local comparison. Production cast and runtime levels stay untouched.
import { build } from 'esbuild';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { artKeys } from '../../src/dreams/haoliang/layout.js';
import { courtTextures } from '../../src/drawings/grove.js';
const root = fileURLToPath(new URL('../../', import.meta.url)),
  dir = resolve(root, 'tools/clarity');
const resources = {};
const include = async (name, path, type = 'image/webp') =>
  (resources[name] = 'data:' + type + ';base64,' + (await readFile(path, 'base64')));
for (const name of new Set([
  ...artKeys,
  ...courtTextures,
  'cast_hero',
  'far_jade',
  'jade_arch',
  'jade_cluster',
  'ground_bone',
  'ground_jade',
])) {
  const key = 'art/' + name + '.webp';
  await include(key, resolve(root, 'assets', key));
}
await include('font/haoliang.woff2', resolve(root, 'assets/font/haoliang.woff2'), 'font/woff2');
for (const key of ['sample1', 'sample2']) await include(key, resolve(dir, 'plates', key + '.webp'));
const app = await build({
  entryPoints: [resolve(dir, 'review.js')],
  bundle: true,
  format: 'iife',
  write: false,
  minify: true,
  target: 'es2022',
  plugins: [
    {
      name: 'proof-only',
      setup(b) {
        b.onLoad({ filter: /src\/cast\.json$/ }, async (args) => {
          const cast = JSON.parse(await readFile(args.path, 'utf8'));
          const samples = JSON.parse(await readFile(resolve(dir, 'plates/sample.json'), 'utf8'));
          return { contents: JSON.stringify({ ...cast, ...samples }), loader: 'json' };
        });
      },
    },
  ],
});
const html = await readFile(resolve(dir, 'review.html'), 'utf8');
await mkdir(resolve(root, '.shots'), { recursive: true });
await writeFile(
  resolve(root, '.shots/clarity.html'),
  html.replace('/* proof */', () => 'const resources=' + JSON.stringify(resources) + ';' + app.outputFiles[0].text),
);
