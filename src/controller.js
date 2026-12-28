// The browser's standard layout is positional. In particular the bottom
// switch (0) is not the letter X printed on an Xbox pad.
const direction = { W: '↑', S: '↓', A: '←', D: '→', 'A/D': '←/→' };
export const STANDARD = {
  ...direction,
  J: 'X',
  K: 'B',
  L: 'Y',
  H: 'LB',
  U: 'RS',
  Space: 'A',
  accept: 'A',
  back: 'B',
  skip: 'View',
  name: '手柄',
};
export const PS5 = {
  ...direction,
  J: '□',
  guard: 'R1',
  heavy: '△',
  K: '×',
  L: 'L2',
  H: 'L1',
  U: 'R2',
  Space: '○',
  accept: '×',
  back: '○',
  skip: 'Create',
  name: 'PS5',
};

// Keep prompts in sync when a controller changes between two updates,
// even if the current hint or the physical input family hasn't changed.
export const padKeys = (i) => (i?.ps5 ? PS5 : STANDARD);
export const labels = (i) => (i?.device === 'pad' ? padKeys(i) : null);

// Commands marked "guard" used to share J with attacks. Keep their
// meaning explicit: prose edits and multiple commands cannot swap keys.
export function hintKeys(q, pad) {
  if (pad?.heavy && q.length === 2 && q[0] === 'S' && q[1] === 'J') return [pad.heavy];
  return q.map((k) => (k === 'guard' ? pad?.guard || pad?.J || 'J' : pad?.[k] || k));
}

export function combatCue(s, pad) {
  if (!pad) return s;
  if (pad === PS5) {
    if (s === '格白　穿红' || s === '格白或迎红') return pad.guard + ' 格白　' + pad.K + ' 穿红';
    if (s === '跳过判笔' || s === '跳过低扫') return pad.Space + ' ' + s;
    if (s === '蓄力追击') return pad.heavy + ' 追击';
    if (
      /^(架剑|格开白袖|格开白光|格开横槌|格白袖|格袖|格第二袖|连格两袖|回身格剑|再格正剑|弹回音环|弹回飞诏|吸气返泡|格开合口|格开摆尾|辨影格刀)$/.test(
        s,
      )
    )
      return pad.guard + ' ' + s;
    if (/^(穿弦|穿缝|穿脉|穿腹|穿双剑)归鞘$/.test(s)) return pad.K + ' ' + s.slice(0, -2) + ' ' + pad.L + ' 归鞘';
    if (s === '归鞘') return pad.L + ' ' + s;
    if (
      /^(迎红穿|迎浪穿|斜穿线结|斜穿银弦|斜穿折袖|横穿落袖|穿过金钉|穿金缝|穿过交点|迎着宝座穿|顺斜缝穿|顺横缝穿|斜穿视线|穿栏断笼|斜上穿笼|斜穿红路|一穿双剑|穿到尺后)$/.test(
        s,
      )
    )
      return pad.K + ' ' + s;
    s = s.replace(/↓ J(　蓄力)?/g, (_, label) => pad.heavy + (label ? '　重击' : '')).replace(/J(?= 返)/g, pad.guard);
  }
  return s.replace(/\b[JKLUHWSAD]\b/g, (k) => pad[k]);
}

export function connectedPad(index) {
  try {
    const pads = navigator.getGamepads?.();
    if (!pads) return null;
    if (pads[index]?.connected) return pads[index];
    for (const pad of pads) if (pad?.connected) return pad;
  } catch {
    // An embedded preview can have controller access disabled.
  }
  return null;
}

export function isDualSense(pad) {
  const id = pad?.id || '';
  return (
    /dualsense|\bps5\b|playstation\s*5/i.test(id) ||
    /054c.*(?:0ce6|0df2)/i.test(id) ||
    /^wireless controller$/i.test(id.trim())
  );
}

// A short pull responds early; leave enough travel on release for the same
// squeeze not to generate a second sheath or a stray ultimate.
function trigger(pad, index, was) {
  const b = pad.buttons?.[index];
  return !!b?.pressed || (b?.value || 0) >= (was ? 0.14 : 0.32);
}

export const rawSony = (pad) =>
  pad.mapping === '' && pad.axes?.length >= 6 && pad.buttons?.length >= 14 && pad.buttons.length < 17;

export function readButtons(pad, ps5, last = {}) {
  const b = (n) => !!pad.buttons?.[n]?.pressed;
  if (!ps5)
    return {
      jump: b(0),
      atk: b(2),
      dash: b(1) || b(7),
      sheath: b(3) || b(5),
      ult: b(11),
      drink: b(4) || b(6),
      view: b(8),
      pause: b(9),
    };
  // Raw Sony reports start with square, cross, circle. Standard reports
  // start with cross, circle, square. Each edge has one combat meaning.
  const raw = rawSony(pad);
  return {
    jump: b(raw ? 2 : 1),
    atk: b(raw ? 0 : 2),
    dash: b(raw ? 1 : 0),
    heavy: b(3),
    guard: b(5),
    sheath: trigger(pad, 6, last.sheath),
    ult: trigger(pad, 7, last.ult),
    drink: b(4),
    view: b(8) || b(raw ? 13 : 17),
    pause: b(9),
  };
}
