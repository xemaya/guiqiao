// One instrumented first attempt. All taps pass through g.key. Observe the consequences after the real update.

const round = (n) => Math.round(n * 100) / 100;
const state = (b) => (b.open ? 'open' : b.st === 'stun' && b.off ? 'off' : 'standing');

function listen(obj, name, observe) {
  const fn = obj[name];
  if (typeof fn === 'function')
    obj[name] = function (...args) {
      return observe(args, () => fn.apply(this, args));
    };
}

function meter({ g, b }, control, key) {
  const p = g.player,
    stack = [],
    turned = new WeakSet(),
    returned = new WeakSet(),
    events = [],
    input = {},
    sources = {},
    damage = { standing: 0, off: 0, open: 0 },
    counts = {
      hits: 0,
      sips: 0,
      lost: 0,
      parries: 0,
      precise: 0,
      reflected: 0,
      returned: 0,
      perfect: 0,
      off: 0,
      opens: 0,
      poise: 0,
      mechanism: 0,
      chipped: 0,
      wholeStanding: 0,
      beforeBreach: 0,
      guardedBladeLoss: 0,
      swings: 0,
      dashes: 0,
      sheaths: 0,
    };
  let time = 0,
    previous = state(b),
    cause = null,
    mute = false,
    projectile = null,
    bankPeak = 0;
  const log = (event, detail) => events.push({ time: round(time), phase: b.phase, event, detail });
  const landed = (q, how) => {
    if (!q || returned.has(q)) return;
    returned.add(q);
    counts.returned++;
    log('return', how);
  };
  const reflect = (q) => {
    if (q && !turned.has(q)) {
      turned.add(q);
      counts.reflected++;
      // The older moths and petals have no gotBack callback. Attribute their damage only
      // during the actual return flight, including a contact that does zero HP damage.
      if (q.from === b)
        listen(q, 'step', (_, go) => {
          projectile = q;
          try {
            return go();
          } finally {
            projectile = null;
          }
        });
    }
  };
  for (const [obj, method, count] of [
    [p, 'swing', 'swings'],
    [g, 'onDash', 'dashes'],
    [g, 'sheath', 'sheaths'],
  ])
    listen(obj, method, (_, go) => {
      counts[count]++;
      return go();
    });
  listen(g, 'key', ([k], go) => {
    input[k] = (input[k] || 0) + 1;
    return go();
  });
  listen(g.fx, 'glint', (args, go) => {
    if (!mute) control.flash(...args);
    return go();
  });
  listen(p, 'parried', ([, src, fine], go) => {
    counts.parries++;
    if (fine) counts.precise++;
    mute = true;
    const result = go();
    mute = false;
    if (src?.back === true || src?.back === 1) reflect(src);
    return result;
  });
  listen(g.combat, 'reflect', ([q], go) => {
    reflect(q);
    return go();
  });
  listen(g.combat, 'perfect', (_, go) => {
    const result = go();
    if (result) counts.perfect++;
    return result;
  });
  listen(g, 'drank', (_, go) => {
    counts.sips++;
    return go();
  });
  for (const [obj, method] of [
    [p, 'hurt'],
    [g, 'fell'],
  ])
    listen(obj, method, (_, go) => {
      const before = p.hp,
        result = go();
      if (p.hp < before) {
        counts.hits++;
        counts.lost += before - p.hp;
      }
      return result;
    });

  // A parry pause (off), the lit nails, and a guard worn away by pressure alone are different events.
  // Preserve the path to stagger() because Guarded.stagger() can re-enter via expose().
  for (const k of [
    'onHit',
    'hitOther',
    'onPass',
    'onCut',
    'cutOther',
    'onParry',
    'onThread',
    'crush',
    'shred',
    'gotBack',
    'returnedPetal',
    'tear',
    'chipped',
    'wear',
    'caught',
    'part',
    'shed',
    'cagecut',
    'clash',
    'fizzle',
    'unstring',
    'plucked',
    'expose',
    'stagger',
    'knock',
    'won',
    'score',
    'unname',
    'missed',
    'lost',
  ])
    listen(b, k, (args, go) => {
      stack.push(k);
      const left = b.left,
        was = b.open,
        oldName = b.named,
        scenes = b.broken?.size;
      if (k === 'gotBack' || k === 'returnedPetal') landed(args[0] ?? projectile, k);
      if (k === 'onHit' && args[0].reflected) landed(args[0], 'reflected');
      if (k === 'onHit' && args[0].committed && args[0].charged) log('charged', state(b));
      if (k === 'won' && key === 'qiao') log(b.move ? 'answer' : 'mercy', args[0].m);
      if (k === 'score' && key === 'qiao') log(stack.includes('knock') ? 'knock' : 'thread', args[0].m);
      const result = go();
      if (k === 'unname' && !oldName && b.named) log('name', stack.includes('onParry') ? 'parry' : 'bind');
      if (k === 'lost' && key === 'paper' && b.broken.size > scenes)
        log(stack.includes('missed') ? 'mercy' : 'scene', args[0]);
      if (k === 'wear' && b.left < left) log('wear', stack.join('/'));
      if (k === 'caught') log('caught', args[0]);
      if (!was && b.open && !cause) {
        const path = stack.join('/');
        const type = stack.includes('chipped')
          ? 'chipped'
          : stack.some((v) => ['wear', 'caught', 'part'].includes(v))
            ? 'mechanism'
            : stack.includes('expose') || (k === 'stagger' && args[0] === undefined)
              ? 'poise'
              : 'other';
        cause = { type, path };
      }
      stack.pop();
      return result;
    });
  // A named guard in later builds distinguishes physical hits from encounter-specific damage.
  // bladeDamage may bank a hit. Only a real HP drop belongs in this total.
  listen(b, 'bladeDamage', (_, go) => {
    if (projectile) landed(projectile, 'bladeDamage');
    const hp = b.hp,
      guarded = b.G?.school && !b.open,
      result = go();
    if (guarded && hp > b.hp) counts.guardedBladeLoss += hp - b.hp;
    return result;
  });
  listen(b, 'breach', (_, go) => {
    const previous = b.breachCount,
      result = go();
    if (b.breachCount > previous) log('breach', { school: b.G.school, hp: round(b.hp), banked: round(b.banked) });
    return result;
  });
  listen(b, 'hurtBy', (_, go) => {
    if (projectile) landed(projectile, 'hurtBy');
    const hp = b.hp,
      when = state(b),
      whole = b.whole,
      result = go(),
      delta = hp - b.hp;
    if (delta > 0) {
      damage[when] += delta;
      const src = stack.at(-1) || (g.seq ? 'sequence' : 'other');
      sources[src] = (sources[src] || 0) + delta;
      if (whole && when === 'standing') counts.wholeStanding += delta;
      if (!(b.breachCount ?? counts.mechanism) && cause?.type !== 'mechanism') counts.beforeBreach += delta;
    }
    return result;
  });
  return {
    step(f) {
      time = (f + 1) / 60;
      control.step(f);
      g.update(1 / 60);
      const st = state(b);
      if (st !== previous && !b.over) {
        if (st === 'off') counts.off++;
        if (st === 'open') {
          counts.opens++;
          if (cause && cause.type !== 'other') counts[cause.type]++;
          log('open', cause ?? { type: 'unknown' });
        }
        previous = st;
      }
      bankPeak = Math.max(bankPeak, b.banked || 0);
      cause = null;
    },
    result() {
      const special = {};
      if (key === 'ge') special.chest = b.round;
      if (key === 'hai') special.jointsLeft = b.has;
      if (key === 'qiao') special.nails = b.marks_;
      if (key === 'paper') Object.assign(special, { named: b.named, scenes: [...b.broken], contacts: b.met_ });
      if (key === 'qiao' || key === 'paper') special.mercy = events.filter((e) => e.event === 'mercy').length;
      const other = b.maxHp - b.hp - damage.standing - damage.open - damage.off;
      const rounded = (obj) => Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, round(v)]));
      return {
        seconds: round(time),
        hp: round(p.hp),
        bossHP: round(b.hp),
        bossMax: b.maxHp,
        phase: b.phase,
        ...rounded(counts),
        guardedBladeLoss: b.G?.school && typeof b.bladeDamage === 'function' ? round(counts.guardedBladeLoss) : null,
        input,
        damage: rounded({ ...damage, other }),
        sources: rounded(sources),
        school: b.G?.school ?? null,
        breaches: b.breachCount ?? null,
        banked: round(b.banked ?? 0),
        bankPeak: round(bankPeak),
        special,
        events,
      };
    },
  };
}

export async function fight(room, { key, who, seed = 20261224, every = 6, max = 180, drink = true }) {
  const env = await room.enter(key, seed),
    { g, b } = env,
    p = g.player;
  const control = env.bot.tactics.hand({ key, who, every, drink });
  const watch = meter(env, control, key);
  for (let f = 0; f < max * 60 && !p.dead && !b.over && !b.parting; f++) {
    watch.step(f);
    if (g.god || ![p.x, p.y, p.hp, b.hp, b.x, b.cy].every(Number.isFinite)) throw Error(key + ' 出现无敌或无效状态');
  }
  const end = p.dead ? 'dead' : b.parting ? 'pillar' : b.over ? (key === 'paper' ? 'kneel' : 'over') : 'timeout';
  const row = watch.result();
  if (
    (['j', 'hold'].includes(who) && (row.input.dash || row.input.sheath || row.dashes || row.sheaths)) ||
    (who === 'kl' && (row.input.atk || row.swings))
  )
    throw Error(key + ' ' + who + ' 混入其他攻击键');
  return { key, who, seed, every, max, drink, end, won: !p.dead && !!(b.over || b.parting), ...row };
}
