// Seeded player-input benchmark on the existing Cook. No lowered boss HP, free MP, invincibility or retries.
// Usage: node tools/combat/measure.mjs [seeds per cell] [decision frames] [first seed]
import assert from 'node:assert/strict';
import { boot } from '../headless.mjs';

const runs = Number(process.argv[2] || 10);
const period = Number(process.argv[3] || 6);
const first = Number(process.argv[4] || 2125);
if (![runs, period, first].every(Number.isSafeInteger) || period < 1 || runs < 1)
  throw Error('positive counts required');
const { g, bot, seedWorld } = await boot();
const p = g.player,
  c = g.combat;
const policies = ['single', 'double', 'chain', 'heavy', 'read', 'butterfly'];

function attempt(seed, policy) {
  seedWorld(seed);
  c.restore({ butterfly: policy === 'butterfly' });
  g.tries = 0;
  g.acc = g.slow = g.freeze = g.t = 0;
  g.ts = 1;
  g.stat = {};
  g.input.atk = false;
  bot.set(0, 0);
  bot.play(11700, 'ding');
  g.god = false;
  g.update(1 / 60);
  const b = g.bossFoe;
  assert(b.hp === 6400 && p.maxHp === 100 && p.mp === 100 && !g.god && g.tries === 0);
  let frames = 0,
    last,
    blocked = 0,
    guards = 0,
    counters = 0,
    breaks = 0,
    strikes = 0,
    ult = 0,
    clicks = 0;
  const stagger = b.stagger.bind(b);
  b.stagger = (...args) => {
    breaks++;
    return stagger(...args);
  };
  const parry = b.onParry.bind(b);
  b.onParry = (...args) => {
    guards++;
    return parry(...args);
  };
  const hit = b.onHit.bind(b);
  b.onHit = (a) => {
    if (a.charged && b.payoff && b.st === 'stun' && !b.off) strikes++;
    return hit(a);
  };
  const smart = ['read', 'butterfly'].includes(policy);
  let red = false,
    beforeClick = null;
  while (!b.over && !p.dead && frames < 60 * 180) {
    if (frames % period === 0 && p.ctl && !g.seq && !p.dashing && p.st !== 'hurt' && p.st !== 'drink') {
      const dx = b.x - p.x,
        dy = b.cy - p.cy,
        dist = Math.hypot(dx, dy),
        f = Math.sign(dx) || p.f;
      const down = b.st === 'stun' && !b.off,
        m = c.tells.get(b);
      const cast = c.ultimate;
      let x = Math.abs(dx) > 90 ? f : 0,
        y = 0,
        key;
      g.input.atk = false;
      if (cast) {
        x = 0;
        // The entire skill runs off one U press. No steering inputs.
      } else if (p.atk?.charging) {
        x = 0;
        y = -1;
        g.input.atk = true;
      } else if (p.hp < 48 && p.flask && !p.heal) key = 'drink';
      else if (smart && down && b.payoff && !p.ground && b.stunT > 0.75 && Math.abs(dx) < 220) {
        // Land deliberately instead of looping air strings through the whole opening.
        y = -1;
        if (p.st !== 'plunge') key = 'atk';
      } else if (smart && down && b.payoff && dist < 188 && p.ground) {
        x = f;
        y = -1;
        g.input.atk = true;
        key = 'atk';
      } else if (smart && down && c.hasButterfly && c.focus >= 100) {
        key = 'ult';
      } else if (smart && m && m !== last && dist < 446 && m.left <= 0.155) {
        last = m;
        x = f;
        key = m.red ? (p.canDash ? 'dash' : 'jump') : 'atk';
      } else if (smart && m && m !== last && dist < 400) x = 0;
      else if (policy === 'heavy') {
        if (dist < 173 && p.ground && !p.atk) {
          x = f;
          y = -1;
          g.input.atk = true;
          key = 'atk';
        }
      } else if (policy === 'single' || policy === 'double') {
        if (p.seams.length && (policy === 'single' || p.seams.length >= 2 || !p.canDash || dist > 455)) key = 'sheath';
        else if (dist < 462 && p.canDash) {
          x = f;
          key = 'dash';
        }
      } else if (
        p.seams.length &&
        (policy === 'chain' ||
          !p.canDash ||
          p.seams.length >= 2 ||
          b.cracks.length >= 3 ||
          p.seams.some((s) => s.free || s.gold) ||
          dist > 460)
      )
        key = 'sheath';
      else if (Math.abs(dx) < 183 && Math.abs(dy) < 119) {
        x = f;
        key = 'atk';
      } else if (smart && dist < 460 && p.mp >= 50) {
        x = f;
        key = 'dash';
      }
      if (!key && dy > 130 && !cast) key = 'jump';
      if (key === 'sheath') x = 0;
      bot.set(x, y, key === 'jump');
      if (key) g.key(key);
      if (key === 'ult' && c.ultimate) ult++;
    }
    g.update(1 / 60);
    if (g.seq && g.seq !== beforeClick) {
      beforeClick = g.seq;
      clicks++;
    }
    if (p.redPaid && !red) counters++;
    red = p.redPaid;
    if (!p.canDash) blocked++;
    assert.ok(p.mp >= 0 && p.mp <= p.maxMp && Number.isFinite(p.hp + b.hp));
    frames++;
  }
  return {
    seed,
    period,
    policy,
    ok: b.hp === 0,
    seconds: +(frames / 60).toFixed(2),
    hpLeft: Math.ceil(b.hp),
    hurt: g.stat.hurt,
    dashes: p.dashN,
    clicks,
    guards,
    counters,
    breaks,
    strikes,
    ult,
    emptyPct: Math.round((100 * blocked) / frames),
  };
}

for (let k = 0; k < runs; k++) for (const policy of policies) console.log(JSON.stringify(attempt(first + k, policy)));
