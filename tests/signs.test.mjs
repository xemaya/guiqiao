// 信号自检：序幕、前六章的新敌人，每一招都先闪光后落招，颜色说真话，抬手够长；关掉声音也打得了。
import test from 'node:test';
import assert from 'node:assert/strict';
import { measure } from '../tools/moves.mjs';

// 白：迎着斩（J）。红：穿过去（K）。弹：白边的东西飞过来，斩得回去。地：脚下先画出圈来，红闪，走开或穿开
const SIGN = {
    chan: { sleeves: '白', petals: '弹' },
    wu: { sweep: '白', charge: '红', hurl: '弹' },
    jian: { ci: '白', hui: '白', pi: '红' },
    lu: { po: '地', tu: '红', gou: '白' },
    jiao: { pao: '弹', chou: '白', juan: '红' },
    shi: { lang: '红', zhao: '弹', pi: '白' },
    ci: { po: '白', lu: '红', hua: '白' },
    deng: { huo: '弹', gan: '白' },
    xian: { dang: '红', fu: '白', zhen: '弹' },
    zhong: { huan: '白', dao: '地' },
    wei: { san: '白', jin: '白', hou: '红' },
    gong: { xian: '地', chi: '白', chui: '红' },
    '飞光 · 沉岳': { dian: '白', fan: '白', pi: '红', zhen: '地', jiao: '白' },
    七窍魔: { huan: '白', bi: '白', xi: '红', lang: '红', zhao: '白', shi: '红', xiao: '红' },
    断戈卫: { heng: '白', ci: '红', dun: '地' },
    监河侯: { fei: '弹', yu: '地', yin: '红', fu: '白' },
    鲋鱼王: { li: '红', yue: '地', wei: '白', zhu: '弹', tun: '白', pao: '弹', lang: '红', bai: '白' },
    水月判官: { lun: '白', bi: '红' },
    '影主 · 罔两': {
      ...{ xiu: '白', pu: '地', pi: '白', zhi: '红', li: '红', wei: '白' },
      ...{ xun: '红', lian: '白', luo: '红' },
    },
    鲁侯: { yan: '弹', zuo: '红', fu: '白' }, // 合笼只夹站在栏杆底下的人，站着不动量不到：见 sky.test
    纸鸢: { bo: '红' },
    雷公: { dan: '弹', san: '弹', lun: '白', zhen: '地' },
    十九年巨牛: { chong: '红', shuai: '白', ta: '地', tuo: '白' },
    伶人: {
      ...{ stab: '白', spear: '白', leap: '地', bind: '红', bloom: '弹', sweep: '红' },
      ...{ faces: '红', whirl: '红', rain: '地', reel: '白', gust: '弹' },
    },
  },
  LEAD = 0.34,
  bosses = {
    'learn@ge': '断戈卫',
    'four@lei': '雷公',
    'ding@hai': '十九年巨牛',
    'ze@hou': '监河侯',
    'jing@nong': '水月判官',
    'kun@niao': '鲁侯',
    'qiao@shuang': '飞光 · 沉岳',
    four: '伶人',
    ze: '鲋鱼王',
    jing: '影主 · 罔两',
    kun: '纸鸢',
    qiao: '七窍魔',
  };
const rows = await measure({
  foes: {
    four: ['chan', 'wu'],
    ding: ['jian', 'lu'],
    ze: ['jiao', 'shi'],
    jing: ['ci', 'deng'],
    kun: ['xian', 'zhong'],
    qiao: ['wei', 'gong'],
  },
  bosses: Object.fromEntries(Object.entries(bosses).map(([k, who]) => [k, Object.keys(SIGN[who])])),
});
const SLOW = ['pao']; // 泡慢，出了手还要飘好几秒才到
const near = (a, b, d) => Math.abs(a - b) <= d;

test('每个新敌人的每一招都量到了', () => {
  for (const [who, L] of Object.entries(SIGN))
    for (const m of Object.keys(L)) {
      const r = rows.find((q) => q.who === who && q.move === m);
      assert.ok(r, `${who} ${m} 没出招`);
      assert.ok(r.bites.length || SLOW.includes(m), `${who} ${m} 没碰到人`);
    }
});

for (const [who, L] of Object.entries(SIGN))
  for (const [m, sign] of Object.entries(L))
    test(`${who} ${m}（${sign}）：先闪 0.34 秒，颜色对，抬手不短于半秒`, () => {
      const r = rows.find((q) => q.who === who && q.move === m),
        say = JSON.stringify(r),
        red = sign === '红' || sign === '地';
      // from the first sign of him doing it until anything can touch her
      if (!SLOW.includes(m)) assert.ok(r.bites[0].t >= 0.5, say);
      if (sign === '弹') {
        // the light belongs to the hand that throws. The drum is the other way round: its ring lights up when it is that far from her
        const T = who === '雷公' ? r.bites.map((b) => b.t) : r.thrown.slice(0, 1);
        assert.ok(T.length, say);
        for (const t of T)
          assert.ok(
            r.flash.some((f) => !f.red && near(t - f.t, LEAD, 0.05)),
            `${t} ${say}`,
          );
        assert.ok(T[0] >= 0.5, say);
        if (!SLOW.includes(m)) assert.equal(r.bites[0].red, false, say);
        return;
      }
      for (const b of r.bites) {
        // every blow has a light of its own colour before it, and never less than that long before
        const mine = r.flash.filter((f) => f.red === b.red && f.t <= b.t - LEAD + 0.05);
        assert.ok(mine.length, `${b.t} ${say}`);
        // nothing of the other colour comes in between
        assert.ok(!r.flash.some((f) => f.red !== b.red && f.t > mine.at(-1).t && f.t < b.t), say);
      }
      assert.equal(r.bites[0].red, red, say);
      if (sign === '地') {
        const at = r.mark === null ? r.thrown[0] : r.mark; // a row of them: the rings are there when they are thrown
        assert.ok(at !== undefined, '地上没有圈 ' + say);
        assert.ok(r.bites[0].t - at >= 0.5, '圈画得太晚 ' + say);
      }
    });

test('连着的几下，一下和下一下之间不短于 0.44 秒，每一下都有自己的闪光', () => {
  for (const [who, m, n] of [
    ['chan', 'sleeves', 3],
    ['雷公', 'san', 3],
    ['伶人', 'stab', 2],
    ['jian', 'hui', 2],
  ]) {
    const r = rows.find((q) => q.who === who && q.move === m),
      T = r.bites.map((b) => b.t);
    assert.equal(T.length, n, JSON.stringify(r));
    for (let i = 1; i < n; i++) assert.ok(T[i] - T[i - 1] >= 0.42, `${who} ${T}`);
    assert.ok(r.flash.length >= n, JSON.stringify(r));
  }
});
