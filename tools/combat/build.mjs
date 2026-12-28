// Offline combat review. Uses the shipped player, enemy actors, HUD and renderer.
// Only art for the practice site travels with it. Only action cues. No music, videos or existing saves.
import { build } from 'esbuild';
import { butterflyClips } from '../../src/combat/sound.js';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const base = new URL('../../', import.meta.url);
const showcase = process.argv.includes('--butterfly');
const resources = [
  'cast_hero',
  'blade_ink',
  'break_ink',
  'cast_foes',
  'cast_ding',
  'cast_carve',
  'cast_valley',
  'close/omens',
  'close/strikes',
  'close/relics',
  'close/wards',
  'close/duel',
  'close/seals',
  'close/wards_ui',
  'far_mulberry',
  'far_jade',
  'far_ribs',
  'mid_ribs',
  'far_void',
  'arch',
  'knives',
  'ground_bone',
  'ground_jade',
  'far_grove',
  'mid_grove',
  'tree_sang',
  'yao',
  'opening/wing',
];
const files = {};
for (const key of resources)
  files[key] = (await readFile(new URL('assets/art/' + key + '.webp', base))).toString('base64');
// Optional art from the separate prologue branch. A combat-only checkout remains buildable.
const shore = existsSync(new URL('src/dreams/haoliang/scene.js', base));
const extra = {},
  samples = {};
for (const clip of butterflyClips) {
  const s = await readFile(new URL('assets/sfx/' + clip + '.wav', base));
  samples[clip] = 'data:audio/wav;base64,' + s.toString('base64');
}
if (shore) {
  const { artKeys } = await import('../../src/dreams/haoliang/layout.js');
  for (const name of [...artKeys.map((n) => 'art/' + n + '.webp'), 'font/haoliang.woff2']) {
    const kind = name.endsWith('.webp') ? 'image/webp' : 'font/woff2';
    extra[name] = 'data:' + kind + ';base64,' + (await readFile(new URL('assets/' + name, base))).toString('base64');
  }
}
const result = await build({
  define: { HAS_SHORE: String(shore), START_BUTTERFLY: String(showcase) },
  absWorkingDir: fileURLToPath(base),
  entryPoints: ['tools/combat/practice.js'],
  write: false,
  minify: true,
  bundle: true,
  format: 'iife',
  target: 'es2022',
  legalComments: 'none',
  plugins: [
    {
      name: 'standalone',
      setup(es) {
        es.onLoad({ filter: /\.css$/ }, async ({ path }) => ({
          loader: 'text',
          contents: (await readFile(path, 'utf8')).replace(
            /url\(assets\/art\/(yao|opening\/wing|close\/duel|close\/seals|close\/wards_ui)\.webp\)/g,
            (_, key) => 'url(data:image/webp;base64,' + files[key] + ')',
          ),
        }));
        es.onLoad({ filter: /src\/sound\.js$/ }, () => ({
          contents: `export const CUES = {};
        export class Sound { muted=false; play(){} clip(){} toggle(){this.muted=!this.muted} music(){} duck(){} unlock(){} update(){} }`,
        }));
      },
    },
  ],
});
const css = await readFile(new URL('./practice.css', import.meta.url), 'utf8');
const js = result.outputFiles[0].text.replaceAll('</script', '<\\/script');
const font = await readFile(new URL('assets/font/mashan.woff2', base));
const licence = await readFile(new URL('assets/font/LICENSE-MaShanZheng.txt', base), 'utf8');
const page = (await readFile(new URL('index.html', base), 'utf8'))
  .replace(/<meta name="claude:search"[^>]*>/, '')
  .replace('间蝶 · 归鞘</title>', '间蝶 · 归鞘　试刃</title>')
  .replace('assets/font/mashan.woff2', 'data:font/woff2;base64,' + font.toString('base64'))
  .replace('</style>', () => css + '</style>')
  .replace(
    '<script type="module" src="game.js"></script>',
    () =>
      '<script type="application/json" id="art">' +
      JSON.stringify({ files, extra, samples }) +
      '</script><script>' +
      js +
      '</script>',
  );
const out = new URL(showcase ? '.shots/butterfly.html' : '.shots/combat.html', base);
await mkdir(new URL('./', out), { recursive: true });
await writeFile(out, page + '\n<!-- ' + licence + ' -->\n');
console.log(fileURLToPath(out));
