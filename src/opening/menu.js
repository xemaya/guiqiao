// The first page belongs to 蝶. The two completed games retain their
// own live bridge scenes. Menu selection never edits a checkpoint.
import { HAN } from '../util.js';
import { ORDER, placeOf, dreamOf } from '../dreams/index.js';
import { CLASSIC, CLEAR } from '../detail.js';
import { OPENING } from '../story.js';
import { beginTrial, roster, rosterStep, trials } from '../trials.js';
import { padKeys } from '../controller.js';

const act = (id, label, value = '', aria = '') =>
  `<button type="button" data-a="${id}"${aria ? ` aria-label="${aria}"` : ''}><span>${label}</span>${value ? `<small>${value}</small>` : ''}</button>`;
const digits = (i) => '第' + HAN[i + 1] + '章';
const layouts = ['auto', 'ps5', 'standard'];
const intensity = ['关', '轻', '标准'];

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
      act('trials', '首领试炼'),
      act('guide', '招式'),
      act('options', '设置', this.g.challenge ? '挑战' : ''),
    ].filter(Boolean);
    return `<section class="titleLeaf ${options.length > 4 ? 'many' : ''}">
      <h1 aria-label="间蝶 · 归鞘"><i>间<br>蝶</i><img src="assets/art/opening/lettering.webp" alt="归鞘" draggable="false"></h1>
      <div class="inkList">${options.join('')}</div>
      </section>`;
  }

  showTrials(key, hard = this.g.challenge) {
    this.trialHard = !!hard;
    const entry = trials.find((e) => e.key === key) || trials[0];
    this.show('trials', 'vs-' + entry.key);
  }

  guide() {
    const { input, save } = this.g;
    const pad = padKeys(input);
    const list = [
      ['A D', '左摇杆', '移动'],
      ['W / 空格', pad.Space, '跳跃'],
      ['J', pad.J, pad.guard ? '斩击' : '斩击 · 迎白光格挡'],
      ...(pad.guard ? [['J', pad.guard, '迎白光格挡 · 反弹']] : []),
      ['K', pad.K, '耗气穿行 · 留下刀痕'],
      ['L', pad.L, '归鞘 · 斩断沿途之物'],
      ['H', pad.H, '喝药'],
    ];
    if (save.game.combat?.heavy)
      list.push(['S J', pad.heavy || '↓ + ' + pad.J, pad.heavy ? '重击 · 单按蓄满' : '蓄力重击']);
    if (save.game.combat?.butterfly) list.push(['U', pad.U, '化蝶']);
    return `<div class="commandList">
      <div><small>键盘</small><small>${pad.name}</small></div>
      ${list.map(([k, p, word]) => `<div><b>${k}</b><b>${p}</b><span>${word}</span></div>`).join('')}
    </div>`;
  }

  controller() {
    const pad = padKeys(this.g.input);
    const lines = [
      [pad.K, '穿行', pad.L, '归鞘'],
      [pad.J, pad.guard ? '斩击' : '斩与格', pad.Space, '跳跃'],
      ...(pad.guard ? [[pad.heavy, '重击', pad.guard, '格挡']] : []),
      [pad.H, '喝药', pad.U, '化蝶'],
    ];
    return (
      act('layout', '按键布局', '自动') +
      act('rumble', '震动', '标准') +
      act('preview', '试震', '未连接') +
      '<div class="padSheet">' +
      lines
        .map(
          (row) =>
            '<div>' +
            row.map((v, i) => (i % 2 ? '<span>' + v + '</span>' : '<kbd>' + v + '</kbd>')).join('') +
            '</div>',
        )
        .join('') +
      '</div><div class="padHelp">' +
      (this.g.input.ps5 ? 'Options 暂停　触摸板或 Create 跳过' : '按下右摇杆发动化蝶') +
      '</div>'
    );
  }

  settings() {
    return (
      act('sound', '声音', '开') +
      act('quality', '画面', '清晰') +
      act('controller', '手柄', '自动') +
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
    this.displayed = padKeys(g.input);
    e.classList.toggle('leafOpen', page !== 'home');
    const testing = page === 'trials';
    e.classList.toggle('trialOpen', testing);
    const headings = { guide: '招式', options: '设置', chapters: '选章', controller: '手柄' };
    const contents =
      page === 'guide'
        ? this.guide()
        : page === 'controller'
          ? this.controller()
          : page === 'options'
            ? this.settings()
            : page === 'chapters'
              ? (g.save.game.learnt ? act('learn', '学步', '序幕') : '') + this.chapters()
              : '';
    const leaf =
      page === 'home'
        ? this.home()
        : testing
          ? roster(this.trialHard)
          : `<section class="titleLeaf subLeaf ${page}">
      <h2>${headings[page]}</h2><div class="inkList">${contents}${act('back', '返回')}</div></section>`;
    const arrow = testing ? '十字键' : '↕';
    const keyboard = testing
      ? '<kbd>↑↓</kbd> 换章　<kbd>←→</kbd> 选人　<kbd>Enter</kbd> 确认　<kbd>Esc</kbd> 返回'
      : '<kbd>↑</kbd><kbd>↓</kbd> 选择　<kbd>Enter</kbd> 确认';
    const footer = `<div class="guideKeys"><span class="kb">${keyboard}</span><span class="pad"><kbd>${arrow}</kbd> 选择　<kbd>${this.displayed.accept}</kbd> 确认${page !== 'home' ? '　<kbd>' + this.displayed.back + '</kbd> 返回' : ''}</span></div>`;
    e.innerHTML = leaf + footer;
    const buttons = [...e.querySelectorAll('button')];
    const back = () => {
      g.sfx('slip');
      this.show(page === 'controller' ? 'options' : 'home', page);
    };
    g.menu.open(
      buttons,
      (a) => {
        if (a === 'back') return back();
        if (a === 'trials') return this.showTrials();
        if (testing) {
          if (a === 'trialMode') {
            this.trialHard = !this.trialHard;
            g.sfx('slip');
            return this.show('trials', a);
          }
          const entry = trials.find((e) => a === 'vs-' + e.key);
          if (entry) beginTrial(g, entry, this.trialHard);
          return;
        }
        if (a in headings) {
          g.sfx('slip');
          this.show(a);
          return;
        }
        if (page === 'options' || page === 'controller') {
          this.toggle(a);
          this.show(page, a);
          return;
        }
        this.flow.begin(a);
      },
      {
        back: page === 'home' ? null : back,
        navigate: testing ? rosterStep : null,
        move: () => g.sfx('browse'),
        selected: buttons.findIndex((b) => b.dataset.a === select),
      },
    );
    this.sync();
  }

  sync() {
    this.root.classList.toggle('usesPad', this.g.input.device === 'pad');
    const { input, menu } = this.g;
    if (menu.btns && this.displayed !== padKeys(input)) return this.show(this.page, menu.btns[menu.sel]?.dataset.a);
    if (this.page !== 'options' && this.page !== 'controller') return;
    const h = input.haptics;
    const profile = input.profile === 'auto' ? '自动' : input.ps5 ? 'PS5' : '通用';
    const state = {
      controller: input.ps5 ? 'PS5' : profile,
      layout: input.profile === 'auto' && input.controller ? '自动 · ' + (input.ps5 ? 'PS5' : '通用') : profile,
      rumble: intensity[h.level],
      preview: !input.controller
        ? '未连接'
        : !h.level
          ? '已关闭'
          : h.failed
            ? '请重试'
            : h.available
              ? '就绪'
              : '暂不支持',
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
    if (kind === 'layout') {
      const i = layouts.indexOf(g.input.profile);
      g.input.layout(layouts[(i + 1) % layouts.length]);
      g.save.keep();
    }
    if (kind === 'rumble') {
      const h = g.input.haptics;
      h.stop();
      g.book.rumble = (h.level + 2) % 3;
      g.save.keep();
    }
    if (kind === 'preview') g.input.haptics.play('test');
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
