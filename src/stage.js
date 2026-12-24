// Who is on, and when: groups wake as she comes near, an arena shuts until everyone in it is gone, and at the end somebody is waiting.
import { clamp, damp, rnd } from './util.js';
import { FOES } from './foes/index.js';
import { Bottle } from './yao.js';
import { CYAN } from './player.js';
import { EASE, bossLife, flasks } from './ease.js';

const DRINK = { k: [['H'], '喝药'] };

export class Stage {
  constructor(g) {
    this.g = g;
  }

  // ---- coming on. o: { k, x, y, ... } as written in level.js
  make(o) {
    const g = this.g;
    return new ((g.dream.foes || {})[o.k] || FOES[o.k])(g, { ...o, kind: o.k, y: o.y || 0 });
  }

  spawn(o, awake) {
    const g = this.g,
      e = this.make(o);
    g.foes.push(e);
    if (awake) {
      e.wake(0.1);
      g.fx.ink(e.x, e.y + 70, 9, 260);
      g.fx.petals(e.x, e.y + 80, 8, [1, 0.4, 0.1, 1], 300, 0.6);
    }
    return e;
  }

  // something is still on her side: every time a boss changes, a bottle comes down
  brew() {
    if (!EASE.brew) return;
    const g = this.g,
      p = g.player,
      [a, b] = g.bounds(),
      B = g.bossFoe,
      s = B && B.x > p.x ? -1 : 1,
      x = clamp(p.x + s * 190, a + 140, b - 140);
    g.foes.push(new Bottle(g, x, g.level.floorAt(x, 60) || 0, 800));
  }

  // ---- how a crowd behaves
  targets() {
    const g = this.g;
    return g.foes.filter((e) => !e.gone && !e.over && (e.lamp ? e.aim : !e.hidden) && Math.abs(e.x - g.player.x) < 900);
  }

  // never more than two at her at once; the others keep their distance and wait
  token(e) {
    if (e.st === 'wind' || e.st === 'hit') return true;
    const px = this.g.player.x,
      a = this.g.foes.filter((f) => !f.lamp && !f.gone && f.awake && f.rig && !f.boss),
      far = (f) => Math.abs(f.x - px) + f.cool * 60;
    const busy = a.filter((f) => f !== e && (f.st === 'wind' || f.st === 'hit')).length,
      i = a
        .filter((f) => f.st === 'fight')
        .sort((p, q) => far(p) - far(q))
        .indexOf(e);
    e.slot = Math.max(0, i - 1);
    return busy + i < 2;
  }

  alarm(from) {
    for (const f of this.g.foes)
      if (!f.lamp && !f.gone && !f.boss && !f.awake && Math.abs(f.x - from.x) < 620)
        f.wake(f === from ? 0 : 0.18 + rnd(0.3));
  }

  // ---- every step
  direct(dt) {
    const g = this.g,
      B = g.level.boss,
      p = g.player;
    for (const q of g.groups) this.group(q);
    if (g.arena) g.arena.t += dt;
    if (B && !g.bossFoe && p.x > B.at && !p.dead && !g.arena) this.meet(B);
    this.boss(dt);
    this.exit(dt);
    this.hint();
  }

  group(q) {
    const g = this.g,
      p = g.player;
    if (q.st === 'wait') {
      if (q.foes && p.x > q.at - 900) {
        q.st = 'on';
        q.live = q.foes.map((o) => this.spawn(o));
      }
      if (q.waves && p.x > q.at) {
        q.st = 'on';
        q.w = 0;
        g.arena = { lock: q.lock, t: 0 };
        g.sfx('gong');
        q.live = q.waves[0].map((o) => this.spawn(o, true));
      }
    } else if (q.st === 'on' && q.live.every((e) => e.gone)) {
      if (q.waves && ++q.w < q.waves.length) {
        q.live = q.waves[q.w].map((o) => this.spawn(o, true));
        return;
      }
      q.st = 'done';
      if (q.waves) {
        g.arena = null;
        g.sfx('open');
        g.slow = Math.max(g.slow, 0.5);
      }
      if (p.x < g.level.end - 200 && !p.dead) this.rest(q);
    }
  }

