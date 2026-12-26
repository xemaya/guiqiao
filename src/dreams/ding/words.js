// 第二章，无厚谷 · 白玉剑炉: what is written, and what is said. docs/剧情/台本.md is the copy to go by.
export default {
  // 告示, in the order of level.writing: the mouth of the valley, the ribs, the jade terrace, the cook's hall. | = next column, read from the right
  writing: ['梦主子休令|入谷者|从此不疼', '肉重百斤|骨重三斤|留骨', '今日完工|四十一人', '刀不钝|人不老'],
  // 旧信, in the order of level.slips. □□ is what the water left of a name (story.js)
  slips: [
    '□□：|这边从早敲到晚。|我数着，|今天四十一下。',
    '□□：|有人说|不疼就不算活着，|有人说|疼得不想活了。|你给评评。',
    '□□：|那个人从前宰牛，|宰了三年，|眼里只剩骨头缝。|如今他说起人，|也一样。',
  ],
  // spoken on the way (beats.js). me = 蝶, zhu = 宵烛, li = 支离疏, jade = one of those who stand at the road. | = next column
  said: {
    gate: [
      ['zhu', '这儿怎么这么亮！'],
      ['me', '是炉子。'],
      ['zhu', '我知道是炉子。|我是说，它比我亮，|我有点不高兴。'],
    ],
    // between the rows of them
    row: [
      ['zhu', '他们不疼，|也不会老。|听着挺好的，|是不是？'],
      ['zhu', '可你看，|风吹在脸上，|他们连痒都不痒。|那多没劲。'],
      ['zhu', '要我选，|我还是当灯。'],
    ],
    // the dial over the river of gold
    sun: [['zhu', '踩亮的，|别踩黑的！']],
    // the hollow tree
    li: [
      ['li', '别量了，|树是空的，|人是歪的，|都不值钱。'],
      ['zhu', '外头的人|都削成玉了，|怎么没削你？'],
      ['li', '怎么没来？|拿尺子|量了我三回！'],
      ['li', '背太驼，脖子太短，|肩膀比脑袋还高，|横竖凑不出|一个整的。'],
      ['li', '最后盖了个章，|写着“没用”。'],
      ['li', '没用好哇，|有用的都在|外头站着呢。'],
      ['li', '这可是把好刀。|听你一路砍过来，|太急，|一出手就跑了。'],
      ['li', '外头那些都是玉，|轻轻砍，砍不动。'],
      ['li', '压一压，|等它自己想出去了，|再放。|石头也得裂。'],
    ],
    rash: [['li', '急了，急了。|再压一压。']],
    crisp: [['li', '听听，多脆！|里头早没人了，|你别难受。']],
    // when the old ox has come down
    ox: [
      ['zhu', '它刚才看我了！|玉的也会看人？'],
      ['me', '它从前是牛。|牛怕火。'],
      ['zhu', '那它还记得呢。'],
    ],
    // when the furnace is out: first one of the jade people, then the two of them on their way
    itch: [
      ['jade', '痒。'],
      ['jade', '痒！'],
    ],
    home: [
      ['zhu', '你捡了把刀，|倒把主人捡出来了。|怎么办？'],
      ['me', '还给他。'],
      ['zhu', '还了你就没刀了，|我可不会打架。'],
    ],
  },
  // 闲话: what people say to themselves (murmur.js)
  aside: {
    queue: [
      ['wait', '前头还有几个？'],
      ['ahead', '四十个。'],
      ['wait', '不急。|我膝盖疼了三十年，|不差这一会儿。'],
    ],
    mason: [['mason', '师父，|这个还睁着眼呢。']],
    half: [['half', '我家里']],
  },
  // 庖丁. me = 蝶, it = the one across from her. p2, p3: thrown out in the middle of the fight
  talk: {
    in: [
      ['it', '你身上有伤。|疼不疼？'],
      ['me', '疼。'],
      ['it', '躺上来，|半个时辰，|往后再也不疼。'],
      ['me', '不削。'],
      ['it', '头一刀以前|都这么说。|削完的，没有一个|来找我抱怨。'],
    ],
    p2: '从前碰着筋节，|我手也慢。|后来见他们疼，|我就想快点完。',
    p3: '近一点。|让我看看你那把刀。',
    out: [
      ['it', '用了多少年，|刀口还跟新磨的一样。'],
      ['it', '这种刀，我一辈子|就打过一把。'],
      ['it', '给子休先生打的。|他在底下撑着天，|刀怎么在你手上？'],
      ['me', '捡的。'],
      ['it', '他那个人丢三落四，|就这把刀没离过身。'],
      ['it', '怪了。这刀认生，|谁拿割谁。|在你手上，|它倒老实。'],
      ['me', '你还削吗？'],
      ['it', '削。不削，|他们就得疼。'],
    ],
  },
};
