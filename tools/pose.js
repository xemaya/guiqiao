// Sets a few foes around her in the page /try and takes pictures of what they do: await pose(['dove'], [0.3, 0.8]), after eval(bot.js).
// keys: [[second, 'atk' | 'dash' | 'sheath' | 'jump', x, y]] is what she does meanwhile. move: { dove: 'stoop' }. The pictures go to .shots/
window.pose = async (
  kinds,
  ts,
  { keys = [], name = kinds.join('-'), on = '', move = {}, dx = 260, god = true, asleep = false } = {},
) => {
  const { g } = bot,
    p = g.player,
    out = [],
    side = (i) => (i & 1 ? -1 : 1) * (dx + (i >> 1) * 130),
    { back } = __try.ring.enter(g, {
      who: kinds.map((k) => [k, 1]),
      foes: kinds.map((k, i) => [k, side(i), { asleep }]),
      on,
      move,
      wings: 5,
    });
  g.god = god;
  await bot.takes(ts, keys, name, () =>
    out.push(
      back
        .map(
          ({ e }) =>
            `${e.kind}:${e.st}${e.gone ? '×' : ''} t${e.t.toFixed(2)} ${Math.round(e.x - p.x)},${Math.round(e.y)}`,
        )
        .join(' | '),
    ),
  );
  return out;
};
