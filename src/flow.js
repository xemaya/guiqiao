// The way through the game: title, into a dream, out of it, the next one, the last page. Nothing here knows how anybody fights.
import { Title } from './opening/menu.js';
import { labels } from './controller.js';
import { flasks } from './ease.js';
import { strips } from './talk.js';
import { OPENING, woke, letter } from './story.js';
import { ALL } from './save.js';
import { ORDER, BEFORE, REST, placeOf, nextOf, dreamOf } from './dreams/index.js';
import { Dawn } from './pages.js';

const WHITE = '#f8f3e8',
  BLACK = '#05070b';
const LAST = ORDER[ORDER.length - 1];
const SLIPS = [BEFORE, ...ORDER].flatMap((d) => (d.words.slips || []).map((text, i) => ({ d: d.id, i, text }))); // the order they are met in
const slipText = (q, save) => letter(typeof q.text === 'function' ? q.text(save.book.last) : q.text, save.named);
const button = (a, s) => `<button data-a="${a}">${s}</button>`;

export class Flow {
  // sum: everything counted over the dreams of one night
  constructor(g) {
    this.g = g;
    this.sum = null;
    this.from = null; // while she is in the courtyard: the dream she has come out of
    this.loose = false; // she has only come back to the last half inch: nothing of it goes into the save of tonight
  }
  dark(ms) {
    this.g.ui.veil.style.background = BLACK;
    this.g.ui.fade(1, ms);
  }

  announce() {
    const g = this.g;
    const { id, name, sub, verse } = g.dream,
      old = id === REST.id && g.book.seen[id]; // she comes back here again and again: the verse once
    g.ui.chapter(name, sub, verse && !old ? 4200 : 3200, old ? '' : verse);
    if (id === REST.id) g.book.seen[id] = 1;
  }

  // A replay borrows the in-memory slot only. Both an ending and an early
  // return to the title must give it back without rewriting the campaign.
  closeReplay() {
    if (!this.loose) return;
    this.g.save.game = this.kept;
    this.kept = null;
    this.loose = false;
  }

  // ---- the title. It stands in the first dream; after an ending in the last one, the way she has left it
  home() {
    this.g.trial?.restore();
    this.closeReplay();
    const g = this.g,
      how = LAST.title && g.book.end;
    g.load(how ? LAST.id : ORDER[0].id);
    g.chapterArt?.keep(null, how);
    this.title();
    if (how) LAST.title(g, how);
  }

  title() {
    const g = this.g,
      book = g.book;
    g.mode = 'title';
    g.ui.tell(null);
    g.talk.clear();
    if (!book.seen.xu && !OPENING.old) g.film.ready('xu');
    g.ui.show(false);
    g.player.ctl = false;
    g.ui.titleScreen = new Title(this);
    g.snd.music('title');
  }

  destination(a) {
    const g = this.g;
    if (a === 'go' && g.save.game.id) return dreamOf(g.save.game.id);
    if (a === 'half') return LAST;
    if (+a) return ORDER[+a];
    return a === 'learn' || !g.book.seen[BEFORE.id] ? BEFORE : ORDER[0];
  }

  // Begin decoding under the fade. The live game waits under cover if
  // necessary. A replay or a test that already has the art stays synchronous.
  warm(d) {
    if (d) this.g.chapterArt?.prepare(d).catch(() => {}); // retry at the door
  }

  withArt(d, go) {
    const g = this.g,
      art = g.chapterArt;
    const start = () => {
      art?.keep(d, g.trial?.owner.save.book.end || g.book.end);
      go();
    };
    if (!art || art.has(d)) return start();
    const old = g.mode;
    g.mode = 'pause';
    art.prepare(d).then(
      () => {
        g.mode = old;
        start();
      },
      (error) => {
        console.warn('画卷', d.id, error);
        const panel = g.ui.stat;
        g.ui.fade(0, 180);
        panel.classList.add('on');
        panel.innerHTML =
          '<section><h2>画卷未能载入</h2><div class="menu">' +
          button('again', '重试') +
          button('title', '回到开头') +
          '</div></section>';
        g.menu.open([...panel.querySelectorAll('button')], (a) => {
          panel.classList.remove('on');
          if (a === 'title') return this.home();
          g.mode = old;
          this.dark(180);
          this.withArt(d, go);
        });
      },
    );
  }

