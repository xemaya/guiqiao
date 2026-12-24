// 鲲鹏: what is written, and what is said.
export default {
  // 题跋, in the order of level.writing. | = next column, read from the right
  writing: ['脚下|不是山', '没有岸|也没有底', '你站着别动|你看|还是在往前', '天亮了|它换了|一副翅膀'],
  // 旧简, in the order of level.slips
  slips: [
    '别往下看。下面没有地，|上面也没有。',
    '我在它背上住了三年，|才知道它在动。',
    '有人在放风筝。线从我|脚下过去，我没看见手。',
  ],
  // spoken. me = 蝶, it = the one across from her
  talk: {
    in: [
      ['it', '线的那头，是谁？'],
      ['me', '没有人。'],
      ['it', '那我飞了这么久，|是谁在放我？'],
    ],
    p2: '九万里之上，|再没有什么托着我！',
    p3: '线断了——|你看，我还在飞！',
    out: [
      ['it', '若没有风，|我还是什么？'],
      ['me', '没有这把刀，|我还是蝶吗？'],
      ['it', '你至少该先知道，|刀是谁给你的。'],
    ],
  },
  // the film that leads into this dream: assets/film/kun.mp4. caps: [from, to, words, place]; cues: [second, sound, value]
  film: {
    caps: [
      [0.8, 3.9, '泽底捞起过一枚旧简。'],
      [11.0, 13.6, '字迹很旧。可你认得——', 'mid'],
      [13.9, 16.4, '那是你自己的笔迹。', 'mid'],
      [17.6, 19.9, '北边的海，要翻了。'],
      [20.2, 22.8, '去看看，什么叫大。'],
    ],
    cues: [
      [0.1, 'splash'],
      [1.6, 'drip'],
      [4.6, 'paper'],
      [16.8, 'wind'],
      [20.0, 'whale'],
    ],
  },
};
