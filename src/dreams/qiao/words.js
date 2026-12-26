// 第六章，七窍京 · 凝雪皇城: what is written, and what is said. docs/剧情/台本.md is the copy to go by.
export default {
  // 告示, and what has stopped, in the order of level.writing: the gate, the porridge shop, the pawnshop, the stone, the porter's book, before the hall. | = next column
  writing: [
    '梦主子休令，|一切照旧。',
    '今日不要钱。',
    '都领回去吧。',
    '故梁相惠施|殉国处',
    '穿布衣的那位来，|不必通报。',
    '视有定时，|听有定时，|食有定时，|息有定时。',
  ],
  // 旧信, in the order of level.slips
  slips: [
    '子休：|有人给我烧过纸。|我听见了，|没敢答应。',
    '子休：|没劈。|别跟人说。',
    '子休：|手早没知觉了。|也好，|省得它想松。',
  ],
  // spoken on the way (beats.js). me = 蝶, zhu = 宵烛, yin = 隐几先生. | = next column
  said: {
    still: [
      ['zhu', '都停着。'],
      ['me', '那晚的雪。'],
      ['zhu', '你记得？'],
      ['me', '记得烟味。'],
    ],
    stele: [
      ['zhu', '惠施。|就是那位|穿紫袍的惠相爷？'],
      ['zhu', '原来他死在这儿呀。'],
    ],
    gourd: [
      ['zhu', '这是相爷家呀。|那个驼背说的|大葫芦！'],
      ['me', '他没舍得劈。'],
    ],
    gate: [
      ['zhu', '我就到这儿了。'],
      ['me', '还有路。'],
      ['zhu', '再往后是一片白，|灯照不进去。'],
      ['zhu', '你从前是哪位先生，|我不管。'],
      ['zhu', '路上给我拢灯穗的，|是你。'],
      ['zhu', '天要是亮了，|你替我看一眼。'],
      ['zhu', '往前走。|别回头看我。'],
    ],
    cliff: [
      ['yin', '来了？|驼背的背我来的，|他回去喝粥了。'],
      ['yin', '盆里那条小鱼，|我放回水里了。'],
      ['me', '你也是子休？'],
      ['yin', '那晚子休伤得重，|没撑过去。'],
      ['yin', '身子留在树底下，|是我。|化成蝴蝶飞走的，|是你。'],
      ['yin', '去把名字接回来吧。|那老小子，|替你当了一百年子休，|早累坏了。'],
    ],
  },
  // those on the way, by the name bosses/mids.js has for them. fei = 飞光, chen = 沉岳
  mid: {
    shuang: {
      in: [
        ['fei', '门里那位没眼睛没嘴|你说可怜不可怜？|我们好心给它凿一天凿一个|凿了七天！'],
        ['chen', '第七天。|它叫了。'],
        ['fei', '叫归叫|钉上七根钉子|满城全靠它那口气停着！'],
        ['chen', '第六根柱子。|就是它。'],
      ],
      out: [
        ['fei', '它怎么不早说不要？'],
        ['chen', '那时候。|它没有嘴。'],
      ],
    },
  },
  // no `talk`: 浑沌 says nothing. It has a mouth now, and that is what it screams with
};
