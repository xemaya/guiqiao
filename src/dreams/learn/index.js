import { HaoliangArt, haoliangLook, loadHaoliang } from '../haoliang/scene.js';
import beats from './beats.js';
import { Landing } from './landing.js';
import { Learn } from './lesson.js';
import level from './level.js';
import words from './words.js';

export default {
  id: 'learn',
  name: '濠梁苇岸',
  sub: '序',
  verse: '方其梦也，|不知其梦也',
  beats,
  level,
  look: haoliangLook,
  words,
  lesson: Learn,
  opening: Landing,
  uses: [HaoliangArt],
  art: loadHaoliang,
  music: 'four',
};
