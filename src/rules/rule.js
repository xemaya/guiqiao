// A rule is something a dream brings that the rest of the world has to ask about: stones that open along a line, for one.
// The game itself knows no rule by name. It asks every rule of the dream at these places, and nowhere else.
// Whatever a rule does not care about it simply leaves out.
export class Rule {
  constructor(g, level) {
    this.g = g;
    this.level = level;
  }

  // 1  does something stand in her way? She was at ox and wants to be at x, feet at y, w wide to each side. -> null or { x: where she stops, by: what stopped her }
  block(ox, x, y, w) {
    return null;
  }

  // 2  which lines can be gone through right now? Add them to the list (see gap.js)
  gaps(list) {}
  // 3  she has gone through one
  threaded(p, gap) {}
  // 4  she has left a seam hanging in the air
  crossed(seam) {}
  // 5  the blade goes home over these seams. -> null, or whatever is to happen: { click() } is called on the sound itself. Anything returned makes it a great one, ink and all
  sheath(seams, seq) {
    return null;
  }

  click(seq, mine) {}
  // 6  somebody came down from a height; she fell out of the world and will stand again at p.safeX
  landed(foe) {}
  fell(p) {}
  // 7  every step, before she moves; every picture: with the people, and over them. enter: she stands at `at`, once, after everything has been set up
  enter(at) {}
  step(dt) {}
  draw(b, x, hw) {}
  overlay(b, x, hw) {}
  // and what the water shows of it, where there is water: drawn the right way up, as if it stood on it
  mirror(m, x, hw) {}
}
