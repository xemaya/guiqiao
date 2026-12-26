// The three rules the writing keeps, and that everything written can be reached.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { ORDER, BEFORE, REST, dreamOf } from '../src/dreams/index.js';
import { OPENING, woke } from '../src/story.js';
import { cn } from '../src/util.js';

const root = new URL('../src/', import.meta.url);
const src = readdirSync(root, { recursive: true })
  .filter((f) => f.endsWith('.js'))
  .map((f) => readFileSync(new URL(f, root), 'utf8').replace(/\/\/.*$/gm, ''))
  .join('\n');
const PLACES = [BEFORE, ...ORDER, REST];

test('游戏不替玩家问出口，也不说哪边醒着', () => {
  for (const w of ['不知周之梦', '周之梦为', '胡蝶与', '胡蝶之梦', '现实', '物化']) assert.ok(!src.includes(w), w);
});

test('庄子原文一字不差', () => {
  const T =
    '北冥有鱼，其名为鲲。鲲之大，不知其几千里也；化而为鸟，其名为鹏。鹏之背，不知其几千里也；怒而飞，其翼若垂天之云。……鹏之徙于南冥也，水击三千里，抟扶摇而上者九万里……风之积也不厚，则其负大翼也无力。……朝菌不知晦朔，蟪蛄不知春秋。楚之南有冥灵者，以五百岁为春，五百岁为秋；上古有大椿者，以八千岁为春，八千岁为秋。……方其梦也，不知其梦也。彼节者有间，而刀刃者无厚；以无厚入有间，恢恢乎其于游刃必有余地矣。泉涸，鱼相与处于陆，相呴以湿，相濡以沫，不如相忘于江湖。罔两问景曰：曩子行，今子止；曩子坐，今子起；何其无特操与？日凿一窍，七日而浑沌死。庄子曰：儵鱼出游从容，是鱼之乐也。惠子曰：子非鱼，安知鱼之乐？庄子曰：子非我，安知我不知鱼之乐？惠子曰：我非子，固不知子矣。子固非鱼也，子之不知鱼之乐，全矣！庄子曰：请循其本。指穷于为薪，火传也，不知其尽也。自夫子之死也，吾无以为质矣，吾无与言之矣。';
  for (const [, , s, place] of OPENING.caps) if (place === 'side') assert.ok(T.includes(s), s);
  for (const { id, verse } of PLACES) if (verse) assert.ok(T.includes(verse.replaceAll('|', '')), `${id} ${verse}`);
  const { quotes, after } = dreamOf('paper').words;
  for (const s of [...Object.values(quotes).flatMap((q) => Object.values(q)), after.k[0], after.l[0]])
    assert.ok(T.includes(s.replaceAll('|', '')), s);
});

test('字幕不重叠，来得及读', () => {
  for (const [id, F] of [['xu', OPENING], ...PLACES.filter((d) => d.words.film).map((d) => [d.id, d.words.film])]) {
    let e = 0;
    for (const [a, b, s] of F.caps) {
      assert.ok(a >= e, `${id} ${s}`);
      assert.ok(b - a >= 0.9 + [...s].length * 0.09, `${id} ${s} ${(b - a).toFixed(1)}s`);
      e = b;
    }
  }
});

