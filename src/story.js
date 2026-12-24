// Every word the story says, in one place.
// Three rules it keeps: the game never asks the question for the player; quotations from 庄子 are letter for letter; nobody ever says which side is awake.
// ---- films. caps: [from, to, words, place]; cues: [second, sound, value]
export const FILMS = {
  xu: { // 序
    music: 'xu', caps: [
      [2.4, 5.0, '又醒了一个。', 'mid'], [5.4, 8.5, '这回，她管自己叫——蝶。', 'mid'],
      [13.7, 17.1, '一把没有来历的刀。'], [17.9, 21.2, '三道不肯让路的门。'], [22.2, 25.6, '过一道门，留下一样东西。'], [26.3, 29.9, '走到我面前时，看看你还剩什么。'],
      [30.3, 32.2, '蟪蛄不知春秋', 'side'], [32.4, 34.9, '鲲之大，不知其几千里也', 'side'], [35.3, 38.3, '其翼若垂天之云', 'side'],
    ], dark: [[0, 9]], cues: [[51.35, 'sheath'], [53.27, 'click', 3]],
  },
  a: { // after 伶人
    caps: [[0.8, 3.9, '泽底捞起过一枚旧简。'], [11.0, 13.6, '字迹很旧。可你认得——', 'mid'], [13.9, 16.4, '那是你自己的笔迹。', 'mid'], [17.6, 19.9, '北边的海，要翻了。'], [20.2, 22.8, '去看看，什么叫大。']],
    cues: [[0.1, 'splash'], [1.6, 'drip'], [4.6, 'paper'], [16.8, 'wind'], [20.0, 'whale']],
  },
  b: { // after 纸鸢
    caps: [[5.0, 8.0, '鹏落下去的时候，海面照见了你。'], [8.4, 10.6, '面具底下没有蝶。'], [10.9, 14.2, '只有一个人，伏在案上，睡着。'], [15.6, 17.4, '别猜了。上来吧。'], [17.8, 20.8, '我等你，已经很久了。']],
    cues: [[0.1, 'wind'], [2.2, 'wind'], [4.4, 'drip'], [8.2, 'drip'], [15.0, 'splash']],
  },
  c: { // 替, then the morning
    caps: [[0.8, 3.0, '坐进这个梦。'], [3.5, 6.0, '然后，等下一只蝶。'], [8.4, 10.2, '醒不了的。', 'ctr'], [10.6, 13.2, '做梦的人，只能换。', 'ctr']],
    cues: [[1.9, 'mask'], [3.2, 'tune', 0], [6.4, 'breath'], [8.6, 'tune', 1], [14.2, 'bird'], [15.0, 'tune', 2], [16.9, 'bird']],
  },
};
// ---- what is written in the landscape itself. at: where she is when the brush begins; x: where it stands (its own layer); | = next column, read from the right
export const WORDS = {
  learn: [{ at: 2240, x: 2560, t: '这把刀|来过不止一次' }, { at: 5380, x: 5720, t: '每一次|门都开了' }, { at: 7900, x: 8260, t: '每一次|拿刀的人|都没有回去' }],
  four: [{ at: 560, x: 960, t: '台上在等人' }, { at: 5780, x: 6120, t: '他说|这个夏天|没有完' }, { at: 11150, x: 11560, t: '叶子落了|你没有停' }, { at: 15960, x: 16420, t: '灯还亮着|戏还没散' }],
  kun: [{ at: 40, x: 420, t: '脚下|不是山' }, { at: 3260, x: 3760, t: '没有岸|也没有底' }, { at: 5980, x: 6340, t: '你站着别动|你看|还是在往前' }, { at: 9000, x: 9330, t: '天亮了|它换了|一副翅膀' }],
};
// ---- old slips, left by whoever held the blade before. The ninth is empty until there has been a last time.
export const SLIPS = [
  '提灯的都在等人。|等到了，灯就红。', '我数过，这条路|走到头，正好一年。', '他在台上等了我很久。|我答应过，下次来看完。',
  '别往下看。下面没有地，|上面也没有。', '我在它背上住了三年，|才知道它在动。', '有人在放风筝。线从我|脚下过去，我没看见手。',
  '这里的字，|比我先到。', '我把刀留在了门口，|又在腰上摸到了它。', '',
];
const D = '零一二三四五六七八九', cn = (n) => { n = Math.round(n); if (n < 10) return D[n]; if (n < 20) return '十' + (n % 10 ? D[n % 10] : ''); if (n < 100) return D[Math.floor(n / 10)] + '十' + (n % 10 ? D[n % 10] : ''); if (n < 1000) { const r = n % 100; return D[Math.floor(n / 100)] + '百' + (r ? (r < 10 ? '零' + D[r] : (r < 20 ? '一' : '') + cn(r)) : ''); } return '数不清'; };
export const han = cn;
// the ninth slip is in your own hand
export const ninth = (l) => (l ? `我断过${cn(l.kills || 0)}盏灯，|最多的一次，一鞘${cn(l.best || 0)}盏。` : '');
export const slipText = (i, last) => (i === 8 ? ninth(last) : SLIPS[i]);
// ---- the paper dream writes her down as she goes
export const SCRIBE = { walk: '她往前走。', stop: '她停下来。', jump: '她跳了一下。', back: '她回头。|没有人。', read: '她在看字。', fight: '她们来了。', hurt: '她疼了一下。', sheath: '她收了刀。', dash: '她穿过去。', alone: '又只剩她。', before: '她会停下来。', door: '她认得他。|不是第一次了。', fall: '她倒下了。', drink: '她喝了药。|苦的。', him: '他低头看。', mask: '他捡起了|那张脸。', sit: '他会坐下。' };
// ---- on the first bottle
export const LABEL = '瓶上写着：睡前服。';
// ---- spoken. me = 蝶, it = the one across from her, no = nobody in the scene
export const TALK = {
  actor: {
    in: [['it', '站住！'], ['it', '你身上沾着|不是夏天的东西。'], ['me', '那叫春秋。'], ['it', '我这一夏，没有少过一天！|你凭什么替我嫌短？']],
    p2: '你听，|叶子在鼓掌。', p3: '我这一折，还没唱完——|还没唱完！',
    out: [['it', '秋天……|很长吗？'], ['me', '我不知道。|我没有见过我的秋天。'], ['it', '那你，也只活在|你的夏天。']],
  },
  dragon: {
    in: [['it', '线的那头，是谁？'], ['me', '没有人。'], ['it', '那我飞了这么久，|是谁在放我？']],
    p2: '九万里之上，|再没有什么托着我！', p3: '线断了——|你看，我还在飞！',
    out: [['it', '若没有风，|我还是什么？'], ['me', '没有这把刀，|我还是蝶吗？'], ['it', '你至少该先知道，|刀是谁给你的。']],
  },
  self: {
    in: [['it', '你带回了什么答案？'], ['me', '没有答案。'], ['it', '那你为何回来？'], ['me', '看看是谁派我去的。']],
    p2: '你看，|这张脸。', p3: '……也是|我的脸。',
    out: [['it', '你来叫醒我？'], ['me', '我来替你醒。'], ['it', '我也这样说过。'], ['me', '所以你留在这里。'], ['it', '所以你会留下。']],
    end: '刀落下去了。这一次，也一样。',
  },
};
// ---- the closing page never gives a number for how often she woke
export const woke = (n) => (!n ? '一次也没有' : n < 4 ? '两三回' : n < 10 ? '好几回' : n < 25 ? '许多回' : '记不清了');
