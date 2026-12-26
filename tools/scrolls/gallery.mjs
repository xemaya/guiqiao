// Offline review. Embed just the original game captures and the licensed title font.
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
const repo = fileURLToPath(new URL('../../', import.meta.url)),
  dir = resolve(repo, 'docs/后章美术');
const data = async (file, type) => 'data:' + type + ';base64,' + (await readFile(file, 'base64'));
const pictures = {};
for (const name of (await readdir(resolve(dir, '实景'))).sort()) {
  if (name.endsWith('.jpg')) pictures[name.slice(0, -4)] = await data(resolve(dir, '实景', name), 'image/jpeg');
}
const font = await data(resolve(repo, 'assets/font/mashan.woff2'), 'font/woff2');
const html = (await readFile(resolve(dir, '实机画册.html'), 'utf8'))
  .replace('../../assets/font/mashan.woff2', font)
  .replace(/\/\* 单文件图片 \*\/\s*null/, () => JSON.stringify(pictures));
if (!html.includes('data:image/jpeg') || !html.includes('data:font/woff2')) throw Error('图片或字体未内嵌');
await mkdir(resolve(repo, '.shots'), { recursive: true });
const out = resolve(repo, '.shots/late-art.html');
await writeFile(out, html);
console.log(Object.keys(pictures).length + ' 幅实景', out);
