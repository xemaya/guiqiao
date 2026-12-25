// Run from anywhere with node tools/haoliang/build.mjs. The viewer has no network dependency.
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { artKeys } from '../../src/dreams/haoliang/layout.js';

const root = new URL('../../', import.meta.url);
const assets = {};
for (const key of [...artKeys.map((n) => 'art/' + n + '.webp'), 'font/haoliang.woff2']) {
  const file = await readFile(new URL('assets/' + key, root));
  const type = key.endsWith('.woff2') ? 'font/woff2' : 'image/webp';
  assets[key] = 'data:' + type + ';base64,' + file.toString('base64');
}
const bundle = await build({
  entryPoints: [fileURLToPath(new URL('./view.js', import.meta.url))], bundle: true, format: 'iife',
  write: false, target: 'es2022', minify: true, legalComments: 'none',
});
const template = await readFile(new URL('./page.html', import.meta.url), 'utf8');
const out = new URL('.shots/haoliang.html', root);
await mkdir(new URL('./', out), { recursive: true });
await writeFile(out, template
  .replace('/*ART*/', () => JSON.stringify(assets))
  .replace('/*CODE*/', () => bundle.outputFiles[0].text.replaceAll('</script>', '<\\/script>')));
console.log(fileURLToPath(out));
