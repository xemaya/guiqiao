import { TUNE as T, progress, skills, sealCount } from './tuning.js';
import { grant, supporting } from './qi.js';
import { Butterfly } from './butterfly.js';
import { prepareWings } from './wing-ink.js';
import { ButterflyAudio } from './sound.js';
import { drawSignals } from './signals.js';

// The quiet lift of a blade is visual only. The old glint is still the
// audible cue and the clock used by the practice room and reaction bot.
const LIFT = 0.14;

export class Combat {
  constructor(g) {
    this.g = g;
    this.audio = new ButterflyAudio(g.snd);
    this.record = progress();
    this.tells = new Map();
    this.load({});
  }

  load(dream) {
    this.audio.stop();
    this.dream = dream;
    this.ultimate = null;
    this.focus = 0;
    this.queued = 0;
    this.tells.clear();
    this.counter = null;
    this.armed = null;
    this.reflectionClock = 0;
    this.claimed = new WeakSet();
    this.apply();
  }

  restore(data) {
    this.record = progress(data);
    this.apply();
  }

  apply() {
    const p = this.g.player,
      r = this.record;
    p.maxHp = T.health + r.vitality * T.vitalityStep;
    p.maxMp = T.qi + r.breath * T.breathStep;
    p.hp = Math.min(p.maxHp, p.hp);
    p.mp = Math.min(p.maxMp, p.mp);
    p.maxWings = T.trailSlots;
    const available = skills(this.dream, r);
    this.hasHeavy = available.heavy;
    this.hasButterfly = available.butterfly;
    if (this.hasButterfly) {
      this.audio.prepare();
      prepareWings(this.g.r);
    }
    this.cutScale = 1 + sealCount(r.pillars) * T.pillarStep;
  }

  write() {
    this.apply();
    const save = this.g.save;
    if (this.g.mode !== 'play') return;
    if (save.game.id === this.g.dream.id) save.put({ ...save.game, combat: { ...this.record } });
    else if (this.g.check && !this.g.lesson && !this.g.pro) this.g.flow.store();
  }

  // Absolute ranks, not automatic rewards. Replaying a save or re-entering a room is idempotent.
  setRanks({ vitality, breath }) {
    const p = this.g.player;
    const next = progress({ ...this.record, vitality, breath });
    this.record.vitality = Math.max(this.record.vitality, next.vitality);
    this.record.breath = Math.max(this.record.breath, next.breath);
    const hp = p.maxHp,
      mp = p.maxMp;
    this.write();
    if (!p.dead) {
      p.hp += p.maxHp - hp;
      p.mp += p.maxMp - mp;
    }
  }

  unlock(skill) {
    if (skill !== 'heavy' && skill !== 'butterfly') return false;
    if (this.record[skill]) return false;
    this.record[skill] = true;
    this.write();
    return true;
  }

  armPillar(index, gap) {
    if (!Number.isInteger(index) || index < 1 || index > 6 || !gap || !gap.src) return false;
    if (this.record.pillars & (1 << (index - 1))) return false;
    this.armed = { index, gap };
    // A held key/buffered L from the previous phase isn't a fresh decision.
    this.g.player.buf.sheath = 0;
    gap.freeQi = true;
    return true;
  }

  // Only the player's L on an actual crossing of the armed gap can grant a chapter reward.
  atClick(seq) {
    if (!this.armed || seq !== this.g.seq || !seq.done || !seq.manual) return;
    const { index, gap } = this.armed;
    if (!seq.S.some((s) => s.gap === gap)) return;
    this.armed = null;
    const bit = 1 << (index - 1);
    if (this.record.pillars & bit) return;
    this.record.pillars |= bit;
    this.write();
    this.g.dream.onPillar?.(this.g, index);
  }

  step(dt) {
    this.reflectionClock -= dt;
    if (this.counter && (this.counter.time -= dt) <= 0) this.counter = null;
    for (const [e, tell] of this.tells) {
      tell.left -= dt;
      // The submerged assassin's weapon breaks the surface at a visible
      // point even while the body cannot be targeted.
      const hidden = e.hidden && !(tell.melee && tell.point && e.below);
      if (
        tell.left < 0 ||
        e.gone ||
        e.over ||
        hidden ||
        e.st === 'hurt' ||
        e.st === 'stun' ||
        (tell.melee && tell.phase !== e.phase)
      )
        this.tells.delete(e);
    }
  }

  // Called from the actual windup, never a timer. Only the final fraction
  // before the normal flash is visible. Short windups borrow no extra time.
  prepare(enemy, left, lead = 0.34, point) {
    const pre = left - lead;
    if (!(lead > 0 && pre > 0 && pre <= LIFT + 1e-8) || enemy.gone || enemy.over) return false;
    if (!point && !enemy.rig?.j?.tip) return false;
    const current = this.tells.get(enemy);
    if (current?.red) return false;
    if (!current?.preparing)
      this.tells.set(enemy, {
        red: false,
        melee: true,
        preparing: true,
        pre,
        total: lead,
        left,
        point,
        phase: enemy.phase,
      });
    return true;
  }

  cancelWhite(enemy) {
    // A paper double can be wielding the judge's next blade.
    for (const [e, tell] of this.tells) if (tell.melee && (e === enemy || e.of === enemy)) this.tells.delete(e);
  }