  // a fight is over: a bottle is refilled, and this is where she would wake again
  rest(q) {
    const g = this.g,
      p = g.player;
    if (p.flask < p.flaskMax && !g.lesson) {
      p.flask++;
      g.sfx('yao');
      g.ui.gotFlask();
    }
    g.check = { x: clamp(p.safeX, q.lock ? q.lock[0] + 80 : -1e9, 1e9), y: p.safeY };
    g.flow.store();
  }

  // the one at the end
  meet(B) {
    const g = this.g,
      p = g.player;
    for (const f of g.foes)
      if (!f.gone && !f.lamp) {
        f.gone = true;
        g.fx.ink(f.x, f.y + 70, 9, 260);
      }
    for (const q of g.groups) q.st = 'done';
    g.flow.reel(); // the next film has the whole fight to arrive
    const b = (g.bossFoe = new g.dream.boss(g, { ...B, y: B.y || 0 }));
    if (g.tried !== g.dream.id) {
      g.tried = g.dream.id;
      g.tries = 0;
    }
    b.hp *= bossLife(g.tries);
    b.maxHp = b.hp;
    p.flaskMax = flasks(g.tries);
    p.flask = p.flaskMax; // the same dream wears thinner every time you wake from it
    g.foes.push(b);
    if (B.lock) g.arena = { lock: B.lock, t: 0 };
    g.check = { x: B.at - 60, y: B.py || 0 };
    g.flow.store();
    g.snd.music(B.cue);
  }

  boss(dt) {
    const g = this.g,
      b = g.bossFoe,
      S = g.scn;
    if (!b) return;
    if (b.season !== undefined)
      S.force = b.snap ? b.season : damp(S.force === undefined ? S.s : S.force, b.season, 2.2, dt); // he carries the light of the dream with him
    g.ui.bossBar(b.over || b.st === 'intro' ? null : b.say, b.hp / b.maxHp);
  }

  exit(dt) {
    const g = this.g,
      q = g.exit;
    if (!q) return;
    q.t += dt;
    if (g.player.x > q.x) {
      g.exit = null;
      g.hintNow = null;
      g.flow.leave();
    } else if (q.t > 2.6) g.hintNow = { k: [['D'], '往前走'] };
  }

  hint() {
    const g = this.g,
      p = g.player;
    let h = g.hintNow;
    if (
      !h &&
      !g.lesson &&
      p.hp < EASE.low &&
      p.hp > 0 &&
      p.flask > 0 &&
      (g.book.drunk || 0) < EASE.told &&
      p.st !== 'drink' &&
      p.heal <= 0
    )
      h = DRINK;
    if (!h && !g.bossFoe && g.mode === 'play' && !p.dead)
      for (const q of g.level.hints) if (p.x > q.x && p.x < q.to) h = q;
    g.ui.tell(h);
  }

  // he is beaten: one more butterfly for her. how: 'walk' = she walks out herself; otherwise she is taken along after a while
  cleared(how) {
    const g = this.g,
      p = g.player,
      b = g.bossFoe;
    g.arena = null;
    g.ui.bossBar(null);
    g.snd.music('calm');
    const given = () => {
      p.maxWings++;
      p.gain(1);
      g.sfx('perfect');
      g.fx.ring(p.x, p.cy, 150, CYAN, 2, 0.6);
      g.ui.pop(0.5, 0.3, '又添一蝶', { size: 8, color: '#f6f1e4', life: 1800, ls: '.3em', glow: '0 0 20px #000a' });
    };
    g.after(1.1, () => g.fx.fly(b.x, b.cy, { to: () => [p.x, p.cy], life: 6, size: 22, done: given }));
    if (how === 'walk' && !g.fast) g.exit = { t: 0, x: g.level.x1 - 150 };
    else g.after(how ? 5.2 : 4.4, () => g.flow.leave());
  }
}
