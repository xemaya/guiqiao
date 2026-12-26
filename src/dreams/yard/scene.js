// The court at dusk: Codex's painting (src/drawings/grove.js) with the threads of gold between the hills and the wall, one less for every pillar that is down.
import { look, PAPER, AIR, toward } from '../../look.js';
import { hex } from '../../util.js';
import { Scenery } from '../../scenery.js';
import { Rule } from '../../rules/rule.js';
import { courtTextures, paintCourt } from '../../drawings/grove.js';
import { loadHaoliang } from '../haoliang/scene.js';

const DUSK = {
  ...PAPER,
  name: '椿',
  sun: toward(0.46, 0.8, 0.31),
  key: [0.89, 0.77, 0.55, 1],
  kk: 1,
  sky: [0.79, 0.89, 0.95, 1],
  gnd: [0.43, 0.48, 0.48, 1],
  rim: [1, 0.9, 0.64, 1],
  fog: hex(0xf3e3cf),
  exp: 0.91,
  vig: 0.3,
};
export const courtLook = look({
  lights: [DUSK],
  air: { count: 9, kind: () => AIR.leaves }, // the tree lets one go now and then
  dust: false,
  fixedSky: true,
  pale: true,
});
// `hl:thread` is drawn by the prologue's loader
export const loadCourt = (r) => Promise.all([loadHaoliang(r), r.load(courtTextures, (n) => `assets/art/${n}.webp`)]);

export class CourtScenery extends Scenery {
  constructor(level) {
    super(level, courtLook);
    this.state = { seals: 6 };
  }

  back(r, env) {
    if (!r.tex.far_court || !r.tex.court_floor) return super.back(r, env);
    r.gl.enable(r.gl.BLEND);
    env.sunX = this.lv.mid;
    paintCourt(r, { sky: () => this.threads(r) });
  }

  threads(r) {
    for (let i = 0; i < this.state.seals; i++)
      r.sprite('hl:thread', this.lv.mid * 0.4 - 640, 330 + i * 15, 1500, 84 + i * 2, 0.4, { alpha: 0.98 });
  }

  fore() {}
}

export class CourtArt extends Rule {
  enter() {
    const g = this.g;
    g.scn = new CourtScenery(this.level);
    if (g.r?.gl) loadCourt(g.r).catch((e) => console.error(e));
  }
}
