// A held illustration belongs to the current room and its existing story beat.
// It cannot block input, advance the script or follow a player through a load.
import { farewell } from './farewell.js';
import { smooth } from '../util.js';
import ART from '../art.json' with { type: 'json' };

export function closeUp(g, key, duration) {
  if (g.fast || g.mode !== 'play') return;
  g.scn.insert = { key, duration, begin: g.t };
}

// The story waits in world time. A skip drops any unheard contact sound,
// never the permanent action (for example carrying the wick through the door).
export function* playDetail(g, key, duration, contact, atContact) {
  const room = g.scn;
  const shot = (room.insert = { key, duration, begin: g.t, timed: true, skipped: false });
  g.ui.el.classList.add('closeView');
  let fired = false;
  try {
    while (g.scn === room && !shot.skipped && g.t - shot.begin < duration) {
      if (!fired && g.t - shot.begin >= contact) {
        fired = true;
        atContact();
      }
      yield 1 / 60;
    }
  } finally {
    if (room.insert === shot) room.insert = null;
    if (g.scn === room) g.ui.el.classList.remove('closeView');
  }
}

export function drawCloseUp(g, r) {
  const shot = g.scn.insert;
  if (!shot) return;
  const { key, duration, begin } = shot;
  const t = g.t - begin;
  if (t >= duration || g.player.ctl || g.combat.ultimate) {
    g.scn.insert = null;
    return;
  }
  if (key === 'brow' || key === 'ember') return farewell(r, key, t, duration);
  if (shot.draw) return shot.draw(r, t, duration);
  if (!r.tex[key]) return;
  const [aw, ah] = ART[key];
  const alpha = smooth(0, 0.25, t) * smooth(0, 0.3, duration - t);
  const width = 2.04 * Math.max(r.halfW, (r.halfH * aw) / ah);
  const height = (width * ah) / aw;
  const [, centre] = r.camP(0);
  r.sprite(key, -width / 2, centre - height / 2, width, height, 0, { alpha });
}
