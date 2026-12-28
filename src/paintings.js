// Scenery comes from the level itself. Cross-chapter actors and one-off
// illustrations are listed separately (the last two dreams recall earlier ones).
import { OMENS } from './combat/omens.js';
import { groundOf } from './scenery.js';
import { bankTextures } from './dreams/haoliang/scene.js';
import { courtTextures } from './drawings/grove.js';
import { ORDER, BEFORE, REST } from './dreams/index.js';
import ART from './art.json' with { type: 'json' };
import CAST from './cast.json' with { type: 'json' };

export const paintingUrl = (n) => 'assets/art/' + n + '.webp';
const ARRIVAL = ['opening/wing', 'opening/receive', 'opening/grip'];
// 完整预览由 more() 统一加载濠梁素材。分章游玩只在需要取刀的房间单独取剑。
const CONTACTS = [
  'close/relics',
  'close/liang',
  'close/farewell',
  'close/touch',
  'close/wards',
  'close/strikes',
  OMENS,
];
const PORTRAIT = 'opening/portrait';
export const PAINTINGS = [
  PORTRAIT,
  ...ARRIVAL,
  ...CONTACTS,
  ...Object.keys(ART).filter((n) => !n.startsWith('room_')),
  ...Object.keys(CAST).map((n) => 'cast_' + n),
];
const CORE = ['cast_hero', 'cast_foes', 'cast_people'];
const EXTRA = {
  learn: ['cast_ford', 'haoliang/sword', ...ARRIVAL],
  yard: ['cast_carve', 'desk'],
  four: ['cast_boss', 'cast_festival'],
  ding: ['cast_ding', 'cast_valley', 'cast_carve'],
  ze: ['cast_delta', 'cast_barge', 'close/touch', 'marsh_bank', 'marsh_shoal'],
  jing: ['cast_mirror', 'cast_boss', 'cast_carve', 'cast_delta', 'close/touch'],
  kun: ['cast_sky', 'cast_kite', 'insert_tassel', 'haoliang/sword'],
  qiao: ['cast_bronze', 'close/farewell', 'haoliang/sword', 'opening/grip'],
  paper: [
    'close/liang',
    'cast_last',
    'cast_boss',
    'insert_palm',
    'close/farewell',
    'opening/grip',
    'insert_tassel',
    'opening/wing',
    'haoliang/sword',
  ],
};
function scenery(d) {
  const lv = d.level(),
    names = new Set();
  for (const g of lv.plats) {
    if (g.hide) continue;
    names.add(groundOf(g.t));
    if (g.skin) names.add(g.skin);
  }
  for (const o of [...lv.props, ...lv.frames, ...lv.beasts]) {
    names.add(o.n);
  }
  for (const l of d.look.lights) {
    if (l.far) names.add(l.far);
    if (l.mid && !d.look.clouds) names.add(l.mid);
  }
  if (d.look.clouds) names.add('cloud_a');
  return [...names];
}
const roads = new Map(
  [BEFORE, REST, ...ORDER].map((d) => [
    d.id,
    [
      ...new Set([
        ...CORE,
        'blade_ink',
        'break_ink',
        ...(d === REST ? [] : [OMENS, 'close/wards', 'close/strikes', 'close/relics']),
        ...scenery(d),
        ...(EXTRA[d.id] || []),
        ...(d.paintings || []),
      ]),
    ],
  ]),
);
export const paintingsFor = (d) => roads.get(d.id) || PAINTINGS;
// The new title is a portrait, the two returning titles are real locations.
export const FIRST = [...CORE, PORTRAIT, 'opening/wing'];
export const LAST = [...CORE, 'tree_spring', 'tree_autumn', 'stage', 'haoliang/sword'];
// Only the seated ending draws end.take. The empty bridge can release the atlas.
const SEATED = [...LAST, 'cast_last'];
export const titlePaintings = (end) => (end === 'k' ? SEATED : end ? LAST : FIRST);

// These two rooms also load images and generated marks outside the common atlas.
const court = [...courtTextures, 'hl:thread'];
const managed = new Set([...PAINTINGS, ...bankTextures, ...court]);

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
    const keep = new Set(titlePaintings(ended));
    // A second room can be warming while the first one is being entered.
    // Keep its shared images even if its last decode has not returned yet.
    const rooms = new Set(this.work.keys());
    if (d) rooms.add(d.id);
    for (const id of rooms) for (const name of roads.get(id) || PAINTINGS) keep.add(name);
    if (rooms.has(REST.id)) for (const name of court) keep.add(name);
    // Home after an ending is synchronous and still shows the actual bridge.
    if (ended || rooms.has(BEFORE.id) || rooms.has(ORDER.at(-1).id)) for (const name of bankTextures) keep.add(name);
    this.ready.clear();
    if (d) this.ready.add(d.id);
    for (const n of managed) if (!keep.has(n)) this.r.release(n);
  }
}
