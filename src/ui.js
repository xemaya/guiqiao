// Each full celadon interval pays for one ordinary crossing.
import { vitals, vial, qiBrush, endAt } from './vitals.js';
import { TUNE, isBroken } from './combat/tuning.js';
import CSS from './ui.css';
import OPENING from './opening/style.css';
const buttons = { J: 'X', K: 'B', L: 'Y', H: 'LB', U: 'RS', W: '↑', S: '↓', A: '←', D: '→', 'A/D': '←/→', Space: 'A' };

function guardCue(b, rule) {
  if (!b.g?.challenge) return rule.answer;
  return b.challengeCue || (b.challengeWindow === false ? '等破绽' : rule.answer);
}

export class UI {
  constructor(g) {
    this.g = g;
    this.el = document.getElementById('ui');
    const st = document.createElement('style');
    st.textContent = CSS + OPENING;
    document.head.append(st);
    this.el.innerHTML = `${vitals}<div class="keys"></div><div class="combo"><b></b><span>斩</span></div><div class="hint"></div><div class="lesson"></div><div class="press"></div><div class="boss"><div class="bossTitle"><i class="wardName"></i><b></b><i class="wardCue"></i></div><div class="bar"><s></s><u></u><i class="banked"></i></div><div class="bladeTrack"><div class="bladeValue"></div><span></span></div></div><div class="pops"></div><div class="card"><section><div></div><p></p></section><blockquote></blockquote></div><div class="veil"></div><div class="nap"><img alt=""></div><div class="fin"></div><div class="title"></div><div class="stat"></div>`;
    const q = (s) => this.el.querySelector(s);
    this.hp = q('.hp');
    this.lifeTrack = q('.lifeTrack');
    this.lifeEnd = q('.lifeEnd');
    this.qiBrush = q('.qiBrush');
    this.readout = q('.dashCount');
    this.breath = q('.breath');
    this.qi = q('.qiTrack');
    this.qiFull = q('.qiFull');
    this.dashKey = q('.dashCount kbd');
    this.dashCount = q('.dashCount b');
    this.ultKey = q('.transform kbd');
    this.drinkKey = q('.yao kbd');
    this.bottles = q('.bottles');
    this.qiNow = q('.qiNow');
    this.ticks = q('.qiTicks');
    this.qiLabel = q('.qiLabel');
    this.focus = q('.transform');
    this.ring = q('.chargeRing');
    this.blade = q('.bladeTrack');
    this.bladeValue = q('.bladeValue');
    this.bladeLabel = this.blade.querySelector('span');
    this.yao = q('.yao');
    this.vitalParts = [this.lifeTrack, this.breath, this.focus, this.yao];
    this.coveringKnot = 0;
    this.capacity = -1;
    this.now = q('.now');
    this.lag = q('.lag');
    this.hint = q('.hint');
    this.boss = q('.boss');
    this.wardName = q('.wardName');
    this.wardCue = q('.wardCue');
    this.banked = q('.banked');
    this.pops = q('.pops');
    this.card = q('.card');
    this.veil = q('.veil');
    this.title = q('.title');
    this.stat = q('.stat');
    this.combo = q('.combo');
    this.keys = q('.keys');
    this.less = q('.lesson');
    this.prs = q('.press');
    this.napE = q('.nap');
    this.fin = q('.fin');
    this.hint.addEventListener('click', () => {
      if (g.mode === 'play' && g.pro?.shaped && g.pro.n === 1) g.key('sheath');
    });
    this.lagV = 1;
    this.lagWait = 0;
    this.pl = [];
  }

  life(v, dt) {
    if (v !== this.hv) {
      // Let even a small hit register before the red catches up. Healing
      // never leaves a strip of apparent damage ahead of the new value.
      this.lagWait = v < this.hv ? 0.14 : 0;
      if (v > this.hv) {
        this.lagV = v;
        this.lag.style.transform = 'scaleX(' + v + ')';
      }
      this.hv = v;
      this.now.style.transform = 'scaleX(' + v + ')';
      this.lifeEnd.style.transform = endAt(v);
      this.lifeTrack.classList.toggle('whole', v >= 1);
      this.lifeTrack.classList.toggle('empty', v <= 0);
      const percent = Math.ceil(v * 100 - 1e-6);
      if (percent !== this.lifePercent) {
        this.lifePercent = percent;
        this.lifeTrack.setAttribute('aria-valuenow', percent);
      }
    }
    if (this.lagWait > 0) this.lagWait -= dt;
    else if (this.lagV > v && dt > 0) {
      this.lagV = Math.max(v, this.lagV - dt * 0.54);
      this.lag.style.transform = 'scaleX(' + this.lagV + ')';
    }
  }

