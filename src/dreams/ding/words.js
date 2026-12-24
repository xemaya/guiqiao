// 庖丁: what is written, and what is said.
export default {
  // 题跋, in the order of level.writing. | = next column, read from the right
  writing: ['石头里|有路', '进来以后|才不知道|它有多大', '七道门|一口气', '刀一把比一把薄|最后一格|是空的'],
  // 旧简, in the order of level.slips
  slips: ['石头没有让我。|是我变薄了。', '他蒙着眼睛，|头却转向我这边。', '刀架上空着一格。|我比了比，正好。'],
  // spoken. me = 蝶, it = the one across from her
  talk: {
    in: [
      ['it', '你看见什么？'],
      ['me', '一扇门。'],
      ['it', '嗯。上一个，|也这么说。'],
      ['me', '上一个？'],
    ],
    p2: '眼睛，|到此为止。',
    p3: '不要看我的刀。|听。',
    last: [
      ['it', '还剩一道缝。'],
      ['it', '这一道，|你自己走。'],
    ],
    out: [
      ['it', '这回，|你听见了。'],
      ['me', '门后是什么？'],
      ['it', '上一次，|你也只顾着问这个。'],
      ['it', '把厚留下。|走吧。'],
    ],
  },
  // the film that leads into this dream: assets/film/ding.mp4. caps: [from, to, words, place]; cues: [second, sound, value]
  film: {
    caps: [
      [0.8, 3.4, '戏散了，刀还在手里。'],
      [4.4, 7.2, '有个人，也使了一辈子刀。'],
      [8.0, 10.8, '十九年，没有换过。'],
      [12.0, 14.8, '去问问他，刀是怎么走的。'],
    ],
    cues: [
      [0.1, 'wind'],
      [4.0, 'wipe'],
      [11.2, 'qing', 0],
      [11.9, 'qing', 2],
      [12.7, 'qing', 4],
    ],
  },
};
