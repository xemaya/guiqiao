// 大椿庭院: where she rests between two dreams. Nobody fights here.
import { CourtArt, courtLook, loadCourt } from './scene.js';
import beats from './beats.js';
import level from './level.js';
import words from './words.js';

export default {
  id: 'yard',
  name: '大椿庭院',
  sub: '',
  verse: '以八千岁为春，|八千岁为秋',
  beats,
  level,
  look: courtLook,
  words,
  uses: [CourtArt],
  art: (r) => loadCourt(r),
  music: 'calm',
};
