// Recorded, non-musical Sound effects. Shared samples and stroke rates are used by
// the normal game and the offline practice bundle. No clock runs ahead during pause.
import { TUNE } from './tuning.js';
const { strokes } = TUNE.ultimate;
export const butterflyClips = ['wing', 'slice', 'gust', 'latch', 'seal'];
const hits = Object.fromEntries(butterflyClips.map((name) => [name, strokes.filter((s) => s.sound === name)]));
export class ButterflyAudio {
  constructor(sound) {
    this.sound = sound;
    this.sources = [];
    this.pool = {};
  }
  prepare() {
    if (typeof Audio === 'undefined' || this.pool.wing) return;
    for (const name of butterflyClips) {
      const url = this.sound?.samples?.[name] || 'assets/sfx/' + name + '.wav';
      const nodes = [];
      for (let i = 0; i < Math.max(1, hits[name].length); i++) {
        const clip = new Audio();
        clip.preload = 'auto';
        clip.src = url;
        clip.preservesPitch = false;
        nodes.push(clip);
      }
      this.pool[name] = nodes;
    }
  }
  play(name, index = 0) {
    if (this.sound?.muted || !this.pool[name]) return;
    const node = this.pool[name][index];
    if (!node) return;
    node.currentTime = 0;
    const hit = hits[name][index];
    node.volume = hit?.volume ?? 0.95;
    node.playbackRate = hit?.rate ?? 1;
    node.play()?.catch(() => {});
  }
  seat() {
    // Even at low frame rates the attack bus must be quiet before the latch.
    for (const key of ['slice', 'gust', 'wing']) for (const node of this.pool[key] || []) node.pause();
    this.play('latch');
  }
  stop() {
    for (const nodes of Object.values(this.pool)) for (const clip of nodes) clip.pause();
    this.sources.length = 0;
  }
  pause() {
    this.sources = Object.values(this.pool)
      .flat()
      .filter((n) => !n.paused);
    this.sources.forEach((n) => n.pause());
  }
  resume() {
    if (!this.sound?.muted) for (const clip of this.sources) clip.play()?.catch(() => {});
    this.sources = [];
  }
}
