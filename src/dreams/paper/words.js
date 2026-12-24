// 庄周: what is written, and what is said.
import { cn } from '../../util.js';

// the last slip is empty until there has been a last time; then it is in your own hand
const ninth = (last) => (last ? `我断过${cn(last.kills || 0)}盏灯，|最多的一次，一鞘${cn(last.best || 0)}盏。` : '');
export default {
  // 旧简, in the order of level.slips
  slips: ['这里的字，|比我先到。', '我把刀留在了门口，|又在腰上摸到了它。', ninth],
  // spoken. me = 蝶, it = the one across from her
  talk: {
    in: [
      ['it', '你带回了什么答案？'],
      ['me', '没有答案。'],
      ['it', '那你为何回来？'],
      ['me', '看看是谁派我去的。'],
    ],
    p2: '你看，|这张脸。',
    p3: '……也是|我的脸。',
    out: [
      ['it', '你来叫醒我？'],
      ['me', '我来替你醒。'],
      ['it', '我也这样说过。'],
      ['me', '所以你留在这里。'],
      ['it', '所以你会留下。'],
    ],
    end: '刀落下去了。这一次，也一样。',
  },
  // somebody is writing her down as she goes (scribe.js)
  scribe: {
    walk: '她往前走。',
    stop: '她停下来。',
    jump: '她跳了一下。',
    back: '她回头。|没有人。',
    read: '她在看字。',
    fight: '她们来了。',
    hurt: '她疼了一下。',
    sheath: '她收了刀。',
    dash: '她穿过去。',
    alone: '又只剩她。',
    before: '她会停下来。',
    door: '她认得他。|不是第一次了。',
    fall: '她倒下了。',
    drink: '她喝了药。|苦的。',
    him: '他低头看。',
    mask: '他捡起了|那张脸。',
    sit: '他会坐下。',
  },
  // the film that leads into this dream: assets/film/paper.mp4. caps: [from, to, words, place]; cues: [second, sound, value]
  film: {
    caps: [
      [5.0, 8.0, '鹏落下去的时候，海面照见了你。'],
      [8.4, 10.6, '面具底下没有蝶。'],
      [10.9, 14.2, '只有一个人，伏在案上，睡着。'],
      [15.6, 17.4, '别猜了。上来吧。'],
      [17.8, 20.8, '我等你，已经很久了。'],
    ],
    cues: [
      [0.1, 'wind'],
      [2.2, 'wind'],
      [4.4, 'drip'],
      [8.2, 'drip'],
      [15.0, 'splash'],
    ],
  },
};
