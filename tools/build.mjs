// node tools/build.mjs            -> dist/ (minified, ready to open through any static server)
// node tools/build.mjs --serve [port]  -> rebuilds on request, serves the project, saves POST /__shot?name=x into .shots/
//                                          /try is 试招场 (tools/try), /at?four@15700 the game from that place on (tools/at.js): the same page with another script. Neither is ever built into dist/
// --exhibit builds the Mac launch folder separately under .shots/. The
// guest entrance reuses /at, never the player's personal save or server.
// Ship with the clear profile. --classic keeps the smaller original sheets and render budget.
import * as esbuild from 'esbuild';
import { detailOptions, detailedSheet } from './detail-art.mjs';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, cp, rm } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'),
  at = process.argv.indexOf('--serve');
const hd = !process.argv.includes('--classic');
const replacement = (f) => hd && detailedSheet(path.basename(f, '.webp')) && f.endsWith('.webp');
const opt = {
  ...detailOptions(hd),
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true,
  format: 'esm',
  target: 'es2022',
  loader: { '.json': 'json', '.css': 'text' },
  legalComments: 'none',
};

if (at < 0) {
  await rm(path.join(root, 'dist'), { recursive: true, force: true });
  await mkdir(path.join(root, 'dist'), { recursive: true });
  await esbuild.build({ ...opt, minify: true, outfile: path.join(root, 'dist/game.js') });
  await cp(path.join(root, 'index.html'), path.join(root, 'dist/index.html'));
  for (const d of ['art', 'font', 'music', 'live', 'sfx'])
    await cp(path.join(root, 'assets', d), path.join(root, 'dist/assets', d), {
      recursive: true,
      filter: (f) => !f.endsWith('.ttf') && path.basename(f) !== 'before' && !replacement(f),
    });
  // Mirror Flow.reel: retired drafts stay in the art archive. The lantern
  // performance and contact scenes use live layers, not the old MP4s.
  const { OPENING } = await import('../src/story.js');
  const { BEFORE, REST, ORDER } = await import('../src/dreams/index.js');
  const films = [BEFORE, REST, ...ORDER].filter((d) => d.words.film && !d.words.film.old).map((d) => d.id);
  if (!OPENING.old) films.push('xu');
  if (films.length) await mkdir(path.join(root, 'dist/assets/film'), { recursive: true });
  for (const id of films)
    await cp(path.join(root, 'assets/film', id + '.mp4'), path.join(root, 'dist/assets/film', id + '.mp4'));
  if (hd)
    await cp(path.join(root, 'assets/detail'), path.join(root, 'dist/assets/art'), {
      recursive: true,
      filter: (f) => f.endsWith('detail') || replacement(f),
    });
  console.log(hd ? 'built dist/ (HD)' : 'built dist/');
  if (process.argv.includes('--exhibit')) {
    const folder = path.join(root, '.shots/展会试玩'),
      app = path.join(folder, '游戏');
    // Replace just the generated files. Don't include stale assets or
    // give the guest launcher a second entry pointing at persistent saves.
    await mkdir(app, { recursive: true });
    await rm(path.join(app, 'assets'), { recursive: true, force: true });
    await cp(path.join(root, 'dist/assets'), path.join(app, 'assets'), { recursive: true });
    await esbuild.build({
      ...opt,
      entryPoints: [path.join(root, 'tools/at.js')],
      minify: true,
      outfile: path.join(app, 'at.js'),
    });
    const index = await readFile(path.join(root, 'dist/index.html'), 'utf8');
    await writeFile(path.join(app, 'at.html'), index.replace('src="game.js"', 'src="at.js"'));
    await cp(path.join(root, 'tools/exhibit'), folder, { recursive: true });
    console.log('built .shots/展会试玩/');
  }
} else {
  const port = Number(process.argv[at + 1]) || 5240,
    types = {
      '.html': 'text/html; charset=utf-8',
      '.js': 'text/javascript',
      '.webp': 'image/webp',
      '.png': 'image/png',
      '.woff2': 'font/woff2',
      '.json': 'application/json',
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.m4a': 'audio/mp4',
      '.jpg': 'image/jpeg',
      '.mp4': 'video/mp4',
    };
  createServer(async (q, s) => {
    const u = new URL(q.url, 'http://x');
    if (q.method === 'POST' && u.pathname === '/__shot') {
      const c = [];
      for await (const d of q) c.push(d);
      await mkdir(path.join(root, '.shots'), { recursive: true });
      const n = (u.searchParams.get('name') || 'shot').replace(/[^\w-]/g, '');
      await writeFile(
        path.join(root, '.shots', n + '.jpg'),
        Buffer.from(Buffer.concat(c).toString().split(',')[1], 'base64'),
      );
      s.end('ok');
      return;
    }
    try {
      if (u.pathname === '/try' || u.pathname === '/try/') {
        if (u.pathname === '/try/') {
          s.writeHead(302, { location: '/try' + u.search });
          s.end();
          return;
        }
        const h = await readFile(path.join(root, 'index.html'), 'utf8');
        s.writeHead(200, { 'content-type': types['.html'], 'cache-control': 'no-store' });
        s.end(h.replace('src="game.js"', 'src="try.js"').replace(/<title>[^<]*/, '<title>试招场 · 归鞘'));
        return;
      }
      if (u.pathname === '/at') {
        const h = await readFile(path.join(root, 'index.html'), 'utf8');
        s.writeHead(200, { 'content-type': types['.html'], 'cache-control': 'no-store' });
        s.end(h.replace('src="game.js"', 'src="at.js"'));
        return;
      }
      if (['/game.js', '/try.js', '/at.js'].includes(u.pathname)) {
        const entryPoints =
          { '/try.js': [path.join(root, 'tools/try/page.js')], '/at.js': [path.join(root, 'tools/at.js')] }[
            u.pathname
          ] || opt.entryPoints;
        const r = await esbuild
          .build({ ...opt, entryPoints, write: false, sourcemap: 'inline', logLevel: 'silent' })
          .catch((e) => ({ err: e }));
        s.writeHead(200, { 'content-type': 'text/javascript', 'cache-control': 'no-store' });
        s.end(
          r.err
            ? `document.body.innerHTML='<pre style="color:#f88;padding:20px;white-space:pre-wrap">'+${JSON.stringify(String(r.err.message))}+'</pre>'`
            : r.outputFiles[0].text,
        );
        if (r.err) console.log(r.err.message);
        return;
      }
      const local = path.normalize(u.pathname === '/' ? '/index.html' : decodeURIComponent(u.pathname));
      const f = path.join(
        root,
        replacement(local) && local.startsWith('/assets/art/') ? 'assets/detail/' + path.basename(local) : local,
      );
      if (!f.startsWith(root)) throw 0;
      const d = await readFile(f);
      const h = {
          'content-type': types[path.extname(f)] || 'application/octet-stream',
          'cache-control': 'no-store',
          'accept-ranges': 'bytes',
        },
        R = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
      if (R) {
        const a = +R[1],
          b = R[2] ? +R[2] : d.length - 1;
        s.writeHead(206, { ...h, 'content-range': `bytes ${a}-${b}/${d.length}` });
        s.end(d.subarray(a, b + 1));
        return;
      }
      s.writeHead(200, h);
      s.end(d);
    } catch {
      s.writeHead(404);
      s.end('not found');
    }
  }).listen(port, '127.0.0.1', () => console.log('http://localhost:' + port));
}
