// The close-up ends on the same two hands in profile. Work in the local
// coordinates of hero.idle so the last frame can give control straight back.
import { M } from '../batch.js';
import { piece, forearm, elbowAt } from '../drawings/standing.js';
import { lerp, smooth } from '../util.js';

const torso = [
  [0, 0, 423], [88, 0, 423], [97, 258, 423], [124, 269, 365], [143, 275, 339],
  [162, 274, 335], [185, 262, 343], [195, 255, 349], [200, 249, 364], [201, 248, 423],
  [224, 227, 423], [241, 202, 423], [258, 167, 423], [265, 76, 423], [285, 39, 423],
  [303, 13, 423], [307, 0, 423], [422, 0, 423],
];
const silk = [
  [87, 247, 272], [100, 231, 283], [117, 218, 283], [130, 202, 272],
  [152, 178, 253], [158, 179, 247], [164, 184, 244], [169, 192, 241], [174, 203, 237], [188, 198, 229],
  [201, 189, 222], [222, 182, 212], [242, 175, 192],
];
const glove = [
  [151, 202, 213], [159, 197, 221], [167, 189, 217], [179, 174, 200],
  [190, 162, 185], [196, 158, 178], [204, 161, 169],
];
const fingers = [[166, 376, 423], [175, 371, 423], [185, 372, 423], [194, 380, 423]];
const steel = [
  [188, 138, 163], [199, 127, 165], [211, 111, 170], [216, 107, 145],
  [254, 60, 88], [288, 4, 40], [302, 0, 13],
];
const tassel = [[211, 155, 171], [231, 147, 171], [241, 126, 164], [260, 117, 158]];

// Shoulder, elbow and fist, measured from the feet. A pair of rigid bones
// reaches the hilt. The elbow stays on the outside of the body throughout.
const S = [-7.2, 124], E = [-30.4, 104.8], F = [-47.6, 89.6];
const length = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
const angle = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
const A = length(S, E), B = length(E, F);
const turn = ([x, y], [u, v], a) => {
  const c = Math.cos(a), s = Math.sin(a);
  return (i, j) => [u + (i - x) * c - (j - y) * s, v + (i - x) * s + (j - y) * c];
};

export function drawMotion(t) {
  const pull = smooth(0.46, 0.69, t);
  const free = smooth(0.69, 0.9, t);
  const fist = [lerp(-6, F[0], pull), lerp(89, F[1], pull)];
  const elbow = elbowAt(S, fist, A, B);
  // The steadying hand carries the scabbard back to the belt before
  // opening. The silver has already cleared the lip when it starts to turn.
  const back = smooth(0.7, 0.88, t);
  const wrist = -1.72 * (1 - pull) - 1.09 * (smooth(0.7, 0.81, t) - smooth(0.81, 0.91, t));
  const hand = turn([23, 106], [23, 106], wrist)(46, 96);
  const axis = angle(fist, hand);
  const rest = smooth(0.79, 0.82, t);
  const tilt = lerp(axis, -2, back);
  const weapon = turn(F, fist, (axis - angle(F, [-113, 48])) * (1 - free));
  const ring = [-49.2, 83.2];
  const swing = 0.52 * (1 - free) + 0.94 * Math.sin(Math.PI * pull) - 0.24 * Math.sin(Math.PI * free);
  return {
    fist, elbow, wrist,
    upper: turn(S, S, angle(S, elbow) - angle(S, E)),
    lower: turn(E, elbow, angle(elbow, fist) - angle(E, F)),
    weapon,
    fringe: turn(ring, weapon(...ring), swing),
    sheath: [lerp(hand[0] - 8 * Math.cos(tilt), 23, rest), lerp(hand[1] - 8 * Math.sin(tilt), 85, rest), tilt],
  };
}

function wood(b, p, [x, y, a]) {
  const c = Math.cos(a), s = Math.sin(a);
  const point = (t, n = 0) => [p.x + x + t * c - n * s, p.y + y + t * s + n * c];
  b.tube([point(0), point(76)], [3, 2.4], [0.13, 0.066, 0.051, 1], M.BODY, 0.05);
  b.tube([point(0, 1), point(76, 1)], [0.56, 0.38], [0.64, 0.42, 0.27, 1], M.BODY, 0.02);
  const brass = [0.94, 0.61, 0.23, 1];
  b.tube([point(-0.8), point(2)], [3.5, 3.5], brass, M.BODY, 0.1, 0);
  for (let i = 0; i < 6; i++) {
    const k = 5 + 2.4 * i;
    b.tube([point(k, -3), point(k, 3)], [0.36, 0.38], brass, M.BODY, 0.16, 0);
  }
}

export function drawSteel(b, p, t) {
  if (t >= 0.91) return p.draw(b);
  const q = drawMotion(t);
  if (t >= 0.79) wood(b, p, q.sheath);
  forearm(b, p, q.wrist);
  piece(b, p, torso, (x, y) => [x, y]);
  piece(b, p, silk, q.upper);
  piece(b, p, tassel, q.fringe);
  piece(b, p, steel, q.weapon);
  if (t < 0.79) wood(b, p, q.sheath);
  piece(b, p, fingers, turn([23, 106], [23, 106], q.wrist));
  piece(b, p, glove, q.lower);
}
