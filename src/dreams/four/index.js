import level from './level.js';
import look from './look.js';
import words from './words.js';
import { Actor } from '../../bosses/actor.js';

export default {
  id: 'four',
  name: '蟪蛄',
  sub: '不知春秋',
  level,
  look,
  words,
  boss: Actor,
  music: 'four',
  cues: { four: { src: 'four', v: 0.62 }, boss: { src: 'actor', v: 0.66 } },
};
