// Count actual damage tests and launched hazards, never glints, taunts or AI move choices.
const round = (n) => Math.round(n * 100) / 100;
const hook = (o, k, watch) => {
  const fn = o?.[k];
  if (typeof fn === 'function')
    o[k] = function (...a) {
      return watch(a, () => fn.apply(this, a));
    };
};
const stage = (g, b) =>
  g.mode === 'play' &&
  g.player.ctl &&
  !g.player.dead &&
  !g.talk.on &&
  !g.talk.reading &&
  !b.over &&
  !b.parting &&
  !b.speaking &&
  (b.st === 'fight' || b.st === 'stun');
const distance = (p, b) => Math.hypot(p.x - b.x, p.cy - b.cy);
const kinds = {
  Fall: ['fall', 'red'],
  Gout: ['ink', 'red'],
  Burst: ['burst', 'red'],
  Seat: ['seat', 'red'],
  Law: ['law', 'red'],
  Curtain: ['curtain', 'red'],
  Surge: ['surge', 'red'],
  Ring: ['ring', 'white'],
  Sent: ['sent', 'white'],
  Bubble: ['bubble', 'white'],
  Arrow: ['arrow', 'return'],
  Wave: ['wave', 'red'],
};
export function hazardKind(h) {
  const name = h.constructor.name.replace(/^_/, '');
  if (name === 'Moth') return ['moth', h.petal ? 'white' : 'return'];
  return kinds[name] || null;
}
export function armed(h, type, dt) {
  if (h.gone || h.dull || h.past || h.done || (h.down && type !== 'law') || h.hit || h.back || h.spent || h.calm)
    return false;
  // Moth.step checks the blade and player even while motion is delayed.
  if (type === 'moth') return true;
  if (type === 'seat') return !!h.go;
  if (type === 'curtain') return h.t + dt > 0.5;
  if (type === 'burst') return h.t + dt > h.wait && h.t + dt - h.wait < 0.18;
  return h.t + dt >= (h.wait || 0);
}

export class Gap {
  current = 0;
  max = 0;
  step(dt, yes) {
    this.current = yes ? this.current + dt : 0;
    this.max = Math.max(this.max, this.current);
  }
}

