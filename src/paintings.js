// Which paintings there are, and which have to be there before the title can be shown: all but those that only a later dream uses.
import { groundOf } from './scenery.js';
import { ORDER, AFTER } from './dreams/index.js';
import ART from './art.json' with { type: 'json' };
import CAST from './cast.json' with { type: 'json' };

export const paintingUrl = (n) => `assets/art/${n}.webp`;
export const PAINTINGS = [
  ...Object.keys(ART).filter((n) => !/^room_[a-d]$/.test(n)),
  ...Object.keys(CAST).map((n) => 'cast_' + n),
]; // room_a to d belong to the page (ui.js)

const LAYERS = ['far', 'mid', 'tree', 'fore'],
  EARLY_CASTS = ['cast_hero', 'cast_foes', 'cast_people']; // she and the lantern people are everywhere, and somebody sits under the first tree; bosses come later
function usedBy(d) {
  const lv = d.level(),
    n = new Set(lv.plats.map((g) => groundOf(g.t)));
  for (const o of [...lv.props, ...lv.frames, ...lv.beasts]) n.add(o.n);
  for (const L of d.look.lights) for (const k of LAYERS) if (L[k]) n.add(L[k]);
  if (d.look.clouds) n.add('cloud_a');
  return n;
}

const soon = usedBy(ORDER[0]),
  later = new Set([...ORDER, AFTER].flatMap((d) => [...usedBy(d)]).filter((n) => !soon.has(n)));
later.add('blade_ink');
later.add('break_ink');
export const FIRST = PAINTINGS.filter((n) => (n.startsWith('cast_') ? EARLY_CASTS.includes(n) : !later.has(n)));
