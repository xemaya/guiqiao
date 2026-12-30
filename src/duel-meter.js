// Boss names, life, and the defence that can actually be broken.
// The blade reads a clock only while an opening is live. A seal is a
// particular piece of guard, never a promise that one swing will break it.
import { isBroken } from './combat/tuning.js';
import { combatCue } from './controller.js';

export const bossMeter = `<div class="boss">
  <div class="bossTitle"><i class="wardName"></i><b></b><i class="wardCue"></i></div>
  <div class="bar" role="meter" aria-label="首领血量" aria-valuemin="0" aria-valuemax="100">
    <s></s><u></u><i class="banked"></i><div class="turnMarks"></div>
  </div>
  <div class="bladeTrack" role="meter" aria-valuemin="0" aria-valuemax="100"><div class="bladeValue"></div><div class="seals" aria-hidden="true"></div><div class="bladeMate"></div><span></span></div>
</div>`;

const clamp = (n) => Math.max(0, Math.min(1, n || 0));
const pct = (n) => (100 * clamp(n)).toFixed(3) + '%';
const text = (el, s) => {
  if (el.textContent !== s) el.textContent = s;
};

function guardCue(b, rule) {
  const cue = b.guardCue;
  if (cue) return cue;
  if (!b.g?.challenge) return rule.answer;
  return b.challengeCue || (b.challengeWindow === false ? '等破绽' : rule.answer);
}

export function showLife(ui, name, value, cells) {
  const on = name != null;
  const b = on ? ui.g.bossFoe : null;
  if (ui.hasBoss !== on) {
    ui.hasBoss = on;
    ui.boss.classList.toggle('on', on);
    ui.boss.setAttribute('aria-hidden', String(!on));
    ui.hint.style.bottom = on ? 'var(--aboveBoss)' : '';
  }
  if (!on) {
    ui.opponent = null;
    ui.sealOwner = null;
    return;
  }
  const fresh = ui.opponent !== b || ui.bossHp == null;
  if (fresh || ui.bn !== name) {
    ui.bn = name;
    text(ui.boss.querySelector('b'), name);
    ui.bossLife.setAttribute('aria-label', name + '血量');
  }
  // A replay or a phase entered directly must not animate from the last foe.
  if (fresh) {
    ui.opponent = b;
    ui.bossHp = null;
    ui.bossScale = null;
    ui.bankKey = null;
  }
  const count = cells || b?.cells || 1;
  if (ui.bossScale !== count) {
    ui.bossScale = count;
    const stops =
      count > 1
        ? Array.from({ length: count - 1 }, (_, i) => (i + 1) / count)
        : b?.turns || b?.constructor?.is?.turn || b?.stops?.filter((v) => v > 0) || [];
    ui.boss.classList.toggle('cells', count > 1);
    ui.turnMarks.innerHTML = stops.map((v) => `<i style="left:${pct(v)}"></i>`).join('');
  }
  const hp = clamp(value);
  if (ui.bossHp !== hp) {
    ui.bossLife.classList.toggle('wounded', hp < ui.bossHp);
    ui.bossLife.style.setProperty('--edge', pct(hp));
    ui.bossLife.setAttribute('aria-valuenow', Math.ceil(hp * 100 - 1e-6));
    ui.bossHp = hp;
  }
  // Don't give away the real puppeteer by lighting a sliver on a stray hit.
  const pending = b?.G?.school && b.canChip !== false ? Math.min(hp, clamp(b.banked / b.maxHp)) : 0;
  if (ui.bankKey !== pending || ui.bankHP !== hp) {
    ui.bankKey = pending;
    ui.bankHP = hp;
    ui.banked.style.setProperty('--debt', pct(hp - pending));
    ui.banked.style.opacity = pending ? 1 : 0;
  }
}

// Gilt reliefs in close/wards_ui.webp, in reading order. Independent
// defences retain their own slot, even when broken from right to left.
const stamp = {
  残甲: 0,
  鼓皮: 1,
  水袖: 2,
  玉骨: 3,
  骨节: 4,
  诏书: 5,
  湿泥: 6,
  吞江: 6,
  皮影: 7,
  红路: 8,
  金笼: 9,
  线头: 10,
  连索: 11,
  窍钉: 12,
  莲灯: 13,
  借名: 14,
  借名已裂: 14,
  银弦: 15,
};

