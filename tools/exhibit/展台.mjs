import { createServer } from 'node:http';
import { createReadStream, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join, extname } from 'node:path';
import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';

const dir = fileURLToPath(new URL('游戏', import.meta.url));
const files = new Map();
function scan(folder = '') {
  for (const part of readdirSync(join(dir, folder), { withFileTypes: true })) {
    if (part.isSymbolicLink() || part.name.startsWith('.')) continue;
    const path = join(folder, part.name);
    if (part.isDirectory()) scan(path);
    if (part.isFile() && (path.startsWith('assets/') || ['at.html', 'at.js'].includes(path)))
      files.set('/' + path, join(dir, path));
  }
}
scan();
const mime = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.webp': 'image/webp',
  '.woff2': 'font/woff2',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
  '.take': 'application/octet-stream',
  '.m4a': 'audio/mp4',
  '.mp4': 'video/mp4',
  '.png': 'image/png',
};
const demo = process.argv.includes('--verify');
const entries = [
  ['初次入梦', 'learn'],
  ['四时坊', 'four'],
  ['雷公试招', 'four@9170'],
  ['白光格挡课', 'learn@5550'],
  ['纸鸢挑战', 'kun@20200&challenge=1'],
  ['梦主挑战', 'paper@3820&challenge=1'],
  ['首领试炼', 'learn&trial=kun'],
];
let host;
const server = createServer((q, s) => {
  if (q.headers.host !== host || !['GET', 'HEAD'].includes(q.method)) {
    s.writeHead(403);
    s.end();
    return;
  }
  const [p] = q.url.split('?');
  const file = files.get(p === '/' || p === '/at' ? '/at.html' : p);
  if (!file) {
    s.writeHead(404);
    s.end();
    return;
  }
  const length = statSync(file).size;
  s.writeHead(200, {
    'Content-Type': mime[extname(file)] || 'application/octet-stream',
    'Content-Length': length,
    'Cache-Control': p.startsWith('/assets/') ? 'private, max-age=86400' : 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  if (q.method === 'HEAD') {
    s.end();
    return;
  }
  const body = createReadStream(file);
  body.on('error', () => s.destroy());
  s.on('close', () => body.destroy());
  body.pipe(s);
});
function view(i) {
  const url = 'http://' + host + '/at?' + entries[i][1];
  console.log('  ' + entries[i][0] + '   ' + url);
  if (!demo) {
    const op = spawn('/usr/bin/open', ['-a', 'Google Chrome', url], { stdio: 'ignore' });
    op.once('error', () => console.log('请在浏览器打开上面的本机地址。'));
    op.once('exit', (code) => {
      if (code) console.log('请在浏览器打开上面的本机地址。');
    });
  }
}
server.listen(0, '127.0.0.1', () => {
  host = '127.0.0.1:' + server.address().port;
  console.log('\n  间蝶 · 归鞘    现场试玩\n');
  console.log(entries.map(([name], i) => '  ' + (i + 1) + '  ' + name).join('  ') + '    Q  收摊\n');
  console.log('  在此窗口输入数字后按 Return 即可另开一个入口。');
  console.log('  游戏中按 ⌘R 换人，从当前入口重来。试玩期间请保留此窗口。\n');
  view(0);
  const cli = createInterface({ input: process.stdin, output: process.stdout });
  cli.on('line', (v) => {
    const key = v.trim().toLowerCase();
    if (key === 'q') {
      cli.close();
      return;
    }
    if (/^[1-9]$/.test(key) && +key <= entries.length) view(+key - 1);
  });
  function finish() {
    server.close();
    server.closeAllConnections?.();
  }
  cli.on('close', finish);
  cli.on('SIGINT', () => cli.close());
});
