// 序，濠梁苇岸: what is written and what is said along the first road. docs/剧情/台本.md is the copy to go by.
export default {
  // 题跋, in the order of level.writing. This road has nothing to say on its walls yet; the places are kept
  writing: ['', '', ''],
  // 旧信. It hangs by the stone bridge (beats.js)
  slips: ['□□：|我听见有人修桥，|修过三回了。|你要是来，|别嫌它新。'],
  // spoken on the way (beats.js). me = 蝶, yin = 隐几先生. | = next column
  said: {
    tree: [
      ['yin', '醒了？|坐。|不坐也行。'],
      ['yin', '还记得什么？'],
      ['me', '不记得。'],
      ['yin', '那轻省。|你是一群蝴蝶变的，|先叫你蝶吧。'],
      ['yin', '一百年前，城破了。|满城的人，|那一晚就该散了。'],
      ['yin', '有个人不答应，|做了一场大梦，|把他们全扣在里头。'],
      ['yin', '他们管他叫梦主。|打那以后，|天就没真亮过。'],
      ['yin', '天边那六道金线，|一道拴着一根柱子。'],
      ['yin', '五根有人守着，|第六根在王城地底下。'],
      ['yin', '柱子断了，|他就藏不住了。'],
      ['yin', '找着他，打赢他，|叫他放人。'],
      ['me', '为什么是我？'],
      ['yin', '刀在你手里呀。'],
    ],
  },
  // 闲话: one of the three by the bridge, in his sleep (murmur.js)
  aside: { armour: [['armour', '换班的|来了没有？']] },
  // whoever holds up the road half way, by the name level.js calls him: before and after
  mid: {
    // 断戈卫
    ge: {
      in: [
        ['it', '站住。|口令。'],
        ['me', '没有。'],
        ['it', '那不能过。|我也走不了，|换班的一直没来。'],
      ],
      out: [
        ['it', '是这把刀啊。'],
        ['it', '过吧。|我下值了。'],
      ],
    },
  },
};
