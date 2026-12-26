// A held illustration belongs to the current room and its existing story beat.
// It cannot block input, advance the script or follow a player through a load.
import { smooth } from '../util.js';
import ART from '../art.json' with { type: 'json' };

export function closeUp(g, key, duration) {
  if (g.fast || g.mode !== 'play') return;
  g.scn.insert = { key, duration, begin: g.t };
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
  if (!r.tex[key]) return;
  const [aw, ah] = ART[key];
  const alpha = smooth(0, 0.25, t) * smooth(0, 0.3, duration - t);
  const width = 2.04 * Math.max(r.halfW, (r.halfH * aw) / ah);
  const height = (width * ah) / aw;
  const [, centre] = r.camP(0);
  r.sprite(key, -width / 2, centre - height / 2, width, height, 0, { alpha });
}