  signal(enemy, red, lead = 0.34, point) {
    if (!Number.isFinite(lead) || lead <= 0 || (!point && !enemy.rig?.j?.tip)) return;
    // Pale projectile launches still have their original hand flash. Only
    // a declared close-range strike gets the blade mark.
    const melee = !red && (enemy.act?.melee === true || this.tells.get(enemy)?.preparing === true);
    this.tells.set(enemy, { red: !!red, melee, preparing: false, total: lead, left: lead, point, phase: enemy.phase });
  }

  // A red attack can be crossed just before its hit box turns on. Dodging away,
  // crossing an ordinary white attack and traversing a puzzle are not counters.
  crossed(p, enemy) {
    const tell = this.tells.get(enemy);
    if (tell?.red && tell.left <= 0.16 && !p.path && p.d[0] * enemy.f < -0.3) this.perfect(p, enemy);
  }

  perfect(p, src) {
    if (p.redPaid || !p.dashCost || p.perfectT > 0 || (!p.dashing && p.outT <= 0)) return false;
    if (!p.dashing && (!p.recentLine || !p.seams.includes(p.recentLine))) return false;
    p.redPaid = true;
    p.perfectT = 0.35;
    if (p.dashing) p.goldDash = true;
    else p.recentLine.gold = true;
    grant(p, p.dashCost);
    p.syncWings();
    this.tells.delete(src);
    this.g.perfect(p, src);
    this.charge('red');
    return true;
  }

  guard(src, fine) {
    if(this.g.trial) this.g.trial.parries++;
    this.tells.delete(src);
    grant(this.g.player, fine ? T.precise : T.parry);
    if (fine) {
      this.counter = { target: src, time: 1.6 };
      this.charge('parry');
    }
  }

  reflect(shot) {
    if (this.reflectionClock <= 0) {
      this.reflectionClock = 0.26;
      if(this.g.trial) this.g.trial.reflected++;
      if (this.g.player.atk?.guard) this.g.input?.haptics?.play('parry');
      grant(this.g.player, T.reflect);
      this.charge('reflect');
      this.g.popAt(shot.x, shot.y + 66, '返', { size: 6, life: 420, color: '#fff3cb', glow: '0 0 8px #442a1c' });
    }
  }

  landed(attack) {
    // One blade swing through a mob still grants only one gain.
    if (attack.earned || attack.committed) return;
    attack.earned = true;
    const end = attack.n === 'a4' || attack.n === 'j3';
    grant(this.g.player, end ? T.finisher : T.strike);
    if (end) this.charge('chain');
  }

  sheathe(seq) {
    if (this.counter) {
      seq.counterTarget = this.counter.target;
      this.counter = null;
    }
    for (const { gap } of seq.S) {
      if (!gap || gap.freeQi || supporting({ gap }) || this.claimed.has(gap)) continue;
      this.claimed.add(gap);
      this.charge('weak');
      break;
    }
  }

  charge(event) {
    if (!this.hasButterfly || this.ultimate || !T.focus[event] || event === 'max') return;
    this.focus = Math.min(T.focus.max, this.focus + T.focus[event]);
  }

  // Catch a tap near the end of K or L without cancelling either.
  request() {
    if (
      this.g.bossFoe?.blocksUltimate &&
      this.focus >= T.focus.max &&
      this.hasButterfly &&
      !this.ultimate
    ) {
      const p = this.g.player;
      this.g.popAt(p.x, p.cy + 130, '等破绽', { size: 7, life: 650, color: '#ffecbd', glow: '0 1px 5px #201b18' });
      return false;
    }
    if (this.activate()) return true;
    const g = this.g;
    if (this.canPrepare() && (g.player.dashing || (g.seq?.done && !g.seq.told))) this.queued = 0.2;
    return false;
  }

  flush(real) {
    if (this.queued <= 0) return;
    if (!this.canPrepare()) {
      this.queued = 0;
      return;
    }
    this.queued = Math.max(0, this.queued - real);
    if (!this.g.seq && !this.g.player.dashing) {
      this.queued = 0;
      this.activate();
    }
  }

  canPrepare() {
    const g = this.g,
      p = g.player;
    return (
      this.hasButterfly &&
      this.focus >= T.focus.max &&
      !this.ultimate &&
      !g.talk.on &&
      g.mode === 'play' &&
      p.ctl &&
      !p.dead &&
      !p.hide &&
      p.st !== 'hurt' &&
      !g.pro &&
      !g.dying &&
      !g.lesson &&
      !this.armed &&
      !g.bossFoe?.blocksUltimate &&
      !g.bossFoe?.over &&
      !g.bossFoe?.parting &&
      g.bossFoe?.st !== 'soar' &&
      !p.seams.some(supporting)
    );
  }

  activate() {
    const g = this.g,
      p = g.player;
    if (!this.canPrepare() || g.seq || p.dashing) return false;
    const targets = g
      .targets()
      .filter(
        (e) =>
          !e.lamp && !e.gone && !e.over && e.st !== 'intro' && e.awake && !e.parting && (!e.boss || (e.d || e).hp > 1),
      );
    const b = targets.includes(g.bossFoe)
      ? g.bossFoe
      : targets.sort((a, b) => Math.abs(a.x - p.x) - Math.abs(b.x - p.x))[0];
    if (!b) return false;
    this.queued = 0;
    this.focus = 0;
    this.ultimate = new Butterfly(this, b);
    return true;
  }

  draw(b) {
    drawSignals(this, b);
  }
}
