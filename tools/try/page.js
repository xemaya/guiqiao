// 试招场: pick somebody, stand in front of him, again and again.  node tools/build.mjs --serve 5240  ->  http://localhost:5240/try
// What is picked is written in the address, so an address is a fight: /try?who=chan:2,wu&move=chan.sleeves&god=1
// Her keys are the game's (src/input.js); the ones here are free there: R Tab 1 2 3 , . B G N T
import '../../src/main.js';
import css from './page.css';
import * as ring from './ring.js';
import { Meter } from './meter.js';
import { Signs } from './signs.js';

const { cast, who, parse, format, tidy, enter, BLANK } = ring,
  g = window.__g,
  FAR = [150, 300, 450, 600],
  PACE = [
    [1, '全速', '1'],
    [0.5, '半速', '2'],
    [0.25, '四分之一', '3'],
  ],
  SWITCH = [
    ['god', '她不死', 'G', '照样挨打、照样掉血，掉光了自己满上'],
    ['keep', '敌人不死', 'N', '倒了马上再来一个；首领停在这一相'],
    ['calm', '木桩', 'T', '敌人站着不动手'],
    ['show', '看范围', 'B', '画出打得到的地方，出手前倒数'],
    ['mute', '静音', 'M', ''],
    ['challenge', '挑战', 'Y', '挑战难度，重新开战'],
  ],
  AGAIN = ['who', 'on', 'dist', 'phase', 'move', 'keep', 'calm', 'tries', 'challenge']; // these only count from the next beginning
const $ = (t, c, h = '') => Object.assign(document.createElement(t), { className: c, innerHTML: h });

let s = parse(location.search),
  bout = null,
  meter = null,
  signs = null,
  still = false, // the picture stands
  steps = 0, // so many sixtieths to go on
  last = 0,
  ended = false;
const css_ = document.createElement('style');
css_.textContent = css;
const pane = $('div', 'try'),
  bar = $('div', 'trybar'),
  note = $('div', 'trynote');
document.head.append(css_);
document.body.append(bar, note, pane);

// ---- the fight
function again() {
  tidy(s);
  open(false);
  still = false;
  ended = false;
  note.classList.remove('on');
  signs.wipe();
  bout = enter(g, s);
  meter.start(bout);
  if (g.snd.muted !== s.mute) g.snd.toggle();
  write();
}

const address = () => location.search !== format(s) && history.replaceState(null, '', location.pathname + format(s));

function write() {
  address();
  const L = s.who.map(([k, n]) => {
    const c = who(k),
      m = c.moves.find((v) => v.id === s.move[k]);
    return c.name + (n > 1 ? ` ×${n}` : '') + (m ? `（只出${m.name}）` : '');
  });
  const c = who(s.who.at(-1)[0]);
  bar.innerHTML =
    `<p>${L.join('、')}${s.phase > 1 ? ` · 从「${(bout && bout.big ? bout.big : c).ages[s.phase - 1] || ''}」开始` : ''}</p>` +
    `<p>${SWITCH.filter(([k]) => s[k])
      .map((q) => `<em>${q[1]}</em>`)
      .join('')}<em>${still ? '停住了' : PACE.find((q) => q[0] === s.speed)?.[1] || s.speed + ' 倍'}</em></p>` +
    `<p class="k"><kbd>R</kbd> 重来 <kbd>Tab</kbd> 换人换招 <kbd>1</kbd><kbd>2</kbd><kbd>3</kbd> 快慢 <kbd>,</kbd> 停 <kbd>.</kbd> 走一格</p>` +
    `<p class="k"><kbd>B</kbd> 范围 <kbd>G</kbd> 她不死 <kbd>N</kbd> 敌人不死 <kbd>T</kbd> 木桩</p>`;
}

function report(title) {
  ended = true;
  note.innerHTML = `<h3>${title}</h3><dl>${meter.lines.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl><p><kbd>R</kbd> 再来一场　<kbd>Tab</kbd> 换人</p>`;
  note.classList.add('on');
}