  // a: go on, new, learn, xu (the opening again), slips, half (the last half inch again), or the place of a dream in the line
  begin(a) {
    const g = this.g;
    g.snd.unlock();
    if (a === 'slips') {
      this.rack();
      return;
    }
    g.ui.titleScreen?.depart();
    g.sfx('sheath');
    const target = this.destination(a);
    if (a !== 'xu') this.warm(target);
    const film = !OPENING.old && (a === 'xu' || (a === 'new' && !g.book.seen.xu && !g.fast)),
      enter = () => this.withArt(target, () => this.start(a));
    g.ui.veil.style.background = film || a !== 'new' ? BLACK : WHITE;
    g.ui.fade(1, 500);
    setTimeout(
      async () => {
        if (!film) {
          await enter();
          return;
        }
        g.film.play('xu', OPENING, async () => {
          g.book.seen.xu = 1;
          g.save.keep();
          if (a === 'xu') {
            this.home();
            g.ui.fade(0, 1600);
          } else await enter();
        });
      },
      g.fast ? 0 : 560,
    );
  }

  start(a) {
    const g = this.g,
      p = g.player,
      old = g.save.game,
      back = a === 'go' && old.id,
      pick = this.destination(a),
      pro = a === 'new' && !g.fast;
    g.stat = {};
    this.loose = a === 'half';
    this.sum = back ? old.sum : null;
    this.from = back ? old.from : null;
    g.combat.restore(back || a === 'learn' || +a ? old.combat : null);
    if (back) {
      g.load(old.id, { x: old.x, y: old.y || 0 });
      Object.assign(g.stat, old.stat);
    } else if (this.loose) {
      this.kept = old;
      this.sum = g.book.sum || null;
      g.save.game = {
        ...old,
        id: undefined,
        told: Object.fromEntries(LAST.half.told.map((k) => [`${LAST.id}.${k}`, ALL])),
      };
      g.load(LAST.id, { x: LAST.half.x, y: 0 });
    } else {
      g.load(pick.id, pro ? { x: pick.level().opens, y: 0 } : null, pro);
      g.save.game = { ...(a === 'learn' ? old : {}), reach: old.reach, learnt: old.learnt };
    }
    g.ui.titleScreen = null;
    g.ui.title.style.opacity = 0;
    g.ui.title.classList.remove('inkTitle', 'depart');
    g.ui.title.innerHTML = '';
    g.mode = 'play';
    p.ctl = true;
    if (pro) {
      g.v.paper = 1;
      g.pro = new (g.dream.opening || Dawn)(g);
      p.hide = true;
      p.ctl = false;
      g.ui.show(false);
      g.snd.music(null);
      g.ui.fade(0, g.pro.fadeIn ?? 1500);
      return;
    }
    g.ui.fade(0, 1200);
    // Resuming the kneeling checkpoint restores the same quiet bridge as
    // the ending replay. Don't restart the fight HUD or music over it.
    if (this.loose || (back && g.scn.choice?.on)) return;
    g.ui.show(true);
    if (!back) this.announce();
    g.snd.music(g.dream.music);
  }

  learnt() {
    const g = this.g;
    g.save.put({ ...g.save.game, learnt: 1 });
    g.book.seen[BEFORE.id] = 1;
    g.save.keep();
    g.player.ctl = false;
    const road = this.rests(BEFORE) ? REST : ORDER[0];
    this.warm(road);
    this.dark(1100);
    g.after(1.2, () => {
      if (road === REST) {
        this.from = BEFORE.id;
        this.land(REST);
        return;
      }
      this.withArt(road, () => {
        g.mode = 'play';
        g.load(road.id);
        g.player.ctl = true;
        g.ui.fade(0, 1400);
        this.announce();
      });
    });
  }

  // ---- slips
  readSlip(d, i) {
    const g = this.g;
    g.save.findSlip(d, i);
    g.talk.slip(
      slipText(
        SLIPS.find((q) => q.d === d && q.i === i),
        g.save,
      ),
    );
  }

