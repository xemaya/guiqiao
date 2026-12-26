// 第三章，涸辙泽 · 琉璃画舫: what is written, and what is said. docs/剧情/台本.md is the copy to go by.
export default {
  // 告示, all of them on gilded edicts, in the order of level.writing: the mouth of the river, the wreck, under the painted boat, the middle of the marsh. | = next column
  writing: ['梦主子休诏|不日引水|尔等静候', '前诏未尽|再候', '前诏作废|见新诏', '泡沫可饮|勿争'],
  // 旧信, in the order of level.slips. □□ is what the water left of a name (story.js)
  slips: [
    '□□：|他们又在念文书了，|念完还喊万岁。|我骂了。|太远，听不见。',
    '□□：|有人在等|西江的水。|我算过，就算肯来，|走到这儿|也要一个月。|我走不开。',
    '□□：|有人在我头顶上哭。|我说别哭了。|没用，|我嗓子也干。',
  ],
  // spoken on the way (beats.js). me = 蝶, zhu = 宵烛, fish = 小鱼灵. | = next column
  said: {
    mouth: [
      ['zhu', '你看你看，|天上有船！|还挂着灯！'],
      ['me', '底下没水。'],
      ['zhu', '没水？|那它们漂在|什么上头？'],
    ],
    fish: [
      ['fish', '姐姐，|你身上有水吗？'],
      ['zhu', '我是火呀，|小傻子。'],
      ['fish', '那你暖和。'],
    ],
    // before the sluice: what is behind it, and what is wrong with it. Not what to do
    sluice: [
      ['fish', '门后头有水声。'],
      ['zhu', '两个环断开了，|闸起不来。'],
    ],
    // the sluice comes down: the first time, the second, the third
    drop1: [['zhu', '哎呀，不急不急，|它还上去呢。']],
    drop2: [['zhu', '怪了，你一收刀，|它就掉。']],
    drop3: [['zhu', '底下有木头|要浮上来，|你等等它呀。']],
    water: [['fish', '水！是水！']],
    // the two old ones in the mud
    old: [
      ['zhu', '他们俩，|你一口我一口，|互相喂了一百年。'],
      ['zhu', '还不如|下一场大雨，|各游各的去。'],
      ['zhu', '哎，我也一样。|往后真到了头，|你可别为我停手。'],
    ],
    // after the rain
    pool: [
      ['zhu', '走吧，先生。'],
      ['me', '你叫我什么？'],
      ['zhu', '顺嘴。|走啦走啦。'],
    ],
  },
  // 闲话: what people say to themselves (murmur.js)
  aside: {
    count: [
      ['count', '这是第几张了？'],
      ['tally', '糊窗户那张|算不算？'],
    ],
    rail: [
      ['lord', '底下怎么又哭了？'],
      ['lady', '渴的吧。'],
      ['lord', '不是发过诏书了吗？'],
    ],
    drunk: [['drunk', '再来一碗。|……怎么是沫？']],
  },
  // 监河侯. wall: the first time his edicts come down on him
  mid: {
    hou: {
      in: [
        ['me', '底下的人缺水。'],
        ['it', '缺水？|诏书上写着，|不日就到。'],
        ['me', '哪天？'],
        ['it', '不日。'],
        ['it', '你这个急性子，|跟从前|那位惠相爷一样。'],
        ['it', '穿着紫袍下河，|天天催着开渠，|催到城破，|渠也没开成。'],
      ],
      wall: '子休先生慈悲！|你们要知足！',
      out: [
        ['zhu', '这印是萝卜刻的！'],
        ['me', '诏书是假的。'],
        ['zhu', '那子休先生|知不知道？'],
        ['it', '给我一口。|就一口。'],
      ],
    },
  },
  // 鲋鱼王. me = 蝶, it = the one across from her. p2: thrown out in the middle of the fight
  talk: {
    in: [
      ['it', '你。|带水来了？'],
      ['me', '没有。'],
      ['it', '又没有。'],
    ],
    p2: '不等了。',
    out: [
      ['it', '这是什么？'],
      ['me', '雨。'],
      ['it', '我跟他说，|一瓢，就能活。'],
      ['it', '他笑，说等他，|去引西江的水。'],
      ['me', '谁？'],
      ['it', '子休先生。|只有他肯蹲下来，|跟我一条鱼说话。'],
      ['me', '要是都散了，|你怕吗？'],
      ['it', '渴的时候，怕。'],
      ['it', '不渴了。'],
    ],
  },
};