// ---- time. At full speed it is the game's own tick, untouched
function run(now) {
  requestAnimationFrame(run);
  const real = Math.min(0.05, (now - (last || now)) / 1000);
  last = now;
  if (!bout) return;
  if (!still && !shown()) {
    if (s.speed === 1) g.tick(real);
    else {
      g.update(real * s.speed);
      g.render(real * s.speed);
    }
    pass(real * s.speed);
  } else {
    if (steps) {
      steps--;
      g.update(1 / 60);
      g.render(1 / 60);
      pass(1 / 60);
    } else g.render(0);
  }
  signs.on = s.show;
  signs.draw();
}

function pass(dt) {
  signs.step(dt, { boss: bout.big, of: who });
  bout.step(dt);
  // Hold restarts the bout. A boss's own "again" can mean its next plate
  // or the next opening to attack and must not reset the room.
  if (bout.again) return again();
  if (ended) return;
  if (meter.n.dead) report('她倒下了');
  else if (bout.over) report(bout.boss ? `${bout.big.name}　倒下了` : '都倒下了');
}

// ---- the page one picks on
const shown = () => pane.classList.contains('on');
let before = '';
function open(v) {
  if (v === shown()) return;
  pane.classList.toggle('on', v);
  if (g.snd.duck) g.snd.duck(v);
  if (v) {
    before = JSON.stringify(AGAIN.map((k) => s[k]));
    list();
  }
}
// back into the same fight, or into another one if something has been changed that it began with
function shut() {
  if (!bout || before !== JSON.stringify(AGAIN.map((k) => s[k]))) again();
  else {
    open(false);
    write();
  }
}

function list() {
  const has = (k) => s.who.find((q) => q[0] === k),
    chapters = [...new Set(cast().map((c) => c.chapter))],
    big = s.who.map(([k]) => who(k)).find((c) => c.sort !== 'foe'),
    pick = (d, on, t, x = '', tip = '') =>
      `<button data-d="${d}" class="${on ? 'sel' : ''} ${x}" title="${tip}">${t}</button>`,
    row = (name, h) => `<div class="row"><h4>${name}</h4><div>${h}</div></div>`;
  const left = chapters
      .map((ch) =>
        row(
          ch,
          cast()
            .filter((c) => c.chapter === ch)
            .map((c) => pick('who.' + c.key, has(c.key), `${c.name}<small>${c.rank}</small>`))
            .join(''),
        ),
      )
      .join(''),
    many = s.who
      .filter(([k]) => who(k).sort === 'foe')
      .map(
        ([k, n]) =>
          `<span class="n">${who(k).name} ${pick('less.' + k, 0, '－')}<b>${n}</b>${pick('more.' + k, 0, '＋')}</span>`,
      )
      .join(''),
    moves = s.who
      .map(([k]) => who(k))
      .filter((c) => c.moves.length)
      .map((c) =>
        row(
          `${c.name}只出`,
          pick(`move.${c.key}.`, !s.move[c.key], '随他') +
            c.moves
              .map((m) =>
                pick(
                  `move.${c.key}.${m.id}`,
                  s.move[c.key] === m.id,
                  `${m.name}<i class="g${'白红弹地'.indexOf(m.sign)}">${m.sign}</i>`,
                ),
              )
              .join(''),
        ),
      )
      .join('');
  pane.innerHTML =
    `<div class="in"><header><h2>试招场</h2><p>点名字选人，再点一次去掉。先点首领再点小兵，就是带着小兵打。选好的都写在网址里。</p></header>` +
    `<section>${left}</section><section>` +
    (many ? row('几个', many) : '') +
    (big && big.ages.length > 1
      ? row('从哪一相', big.ages.map((a, i) => pick('phase.' + (i + 1), s.phase === i + 1, a)).join(''))
      : '') +
    moves +
    row('离多远', FAR.map((d, i) => pick('dist.' + d, s.dist === d, ['贴身', '近', '中', '远'][i])).join('')) +
    row('条件', SWITCH.map(([k, t, key, tip]) => pick('on.' + k, s[k], `${t}<kbd>${key}</kbd>`, '', tip)).join('')) +
    row('快慢', PACE.map(([v, t, key]) => pick('speed.' + v, s.speed === v, `${t}<kbd>${key}</kbd>`)).join('')) +
    `<div class="go">${pick('go', 1, '开打')}${pick('reset', 0, '都改回去')}</div></section></div>`;
}