  combat(p, combat) {
    const flying = !!combat.ultimate;
    if (this.flying !== flying) {
      this.flying = flying;
      this.el.classList.toggle('metamorphosis', flying);
    }
    if (this.encounter) {
      const { at, duration } = this.encounter,
        who = this.g.bossFoe;
      const age = this.g.t - at;
      // A short entrance can hand control back in half a second. Allow
      // another beat to read the name, but never cover the opening attack.
      if (
        !who ||
        who.over ||
        this.g.talk.on ||
        age >= duration ||
        (who.st === 'fight' && (age >= 0.8 || who.move || combat.tells.size || this.g.talk.barks.length))
      ) {
        this.encounter = null;
        this.card.classList.remove('on');
      }
    }
    const pad = this.g.input.device === 'pad';
    if (this.pad !== pad) {
      this.pad = pad;
      this.iconWidth = undefined;
      this.dashKey.textContent = pad ? 'B' : 'K';
      this.drinkKey.textContent = pad ? 'LB' : 'H';
      this.ultKey.textContent = pad ? 'RS' : 'U';
    }
    const inkFlash = (this.g.v?.ink || 0) > 0.5;
    if (inkFlash !== this.inkFlash) {
      this.inkFlash = inkFlash;
      this.el.classList.toggle('inkFlash', inkFlash);
    }
    const paper = inkFlash || (this.g.dream?.id === 'paper' && (this.g.scn?.dawn || 0) < 0.5);
    if (paper !== this.paper) {
      this.paper = paper;
      this.el.classList.toggle('paperCut', paper);
    }
    const showCount = this.g.book?.showDashes === true;
    if (this.showCount !== showCount) {
      this.showCount = showCount;
      this.readout.classList.toggle('on', showCount);
    }
    const free = !!combat.armed?.gap?.freeQi;
    if (p.mp !== this.lastMp || p.maxMp !== this.lastCapacity || this.free !== free) {
      if (p.maxMp !== this.lastCapacity) {
        const { art, ticks } = qiBrush(p.maxMp);
        this.qi.setAttribute('aria-valuemax', p.maxMp);
        this.qiBrush.innerHTML = art;
        this.ticks.innerHTML = ticks;
      }
      const n = Math.floor((p.mp + 1e-6) / TUNE.dash);
      if (this.dashes !== n || p.maxMp !== this.lastCapacity || this.free !== free) {
        // The last crossing through an armed pillar costs nothing. A player
        // with an empty reservoir must not be told to wait for qi here.
        this.free = free;
        this.dashes = n;
        this.breath.classList.toggle('dry', n === 0 && !free);
        this.dashCount.textContent = free ? '免' : '×' + n;
        this.qiFull.style.transform = 'scaleX(' + (n * TUNE.dash) / p.maxMp + ')';
      }
      this.lastCapacity = p.maxMp;
      this.lastMp = p.mp;
      this.qiNow.style.transform = 'scaleX(' + Math.min(1, p.mp / p.maxMp) + ')';
      const points = Math.floor(p.mp + 1e-6);
      if (points !== this.points) {
        this.points = points;
        this.qi.setAttribute('aria-valuenow', points);
      }
    }
    const k = combat.hasButterfly;
    if (this.unlocked !== k) {
      this.unlocked = k;
      this.focus.style.display = k ? 'grid' : 'none';
      this.iconWidth = undefined;
    }
    const knot = this.g.bossFoe?.knot;
    if (knot?.aim || combat.tells?.size || this.coveringKnot) this.revealKnot(knot, combat.tells);
    if (k && !flying && this.focusValue !== combat.focus) {
      this.focusValue = combat.focus;
      const value = (combat.focus * 100) / TUNE.focus.max;
      this.ring.style.strokeDashoffset = 100 - value;
      this.focus.style.setProperty('--wing', 0.62 + 0.0038 * value);
      this.focus.setAttribute('aria-valuenow', value);
      this.focus.classList.toggle('ready', value >= 100);
    }
    const b = this.g.bossFoe,
      duel = b?.duelStatus;
    const quiet = !!duel?.quiet;
    if (this.lastExchange !== quiet) {
      this.boss.classList.toggle('disarmed', quiet);
      this.lastExchange = quiet;
    }
    if (this.paperDuel !== !!duel) {
      this.boss.classList.toggle('paperDuel', !!duel);
      this.paperDuel = !!duel;
    }
    if (b && !b.over && b.need) {
      const down = isBroken(b),
        rule = b.G?.school ? b.G : null;
      const ratio = down ? b.stunT / (b.breakTime || 2.3) : rule ? b.left / rule.n : (duel?.ratio ?? b.poise / b.need);
      this.bladeValue.style.transform = 'scaleX(' + Math.max(0, Math.min(1, ratio)) + ')';
      this.blade.classList.toggle('broken', down);
      const label = down ? (b.payoff && combat.hasHeavy ? (pad ? '破刃　↓ X' : '破刃　↓ J') : '破刃') : '';
      if (this.bladeLabel.textContent !== (rule || duel ? '' : label))
        this.bladeLabel.textContent = rule || duel ? '' : label;
      const part = rule && !down ? rule.n : duel?.parts || 1;
      if (this.split !== part) {
        this.split = part;
        this.blade.classList.toggle('divided', part > 1);
        this.blade.style.setProperty('--section', 100 / part + '%');
      }
      const name = rule ? (down ? '破刃' : rule.school + '　' + Math.ceil(b.left) + ' / ' + rule.n) : duel?.name || '';
      const instruction = rule
        ? down
          ? b.belly && b.gap === b.belly
            ? '穿腹归鞘'
            : b.payoff && combat.hasHeavy
              ? '↓ J　蓄力'
              : '追击'
          : guardCue(b, rule)
        : duel?.cue || '';
      const cue = pad && instruction ? instruction.replace(/\b[JKLUHWSAD]\b/g, (k) => buttons[k]) : instruction;
      if (this.wardName.textContent !== name) this.wardName.textContent = name;
      if (this.wardCue.textContent !== cue) this.wardCue.textContent = cue;
      this.boss.classList.toggle('openGuard', !!(rule || duel) && down);
      const v = rule ? Math.min(b.hp, b.banked) / b.maxHp : 0;
      this.banked.style.transform = 'translateX(' + (b.hp / b.maxHp - 1) * 100 + '%) scaleX(' + v + ')';
    }
  }

