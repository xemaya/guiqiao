// The dreams, in the order they are dreamt. This list is the only place that knows it: change the order, or put a dream in between, here.
//
// A dream is a folder. index.js names what is in it:
//   id        also the name its film, its music and its place in a save go by
//   name sub  what is written when she falls into it
//   level     the ground, who stands on it, and where the writing, the slips and the bottles are (level.js)
//   look      the lights, and how it wants to be painted (look.js)
//   words     everything written or spoken, and the film that leads into it (words.js)
//   boss      the one at its end (bosses/)
//   foes      whoever only lives here, by the letter-name level.js calls them { chop: Chop }; the lantern people are everywhere
//   uses      the rules it brings (rules/): stones that open along a line
//   music     the cue of the road; cues: what is played, { cue: { src: assets/music/<src>.mp3, v: loudness, key, bpm, beat: the second its first beat falls on } } (tools/beat.py finds the last three)
//   keeps     what the door at its far end keeps of her: { red, blue, shadow }
//   hand      somebody who writes while she walks (words.js of the engine)
import four from './four/index.js';
import ding from './ding/index.js';
import kun from './kun/index.js';
import paper from './paper/index.js';
import learn from './learn/index.js';
import room from './room/index.js';

export const ORDER = [four, ding, kun, paper];
export const BEFORE = learn; // the road where one learns to walk
export const AFTER = room; // the last page

const byId = Object.fromEntries([...ORDER, BEFORE, AFTER].map((d) => [d.id, d]));
export const dreamOf = (id) => byId[id] || ORDER[0];
export const placeOf = (id) => ORDER.indexOf(byId[id]); // -1: not one of the dreams in the line
export const nextOf = (d) => ORDER[ORDER.indexOf(d) + 1] || null;
// what the doors before this one have already kept
export const lostBefore = (d) =>
  Object.assign({}, ...ORDER.slice(0, Math.max(0, ORDER.indexOf(d))).map((q) => q.keeps));
