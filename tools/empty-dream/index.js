// An empty dream, to begin a new one from.
//   1. copy this folder to src/dreams/<id>/ and give it its id and its name below
//   2. in src/dreams/index.js, import it and put it into ORDER where it belongs
// Nothing else has to change. What else a dream may bring (a boss, foes of its own, rules, music, a film) is listed in src/dreams/index.js.
// New characters in the writing need the font cut again: npm i subset-font, then node tools/font.mjs
import level from './level.js';
import look from './look.js';
import words from './words.js';

export default { id: 'empty', name: '空', sub: '', level, look, words };