  rack() {
    const g = this.g,
      s = g.ui.stat,
      one = (q) => (g.save.hasSlip(q.d, q.i) ? strips(slipText(q, g.save)) : strips('', 1));
    g.sfx('slip');
    g.ui.title.style.opacity = 0;
    s.classList.add('on');
    s.innerHTML = `<section><h2>旧信</h2><div class="rack">${SLIPS.map((q) => `<div>${one(q)}</div>`).join('')}</div><div class="menu" style="display:grid;justify-items:center">${button('t', '放回去')}</div></section>`;
    g.menu.open(
      [...s.querySelectorAll('button')],
      () => {
        s.classList.remove('on');
        this.title();
      },
      {
        back: () => {
          s.classList.remove('on');
          this.title();
        },
      },
    );
  }

  // ---- inside a dream
  pauseGuide() {
    const g = this.g,
      p = g.player,
      combat = g.combat;
    const pad = labels(g.input);
    if (g.scn?.choice?.on) return '最后的半寸　← → 选择　' + (pad?.accept || 'Enter') + ' 确认';
    const J = pad?.J || 'J',
      K = pad?.K || 'K',
      L = pad?.L || 'L',
      U = pad?.U || 'U';
    return [
      '生命 ' + Math.ceil(p.hp) + ' / ' + p.maxHp + '　气 ' + Math.floor(p.mp) + ' / ' + p.maxMp,
      K + ' 穿行耗一格　迎红退气　白光按 ' + (pad?.guard || J) + ' 格挡回气',
      (g.challenge ? (pad?.guard ? J + ' 斩击　' : '') + '挑战　等收招再破刃' : J + ' 四连破刃') +
        '　' +
        L +
        ' 归鞘断痕',
      pad?.heavy
        ? (combat.hasHeavy ? pad.heavy + ' 重击，单按蓄满　' : '') + '空中 ' + pad.heavy + ' 落斩'
        : combat.hasHeavy
          ? '地面 ↓ + ' + J + ' 蓄力重击　破刃后蓄满追击'
          : '',
      combat.hasButterfly ? U + ' 化蝶　按一次连穿三次，自动归鞘' : '',
      pad ? pad.Space + ' 跳跃　' + pad.H + ' 喝药　' + pad.accept + ' 确认　' + pad.back + ' 返回' : '',
    ]
      .filter(Boolean)
      .join('<br>');
  }

  pause() {
    if (this.g.trial) return this.g.trial.panel();
    const g = this.g,
      s = g.ui.stat;
    g.mode = 'pause';
    g.combat.queued = 0;
    g.combat.audio.pause();
    g.snd.duck(true);
    s.classList.add('on');
    const guide = this.pauseGuide();
    s.innerHTML = `<section><h2>歇</h2><p class="combatGuide">${guide}</p><div class="menu" style="margin-top:5vh;display:grid;gap:.8em;justify-items:center">${button('r', '继续')}${g.lesson ? button('s', '跳过学步') : button('c', '回到上一处白纸')}${button('t', '回到开头')}</div></section>`;
    const leave = (a) => {
      s.classList.remove('on');
      g.snd.duck(false);
      g.mode = 'play';
      if (a === 'r') g.combat.audio.resume();
      if (a === 'c') this.wake();
      if (a === 's') this.learnt();
      if (a === 't') this.home();
    };
    g.menu.open([...s.querySelectorAll('button')], leave, { back: () => leave('r') });
  }

  store() {
    const g = this.g,
      id = g.dream.id,
      far = g.save.game.reach;
    if (this.loose || g.trial) return;
    g.save.put({
      id,
      x: g.check.x,
      y: g.check.y,
      wings: g.player.maxWings,
      combat: { ...g.combat.record },
      reach: placeOf(id) > placeOf(far) ? id : far,
      learnt: 1,
      sum: this.sum,
      stat: g.stat,
      from: id === REST.id ? this.from : undefined,
      told: g.save.game.told,
    });
  }

  // again from the last white page
  wake() {
    const g = this.g,
      d = g.stat.deaths;
    g.player.flaskMax = flasks(g.bossFoe ? (g.bossFoe.relief ?? g.tries) : 0);
    g.load(g.dream.id, g.check);
    g.stat.deaths = d;
    g.player.ctl = true;
  }