export function meter({ g, b }, key, control, cast) {
  const p = g.player,
    events = [],
    contacts = [],
    windows = [],
    pauses = new WeakSet(),
    attacks = new WeakMap(),
    actions = new Map(),
    hazards = new WeakMap(),
    tracked = new WeakSet(),
    swings = new WeakSet(),
    bodyHits = new WeakSet(),
    projectiles = new WeakSet(),
    groups = new Map(),
    quiet = new Gap(),
    idle = new Gap(),
    still = new Gap(),
    safe = new Gap(),
    tagged = new Gap(),
    passive = new Gap(),
    dry = new Gap(),
    blocked = new Gap(),
    realQuiet = new Gap(),
    realSafe = new Gap();
  let real = 0,
    elapsed = 0,
    stopped = 0,
    world = 0,
    clock = 0,
    stepNo = 0,
    current = null,
    muted = false,
    active = false,
    live = false,
    issued = false,
    responded = false,
    move = null,
    cutAt = -10,
    chain = 0,
    unanswered = 0;
  const stats = {
    mutedRings: 0,
    mutedVolleys: 0,
    turned: 0,
    open: 0,
    off: 0,
    mobile: 0,
    path: 0,
    warps: 0,
    near: 0,
    distance: 0,
    rest: 0,
    still: 0,
    passive: 0,
    bodyCuts: 0,
    bodyNear: 0,
    hit: 0,
    pass: 0,
    foil: 0,
    reflect: 0,
    ignored: 0,
    lost: 0,
    cuts: 0,
    underFire: 0,
  };
  // A single pattern can fire several times (the kite's rain of fire in particular).
  // Store the generator identity at launch, even if the projectile only arms later.
  const owner = () => (move && move.owner === b.co ? move : b.co || b.tick);
  const label = () => (move && move.owner === b.co ? move.name : b.move || (typeof b.last === 'string' ? b.last : ''));
  const openingNow = () => !!b.open || !!b.lit_ || !!(b.nails && b.lit);
  // A phase entrance can have st=fight and player control even though no attack can be made.
  for (const name of ['turn', 'soar', 'fold', 'becomes', 'second', 'third', 'bared', 'reels'])
    hook(b, name, (_, go) => {
      const it = go();
      if (it?.next) pauses.add(it);
      return it;
    });
  // Fu enters his sea inside think() via yield*, without replacing the outer generator.
  if (key === 'ze')
    hook(b, 'flood', (_, go) => {
      if (b.co) pauses.add(b.co);
      return go();
    });
  for (const { id } of cast.moves) {
    hook(b, id, (_, go) => {
      const it = go();
      if (!it?.next) return it;
      const outer = move,
        tag = { name: id, owner: b.co };
      return (function* () {
        move = tag;
        try {
          return yield* it;
        } finally {
          if (move === tag) move = outer;
        }
      })();
    });
  }
  function issue(source, color, token, units = 1, moveName = label(), action = owner()) {
    if (!active) return;
    live = true;
    if (token && attacks.has(token)) return attacks.get(token);
    action ||= token || {};
    if (!actions.has(action)) actions.set(action, actions.size);
    const event = {
      id: events.length,
      action: actions.get(action),
      step: stepNo,
      at: round(clock),
      real: round(real),
      phase: b.phase,
      move: moveName,
      source,
      color,
      units,
      distance: Math.round(distance(p, b)),
      results: [],
    };
    events.push(event);
    issued = true;
    if (token) attacks.set(token, event);
    return event;
  }
  function during(event, go) {
    const prev = current;
    current = event;
    try {
      return go();
    } finally {
      current = prev;
    }
  }
  function register(e) {
    if (typeof e?.strike !== 'function' || tracked.has(e)) return;
    tracked.add(e);
    hook(e, 'strike', ([, d, red], go) =>
      during(
        d > 0 &&
          issue(
            e === b ? 'strike' : e === b.big ? 'partner' : 'puppet',
            red ? 'red' : 'white',
            typeof e.at === 'function' ? e.at : b.tick || e.tick,
          ),
        go,
      ),
    );
  }
  register(b);
  register(b.big);
  hook(g.fx, 'glint', (args, go) => {
    if (!muted) control?.flash(...args);
    return go();
  });
  hook(p, 'parried', (_, go) => {
    muted = true;
    try {
      return go();
    } finally {
      muted = false;
    }
  });
  hook(p, 'landed', ([e, a], go) => {
    if (active && !e.lamp && !swings.has(a)) {
      swings.add(a);
      stats.cuts++;
    }
    // The dragon's hoops and the second swordsman share the boss's health. Paper decoys do not.
    if (active && !e.lamp && (e === b || e === b.big || e.d === b) && !bodyHits.has(a)) {
      bodyHits.add(a);
      stats.bodyCuts++;
      if (b.st !== 'stun' && !b.lit_ && !(b.nails && b.lit)) {
        cutAt = clock;
        unanswered = Math.max(unanswered, ++chain);
      }
    }
    return go();
  });

  // The projectiles emitted in one simulation step form one volley. Wait for
  // their live step. Ground markers that never detonate have no event.
  function flight(h, [type, color], dt, go) {
    let info = hazards.get(h);
    if (!info) {
      const id = type + color;
      let group = groups.get(id);
      if (!group) {
        group = { token: {}, move: label(), action: owner() };
        groups.set(id, group);
      }
      info = { group };
      hazards.set(h, info);
    }
    if (!active || !armed(h, type, dt)) return go();
    const { group } = info;
    // The drummer emits two fronts. The one inside the safe eye has no
    // damage test and is never counted as an attack. Ask the actual ring.
    const release = () => {
      const e = issue(type, color, group.token, 0, group.move, group.action);
      if (!info.fired) {
        info.fired = true;
        e.units++;
      }
      return e;
    };
    if (type === 'ring' && h.calm === undefined) {
      const first = during(release, go);
      if (h.calm) {
        stats.mutedRings++;
        if (!group.muted && !group.live) {
          stats.mutedVolleys++;
          group.muted = true;
        }
      } else {
        if (group.muted) {
          stats.mutedVolleys--;
          group.muted = false;
        }
        group.live = true;
        release();
      }
      return first;
    }
    return during(release(), go);
  }
  hook(g.blows, 'step', (_, go) => {
    for (const h of g.haz)
      if (!tracked.has(h)) {
        tracked.add(h);
        const kind = hazardKind(h);
        if (kind) hook(h, 'step', ([dt], run) => flight(h, kind, dt, run));
      }
    return go();
  });
  hook(g.blows, 'arrow', ([q, dt], go) => flight(q, kinds.Arrow, dt, go));
  hook(g.blows, 'run', ([q, dt], go) => flight(q, kinds.Wave, dt, go));
  if (key === 'four')
    hook(b, 'touch', ([q, , d, red], go) =>
      during(d > 0 && !q.done && issue('sleeve', red ? 'red' : 'white', b.tick || q), go),
    );
  if (key === 'kun') {
    hook(b, 'bite', ([, red], go) => during(issue('bite', red ? 'red' : 'white', b.tick), go));
    hook(b, 'touch', (_, go) => during(issue('body', 'red', b.tick), go));
    hook(b.harp, 'strike', (_, go) => {
      const k = b.harp.L.filter((q) => q.hum && !q.cut).length;
      if (k) issue('strings', 'red', null, k);
      return go();
    });
  }
  if (key === 'niao') hook(b.cage, 'close', (_, go) => during(b.cage.next && issue('cage', 'red', b.cage.next), go));
  if (key === 'jing' || key === 'paper')
    hook(b, 'clickNow', (_, go) => during(b.roads.length && issue('click', 'red', b.roads), go));
  let previousAims, charge, strum;
  function special() {
    if (!active) return;
    switch (key) {
      case 'four': {
        if (b.wheel) return issue('whirl', 'red', b.wheel);
        if (b.fanHit && b.fanHit.t < 0.18) return issue('fans', 'red', b.fanHit);
        for (const q of b.rains || []) if (q.t > 0 && q.t < 0.15) return issue('rain', 'red', q);
        break;
      }
      case 'kun':
        if (b.swing === 1.6) return issue('claw', 'white', b.tick);
        if (b.harp?.L.some((q) => q.down > 0.1 && !q.met)) {
          live = true;
          return events.findLast((e) => e.source === 'strings');
        }
        break;
      case 'jing':
        if (b.charge) return issue('charge', 'red', (charge ??= {}));
        charge = null;
        if (b.rig.move === 'dash' && b.tick && ['pass', 'xun'].includes(label())) return issue('dash', 'red', b.tick);
        break;
      case 'paper':
        // Guo tests the swept blade directly, before the return stroke.
        if (label() === 'guo' && b.rig.move === 'h' && b.rig.keys[0][1] === 'thrust' && b.rig.mt < 0.17 && b.tick)
          return issue('dash', 'red', b.tick);
        if (previousAims && !b.aims && b.rig.move === 'h') return issue('roads', 'red', previousAims);
        if (b.strings?.hum && b.strings.L.some((s) => !s.cut)) return issue('strings', 'red', (strum ??= {}));
        strum = null;
        break;
      case 'qiao':
        // The shadow and the reaching claw can be visible for a second
        // before they can hurt. Inspect their release, not their presence.
        if (b.roll?.k > 0 && b.roll.k < 0.12) return issue('roll', 'red', b.roll);
        if (b.arm && !b.arm.stuck && (b.sweeping || b.arm.y < 205)) return issue('arm', 'white', b.arm);
        if (b.claw && b.claw.k > (b.claw.red ? 0.3 : 0.45)) return issue('claw', b.claw.red ? 'red' : 'white', b.claw);
        for (const name of ['gush', 'jet', 'look_'])
          if (b[name]?.k > 0 && !b[name].cut) return issue(name, 'red', b[name]);
        if (b.howl) return issue('howl', 'red', b.howl);
        break;
    }
  }
  const origin = () => (typeof current === 'function' ? current() : current);
  const mark = (e, outcome) => {
    if (!e || (outcome === 'ignored' && e.results.includes(outcome))) return;
    e.results.push(outcome);
    contacts.push({ id: e.id, at: round(clock), real: round(real), outcome });
    stats[outcome]++;
    if (outcome !== 'ignored') responded = true;
  };
  hook(p, 'hurt', ([d, , src, red], go) => {
    if (!active || d <= 0) return go();
    const event = origin() || special() || issue('contactOnly', red ? 'red' : 'white', b.tick || b.co);
    const hp = p.hp,
      result = go();
    stats.lost += Math.max(0, hp - p.hp);
    if (result === 'foil' && (src?.back === true || src?.back === 1)) stats.turned++;
    mark(event, result || 'ignored');
    return result;
  });
  hook(g.combat, 'reflect', ([shot], go) => {
    if (active && current && !projectiles.has(shot)) {
      projectiles.add(shot);
      stats.turned++;
      mark(origin(), 'reflect');
    }
    return go();
  });
  const playable = () => stage(g, b) && !pauses.has(b.co);
  hook(g, 'world', ([dt], go) => {
    stepNo++;
    world += dt;
    active = playable();
    issued = responded = live = false;
    groups.clear();
    previousAims = b.aims;
    if (b.men) for (const e of b.men) register(e);
    const x = b.x,
      y = b.cy,
      opening = openingNow(),
      off = b.st === 'stun' && !opening;
    const busy = move && move.owner === b.co;
    const state = active && (opening ? 'open' : off ? 'off' : null);
    const last = windows.at(-1);
    if (last && last.finish === undefined && last.state !== state) last.finish = round(clock);
    if (state && (!last || last.finish !== undefined)) windows.push({ state, start: round(clock), phase: b.phase });
    const v = go();
    if (active) {
      special();
      const dx = Math.hypot(b.x - x, b.cy - y),
        d = distance(p, b),
        free = !opening && !off;
      const moving = dx > 70 * dt && dx <= 70;
      if (opening) stats.open += dt;
      if (off) stats.off += dt;
      if (dx > 70) stats.warps++;
      if (free && dx <= 70) stats.path += dx;
      if (free && moving) stats.mobile += dt;
      stats.distance += d * dt;
      if (d < 200) stats.near += dt;
      let bodyDistance = d;
      if (typeof b.big === 'object' && b.big) bodyDistance = Math.min(bodyDistance, distance(p, b.big));
      if (b.segs) for (const e of b.segs) if (!e.gone) bodyDistance = Math.min(bodyDistance, distance(p, e));
      if (bodyDistance < 200) stats.bodyNear += dt;
      const waiting = free && !busy && !live;
      const stillHere = free && !moving && dx <= 70 && !live;
      if (waiting) stats.rest += dt;
      if (waiting && stillHere) stats.passive += dt;
      if (stillHere) stats.still += dt;
      if (!free || issued || responded) chain = 0;
      if (!free) cutAt = -10;
      passive.step(dt, waiting && stillHere);
      dry.step(dt, free && !live);
      blocked.step(dt, free && !live && !moving && dx <= 70 && clock - cutAt < 0.38);
      quiet.step(dt, free && !issued);
      idle.step(dt, waiting);
      still.step(dt, stillHere);
      safe.step(dt, !responded);
      if (free && clock - cutAt < 0.38) stats.underFire += dt;
      tagged.step(dt, free && !issued && clock - cutAt < 0.38);
      clock += dt;
    } else {
      for (const span of [quiet, idle, still, safe, tagged, passive, dry, blocked]) span.step(0, false);
      chain = 0;
      cutAt = -10;
    }
    active = false;
    return v;
  });
  return {
    get time() {
      return clock;
    },
    tick(f) {
      real = (f + 1) / 60;
      const activeFrame = playable(),
        freeFrame = activeFrame && !openingNow() && b.st !== 'stun',
        before = events.length,
        responses = stats.hit + stats.pass + stats.foil + stats.reflect;
      if (activeFrame) {
        elapsed += 1 / 60;
        if (g.freeze > 0) stopped += 1 / 60;
      }
      control?.step(f);
      g.update(1 / 60);
      realQuiet.step(1 / 60, freeFrame && before === events.length);
      realSafe.step(1 / 60, activeFrame && responses === stats.hit + stats.pass + stats.foil + stats.reflect);
      if (g.god || ![p.hp, p.x, p.cy, b.hp, b.x, b.cy].every(Number.isFinite)) throw Error(key + ' 出现无敌或无效状态');
    },
    result() {
      const free = clock - stats.open - stats.off;
      const pct = (v, d = clock) => (d > 0 ? round((100 * v) / d) : 0);
      const touched = events.filter((e) => e.results.some((r) => r !== 'ignored'));
      const pulses = new Set(events.map((e) => e.step)),
        effective = new Set(touched.map((e) => e.step));
      const reached = new Set(events.filter((e) => e.results.length).map((e) => e.step));
      const byColor = (color) => events.filter((e) => e.color === color).length;
      const last = windows.at(-1);
      if (last && last.finish === undefined) last.finish = round(clock);
      return {
        real: round(real),
        combatReal: round(elapsed),
        freezeReal: round(stopped),
        world: round(world),
        combat: round(clock),
        free: round(free),
        actions: actions.size,
        actionsPer10: clock ? round((10 * actions.size) / clock) : null,
        effectiveActions: new Set(touched.map((e) => e.action)).size,
        releases: pulses.size,
        effective: effective.size,
        missed: pulses.size - reached.size,
        immune: reached.size - effective.size,
        channels: events.length,
        white: byColor('white'),
        red: byColor('red'),
        deflectable: byColor('return'),
        mutedRings: stats.mutedRings,
        mutedVolleys: stats.mutedVolleys,
        unclassified: events.filter((e) => e.source === 'contactOnly').length,
        hit: stats.hit,
        foil: stats.foil,
        pass: stats.pass,
        reflected: stats.turned,
        lost: round(stats.lost),
        attackGap: round(quiet.max),
        attackGapReal: round(realQuiet.max),
        responseGapReal: round(realSafe.max),
        noThreatGap: round(dry.max),
        passiveGap: round(passive.max),
        pinnedGap: round(blocked.max),
        responseGap: round(safe.max),
        idleGap: round(idle.max),
        stillGap: round(still.max),
        attackedGap: round(tagged.max),
        underFire: round(stats.underFire),
        cuts: stats.cuts,
        bodyCuts: stats.bodyCuts,
        unanswered,
        distance: clock ? Math.round(stats.distance / clock) : null,
        nearPct: pct(stats.near),
        bodyNearPct: pct(stats.bodyNear),
        passivePct: pct(stats.passive, free),
        movePct: pct(stats.mobile, free),
        path: Math.round(stats.path),
        warps: stats.warps,
        openPct: pct(stats.open),
        offPct: pct(stats.off),
        idlePct: pct(stats.rest, free),
        stillPct: pct(stats.still, free),
        per10: clock ? round((10 * pulses.size) / clock) : null,
        effectivePer10: clock ? round((10 * effective.size) / clock) : null,
        windows,
        events,
        contacts,
      };
    },
  };
}
