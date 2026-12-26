// 第四章，罔两城 · 水镜长街: what is written, and what is said. docs/剧情/台本.md is the copy to go by.
export default {
  // 告示, in the order of level.writing: the gate, the long street, the lantern market, the lake. | = next column
  writing: ['入城者|先报名', '名字有人|用了的|请换一个', '莲灯十万|照影不照人', '不得低头'],
  // 旧信, in the order of level.slips. □□ is what the water left of a name (story.js). The last one lies behind 罔两: from there on it can be read
  slips: [
    '□□：|今天上头没人唱，|也没人哭，|只有水声。|你从前就爱听这个。',
    '□□：|那晚树底下那盏灯，|后来自己跑了。|我听见她在上头唱歌。|唱得不怎么样。',
    '□□：|刚才上头有人喊你。|我照老样子|答应了一声。|听着不像冲我喊的。',
  ],
  // spoken on the way (beats.js). me = 蝶, zhu = 宵烛, gate = 守门的影子. | = next column
  said: {
    gate: [
      ['gate', '报名。'],
      ['me', '蝶。'],
      ['gate', '有人用了。|换一个。'],
      ['me', '没有了。'],
      ['gate', '“没有了”，|也有人用了。'],
    ],
    boards: [['zhu', '别看上头，看水里，|水里那座是真的！']],
    mirror: [
      ['zhu', '闭眼！'],
      ['zhu', '没事没事，|烧掉一点。'],
      ['zhu', '你手|怎么也这么凉。'],
    ],
    // out of the city
    out: [
      ['zhu', '先生。'],
      ['me', '你早知道？'],
      ['zhu', '你给我拢灯穗的时候。|那晚有个人把我点着，|点完了，|也这么拢了一把。'],
      ['me', '怎么不说？'],
      ['zhu', '怕你光顾着找他，|不理我了呀。'],
    ],
  },
  // 闲话: what people say to themselves (murmur.js)
  aside: {
    noble: [['noble', '这身是他的，|这张脸也是他的。|你看我穿着，|合身吧？']],
    seller: [['seller', '买盏灯吧。|没了灯，|您可就没了。']],
    tea: [
      ['shadeA', '你是谁的影子来着？'],
      ['shadeB', '忘了。你呢？'],
      ['shadeA', '我也忘了。|这茶谁请？'],
    ],
  },
  // 弄影
  mid: {
    nong: {
      in: [
        ['it', '来来来，|猜猜哪个是我！|猜中赏栗子，|早上三个，晚上四个！'],
        ['it', '嫌少？|那早上四个，晚上三个！|怎么样，|是不是高兴多了？'],
      ],
      out: [
        ['it', '这张是子休先生，|这张是惠相爷。|惠相爷最难演，|他那张嘴停不下来。'],
        ['it', '我自己那张呢？|坏了，|我自己那张放哪儿了？'],
      ],
    },
  },
  // 影主 罔两. me = 蝶, it = the one across from her. p2: as it becomes her
  talk: {
    in: [
      ['me', '让开。'],
      ['it', '让开。'],
      ['me', '你学我。'],
      ['it', '你学我。'],
      ['it', '从前人走一步，|我跟一步。|后来满城的人沉到水里，|影子上了岸。'],
    ],
    p2: '你走路，|两步轻，一步重。|从前有个人，|也这么走。',
    out: [
      ['it', '先生？'],
      ['me', '你认错了。'],
      ['it', '我给你当过影子，|你换身皮|我就认不出了？|你是子休先生啊！'],
      ['it', '那……|我拜了一百年的那位，|是谁啊？'],
      ['me', '我去问他。'],
      ['me', '他要是放了人，|天就亮了。|你走不走？'],
      ['it', '不走。|我刚学会|当我自己。'],
    ],
  },
};
