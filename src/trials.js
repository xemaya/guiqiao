// A trial borrows the chapter arena and the actual encounter. The results
// live only for this visit. No campaign save or ending is selected here.
import { BEFORE, ORDER, dreamOf } from './dreams/index.js';
import { labels } from './controller.js';
import { Save } from './save.js';
import { flasks } from './ease.js';

// In encounter order. The icon is one relief in close/wards_ui.webp.
// The last encounter keeps its title until the player uncovers the name.
export const trials = [
  ['learn', 'ge', '断戈卫', 0],
  ['four', 'lei', '雷公', 1],
  ['four', null, '伶人', 2],
  ['ding', 'hai', '玉骸', 3],
  ['ding', null, '庖丁', 4],
  ['ze', 'hou', '监河侯', 5],
  ['ze', null, '鲋鱼王', 6],
  ['jing', 'nong', '水月判官', 7],
  ['jing', null, '影主', 8],
  ['kun', 'niao', '鲁侯', 9],
  ['kun', null, '纸鸢', 10],
  ['qiao', 'shuang', '守阙双剑', 11],
  ['qiao', null, '七窍魔', 12],
  ['paper', null, '梦主', 14],
].map(([dream, mid, name, icon], index) => ({
  dream,
  mid,
  name,
  key: mid || dream,
  index,
  relief: ((icon % 4) * 100) / 3 + '% ' + (Math.floor(icon / 4) * 100) / 3 + '%',
}));

const chapters = [BEFORE, ...ORDER].map((d) => ({ d, choices: trials.filter((e) => e.dream === d.id) }));
const controls = chapters.map((c) => c.choices.map((e) => e.index)).concat([[trials.length, trials.length + 1]]);
const symbol = (e) => `<i class="trialSeal" style="--face:${e.relief}"></i>`;
const clock = (t) => [Math.floor(t / 60), Math.floor(t % 60)].map((n) => String(n).padStart(2, '0')).join(':');

export function roster(hard) {
  const rows = chapters.map(({ d, choices: foes }, i) => {
    const choices = foes
      .map(
        (e) =>
          `<button type="button" data-a="vs-${e.key}" aria-label="${d.name} · ${e.name}">${symbol(e)}<span>${e.name}</span></button>`,
      )
      .join('');
    return `<div class="trialRow"><label><em>${'序一二三四五六终'[i]}</em>${d.name}</label>${choices}</div>`;
  });
  return `<section class="titleLeaf subLeaf trials">
    <h2>首领试炼</h2>
    <p>满血入阵，重试难度不变，不写入剧情存档</p>
    <div class="roll">${rows.join('')}</div>
    <div class="trialFoot">
      <button type="button" data-a="trialMode" aria-label="切换试炼难度，当前${hard ? '挑战' : '普通'}"><span>难度</span><small><strong class="${hard ? '' : 'chosen'}">普通</strong> / <strong class="${hard ? 'chosen' : ''}">挑战</strong></small></button>
      <button type="button" data-a="back"><span>返回</span></button>
    </div>
  </section>`;
}

// D-pad and stick use the same spatial navigation. Single-opponent rows
// are full width. Moving past either end wraps onto the controls below.
export function rosterStep(i, dir) {
  const rows = controls,
    total = trials.length + 2;
  const y = rows.findIndex((r) => r.includes(i));
  if (dir === 'l' || dir === 'r') return (i + (dir === 'r' ? 1 : total - 1)) % total;
  const dest = rows[(y + (dir === 'd' ? 1 : rows.length - 1)) % rows.length];
  return dest[Math.min(dest.length - 1, rows[y].indexOf(i))];
}

export function beginTrial(g, entry, hard) {
  const d = dreamOf(entry.dream);
  const owner = g.trial?.owner || {
    save: g.save,
    challenge: g.challenge,
    record: g.combat.record,
    tries: g.tries,
    tried: g.tried,
    stat: g.stat,
  };
  g.menu.close();
  g.ui.stat.classList.remove('on', 'trialPanel');
  g.ui.titleScreen?.depart();
  g.mode = 'pause';
  g.input.haptics?.stop();
  g.sfx('sheath');
  g.flow.dark(165);
  g.flow.warm(d);
  const start = () =>
    g.flow.withArt(d, () => {
      g.trial = new Trial(g, entry, owner);
      g.trial.start(d, hard);
    });
  if (g.fast) start();
  else setTimeout(start, 180);
}