  // A knot or a weapon glint can pass under more than one stroke. Fade
  // only those layers. Cache screen bounds until the layout changes.
  revealKnot(knot, tells) {
    let hidden = 0;
    if ((knot?.aim || tells?.size) && this.focus.getBoundingClientRect) {
      if (this.iconWidth !== innerWidth || this.iconHeight !== innerHeight || this.iconLesson !== this.lk) {
        this.iconWidth = innerWidth;
        this.iconHeight = innerHeight;
        this.iconLesson = this.lk;
        this.vitalBounds = this.vitalParts.map((e) => e.getBoundingClientRect?.());
      }
      const { cam, r } = this.g;
      const cover = (x, y, radius) => {
        if (!Number.isFinite(x + y)) return;
        const [u, v] = cam.project(r, x, y);
        const sx = u * innerWidth,
          sy = (1 - v) * innerHeight;
        const pad = (innerHeight * cam.zoom * radius) / (2 * r.halfH);
        for (let i = 0; i < this.vitalBounds.length; i++) {
          const rect = this.vitalBounds[i];
          if (!rect || rect.width === 0) continue;
          if (sx > rect.left - pad && sx < rect.right + pad && sy > rect.top - pad && sy < rect.bottom + pad)
            hidden |= 1 << i;
        }
      };
      if (knot?.aim) cover(knot.x, knot.cy, 39);
      if (tells?.size)
        for (const [e, tell] of tells) {
          const tip = tell.point ? tell.point() : e.rig?.j?.tip;
          if (tip) cover(tip[0], tip[1], tell.melee ? 44 : 31);
        }
    }
    if (hidden === this.coveringKnot) return;
    for (let i = 0; i < this.vitalParts.length; i++)
      if ((hidden ^ this.coveringKnot) & (1 << i))
        this.vitalParts[i].classList.toggle('behindKnot', !!(hidden & (1 << i)));
    this.coveringKnot = hidden;
  }