  // ---- from one dream to the next, through the film that leads there; not every dream has one
  get next() {
    const d = this.g.dream;
    return nextOf(d === REST ? dreamOf(this.from) : d);
  }

  // has the courtyard something to say about this dream that it has not said tonight?
  rests(d) {
    return !!REST.words.said[d.id] && this.g.save.told(`${REST.id}.${d.id}`) !== ALL;
  }

  reel(d = this.next) {
    if (d && d.words.film && !d.words.film.old) this.g.film.ready(d.id);
  }

  show(d, then) {
    if (d.words.film && !d.words.film.old) this.g.film.play(d.id, d.words.film, then);
    else then();
  }

  leave() {
    const g = this.g,
      p = g.player,
      from = g.dream,
      rest = this.rests(from),
      d = this.next;
    p.ctl = false;
    if (!rest && !d) {
      this.ending();
      return;
    }
    this.reel(d);
    this.warm(rest ? REST : d);
    this.dark(1300);
    g.after(1.5, () => {
      if (from !== REST) this.count(g.stat);
      if (rest) {
        this.from = from.id;
        this.land(REST);
      } else this.show(d, () => this.land(d));
    });
  }

  // at the beginning of the next place
  land(d) {
    this.withArt(d, () => {
      const g = this.g,
        p = g.player;
      g.mode = 'play';
      g.load(d.id);
      this.store();
      p.ctl = true;
      g.ui.show(true);
      g.ui.fade(0, 1900);
      this.announce();
      g.snd.music(g.dream.music);
    });
  }

  count(s) {
    const S = (this.sum = this.sum || {});
    for (const k of ['t', 'kills', 'hurt', 'silent', 'hulls', 'deaths']) S[k] = (S[k] || 0) + (s[k] || 0);
    S.best = Math.max(S.best || 0, s.best || 0);
  }

  // ---- it is over. how: which of the two it was, if the last dream has two
  ending(how) {
    const g = this.g,
      { book, save } = g;
    if (!this.loose) this.count(g.stat);
    g.stat = { deaths: 0 };
    g.player.ctl = false;
    g.mode = 'end';
    g.ui.show(false);
    g.snd.duck(false);
    g.snd.music(null);
    const S = (book.sum = this.sum || {});
    book.last = { kills: S.kills, best: S.best };
    if (how) book.end = how;
    if (!this.loose) {
      book.runs++;
      save.put({ reach: LAST.id, learnt: 1, sum: S, done: 1, combat: { ...g.combat.record } });
    } else this.closeReplay();
    save.keep();
    this.closing();
  }

  closing() {
    const g = this.g;
    g.ui.tell(null);
    g.ui.veil.style.background = WHITE;
    g.ui.fade(1, 2600);
    g.after(3.3, () => {
      g.snd.music('calm');
      g.ui.last('间蝶');
    });
    g.after(9, () => this.results());
  }

  results() {
    const g = this.g,
      S = this.sum || {},
      s = g.ui.stat,
      m = Math.floor((S.t || 0) / 60),
      c = Math.floor((S.t || 0) % 60),
      n = SLIPS.filter((q) => g.save.hasSlip(q.d, q.i)).length,
      row = ([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`;
    const rows = [
      ['梦长', `${m} 分 ${String(c).padStart(2, '0')} 秒`],
      ['断', S.kills || 0],
      ['一鞘最多', S.best || 0],
      ['无声', S.silent || 0],
      ['成界', S.hulls || 0],
      ['旧信', `${n} / ${SLIPS.length}`],
      ['重来', woke(S.deaths)],
    ];
    g.ui.last(null);
    s.classList.add('on', 'white');
    s.innerHTML = `<section><dl>${rows.map(row).join('')}</dl><div class="menu" style="display:grid;justify-items:center">${button('t', (LAST.words.again || {})[g.book.end] || '再入梦')}</div></section>`;
    g.menu.open([...s.querySelectorAll('button')], () => {
      s.classList.remove('on', 'white');
      this.sum = null;
      this.home();
      g.ui.fade(0, 1400);
    });
  }
}
