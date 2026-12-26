export const delta = {
  width: 2688,
  props: [
    ['ze-shore', [['marsh_rain'], ['marsh_bank'], ['marsh_shoal']], { y: [0, 340, 736] }],
    ['ze-keel', [['ground_barge'], ['ground_dock'], ['ground_jade']], { y: [0, 244, 483, 724], full: true }],
    ['ze-marsh', [['far_drought'], ['far_salt']], { y: [0, 512, 1024], full: true }],
    ['ze-tide', [['far_feast'], ['far_undertow']], { y: [0, 511, 1024], full: true }],
    [
      'ze-ships',
      [
        ['marsh_barge', 'marsh_yacht'],
        ['marsh_deck', 'marsh_hall'],
        [null, 'marsh_wreck'],
      ],
      {
        x: [
          [0, 990],
          [0, 909],
          [0, 899],
        ],
        y: [0, 334, 676],
        top: { 2: { 1: 640 } },
        keep: (i, j, x, y) =>
          j === 2 ? y > 660 || (x > 1580 && x < 1645) : j !== 1 || i === 0 || y < 641 || x < 1430 || x > 1660,
      },
    ],
  ],
  actors: [
    [
      'ze-water',
      [
        [
          ['water.crest', 234],
          ['water.swell', 76],
        ],
        [
          ['water.pearl', 62],
          ['water.spray', 82],
        ],
      ],
    ],
    ['wing', [[['water.wing', 37]]]],
    [
      'ze-carp',
      [
        [['carp.closed', 294, 0.72, [0.924, 0.52], [0.974, 0.633], 0, 475]],
        [['carp.open', 298, 0.7, [0.908, 0.46], [0.969, 0.581], 0, 483]],
      ],
      { y: [0, 499] },
    ],
    [
      'ze-carp',
      [[['carp.tail', 221], null], [null]],
      { x: [[0, 474], []], y: [0, 499], keep: (i, j, x, y) => x < 440 || (y > 183 && y < 341) },
    ],
    [
      'ze-sluice',
      [
        [
          ['lock.door', 516],
          ['lock.post', 477],
          ['lock.mast', 558],
          ['lock.timber', 240],
        ],
        [
          ['lock.ring', 70],
          ['carp.fin', 118],
          ['carp.pool', 52],
          ['carp.vein', 64],
        ],
      ],
      { y: [0, 619] },
    ],
    ['ze-ships', [[null], [null], [['hull.skiff', 68], null]], { x: [[], [], [0, 890]], y: [0, 340, 686] }],
  ],
};
