// 齐物纸: what is said at the bridge. it = whoever sits there. What two people once said to each other on it falls on the paper beside it, letter for letter.
export default {
  said: {
    meet: [
      ['it', '换了身衣裳。|走这座桥，|还是那三步。'],
      ['me', '你是谁？'],
      ['it', '他们叫我子休。|叫了一百年，|我都答应惯了。'],
      ['it', '子休，|当年在这儿没吵过你。|来，再赢我一回。'],
    ],
    // his name has come off
    name: [['me', '我有三条要说。']],
    first: [
      ['it', '对！三条！|你还记着！'],
      ['it', '头一条，|那晚满城都在喊救命。|他们只认你，|不认我这个当官的。'],
      ['it', '你把名字借给我|压住场面，|我总不能还你|一城死人。'],
    ],
    tai: [
      ['it', '第二条，散了就没了。|留着，兴许明天就有办法。|明天没有，还有后天！'],
      ['me', '他们累了。'],
      ['it', '你不是他们，|怎么知道他们累了？'],
      ['me', '你不是我，|怎么知道我不知道？'],
    ],
    deng: [
      ['it', '好！我不是你，|不知道你。|可你也不是他们，|你也不知道他们！'],
      ['it', '这回我赢了！'],
    ],
    yun: [
      ['me', '回到你头一句。|你问我，|怎么知道他们累了。'],
      ['me', '我走过来的。|一个一个问的。'],
      ['it', '问的什么？'],
      ['me', '还唱不唱。|还削不削。|怕不怕。|走不走。'],
      ['it', '……他们怎么说？'],
      ['me', '有走的，|有不走的。'],
      ['it', '那你听谁的？'],
    ],
    third: [['it', '第三条——']],
    heavy: [
      ['it', '沉吧？'],
      ['me', '沉。'],
      ['it', '撒手，|他们就都散了。'],
      ['it', '不撒手，|就得有个人坐在这儿。|上头花落了还得退回去，|戏唱完了从头唱。'],
      ['it', '我找别的路，|找了一百年。|没找着。'],
    ],
    lamp: [
      ['it', '第三条，|没跟你说完。'],
      ['it', '……我舍不得。'],
    ],
    // K
    alone: [
      ['it', '你也舍不得。'],
      ['it', '我还当，就我一个。'],
    ],
    comes: [['zhu', '先生！先生！']],
    sees: [['zhu', '……你怎么没收刀啊。']],
    // L
    back: [
      ['it', '名字，还你了。'],
      ['it', '子休。'],
    ],
    dawn: [['me', '亮了。']],
  },
  // which line of the talk brings which old sentence down on the paper
  quotes: {
    tai: { 2: '子非鱼，|安知鱼之乐？', 3: '子非我，|安知我|不知鱼之乐？' },
    deng: { 0: '我非子，|固不知子矣。|子固非鱼也，|子之不知鱼之乐，|全矣！' },
    yun: { 0: '请循其本。' },
  },
  // what the button says, when everything has been counted
  again: { k: '再入梦', l: '起来吧' },
  // what is left on the paper afterwards, and in small beside it
  after: {
    k: ['指穷于为薪，|火传也，|不知其尽也。', '柴烧完了，|火还传着，|没个头。'],
    l: ['自夫子之死也，|吾无以为质矣，|吾无与言之矣。', '你走以后，|再没有人|跟我吵架了。'],
  },
};
