// Keep the play plane clear. The white stroke is health, each celadon interval is one K.
import { TUNE, isBroken } from './combat/tuning.js';
import CSS from './ui.css';
import OPENING from './opening/style.css';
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
    this.el.innerHTML = `<div class="hp"><svg viewBox="0 0 330 26" preserveAspectRatio="none"><path d="M3 15 C60 7 180 20 327 11" stroke="#05060a" stroke-opacity=".55" stroke-width="13" fill="none" stroke-linecap="round"/><path class="lag" d="M3 15 C60 7 180 20 327 11" stroke="#e8573a" stroke-width="7" fill="none" pathLength="100"/><path class="now" d="M3 15 C60 7 180 20 327 11" stroke="#f6f1e4" stroke-width="7.5" fill="none" pathLength="100"/></svg>
      <div class="qiTrack"><div class="qiNow"></div><div class="qiTicks"></div></div>
      <div class="qiLabel">气</div>
      <div class="transform"><div class="chargeRing"></div><div class="transformText">蝶</div><small>U</small></div>
      </div><div class="yao"></div><div class="keys"></div><div class="combo"><b></b><span>斩</span></div><div class="hint"></div><div class="lesson"></div><div class="press"></div><div class="boss"><div class="bossTitle"><i class="wardName"></i><b></b><i class="wardCue"></i></div><div class="bar"><s></s><u></u><i class="banked"></i></div><div class="bladeTrack"><div class="bladeValue"></div><span></span></div></div><div class="pops"></div><div class="card"><section><div></div><p></p></section><blockquote></blockquote></div><div class="veil"></div><div class="nap"><img alt=""></div><div class="fin"></div><div class="title"></div><div class="stat"></div>`;
    const q = (s) => this.el.querySelector(s);
    this.hp = q('.hp');
    this.qi = q('.qiTrack');
    this.qiNow = q('.qiNow');
    this.ticks = q('.qiTicks');
    this.qiLabel = q('.qiLabel');
    this.focus = q('.transform');
    this.ring = q('.chargeRing');
    this.blade = q('.bladeTrack');
    this.bladeValue = q('.bladeValue');
    this.bladeLabel = this.blade.querySelector('span');
    this.yao = q('.yao');
    this.yk = '';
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
    this.pl = [];
  }

  life(v, dt) {
    if (v !== this.hv) {
      this.hv = v;
      this.now.style.strokeDasharray = `${v * 100} 200`;
    }
    if (this.lagV > v) {
      this.lagV = Math.max(v, this.lagV - dt * 0.35);
      this.lag.style.strokeDasharray = `${this.lagV * 100} 200`;
    } else if (this.lagV < v) {
      this.lagV = v;
      this.lag.style.strokeDasharray = `${v * 100} 200`;
    }
  }

  combat(p, combat) {
    this.el.classList.toggle('metamorphosis', !!combat.ultimate);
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
    if (p.maxMp !== this.lastCapacity) {
      this.lastCapacity = p.maxMp;
      this.ticks.style.backgroundSize = (TUNE.dash / p.maxMp) * 100 + '% 100%';
    }
    if (p.mp !== this.lastMp || p.maxMp !== this.scaleMp) {
      this.lastMp = p.mp;
      this.scaleMp = p.maxMp;
      this.qiNow.style.transform = 'scaleX(' + Math.min(1, p.mp / p.maxMp) + ')';
      this.qi.classList.toggle('dry', !p.canDash);
    }
    const k = combat.hasButterfly;
    if (this.unlocked !== k) {
      this.unlocked = k;
      this.focus.style.display = k ? 'grid' : 'none';
    }
    const knot = this.g.bossFoe?.knot;
    if (knot || this.coveringKnot) this.revealKnot(k && knot);
    if (k) {
      const value = combat.ultimate ? 1 - combat.ultimate.progress : combat.focus / TUNE.focus.max;
      this.ring.style.setProperty('--full', value * 360 + 'deg');
      this.focus.classList.toggle('ready', combat.focus >= TUNE.focus.max);
    }
    const b = this.g.bossFoe;
    if (b && !b.over && b.need) {
      const down = isBroken(b),
        rule = b.G?.school ? b.G : null;
      const ratio = down ? b.stunT / (b.breakTime || 2.3) : rule ? b.left / rule.n : b.poise / b.need;
      this.bladeValue.style.transform = 'scaleX(' + Math.max(0, Math.min(1, ratio)) + ')';
      this.blade.classList.toggle('broken', down);
      const label = down ? (b.payoff && combat.hasHeavy ? '破刃　↓ J' : '破刃') : '';
      if (this.bladeLabel.textContent !== (rule ? '' : label)) this.bladeLabel.textContent = rule ? '' : label;
      const part = rule && !down ? rule.n : 1;
      if (this.split !== part) {
        this.split = part;
        this.blade.classList.toggle('divided', part > 1);
        this.blade.style.setProperty('--section', 100 / part + '%');
      }
      const name = rule ? (down ? '破刃' : rule.school + '　' + Math.ceil(b.left) + ' / ' + rule.n) : '';
      const cue = rule
        ? down
          ? b.belly && b.gap === b.belly
            ? '穿腹归鞘'
            : b.payoff && combat.hasHeavy
              ? '↓ J　蓄力'
              : '追击'
          : guardCue(b, rule)
        : '';
      if (this.wardName.textContent !== name) this.wardName.textContent = name;
      if (this.wardCue.textContent !== cue) this.wardCue.textContent = cue;
      this.boss.classList.toggle('openGuard', !!rule && down);
      const v = rule ? Math.min(b.hp, b.banked) / b.maxHp : 0;
      this.banked.style.transform = 'translateX(' + (b.hp / b.maxHp - 1) * 100 + '%) scaleX(' + v + ')';
    }
  }

  // The charge ring can hide the very knot the player needs to cut.
  // Measure that icon once per viewport, leaving life and qi in place.
  revealKnot(knot) {
    let covered = false;
    if (knot?.aim && this.focus.getBoundingClientRect) {
      const { cam, r } = this.g;
      if (this.iconWidth !== innerWidth || this.iconHeight !== innerHeight) {
        this.iconWidth = innerWidth;
        this.iconHeight = innerHeight;
        this.iconBox = this.focus.getBoundingClientRect();
      }
      const [u, v] = cam.project(r, knot.x, knot.cy);
      const x = u * innerWidth,
        y = (1 - v) * innerHeight;
      const pad = (innerHeight * cam.zoom * 38) / (2 * r.halfH);
      const { left, right, top, bottom } = this.iconBox;
      covered = x > left - pad && x < right + pad && y > top - pad && y < bottom + pad;
    }
    if (this.coveringKnot !== covered) {
      this.coveringKnot = covered;
      this.focus.classList.toggle('behindKnot', covered);
    }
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
    const k = max + '/' + n + (low && n ? '!' : '');
    if (k === this.yk) return;
    this.yk = k;
    this.yao.innerHTML = max ? '<u></u>'.repeat(max) + '<kbd>H</kbd>' : '';
    [...this.yao.querySelectorAll('u')].forEach((e, i) => e.classList.toggle('off', i >= n));
    this.yao.classList.toggle('need', !!(low && n));
  }

  gotFlask() {
    this.yao.animate([{ transform: 'scale(1.3)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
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
    if (h === this.cur) return;
    this.cur = h;
    this.hint.classList.toggle('on', !!h);
    this.hint.classList.toggle('besideSpeech', !!h?.besideSpeech);
    if (h) {
      let s = '';
      for (const q of h.k)
        s += Array.isArray(q)
          ? q.length === 2 && q[1] === ''
            ? `<span class="cue${q[0] === '红光' ? ' red' : q[0] === '白光' ? ' white' : ''}">${q[0]}</span>`
            : q.map((k) => `<kbd>${k}</kbd>`).join('')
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
    e.innerHTML = `<h3>${L.name}</h3><div class="row">${L.keys.map((q) => (Array.isArray(q) ? `<span>${q.map((k) => `<kbd data-k="${k}">${k}</kbd>`).join('')}</span>` : `<i>${q}</i>`)).join('')}</div><p>${L.line}</p>${L.need ? '<p style="margin-top:1.4vh">' + '<b></b>'.repeat(L.need) + '</p>' : ''}<small>第${'一二三四五六'[i]}课，共${'一二三四五六'[n - 1]}课　按 Enter 跳过这一课</small>`;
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