  shortBreath() {
    this.qi.animate([{ transform: 'translateX(-4px)' }, { transform: 'translateX(4px)' }, { transform: 'none' }], 150);
    this.qiLabel.animate(
      [
        { color: '#ffaf6c', transform: 'scale(1.4)' },
        { color: '#d6faf2', transform: 'none' },
      ],
      370,
    );
  }

  flasks(max, n, low) {
    if (!max) n = 0;
    if (this.capacity === max && this.flaskCount === n && this.low === low) return;
    if (this.capacity !== max || Boolean(this.flaskCount) !== Boolean(n)) this.iconWidth = undefined;
    if (this.capacity !== max) {
      this.capacity = max;
      this.bottles.innerHTML = vial.repeat(max);
      this.vials = [...this.bottles.querySelectorAll('u')];
      this.yao.classList.toggle('packed', !!max);
    }
    this.low = low;
    this.flaskCount = n;
    this.hp.classList.toggle('low', low);
    this.yao.classList.toggle('need', !!(low && n));
    this.yao.classList.toggle('spent', n === 0);
    this.yao.setAttribute('aria-label', '药瓶 ' + n + ' / ' + max);
    this.vials.forEach((e, i) => e.classList.toggle('off', i >= n));
  }

  gotFlask() {
    this.vials?.[this.g.player.flask - 1]?.animate(
      [{ transform: 'translateY(-24%) scale(1.2)' }, { transform: 'none' }],
      { duration: 370, easing: 'ease-out' },
    );
  }

