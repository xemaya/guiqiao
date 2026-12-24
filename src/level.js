// The ground of a dream: where one can stand, and what stands on it.
export const WATER = -62; // how high the water lies unless a dream says otherwise
export class Level {
  constructor(o) {
    Object.assign(this, {
      plats: [],
      props: [],
      frames: [],
      groups: [],
      lamps: [],
      hints: [],
      things: [],
      beasts: [],
      writing: [],
      slips: [],
      bottles: [],
      cuts: [],
      top: 900,
      deep: -260,
      mid: 0,
      start: [0, 0],
      opens: -330,
      ...o,
    });
  }

  // highest top surface at x that is not above y
  floorAt(x, y, drop = 0, full = false) {
    let best = null;
    for (const g of this.plats) {
      if (x < g.x0 || x > g.x1 || g.off || g.y > y || (drop > 0 && g.thin)) continue;
      if (!best || g.y > best.y) best = g;
    }
    return full ? best : best ? best.y : null;
  }
}

// shorthand for the level files: G ground, PL a thin platform one can jump up through, S somebody
export const G = (x0, x1, y = 0, o = {}) => ({ x0, x1, y, t: 'stone', ...o });
export const PL = (x0, x1, y, o = {}) => ({ x0, x1, y, h: 34, thin: true, float: true, t: 'wood', ...o });
export const S = (k, x, o = {}) => ({ k, x, ...o });
