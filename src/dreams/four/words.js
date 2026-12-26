// 第一章，蟪蛄春 · 四时坊: what is written, and what is said. docs/剧情/台本.md is the copy to go by.
export default {
  // 告示, in the order of level.writing: spring, summer, autumn, winter. | = next column, read from the right
  writing: ['四时坊|今夜有戏', '梦主令|戏不许停', '今夜|第三万六千|五百场', '今夜满座'],
  // 旧信, in the order of level.slips. □□ is what the water left of a name (story.js)
  slips: [
    '□□：|上头又开锣了，|还是那一出。|你说，他改不改词？',
    '□□：|下雨那一段，|他唱错一个字。|唱错一百年了，|没人告诉他。',
    '□□：|你从前说，|散得了的才叫戏。|我不同意，先记着。',
  ],
  // spoken on the way (beats.js). me = 蝶, qin = 琴师, zhu = 宵烛. | = next column
  said: {
    // 秋台. Then she gives him the string
    qin: [
      ['qin', '您这脚步|我没听过，|不是坊里的。'],
      ['me', '路过。'],
      ['qin', '路过好。|一百年没人路过了。'],
    ],
    whole: [
      ['qin', '听听，全了！'],
      ['qin', '当年前排|老坐着两位。'],
      ['qin', '听人说，|一位穿布衣，|一位穿紫袍。'],
      ['qin', '戏听到一半，|准吵起来。'],
      ['me', '吵什么？'],
      ['qin', '吵画上那条鱼|高不高兴。|画的鱼！'],
      ['qin', '紫袍那位一张嘴|就是“我有三条要说”。'],
      ['qin', '回回吵不赢，|第二天又来。'],
    ],
    // 断桥，雪夜
    lamp: [
      ['zhu', '哎！戴面具的！|看这边！'],
      ['zhu', '唱了一百年，|台下全是木头。'],
      ['zhu', '可算来了个|不跟着唱的，|我差点喊不出声来。'],
      ['me', '你是谁？'],
      ['zhu', '灯呀。|你没见过灯？'],
      ['me', '没见过会说话的。'],
      ['zhu', '那你今天见着了。'],
      ['zhu', '快过来，|桥给你亮着呢，|就亮这一会儿。'],
    ],
    cross: [
      ['zhu', '你一个人？|去哪儿？|吃过没有？'],
      ['me', '断柱子。'],
      ['zhu', '断柱子！|断它干什么？'],
      ['me', '找梦主，|叫他放人。'],
      ['zhu', '放谁呀？'],
      ['me', '你们。'],
      ['zhu', '我们？|我好好的呀。'],
    ],
    // 戏台下
    stage: [
      ['zhu', '打架我可不会，|我就会亮。'],
      ['zhu', '我上去给你照着，|你小心他那袖子。'],
    ],
    // 散场
    home: [
      ['zhu', '散场了，|我也没活儿了。'],
      ['zhu', '你还往下走？|我给你照路吧，|底下可黑了。'],
      ['me', '你不怕？'],
      ['zhu', '怕呀，|所以跟着你。'],
      ['zhu', '哎，你见过天亮没有？'],
      ['me', '没有。'],
      ['zhu', '我也没有。|都说好看。'],
      ['zhu', '可是天一亮，|灯就叫人吹了，|哪盏灯见过天亮呀。'],
    ],
  },
  // 闲话: what people say to themselves (murmur.js)
  aside: {
    flower: [
      ['flower', '买枝花吧，|便宜。'],
      ['flower', '反正明儿|还是这一枝。'],
    ],
    // two under umbrellas. After the last line both of them falter, and begin again
    rain: [
      ['brolly', '这雨|什么时候停？'],
      ['friend', '唱到散场就停。'],
      ['brolly', '什么时候散场？'],
    ],
    crew: [
      ['crew', '翻一百个跟头，|赏一个钱。'],
      ['crew', '我翻到多少了？'],
    ],
  },
  // whoever holds up the road half way, by the name level.js calls him: before and after
  mid: {
    // 雷公
    lei: {
      in: [
        ['it', '停！|谁抢板了？'],
        ['it', '从头来！|都给我从头来！'],
      ],
      out: [['it', '哎，|这一下对了。']],
    },
  },
  // 伶人. me = 蝶, it = the one across from her. p1 to p4: the season he turns into
  talk: {
    in: [
      ['it', '这位看官，|您来晚啦。'],
      ['it', '今夜是|第三万六千五百场，|头一出都唱完了。'],
      ['me', '不听。'],
      ['it', '不听戏，进戏园子？|那您是来拆台的。'],
    ],
    p1: '春。|小生这厢有礼了。',
    p2: '夏。|奴家淋着雨了。',
    p3: '秋！|哇呀呀呀——',
    p4: '冬。列位，|丑角儿最难演。|满座都笑了，|您怎么不笑？',
    out: [
      ['it', '……凉的。'],
      ['it', '一百年，|头一回是凉的。'],
      ['it', '您受累，|替我往台下看一眼。'],
      ['it', '第三排，|靠柱子那个座儿，|有人吗？'],
      ['me', '空的。'],
      ['it', '那是我娘子的座儿。|那晚起火，|她没出来。'],
      ['it', '子休先生捎过话来，|盖着他的印：'],
      ['it', '戏不散，|人就不散。'],
      ['it', '他在底下|替我们扛着天呢，|您倒来砍柱子。'],
      ['me', '梦主叫子休？'],
      ['it', '就是从前坐前排，|穿布衣的那位。'],
      ['me', '你还唱吗？'],
      ['it', '不唱了。|嗓子早哑了，|您没听出来？'],
    ],
  },
};