for (const d of PLACES) {
  test(`${d.id}: 题跋按路的顺序立在前方，处处有字`, () => {
    const L = d.level().writing;
    assert.equal(L.length, (d.words.writing || []).length);
    let x = -1e9;
    for (const w of L) {
      assert.ok(w.at > x && w.x > w.at && w.x - w.at < 700, `x${w.x}`);
      x = w.at;
    }
  });
  // 告示画在 0.84 远的一层，封场的符纸在眼前：两样隔多远要看镜头在哪。各种窗口、镜头能到的每一处都量，字边离线不到 40 就算贴上
  test(`${d.id}: 封场的符纸不劈告示，窗口宽窄都一样`, () => {
    const L = d.level(),
      shut = [...(L.groups || []), ...(L.mids || []), L.boss].filter((q) => q && q.lock);
    L.writing.forEach((w, i) => {
      const t = d.words.writing[i];
      if (!t) return;
      const half = t.split('|').length * 0.61 * (w.size || 74);
      for (const { lock } of shut) {
        if (lock[1] < w.at) continue; // 那一场打完了，字才写出来
        for (const wide of [4 / 3, 16 / 10, 16 / 9, 21 / 9]) {
          const hw = 376 * Math.max(1, 1.5 / wide) * wide,
            mid = (lock[0] + lock[1]) / 2,
            from = Math.min(mid, lock[0] - 120 + hw),
            to = Math.max(mid, lock[1] + 120 - hw);
          for (let c = from; c <= to; c += 20)
            for (const l of lock)
              if (Math.abs(l - c) < hw)
                assert.ok(Math.abs((w.x - c) * 0.84 - (l - c)) - half >= 40, `${t} x${w.x} 贴着 ${l}`);
        }
      }
    });
  });
  if (d.words.talk)
    test(`${d.id}: 对白只有她和对面的人，一列不超过十二字`, () => {
      const B = d.words.talk;
      const { ages = [] } = d.boss.is || {}; // a word for every age but the first
      for (let i = 2; i <= Math.max(2, ages.length || 3); i++) assert.ok(B['p' + i], `p${i}`);
      for (const k of ['in', 'out'])
        for (const [w, s] of B[k]) {
          assert.ok(w === 'me' || w === 'it');
          assert.ok(
            s.split('|').every((c) => [...c].length <= 12),
            s,
          );
        }
    });
}

// 路上说的、守在半路的人说的：[谁, 一句]
const spoken = (d) => [
  ...Object.values(d.words.said || {}).flat(),
  ...Object.values(d.words.aside || {}).flat(),
  ...Object.values(d.words.mid || {}).flatMap((q) => [
    ...(q.in || []),
    ...(q.out || []),
    ...(q.wall ? [['it', q.wall]] : []),
  ]),
];
const CAST = ['me', 'it', 'zhu', 'yin', 'qin', 'li', 'jade', 'armour', 'flower', 'brolly', 'friend', 'crew'].concat([
  'wait',
  'ahead',
  'mason',
  'half',
  ...['fish', 'count', 'tally', 'lord', 'lady', 'drunk'],
  ...['gate', 'noble', 'seller', 'shadeA', 'shadeB'],
  ...['fei', 'chen'],
  ...['smileA', 'smileB', 'smallA', 'smallB', 'hardA', 'hardB'],
]);
for (const d of PLACES.filter((d) => spoken(d).length))
  test(`${d.id}: 路上说话的都认得是谁，一列不超过十二字，一句不超过四列`, () => {
    for (const [w, s] of spoken(d)) {
      assert.ok(CAST.includes(w), w);
      assert.ok(s.split('|').length <= 4 && s.split('|').every((c) => [...c].length <= 12), s);
    }
  });

test('序幕、七章和庭院的字都在台本里，一个不改', () => {
  const bare = (s) => s.replace(/[^\p{Script=Han}]/gu, ''),
    book = bare(readFileSync(new URL('../docs/剧情/台本.md', import.meta.url), 'utf8').replace(/（[^）]*）/g, ''));
  for (const d of [
    BEFORE,
    dreamOf('four'),
    dreamOf('ding'),
    dreamOf('ze'),
    dreamOf('jing'),
    dreamOf('kun'),
    dreamOf('qiao'),
    dreamOf('paper'),
    REST,
  ]) {
    const w = d.words,
      t = w.talk || {},
      all = [
        ...spoken(d).map((q) => q[1]),
        ...[...(t.in || []), ...(t.out || [])].map((q) => q[1]),
        ...[t.p1, t.p2, t.p3, t.p4, ...(w.slips || []), ...(w.writing || [])].filter(Boolean),
      ];
    for (const s of all) assert.ok(book.includes(bare(s)), `${d.id}: ${s}`);
  }
});

test('数目写成汉字', () => {
  assert.equal(cn(110), '一百一十');
  assert.equal(cn(105), '一百零五');
  assert.equal(woke(0), '一次也没有');
});
