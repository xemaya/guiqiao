// 齐物纸. One figure through all three phases. The last two holds share
// the same world-space fingers at (86,58) so the crack remains in his hand.
export const last = {
  width: 2304,
  // Nine brief appearances at the bridge. Cut from the original plates so
  // every articulated vertex and every point of contact stays the same.
  reprise: {
    carve: ['jade.itch0', 'jade.itch1', 'cook.wipe', 'cook.home', 'li.sit'],
    // 卷地 and the actual lotus endpoints of the red roads. Keep only
    // these cutouts in memory here, never both entire chapter atlases.
    delta: ['carp.open', 'water.crest', 'water.spray', 'water.swell'],
    sky: ['kite.land'],
    mirror: ['ying.down', 'light.lotus'],
    bronze: ['gate.gourd'],
  },
  sky: [['paper-palm', 'insert_palm']],
  actors: [
    [
      'paper-die',
      [
        [
          ['end.take', 118, 0.467, [0.681, 0.21], [0.969, 0.506], 4],
          ['end.push', 118, 0.47, [0.658, 0.198], [0.973, 0.478], 4],
        ],
        [
          ['other.idle', 157, 0.549, [0.515, 0.092], [0.92, 0.34]],
          ['other.sip0', 157, 0.448, [0.414, 0.098], [0.937, 0.208]],
        ],
      ],
      { y: [0, 454] },
    ],
    [
      'paper-things',
      [
        [
          ['end.hilt', 39],
          ['end.sheath', 27],
        ],
        [
          ['end.seat', 47],
          ['end.line', 143],
        ],
        [
          ['end.bowl', 29],
          ['end.ling', 43],
        ],
      ],
      { x: [0, 712], y: [0, 252, 687] },
    ],
    [
      'paper-hui',
      [
        [
          ['hui.stand', 186, 0.31, [0.34, 0.1], [0.91, 0.82]],
          ['hui.wind', 190, 0.35, [0.33, 0.127], [0.91, 0.084]],
          ['hui.thrust', 168, 0.336, [0.4, 0.118], [0.94, 0.24]],
        ],
        [
          ['hui.draw', 195, 0.459, [0.5, 0.21], [0.362, 0.048]],
          ['hui.strike', 191, 0.372, [0.44, 0.2], [0.952, 0.042]],
          ['hui.slam', 164, 0.372, [0.536, 0.129], [0.955, 0.81]],
        ],
      ],
      {
        x: [
          [0, 462, 907],
          [0, 440, 967],
        ],
        y: [0, 486],
        right: { 1: { 1: 978 } },
        keep: (i, j, x, y) => !j || i === 0 || (i === 1 ? x < 969 || y < 683 : x >= 978 || y > 685),
      },
    ],
    [
      'paper-empty',
      [
        [
          ['hui.empty', 181, 0.49, [0.51, 0.12], [0.631, 0.632]],
          ['hui.block', 179, 0.401, [0.47, 0.118], [0.95, 0.19]],
          ['hui.catch', 161, 0.473, [0.631, 0.12], [0.935, 0.38]],
          ['hui.turn', 179, 0.528, [0.52, 0.121], [0.923, 0.424]],
        ],
        [
          ['hui.hurt', 154, 0.44, [0.656, 0.145], [0.906, 0.496]],
          ['hui.kneel', 118, 0.318, [0.608, 0.19], [0.946, 0.505]],
          ['hui.bow', 119, 0.286, [0.46, 0.134], [0.951, 0.493]],
          ['hui.last', 139, 0.5, [0.515, 0.136], [0.875, 0.47]],
        ],
      ],
      { y: [0, 452] },
    ],
    [
      'paper-release',
      [
        [
          ['hui.open', 123, 0.335, [0.572, 0.193], [0.92, 0.542]],
          ['hui.release', 126, 0.375, [0.501, 0.18], [0.934, 0.408]],
        ],
        [
          ['hui.rest', 135, 0.414, [0.442, 0.144], [0.813, 0.75]],
          ['hui.hear', 135, 0.414, [0.442, 0.144], [0.813, 0.75]],
        ],
      ],
      { y: [0, 502] },
    ],
  ],
};