export class Trial {
  constructor(g, entry, owner) {
    this.g = g;
    this.entry = entry;
    this.owner = owner;
    this.time = 0;
    this.windows = 0;
    this.parries = 0;
    this.damage = 0;
    this.byMove = new Map();
    this.reflected = 0;
  }

  position(level) {
    const mid = this.entry.mid;
    this.arena = mid ? level.mids.find((q) => q.k === mid) : level.boss;
    return { x: this.arena.at + 24, y: this.arena.py || 0 };
  }

  start(d, hard) {
    const g = this.g,
      p = g.player;
    g.save = new Save(true);
    g.book = g.save.book;
    g.book.showDashes = this.owner.save.book.showDashes;
    g.challenge = hard;
    g.stat = {};
    g.freeze = g.slow = g.acc = 0;
    g.ts = 1;
    g.tried = null;
    g.tries = 0;
    const chapter = ORDER.indexOf(d);
    // Same seals and skills as a first arrival at this particular arena.
    // The fifth chapter teaches 化蝶 between 鲁侯 and 纸鸢.
    g.combat.restore({
      pillars: (1 << Math.max(0, chapter)) - 1,
      heavy: chapter >= 1,
      butterfly: chapter >= 5 || (d.id === 'kun' && !this.entry.mid),
    });
    p.flaskMax = flasks(0);
    g.load(d.id);
    g.ui.titleScreen = null;
    g.ui.title.className = 'title';
    g.ui.title.style.opacity = 0;
    g.ui.title.innerHTML = '';
    g.ui.show(true);
    g.ui.tell(null);
    g.ui.fade(0, 350);
    g.snd.duck(false);
    g.mode = 'play';
    p.ctl = true;
    g.exit = null;
    g.groups = [];
    g.level.hints = [];
    if (!this.arena.cue) g.snd.music(d.music);
    g.stage.meet(this.arena);
    this.boss = g.bossFoe;
    this.phase = 1;
    this.maxPhase = this.boss.constructor.is?.ages?.length || 1;
  }

  restore() {
    const g = this.g;
    const { save, record, challenge, tries, tried, stat } = this.owner;
    g.trial = null;
    Object.assign(g, { save, book: save.book, challenge, tries, tried, stat });
    g.combat.restore(record);
    g.snd.duck(false);
    g.ui.stat.classList.remove('on', 'trialPanel');
  }

  advance(dt) {
    // Count the time the player spends in the fight, including hit stops,
    // never the entrance, a pause or the victory pose.
    if (this.won == null) {
      if (this.boss.st !== 'intro') this.time += dt;
    } else this.settle -= dt;
  }

  // The showdown ends on the decisive hit, before the chapter's parting
  // scene. The seven nails still need the final, manual sheath.
  watch() {
    const g = this.g,
      b = this.boss;
    if (!b || g.mode !== 'play') return;
    if (this.won != null) {
      if (this.settle <= 0 && !g.seq) this.panel();
      return;
    }
    if (!b.over) this.phase = b.phase || 1;
    if (b.window && this.lastWindow !== b.window) {
      this.lastWindow = b.window;
      this.windows++;
    }
    if (g.player.dead || b.over || (b.nails && b.loose)) {
      this.won = !g.player.dead;
      // Let the last impact resolve and the ink clear. Do not forward
      // the killing button press into the next menu or the story.
      this.settle = 0.48;
      g.player.ctl = false;
      g.player.inv = Math.max(g.player.inv, 0.85);
      g.hintNow = null;
    }
  }

  // Attribute a projectile by the move that emitted it. The head may
  // already be making a different attack by the time a feather lands.
  hurt(amount, move) {
    this.damage += amount;
    const b = this.boss;
    const key = move || b.action || b.move || b.last1 || b.last;
    const name = key === 'return' ? '追剑' : key === 'gush' ? '齐喷' : b.constructor.is?.moves?.[key]?.[0] || '其他';
    this.byMove.set(name, (this.byMove.get(name) || 0) + amount);
  }

  damageLine() {
    return [...this.byMove]
      .sort((a, b) => b[1] - a[1])
      .map(([name, n]) => name + ' ' + Math.round(n))
      .join('　');
  }

