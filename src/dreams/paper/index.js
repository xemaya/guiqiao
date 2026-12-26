import level from './level.js';
import look from './look.js';
import words from './words.js';
import { Self } from '../../bosses/self.js';
import { Shade } from '../../foes/shade.js';
import { Penumbra } from '../../foes/penumbra.js';
import { Skull } from '../../foes/skull.js';
import { Scribe } from './scribe.js';

export default {
  id: 'paper',
  name: '庄周',
  sub: '',
  level,
  look,
  words,
  boss: Self,
  foes: { shade: Shade, penumbra: Penumbra, skull: Skull },
  hand: Scribe,
  music: 'paper',
  cues: {
    paper: { src: 'paper', v: 0.6, key: 'Am', bpm: 132.01, beat: 0.076 },
    self: { src: 'paper', v: 0.7, key: 'Am', bpm: 132.01, beat: 0.076 },
  },
};
