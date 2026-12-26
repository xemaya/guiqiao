// 第五章，扶摇海 · 天穹母轴: what is written, and what is said. docs/剧情/台本.md is the copy to go by.
export default {
  // 告示, in the order of level.writing: the landing, the great island, under the bells, under the axle. | = next column
  writing: ['仙乡|勿往下看', '辰时笑|午时舞|酉时再笑', '钟停|人停', '一万零八百根|无一坠落'],
  // 旧信, in the order of level.slips
  slips: [
    '子休：|我腾不出手写字。|这些都是念的，|不知道谁替我记着。',
    '子休：|又沉了，第四回了。|不碍事，|我换了个姿势。',
    '子休：|上头那个人，|刚才在刀鞘上敲了三下。|不能吧。',
  ],
  // spoken on the way (beats.js). me = 蝶, zhu = 宵烛. | = next column. From here on 宵烛 says less at a time
  said: {
    see: [
      ['zhu', '先生你看，|他们会飞！'],
      ['zhu', '哦。|是挂着的。'],
    ],
    bones: [
      ['zhu', '底下那白的|是什么？'],
      ['me', '骨头。'],
      ['zhu', '这么大一条鱼，|死了，|没人告诉他们？'],
    ],
    vane: [['zhu', '好了。|今天火小，|你走快点。']],
    far: [['zhu', '先生，那头|还有人过不来。']],
    bridge: [['zhu', '过来一个。|两个。|三个。']],
    arm: [
      ['zhu', '胳膊酸吧？|换我早撒手了。'],
      ['me', '撒手，|他们就掉下去了。'],
      ['zhu', '那你就得|一直站在那儿。'],
    ],
    spine: [
      ['zhu', '它还飞呢。'],
      ['zhu', '也没人告诉它。'],
    ],
    cliff: [
      ['zhu', '呀。'],
      ['zhu', '先生回来了。'],
    ],
    back: [['zhu', '看什么。|走呀。']],
    brink: [
      ['zhu', '那边，|是不是要亮了？'],
      ['me', '是云。'],
      ['zhu', '哦。'],
      ['zhu', '我还是想|看一回天亮。|真的那种。'],
      ['me', '天亮了，|灯就灭了。'],
      ['zhu', '我知道呀。'],
    ],
  },
  // 闲话: what people say to themselves (murmur.js)
  aside: {
    smile: [
      ['smileA', '我脸酸。'],
      ['smileB', '忍忍，|酉时还有一回。'],
    ],
    small: [
      ['smallA', '我飞得比树还高！'],
      ['smallB', '那棵树才三尺。'],
    ],
    hard: [
      ['hardA', '是硬的。'],
      ['hardB', '你也踩踩，|是硬的！'],
    ],
  },
  // those on the way, by the name bosses/mids.js has for them
  mid: {
    niao: {
      in: [
        ['it', '来了只大鸟！|奏乐！|上牛羊！|上酒！'],
        ['it', '怎么不吃？|这可都是最好的！'],
      ],
      out: [
        ['it', '我吃什么，|就给它们吃什么呀。'],
        ['it', '怎么都死了？'],
      ],
    },
  },
  // 纸鸢. it = 纸鸢
  talk: {
    in: [
      ['it', '一万零八百根丝，|三百六十斤铜，|我一根一根算的，|一百年没掉下去过一个！|你想剪哪根？'],
      ['me', '他们下得来吗？'],
      ['it', '下去干什么？|底下全是焦土，|我亲眼看见的！'],
    ],
    p2: '风正好，|你也上来！',
    p3: '别剪！别剪！|他们会掉下去！',
    out: [
      ['it', '没掉。|一个都没掉？'],
      ['it', '我小时候听子休先生|讲大鹏，讲到九万里。|惠相爷在边上问：|它吃什么？|我光顾着笑，|忘了问它怎么下来。'],
      ['me', '你还上去吗？'],
      ['it', '先下去看看。'],
      ['it', '第五根了。|你那盏灯，|快看不见了。|你回头看看她。'],
    ],
  },
};