  rows() {
    const b = this.boss;
    const hp = Math.max(0, Math.min(100, Math.ceil((100 * b.hp) / b.maxHp)));
    const rows = [
      ['用时', clock(this.time)],
      ['受伤', Math.round(this.damage)],
      ['格挡', this.parries],
    ];
    if (this.entry.key === 'kun') rows.push(['击落', (b.breachCount || 0) + '次']);
    else if (this.entry.key === 'qiao') rows.push(['封窍', b.marks_ + ' / 7']);
    else if (this.reflected) rows.push(['返弹', this.reflected]);
    else if (b.G?.school) rows.push(['破守', b.breachCount || 0]);
    if (this.won !== true) rows.push(['首领余血', hp + '%']);
    return rows;
  }

  report() {
    const g = this.g,
      pad = labels(g.input);
    return [
      '间蝶 · 首领试炼',
      this.entry.name,
      g.challenge ? '挑战' : '普通',
      pad?.name || '键盘',
      this.won == null ? '中途' : this.won ? '胜' : '败',
      this.maxPhase > 1 ? '第' + this.phase + '相' : null,
      ...this.rows().map(([k, v]) => k + ' ' + v),
      '自身血量 ' + Math.ceil(g.player.hp) + '/' + g.player.maxHp,
      this.entry.key === 'kun' ? '露结或露弦 ' + this.windows + '次' : null,
      this.entry.key === 'paper'
        ? '返鹤 ' + (this.boss.answers || 0) + '次，破景 ' + this.boss.broken.size + '/3'
        : null,
      this.byMove.size ? '失血明细　' + this.damageLine() : null,
    ]
      .filter(Boolean)
      .join(' ｜ ');
  }

  panel() {
    const g = this.g,
      ui = g.ui,
      s = ui.stat,
      entry = this.entry;
    const next = trials[entry.index + 1],
      pausing = this.won == null;
    g.mode = 'pause';
    g.combat.queued = 0;
    g.combat.audio.pause();
    g.snd.duck(true);
    const button = (k, txt) => `<button data-a="${k}">${txt}</button>`;
    s.classList.add('on', 'trialPanel');
    const status = pausing ? '暂停' : this.won ? '胜' : '败';
    const first = this.won && next ? 'next' : pausing ? 'resume' : 'retry';
    const damage = this.damageLine();
    s.innerHTML = `<section>
      <div class="trialCaption">首领试炼　·　${g.challenge ? '挑战' : '普通'}</div>
      <h2>${symbol(entry)}${entry.name}<em>${status}</em></h2>
      <div class="trialData">${this.rows()
        .map(([k, v]) => `<div><small>${k}</small><strong>${v}</strong></div>`)
        .join('')}</div>
      ${damage && !pausing ? `<div class="received">失血　${damage}</div>` : ''}
      ${pausing ? `<p class="combatGuide">${g.flow.pauseGuide()}</p>` : ''}
      <div class="menu">
        ${pausing ? button('resume', '继续') : ''}
        ${next && this.won ? button('next', '下一战 · ' + next.name) : ''}
        ${button('retry', '再战')}
        ${next && this.won === false ? button('next', '下一战 · ' + next.name) : ''}
        ${button('choose', '换对手')}${button('copy', '复制战报')}
      </div>
      <div class="reportState" role="status"></div>
    </section>`;
    const buttons = [...s.querySelectorAll('button')];
    const open = (k) =>
      g.menu.open(buttons, act, {
        selected: buttons.findIndex((el) => el.dataset.a === k),
        back: () => act(pausing ? 'resume' : 'choose'),
      });
    const act = (a) => {
      if (a === 'copy') {
        const line = s.querySelector('.reportState'),
          text = this.report();
        open('copy');
        try {
          navigator.clipboard.writeText(text).then(
            () => (line.textContent = '战报已复制'),
            () => (line.textContent = text),
          );
        } catch {
          line.textContent = text;
        }
        return;
      }
      s.classList.remove('on', 'trialPanel');
      if (a === 'resume') {
        g.snd.duck(false);
        g.combat.audio.resume();
        g.mode = 'play';
      } else if (a === 'choose') {
        const hard = g.challenge;
        g.flow.home();
        g.ui.titleScreen.showTrials(entry.key, hard);
      } else beginTrial(g, a === 'next' ? next : entry, g.challenge);
    };
    open(first);
  }
}
