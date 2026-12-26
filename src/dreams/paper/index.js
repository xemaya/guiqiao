import beats from './beats.js';
import level from './level.js';
import look from './look.js';
import title from './title.js';
import words from './words.js';
import { Page } from './page.js';
import { BESIDE } from './place.js';
import { loadHaoliang } from '../haoliang/scene.js';
import { Hui } from '../../bosses/hui.js';

export default {
  id: 'paper',
  chapter: 7,
  name: '齐物纸',
  sub: '濠梁旧桥',
  beats,
  level,
  look,
  words,
  boss: Hui,
  // it can be come back to: from the title, once it is over
  title,
  half: { x: BESIDE, told: ['kneels', 'named'] },
  uses: [Page],
  art: loadHaoliang,
  // on the way there is nothing to be heard but her steps
  music: null,
  cues: {
    hui: { src: 'paper', v: 0.66, key: 'Am', bpm: 132.01, beat: 0.076 },
  },
};
