// A held illustration belongs to the current room and its existing story beat.
// It cannot block input, advance the script or follow a player through a load.
import { farewell } from './farewell.js';

// The story waits in world time. A skip drops any unheard contact sound,
// never the permanent action (for example carrying the wick through the door).
export function* playDetail(g, key, duration, contact, atContact, draw) {
  const room = g.scn;
  const shot = (room.insert = { key, duration, begin: g.t, draw, timed: true, skipped: false });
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
  shot.draw?.(r, t, duration);
}
