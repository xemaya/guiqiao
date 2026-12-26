// node tools/live.mjs [port] [folder for frames]  -> opens tools/live/live.html with page.js built on request; POST /__frame?i=12 keeps a frame
import * as esbuild from 'esbuild';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  port = +process.argv[2] || 5242,
  frames = process.argv[3] || path.join(root, '.shots/live');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.m4a': 'audio/mp4', '.mp3': 'audio/mpeg' };
await mkdir(frames, { recursive: true });
createServer(async (q, s) => {
  const u = new URL(q.url, 'http://x');
  try {
    if (q.method === 'POST' && u.pathname === '/__frame') {
      const c = [];
      for await (const d of q) c.push(d);
      const n = (u.searchParams.get('i') || '0').replace(/[^\w-]/g, '');
      await writeFile(path.join(frames, n.padStart(5, '0') + '.jpg'), Buffer.concat(c));
      return s.end('ok');
    }
    if (u.pathname === '/live.js') {
      const r = await esbuild.build({ entryPoints: [path.join(root, 'tools/live/page.js')], bundle: true, format: 'esm', target: 'es2022', loader: { '.json': 'json', '.css': 'text' }, write: false, sourcemap: 'inline', logLevel: 'silent' });
      s.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' });
      return s.end(r.outputFiles[0].text);
    }
    const f = path.join(root, path.normalize(u.pathname === '/' ? '/tools/live/live.html' : decodeURIComponent(u.pathname)));
    if (!f.startsWith(root)) throw 0;
    const d = await readFile(f);
    s.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
    s.end(d);
  } catch (e) {
    if (!s.headersSent) s.writeHead(e?.errors ? 500 : 404);
    s.end(String(e?.message || e));
    if (e?.errors) console.log(e.message);
  }
}).listen(port, '127.0.0.1', () => console.log('live on ' + port));