  shakeFlask() {
    this.yao.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], 160);
  }

  show(v) {
    this.yao.style.opacity = this.hp.style.opacity = v ? 1 : 0;
    this.keys.style.opacity = v ? 0.62 : 0;
  }

  shake() {
    this.hp.animate([{ transform: 'translateX(-5px)' }, { transform: 'translateX(5px)' }, { transform: 'none' }], 160);
  }

  tell(h) {
    // Stage asks again on every world step, even after Talk hid the hint.
    const talk = this.g.talk;
    if (talk?.on || (talk?.along && !h?.besideSpeech) || talk?.reading || this.g.bossFoe?.st === 'intro') h = null;
    const pad = this.g.input?.device === 'pad';
    if (h === this.cur && this.promptPad === pad) return;
    this.promptPad = pad;
    this.cur = h;
    this.hint.classList.toggle('on', !!h);
    this.hint.classList.toggle('besideSpeech', !!h?.besideSpeech);
    if (h) {
      let s = '';
      for (const q of h.k)
        s += Array.isArray(q)
          ? q.length === 2 && q[1] === ''
            ? `<span class="cue${q[0] === '红光' ? ' red' : q[0] === '白光' ? ' white' : ''}">${q[0]}</span>`
            : q.map((k) => `<kbd>${pad ? buttons[k] || k : k}</kbd>`).join('')
          : `<i>${q}</i>`;
      this.hint.innerHTML = (h.big ? `<div class="big">${h.big}</div>` : '') + `<div class="row">${s}</div>`;
    }
  }

  // one lesson: its name, the keys in order, one line, and how often it still has to be done
  lesson(L, i = 0, n = 1) {
    const e = this.less;
    e.classList.toggle('on', !!L);
    this.lk = -1;
    if (!L) return;
    e.innerHTML = `<h3>${L.name}</h3><div class="row">${L.keys.map((q) => (Array.isArray(q) ? `<span>${q.map((k) => `<kbd data-k="${k}">${k}</kbd>`).join('')}</span>` : `<i>${q}</i>`)).join('')}</div><p>${L.line}</p>${L.need ? '<p style="margin-top:1.4vh">' + '<b></b>'.repeat(L.need) + '</p>' : ''}<small>第${'一二三四五六'[i]}课，共${'一二三四五六'[n - 1]}课　按 ${this.g.input.device === 'pad' ? 'View / Select' : 'Enter'} 跳过这一课</small>`;
  }

  lessonKey(i) {
    if (i === this.lk) return;
    this.lk = i;
    [...this.less.querySelectorAll('.row > *')].forEach((s, k) =>
      s.classList.toggle('hot', k === i && s.tagName === 'SPAN'),
    );
  }

  lessonDots(n) {
    [...this.less.querySelectorAll('b')].forEach((s, k) => s.classList.toggle('ok', k < n));
  }

  press(k) {
    this.prs.classList.toggle('on', !!k);
    this.prs.classList.toggle('red', k === 'K');
    this.prs.innerHTML = k ? `<kbd>${k}</kbd>` : '';
  }

  // cells: into how many the bar is parted, for whoever is counted and not worn down
  bossBar(name, v, cells = 0) {
    const on = name !== null;
    this.boss.classList.toggle('on', on);
    this.boss.style.setProperty('--cells', cells || 1);
    this.boss.classList.toggle('cells', !!cells);
    this.hint.style.bottom = on ? 'max(13.5vh, 4.6vh + 54px)' : '';
    if (on) {
      if (this.bn !== name) {
        this.bn = name;
        this.boss.querySelector('b').textContent = name;
      }
      const t = `scaleX(${Math.max(0, v)})`;
      this.boss.querySelector('u').style.transform = t;
      this.boss.querySelector('s').style.transform = t;
    }
  }

  // big brush words
  pop(x, y, s, o = {}) {
    const e = document.createElement('div');
    e.className = 'pop';
    e.textContent = s;
    const sz = o.size || 13;
    Object.assign(e.style, {
      left: x * 100 + '%',
      top: y * 100 + '%',
      fontSize: `clamp(40px,${sz}vh,${sz * 14}px)`,
      color: o.color || '#0b0a0c',
      letterSpacing: o.ls || '.06em',
      textShadow: o.glow || 'none',
      writingMode: o.vert ? 'vertical-rl' : '',
    });
    this.pops.append(e);
    const L = o.life || 900;
    e.animate(
      [
        { opacity: 0, transform: 'translate(-50%,-50%) scale(1.5)', filter: 'blur(6px)' },
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1)', filter: 'blur(0)', offset: 0.1 },
        { opacity: 1, transform: 'translate(-50%,-50%) scale(1.03)', filter: 'blur(0)', offset: 0.7 },
        { opacity: 0, transform: 'translate(-50%,-50%) scale(1.08)', filter: 'blur(4px)' },
      ],
      { duration: L, easing: 'cubic-bezier(.2,.8,.2,1)' },
    ).onfinish = () => e.remove();
  }

  count(n) {
    this.combo.style.opacity = n >= 2 ? 1 : 0;
    if (n >= 2 && n !== this.cn) {
      this.combo.firstChild.textContent = n;
      this.combo.firstChild.animate([{ transform: 'scale(1.35)' }, { transform: 'none' }], {
        duration: 160,
        easing: 'ease-out',
      });
    }
    this.cn = n;
  }

  // its name, where that is, and a line of 庄子 beside it: | begins the next column
  chapter(a, b, ms = 3200, verse = '') {
    const who = this.g.bossFoe;
    this.encounter = who ? { at: this.g.t, duration: Math.min(ms / 1000, 1.55) } : null;
    this.card.classList.toggle('encounter', !!who);
    this.card.classList.toggle('bankTitle', this.g.level?.id === 'learn' && a === this.g.dream.name);
    this.card.querySelector('div').textContent = a;
    this.card.querySelector('p').textContent = b || '';
    this.card.querySelector('blockquote').innerHTML = verse
      .replaceAll('，', '<span class="pt">，</span>')
      .replaceAll('|', '<br>');
    this.card.classList.add('on');
    clearTimeout(this.ct);
    if (!who) this.ct = setTimeout(() => this.card.classList.remove('on'), ms);
  }

  // the room between two dreams, one breath long
  nap(n) {
    const e = this.napE;
    if (n === null) {
      e.classList.remove('on');
      return;
    }
    const i = e.firstChild;
    i.src = `assets/art/room_${'abcd'[n % 4]}.webp`;
    i.style.animation = 'none';
    void i.offsetWidth;
    i.style.animation = '';
    e.classList.add('on');
  }

  last(s) {
    const e = this.fin;
    e.classList.toggle('on', !!s);
    if (s) e.innerHTML = [...s].map((c, i) => `<span style="animation-delay:${i * 0.5}s">${c}</span>`).join('');
  }

  fade(v, ms = 500) {
    this.veil.style.transitionDuration = ms + 'ms';
    this.veil.style.opacity = v;
  }
}
