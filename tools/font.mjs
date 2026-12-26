// Keep only the characters the game really says.  node tools/font.mjs
// Needs npm i --no-save subset-font, or, without it, HarfBuzz' hb-subset and Python's fonttools.
// What is in the font afterwards is written down in assets/font/mashan.txt, for tests/font.test.mjs; what the brush font itself has no shape for is printed.
import { readFile, writeFile, readdir, mkdtemp, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  load = createRequire(path.join(process.env.SUBSET_FONT || root, 'x.js'));
let subset;
try {
  subset = load('subset-font');
} catch {
  subset = byHand;
}
let text = await readFile(path.join(root, 'index.html'), 'utf8');
for (const f of await readdir(path.join(root, 'src'), { recursive: true }))
  if (/\.js(on)?$/.test(f)) text += await readFile(path.join(root, 'src', f), 'utf8');
const ttf = await readFile(path.join(root, 'assets/font/mashan.ttf')),
  known = shapes(ttf),
  all = [...new Set(text)].filter((c) => c >= ' ').sort(),
  chars = all.filter((c) => known.has(c.codePointAt(0))),
  out = await subset(ttf, chars.join(''), { targetFormat: 'woff2' });
await writeFile(path.join(root, 'assets/font/mashan.woff2'), out);
await writeFile(path.join(root, 'assets/font/mashan.txt'), chars.join('') + '\n');
console.log(
  `${chars.length} 字, ${(out.length / 1024).toFixed(0)} KB。字体里本来就没有：${all.filter((c) => !chars.includes(c)).join(' ') || '无'}`,
);

// the same with hb-subset; fonttools packs it, and gets its brotli from node
async function byHand(ttf, chars) {
  const dir = await mkdtemp(path.join(tmpdir(), 'font-')),
    at = (n) => path.join(dir, n);
  try {
    await writeFile(at('in.ttf'), ttf);
    await writeFile(at('chars.txt'), chars);
    execFileSync('hb-subset', [`--text-file=${at('chars.txt')}`, `--output-file=${at('out.ttf')}`, at('in.ttf')]);
    await writeFile(
      at('brotli.py'),
      `import subprocess
MODE_GENERIC, MODE_TEXT, MODE_FONT = 0, 1, 2
error = Exception
JS = "const z=require('zlib'),c=z.constants,b=require('fs').readFileSync(0);process.stdout.write(z.brotliCompressSync(b,{params:{[c.BROTLI_PARAM_MODE]:2,[c.BROTLI_PARAM_QUALITY]:11,[c.BROTLI_PARAM_SIZE_HINT]:b.length}}))"
def compress(data, **k):
    return subprocess.run(["node", "-e", JS], input=data, stdout=subprocess.PIPE, check=True).stdout
`,
    );
    execFileSync('python3', ['-c', `from fontTools.ttLib import TTFont\nf = TTFont('out.ttf'); f.flavor = 'woff2'; f.save('out.woff2')`], {
      cwd: dir,
      env: { ...process.env, PYTHONPATH: dir },
    });
    return await readFile(at('out.woff2'));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}

// every character the font has a shape for: the cmap table, formats 4 and 12
function shapes(b) {
  const has = new Set();
  let at = 0;
  for (let i = 0; i < b.readUInt16BE(4); i++)
    if (b.toString('latin1', 12 + i * 16, 16 + i * 16) === 'cmap') at = b.readUInt32BE(20 + i * 16);
  for (let i = 0; i < b.readUInt16BE(at + 2); i++) {
    const t = at + b.readUInt32BE(at + 8 + i * 8),
      f = b.readUInt16BE(t);
    if (f === 12)
      for (let k = 0; k < b.readUInt32BE(t + 12); k++)
        for (let c = b.readUInt32BE(t + 16 + k * 12); c <= b.readUInt32BE(t + 20 + k * 12); c++) has.add(c);
    if (f !== 4) continue;
    const n = b.readUInt16BE(t + 6) / 2;
    for (let k = 0; k < n; k++) {
      const end = b.readUInt16BE(t + 14 + k * 2),
        from = b.readUInt16BE(t + 16 + (n + k) * 2),
        d = b.readUInt16BE(t + 16 + (2 * n + k) * 2),
        o = t + 16 + (3 * n + k) * 2,
        r = b.readUInt16BE(o);
      for (let c = from; c <= end && c < 0xffff; c++) {
        const g = r ? b.readUInt16BE(o + r + (c - from) * 2) : 1;
        if (r ? g : (c + d) & 0xffff) has.add(c);
      }
    }
  }
  return has;
}
