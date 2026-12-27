// The first page belongs to 蝶. The two completed games retain their
// own live bridge scenes. Menu selection never edits a checkpoint.
import { HAN } from '../util.js';
import { ORDER, placeOf, dreamOf } from '../dreams/index.js';
import { CLASSIC, CLEAR } from '../detail.js';
import { OPENING } from '../story.js';

const act = (id, label, value = '', aria = '') =>
  `<button type="button" data-a="${id}"${aria ? ` aria-label="${aria}"` : ''}><span>${label}</span>${value ? `<small>${value}</small>` : ''}</button>`;
const digits = (i) => '第' + HAN[i + 1] + '章';
const keys = [
  ['A D', '左摇杆', '移动'],
  ['W', 'A', '跳跃'],
  ['J', 'X', '斩击 · 迎白光格挡'],
  ['K', 'B', '耗气穿行 · 留下刀痕'],
  ['L', 'Y', '归鞘 · 斩断沿途之物'],
  ['H', 'LB', '喝药'],
];

export class Title {
  constructor(flow) {
    this.flow = flow;
    const g = (this.g = flow.g);
    this.root = g.ui.title;
    this.since = g.t;
    this.reduced = !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    this.root.className = 'title inkTitle';
    this.root.classList.toggle('returned', !!g.book.end);
    this.root.classList.toggle('quiet', g.book.end === 'k');
    this.root.style.opacity = 1;
    this.show('home');
  }

  chapters() {
    const { game } = this.g.save;
    return ORDER.map((d, i) => (i && placeOf(game.reach) >= i ? act(i, d.name, digits(i)) : '')).join('');
  }

  home() {
    const { game, book, anySlip } = this.g.save;
    const pages = placeOf(game.reach) > 0;
    const reprise = ORDER.at(-1).half && book.end;
    const saved = game.id ? dreamOf(game.id) : null;
    const options = [
      saved ? act('go', '续梦', saved.id === 'four' ? saved.sub : saved.name) : '',
      act('new', '入梦'),
      reprise ? act('half', '桥头') : '',
      pages
        ? act(
            'chapters',
            '选章',
            '',
            '选章　' +
              ORDER.slice(1, placeOf(game.reach) + 1)
                .map((d) => d.name)
                .join('、'),
          )
        : game.learnt
          ? act('learn', '学步')
          : '',
      anySlip ? act('slips', '旧信') : '',
      book.seen.xu && !OPENING.old ? act('xu', '序') : '',
      act('guide', '招式'),
      act('options', '设置', this.g.challenge ? '挑战' : ''),
    ].filter(Boolean);
    return `<section class="titleLeaf ${options.length > 4 ? 'many' : ''}">
      <h1 aria-label="间蝶 · 归鞘"><i>间<br>蝶</i><img src="assets/art/opening/lettering.webp" alt="归鞘" draggable="false"></h1>
      <div class="inkList">${options.join('')}</div>
      </section>`;
  }

  guide() {
    const list = [...keys],
      save = this.g.save.game;
    if (save.combat?.heavy) list.push(['S J', '摇杆下 + X', '蓄力重击']);
    if (save.combat?.butterfly) list.push(['U', 'RS', '化蝶']);
    return `<div class="commandList">
      <div><small>键盘</small><small>手柄</small></div>
      ${list.map(([k, p, word]) => `<div><b>${k}</b><b>${p}</b><span>${word}</span></div>`).join('')}
    </div>`;
  }

  settings() {
    return (
      act('sound', '声音', '开') +
      act('quality', '画面', '清晰') +
      act('counts', '穿行次数', this.g.book.showDashes ? '开' : '关') +
      act('challenge', '难度', this.g.challenge ? '挑战' : '普通') +
      '<div class="difficultyNote">' +
      (this.g.challenge ? '首领先攻，等收招露出破绽' : '破刃后，留有更长的追击时间') +
      '</div>' +
      (document.fullscreenEnabled ? act('screen', '全屏', '关') : '')
    );
  }

  show(page, select) {
    const g = this.g,
      e = this.root;
    this.page = page;
    e.classList.toggle('leafOpen', page !== 'home');
    const headings = { guide: '招式', options: '设置', chapters: '选章' };
    const contents =
      page === 'guide'
        ? this.guide()
        : page === 'options'
          ? this.settings()
          : page === 'chapters'
            ? (g.save.game.learnt ? act('learn', '学步', '序幕') : '') + this.chapters()
            : '';
    const leaf =
      page === 'home'
        ? this.home()
        : `<section class="titleLeaf subLeaf ${page}">
      <h2>${headings[page]}</h2><div class="inkList">${contents}${act('back', '返回')}</div></section>`;
    const footer = `<div class="guideKeys"><span class="kb"><kbd>↑</kbd><kbd>↓</kbd> 选择　<kbd>Enter</kbd> 确认</span><span class="pad"><kbd>↕</kbd> 选择　<kbd>A</kbd> 确认</span></div>`;
    e.innerHTML = leaf + footer;
    const buttons = [...e.querySelectorAll('button')];
    const back = () => {
      g.sfx('slip');
      this.show('home', page);
    };
    g.menu.open(
      buttons,
      (a) => {
        if (a === 'back') return back();
        if (a in headings) {
          g.sfx('slip');
          this.show(a);
          return;
        }
        if (page === 'options') {
          this.toggle(a);
          this.show('options', a);
          return;
        }
        this.flow.begin(a);
      },
      {
        back: page === 'home' ? null : back,
        move: () => g.sfx('browse'),
        selected: buttons.findIndex((b) => b.dataset.a === select),
      },
    );
    this.sync();
  }

  sync() {
    this.root.classList.toggle('usesPad', this.g.input.device === 'pad');
    if (this.page !== 'options') return;
    const state = {
      sound: this.g.snd.muted ? '关' : '开',
      counts: this.g.book.showDashes ? '开' : '关',
      challenge: this.g.challenge ? '挑战' : '普通',
      quality: this.g.r.detail.native ? '清晰' : '原版',
      screen: document.fullscreenElement ? '开' : '关',
    };
    for (const b of this.g.menu.btns || []) {
      const text = state[b.dataset.a];
      if (text) b.querySelector('small').textContent = text;
    }
  }

  toggle(kind) {
    const g = this.g;
    if (kind === 'sound') g.key('mute');
    if (kind === 'counts') {
      g.book.showDashes = !g.book.showDashes;
      g.save.keep();
    }
    if (kind === 'challenge') {
      g.book.challenge = g.challenge = !g.challenge;
      g.save.keep();
    }
    if (kind === 'quality') g.r.setDetail(g.r.detail.native ? CLASSIC : CLEAR);
    if (kind === 'screen') {
      const result = document.fullscreenElement
        ? document.exitFullscreen()
        : document.documentElement.requestFullscreen();
      result.catch(() => g.sfx('empty'));
    }
    g.sfx('browse');
  }

  depart() {
    this.leaving = this.g.t;
    this.root.classList.add('depart');
  }
}
