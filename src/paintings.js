// Scenery comes from the level itself. Cross-chapter actors and one-off
// illustrations are listed separately (the last two dreams recall earlier ones).
import { groundOf } from './scenery.js';
import { ORDER, BEFORE, REST } from './dreams/index.js';
import ART from './art.json' with { type: 'json' };
import CAST from './cast.json' with { type: 'json' };

export const paintingUrl = (n) => 'assets/art/' + n + '.webp';
export const PAINTINGS = [
  ...Object.keys(ART).filter((n) => !n.startsWith('room_')),
  ...Object.keys(CAST).map((n) => 'cast_' + n),
];
const CORE = ['cast_hero', 'cast_foes', 'cast_people'];
const EXTRA = {
  learn: ['cast_ford'],
  yard: ['cast_carve', 'desk'],
  four: ['cast_boss', 'cast_ding'],
  ding: ['cast_ding', 'cast_valley', 'cast_carve'],
  ze: ['cast_delta', 'cast_barge', 'insert_tassel'],
  jing: ['cast_mirror', 'cast_boss', 'cast_carve', 'cast_delta', 'insert_bond'],
  kun: ['cast_sky', 'cast_kite'],
  qiao: ['cast_bronze'],
  paper: [
    'cast_last',
    'cast_boss',
    'cast_valley',
    'cast_carve',
    'cast_delta',
    'cast_mirror',
    'cast_sky',
    'cast_bronze',
    'insert_palm',
  ],
};
function scenery(d, title = false) {
  const lv = d.level(),
    names = new Set();
  for (const g of lv.plats) {
    if (g.hide) continue;
    names.add(groundOf(g.t));
    if (g.skin) names.add(g.skin);
  }
  for (const o of [...lv.props, ...lv.frames, ...lv.beasts]) {
    if (title && o.x - lv.start[0] > 4400) continue;
    names.add(o.n);
  }
  for (const l of title ? d.look.lights.slice(0, 2) : d.look.lights) {
    if (l.far) names.add(l.far);
    if (l.mid && !d.look.clouds) names.add(l.mid);
  }
  if (d.look.clouds) names.add('cloud_a');
  return [...names];
}
const roads = new Map(
  [BEFORE, REST, ...ORDER].map((d) => [
    d.id,
    [...new Set([...CORE, 'blade_ink', 'break_ink', ...scenery(d), ...(EXTRA[d.id] || []), ...(d.paintings || [])])],
  ]),
);
export const paintingsFor = (d) => roads.get(d.id) || PAINTINGS;
// The title camera stays at the beginning of spring. A finished game instead
// shows the empty bank at dawn or the old stage behind the bridge.
export const FIRST = [...CORE, ...scenery(ORDER[0], true)];
export const LAST = [...CORE, 'tree_spring', 'tree_autumn', 'stage'];

// Loading is done before entering the room. Keep the menu so returning to
// it is synchronous, and retire the previous room only after the cut.
export class ChapterArt {
  constructor(renderer) {
    this.r = renderer;
    this.full = false;
    this.ready = new Set();
    this.work = new Map();
  }
  has(d) {
    return this.full || this.ready.has(d.id);
  }
  prepare(d) {
    if (this.has(d)) return Promise.resolve();
    const id = d.id;
    if (!this.work.has(id)) {
      const names = paintingsFor(d);
      const task = Promise.all([this.r.load(names, paintingUrl), d.art?.(this.r)])
        .then(() => {
          const missing = names.filter((k) => !this.r.tex[k]);
          if (missing.length) throw new Error('未载入 ' + id + ' ' + missing.join(', '));
          this.ready.add(id);
        })
        .finally(() => this.work.delete(id));
      this.work.set(id, task);
    }
    return this.work.get(id);
  }
  keep(d, ended) {
    if (this.full) return;
    const keep = new Set(ended ? LAST : FIRST);
    if (d) for (const name of paintingsFor(d)) keep.add(name);
    this.ready.clear();
    if (d) this.ready.add(d.id);
    for (const n of PAINTINGS) if (!keep.has(n)) this.r.release(n);
  }
}
