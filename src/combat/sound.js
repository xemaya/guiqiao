// Recorded, non-musical Sound effects. The same three short samples are used by
// the normal game and the offline practice bundle. No clock runs ahead during pause.
import { TUNE } from './tuning.js';
const { strokes } = TUNE.ultimate;
const clips = ['wing', 'slice', 'seal'];
export class ButterflyAudio {
  constructor(sound) {
    this.sound = sound;
    this.sources = [];
    this.pool = {};
  }
  prepare() {
    if (typeof Audio === 'undefined' || this.pool.wing) return;
    for (const name of clips) {
      const url = this.sound?.samples?.[name] || 'assets/sfx/' + name + '.wav';
      const nodes = [];
      for (let i = 0; i < (name === 'slice' ? strokes.length : 1); i++) {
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
    node.volume = name === 'wing' ? 0.76 : name === 'seal' ? 0.85 : strokes[index].volume;
    node.playbackRate = name === 'slice' ? strokes[index].rate : 1;
    node.play()?.catch(() => {});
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