function seals(ui, count, left, custom, name) {
  const slot = ui.seals;
  const born = count !== ui.sealCount || ui.sealOwner !== ui.g.bossFoe;
  if (born) {
    ui.sealOwner = ui.g.bossFoe;
    ui.sealCount = count;
    slot.innerHTML = '';
    ui.coins = Array.from({ length: count }, () => {
      const coin = document.createElement('i');
      slot.append(coin);
      return coin;
    });
  }
  for (let i = 0; i < count; i++) {
    const coin = ui.coins[i];
    const id = stamp[custom?.motifs?.[i] ?? name];
    if (id != null && coin.motif !== id) {
      coin.motif = id;
      coin.style.setProperty('--relief', ((id % 4) * 100) / 3 + '% ' + (Math.floor(id / 4) * 100) / 3 + '%');
    }
    const k = clamp(custom?.values?.[i] ?? left - i);
    const state =
      (k <= 0.01 ? 'spent' : k < 0.99 ? 'split' : 'whole') +
      (custom?.active === i ? ' lit' : '') +
      (custom?.colors?.[i] ? ' ' + custom.colors[i] : '');
    if (coin.dataset.state !== state) {
      coin.dataset.state = state;
      coin.className = state;
      if (!born && k <= 0.01) coin.classList.add('crack');
    }
  }
}

export function showGuard(ui, b, combat, pad) {
  if (!b || b.over || !b.need) return;
  const duel = b.duelStatus;
  const down = isBroken(b);
  const rule = b.G?.school ? b.G : null;
  const custom = b.guardDisplay || duel;
  const quiet = !!custom?.quiet;
  const heavy = b.payoff && combat.hasHeavy;
  const punish = b.belly && b.gap === b.belly ? '穿腹归鞘' : heavy ? '↓ J　蓄力' : '追击';
  const count = custom?.values?.length || rule?.n || duel?.parts || 0;
  const left = custom?.values
    ? custom.values.reduce((sum, k) => sum + k, 0)
    : rule
      ? b.left
      : count * (duel?.ratio || 0);
  // A turn can begin a tick before the next costume is on. Don't call
  // the previous move again, or briefly teach a phantom zero-layer guard.
  const turning = rule && !down && b.left <= 0.01;
  const remaining = rule && !turning ? rule.school + '　' + Math.round(b.left * 10) / 10 + ' / ' + rule.n : '';
  const name = quiet ? '' : (custom?.name ?? (down ? '破刃' : remaining));
  // A trace has already left the player's list during the click. Avoid
  // asking for a second dash while that same trace is still settling.
  const closing = ui.g.seq && !ui.g.seq.done;
  const instruction = quiet || turning || closing ? '' : (custom?.cue ?? (down ? punish : rule && guardCue(b, rule)));
  const timed = down ? b.stunT / (b.breakTime || 2.3) : (custom?.time ?? (duel && !duel.parts ? duel.ratio : null));
  const progress = timed ?? (count ? left / count : b.poise / b.need);
  const kind = down ? 'broken' : timed != null ? 'window' : count ? 'guard' : 'poise';
  const style = kind + '/' + count + (duel ? '/duel' : '') + (quiet ? '/quiet' : '');
  if (ui.guardStyle !== style) {
    ui.guardStyle = style;
    ui.blade.setAttribute('aria-hidden', String(quiet));
    ui.blade.setAttribute(
      'aria-label',
      { guard: '护层', window: '破招时间', broken: '破刃剩余时间', poise: '破刃进度' }[kind],
    );
    ui.bossLife.setAttribute('aria-hidden', String(quiet));
    ui.boss.classList.toggle('disarmed', quiet);
    ui.boss.classList.toggle('paperDuel', !!duel);
    ui.boss.classList.toggle('openGuard', down);
    ui.blade.classList.toggle('broken', down);
    ui.blade.classList.toggle('window', kind === 'window');
    ui.blade.classList.toggle('plain', kind === 'poise');
    ui.blade.classList.toggle('divided', !!count);
  }
  text(ui.wardName, name || '');
  const plunge = down && !ui.g.player.ground &&
    (instruction === '↓ J　蓄力' || instruction === '蓄力追击' || instruction === '追击');
  const air = pad?.heavy ? pad.heavy + ' 落斩' : '↓ ' + (pad?.J || 'J') + '　落斩';
  text(ui.wardCue, plunge ? air : combatCue(instruction || '', pad));
  text(ui.bladeLabel, !rule && !custom && !duel && down ? combatCue(heavy ? '破刃　↓ J' : '破刃', pad) : '');
  seals(ui, count, left, custom, rule?.school || name);
  const v = clamp(progress);
  if (ui.guardFill !== v || ui.guardKind !== kind) {
    ui.guardFill = v;
    ui.blade.setAttribute('aria-valuenow', Math.round(100 * v));
    ui.guardKind = kind;
    ui.blade.style.setProperty('--reach', v);
  }
}