pane.addEventListener('mousedown', (e) => e.preventDefault()); // or the space bar, which is her jump, would press the last button again
pane.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  const [d, a, m] = b.dataset.d.split('.');
  if (d === 'go') return again();
  if (d === 'reset') s = { ...BLANK, move: {}, who: s.who };
  if (d === 'who') {
    const i = s.who.findIndex((q) => q[0] === a);
    if (i < 0 && who(a).sort !== 'foe') s.who = []; // he comes alone; whoever is picked after him comes with him
    if (i < 0) s.who.push([a, 1]);
    else if (s.who.length > 1) s.who.splice(i, 1);
    if (who(a).sort !== 'foe') s.phase = 1;
  }
  const q = s.who.find((v) => v[0] === a);
  if (d === 'more') q[1] = Math.min(6, q[1] + 1);
  if (d === 'less') q[1] = Math.max(1, q[1] - 1);
  if (d === 'move') {
    if (m) s.move[a] = m;
    else delete s.move[a];
  }
  if (d === 'phase') {
    s.phase = +a;
    const c = s.who.map(([k]) => who(k)).find((v) => v.sort !== 'foe'),
      v = c.moves.find((w) => w.id === s.move[c.key]);
    if (v && v.age > s.phase) delete s.move[c.key];
  }
  if (d === 'dist') s.dist = +a;
  if (d === 'speed') s.speed = +(b.dataset.d.slice(6) || 1);
  if (d === 'on') flip(a);
  tidy(s);
  address();
  list();
});

// what can be changed in the middle of a fight, and what begins it anew
function flip(k) {
  s[k] = !s[k];
  if (k === 'god') meter.god = s.god;
  if (k === 'mute' && g.snd.muted !== s.mute) g.snd.toggle();
}

const KEYS = {
  KeyR: again,
  Tab: () => (shown() ? shut() : open(true)),
  Digit1: () => (s.speed = 1),
  Digit2: () => (s.speed = 0.5),
  Digit3: () => (s.speed = 0.25),
  Comma: () => (still = !still),
  Period: () => (still ? steps++ : (still = true)),
  KeyB: () => flip('show'),
  KeyG: () => flip('god'),
  KeyN: () => (flip('keep'), !shown() && again()),
  KeyT: () => (flip('calm'), !shown() && again()),
  KeyY: () => (flip('challenge'), !shown() && again()),
};
addEventListener(
  'keydown',
  (e) => {
    if (!bout || e.metaKey || e.ctrlKey || e.altKey) return;
    if (shown() && (e.code === 'Enter' || e.code === 'Escape' || e.code === 'KeyP')) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (!e.repeat) e.code === 'Enter' ? again() : shut();
      return;
    }
    if (e.code === 'KeyM' && !e.repeat) setTimeout(() => ((s.mute = g.snd.muted), shown() ? list() : write()));
    const f = KEYS[e.code];
    if (!f) return;
    e.preventDefault();
    if (e.repeat && e.code !== 'Period') return;
    f();
    if (shown()) list();
    if (bout) write();
  },
  true,
);

// ---- the game is opened, but not begun: no title, no saving, no way out
if (g.r.gl) {
  g.held = true;
  g.flow.home = async () => {
    await g.paintings();
    for (const k of ['leave', 'wake', 'ending', 'store', 'reel']) g.flow[k] = () => {};
    for (const k of ['put', 'keep', 'tell']) g.save[k] = () => {};
    g.flow.pause = () => open(true); // Esc and P, and when the window is left
    meter = new Meter(g);
    signs = new Signs(g);
    last = 0;
    again();
    requestAnimationFrame(run);
    window.__try = {
      ring,
      g,
      meter,
      signs,
      again,
      set: (o) => (Object.assign(s, o), again()),
      get bout() {
        return bout;
      },
      get spec() {
        return s;
      },
    };
  };
}
