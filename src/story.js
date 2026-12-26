// The words that belong to no single dream. Everything a dream says is in its own words.js.
// Three rules all of it keeps: the game never asks the question for the player; quotations from 庄子 are letter for letter; nobody ever says which side is awake.
// ---- 序, the film before everything: assets/film/xu.mp4. caps: [from, to, words, place]; cues: [second, sound, value]
export const OPENING = {
  old: 1, // tells the story before this one: not shown until it is made anew
  music: 'xu',
  caps: [
    [2.4, 5.0, '又醒了一个。', 'mid'],
    [5.4, 8.5, '这回，她管自己叫——蝶。', 'mid'],
    [13.7, 17.1, '一把没有来历的刀。'],
    [17.9, 21.2, '四道不肯让路的门。'],
    [22.2, 25.6, '过一道门，留下一样东西。'],
    [26.3, 29.9, '走到我面前时，看看你还剩什么。'],
    [30.3, 32.2, '蟪蛄不知春秋', 'side'],
    [32.4, 34.9, '鲲之大，不知其几千里也', 'side'],
    [35.3, 38.3, '其翼若垂天之云', 'side'],
  ],
  dark: [[0, 9]],
  cues: [
    [51.35, 'sheath'],
    [53.27, 'click', 3],
  ],
};

// ---- on the first bottle
export const LABEL = '瓶上写着：喝完，瓶子还我。';
// ---- the old letters open with two characters the water got at. Whom they are to can be read once save.named is set
export const WASHED = '□□';
export const TO = '子休';
export const letter = (s, named) => (named ? s.replace(WASHED, TO) : s);
// ---- the closing page never gives a number for how often she woke
export const woke = (n) => (!n ? '一次也没有' : n < 4 ? '两三回' : n < 10 ? '好几回' : n < 25 ? '许多回' : '记不清了');
