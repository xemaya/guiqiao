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
  K: 'L2',
  L: 'R2',
  H: 'L1',
  U: '△',
  Space: '○',
  accept: '□',
  back: '○',
  skip: 'Create',
  name: 'PS5',
};

// Keep prompts in sync when a controller changes between two updates,
// even if the current hint or the physical input family hasn't changed.
export const padKeys = (i) => (i?.ps5 ? PS5 : STANDARD);
export const labels = (i) => (i?.device === 'pad' ? padKeys(i) : null);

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
// squeeze not to generate a second dash or a stray sheath.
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
  // Some unnormalised Sony HID reports put the square first and the
  // defective cross second. Never include the cross in any held mask.
  const raw = rawSony(pad);
  return {
    jump: b(raw ? 2 : 1),
    atk: b(raw ? 0 : 2),
    dash: trigger(pad, 6, last.dash),
    sheath: trigger(pad, 7, last.sheath),
    ult: b(3),
    drink: b(4),
    view: b(8) || b(raw ? 13 : 17),
    pause: b(9),
  };
}
