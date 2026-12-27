import { smooth, clamp, E } from '../util.js';
import { stride } from './stride.js';

// Calibrated in the source pose's own pixels (origin at top left).
// belt, shoulder / grip / point, heels at floor, mouth of scabbard.
// Only poses with a planted foot have a ground constraint.
const body = (hip, arm, feet, mouth) => ({ hip, arm, feet, mouth });
const poses = {
  idle: body([300, 164], [267, 113, 171, 198, 3, 300], [172, 421, 375, 420]),
  wind: body([235, 215], [253, 138, 285, 59, 84, 2], [24, 440, 279, 439]),
  cut1: body([278, 170], [328, 113, 418, 192, 541, 322], [17, 347, 377, 337]),
  cut2: body([246, 216], [258, 159, 357, 88, 474, 1], [21, 453, 374, 439]),
  spin: body([248, 182], [296, 127, 405, 127, 579, 125], [64, 389, 449, 405]),
  heavy: body([258, 224], [304, 169, 372, 285, 512, 410], [20, 401, 440, 394]),
  guard: body([271, 230], [255, 165, 340, 145, 326, 1], [68, 450, 400, 435]),
  sh1: body([192, 194], [152, 119, 186, 189, 385, 241], [291, 344], [267, 211]),
  sh2: body([229, 216], [199, 130, 228, 217, 362, 248], [338, 400], [245, 219]),
  glide: body([321, 117], [367, 82, 241, 70, 85, 115], [15, 298, 390, 291]),
  land: body([304, 208], [305, 149, 180, 162, 2, 236], [34, 374, 333, 362]),
  hurt: body([261, 134], null, [133, 478]),
  skid: body([322, 142], [254, 106, 142, 167, 2, 245], [254, 340, 537, 346]),
  jump: body([299, 149], [262, 95, 162, 176, 3, 325]),
  apex: body([335, 148], [336, 116, 436, 145, 552, 157]),
  fall: body([280, 294], [310, 254, 189, 229, 4, 215]),
  tuck: body([157, 185], [209, 134, 281, 171, 121, 289]),
  airA: body([325, 191], [405, 179, 528, 284, 678, 392]),
  airB: body([284, 150], [297, 110, 359, 67, 455, 1]),
  airC: body([316, 174], [368, 149, 469, 176, 626, 176]),
  up: body([296, 291], [279, 214, 315, 135, 365, 5]),
  dash: body([371, 115], [394, 85, 478, 82, 628, 79]),
  plunge: body([169, 199], [190, 254, 187, 327, 178, 528]),
};

// Start a stroke at the shoulder. At contact the hand is already out,
// the edge comes through last, then the elbow yields on the follow-through.
function sword(r, g) {
  const t = r.mt;
  switch (r.fr) {
    case 'wind': {
      const u = E.io(clamp(t / 0.055));
      return [-0.06 + 0.13 * u, 0.14 * u - 0.1];
    }
    case 'cut1':
      if (r.move === 'a2') return [-0.05 + 0.08 * E.in(clamp(t / 0.05)), 0.04];
      return [
        0.215 * (1 - smooth(0.041, 0.087, t)) - 0.07 * smooth(0.06, 0.11, t),
        0.12 * (1 - smooth(0.046, 0.093, t)) - 0.075,
      ];
    case 'cut2':
      if (r.move === 'a2')
        return [
          -0.26 * (1 - smooth(0.04, 0.094, t)) + 0.045 * smooth(0.07, 0.135, t),
          -0.11 * (1 - smooth(0.048, 0.111, t)),
        ];
      if (r.move === 'charge') return [0.19 * smooth(0.09, 0.44, t), 0.065 * smooth(0.23, 0.47, t)];
      if (r.move === 'a3') return [0.06 + 0.11 * smooth(0, 0.036, t), 0.02];
      return [0.18 * (1 - smooth(0.062, 0.122, t)), 0.09];
    case 'spin':
      return [
        0.147 * (1 - smooth(0.045, 0.117, t)) - 0.06 * smooth(0.08, 0.15, t),
        0.065 * (1 - smooth(0.045, 0.135, t)),
      ];

    case 'guard':
      return [0.039 - 0.079 * Math.sin(Math.PI * smooth(0, 0.16, t)), 0.015];
    case 'idle':
      return [0.024 * g, 0.01 * g];
    case 'airA':
      return [0.12 * (1 - smooth(0.035, 0.12, t)), 0.072];
    case 'airB':
      return [-0.106 * (1 - smooth(0.04, 0.12, t)), -0.06];
    default:
      return [0, 0];
  }
}

// Low-pass the painted cloth mask once across adjacent cells. A lone
// weighted vertex otherwise folds a thin ribbon inside out at full speed.
const fabric = new WeakMap();
function cloth(q) {
  if (fabric.has(q)) return fabric.get(q);
  const [gx, gy] = q.g;
  const field = Float32Array.from(q.wt, (_, i) => {
    const x = i % (gx + 1),
      y = (i - x) / (gx + 1);
    let t = 0,
      w = 0;
    for (let a = -2; a <= 2; a++)
      for (let b = -2; b <= 2; b++) {
        if (x + a < 0 || x + a > gx || y + b < 0 || y + b > gy) continue;
        const k = (3 - Math.abs(a)) * (3 - Math.abs(b));
        t += q.wt[i + a + b * (gx + 1)] * k;
        w += k;
      }
    return t / w;
  });
  fabric.set(q, field);
  return field;
}

export function balance(r, p) {
  const q = r.frame(),
    run = r.fr.startsWith('run');
  const pose = run ? stride(r, q, p) : poses[r.fr];
  if (!pose) return null;
  const breathing = Math.sin(r.t * 2.1);
  const ground = p.ground && !!pose.feet;
  const [hx, hy] = pose.hip;
  const [elbow, wrist] = run ? [pose.elbow, pose.wrist] : sword(r, breathing);
  const bob = r.fr === 'idle' ? 1.42 * breathing : 0;
  // The spring is absorbed at the hips. Don't compress the head, shoe
  // or blade when the character lands or is pushed off balance.
  let dy = run ? pose.dy : r.m.y + bob + clamp(r.sq * 38, -8, 6);
  let dx = run ? pose.dx : r.m.x;
  let angle = run ? pose.tilt : r.m.r;
  let spring = 0;
  if (r.fr === 'jump') {
    const lift = clamp(45 - (p.y - p.liftOff), 0, 45);
    // Let the trailing knee bend as the heel leaves the platform. Lifting
    // the whole figure instead moves the head twice as far on frame one.
    spring = 0.45 * lift;
    dy += lift - spring;
  }
  if (r.fr === 'up') dy += clamp(40 - (p.y - p.liftOff), 0, 40);
  if (r.fr === 'fall') {
    const falling = smooth(-310, -1150, p.vy);
    dy += 23 * (1 - falling);
    angle += 0.32 * (1 - falling);
  }
  let closing = 0;
  // The guard slides towards the mouth during the pull. Both hands
  // arrive at the same place on the second exposure and the knee stays down.
  if (r.fr === 'sh1') {
    if (r.move === 'sheath') closing = smooth(0.058, Math.max(0.12, (p.g.seq?.click ?? 0.165) - 0.009), r.mt);
    else if (r.move === 'draw') closing = 1 - smooth(0.032, 0.112, r.mt);
    else closing = smooth(0, 0.085, r.mt);
    dx = 0;
    dy = 0;
    angle = 0;
  }
  if (r.fr === 'sh2') {
    const dip = r.move === 'click' ? Math.sin(Math.PI * smooth(0, 0.155, r.mt)) : 0;
    dx = 16.5 + 1.4 * dip;
    dy = -9 - 2.55 * dip;
    angle = -0.015 * dip;
  }
  let plant;
  if (ground && r.fr === 'heavy') {
    const t = r.mt - (r.move === 'heavy' ? 0.1 : r.move === 'land' ? 0 : 0.125);
    const open = 1 - smooth(-0.016, 0.01, t) + 0.45 * smooth(0.084, 0.26, t);
    plant = { c: Math.cos(open * 0.054), s: Math.sin(open * 0.054), y: open * 2.6, x: 0.23 * dx };
    dx *= 0.62;
  }
  const cos = Math.cos(angle),
    sn = Math.sin(angle);
  return {
    q,
    ...pose,
    closing,
    spring,
    shift: plantStep(p, r),
    cloth: cloth(q),
    plant,
    hx,
    hy,
    dx,
    dy,
    ground,
    cos,
    sn,
    elbow,
    wrist,
    armCos: Math.cos(elbow),
    armSin: Math.sin(elbow),
    edgeCos: Math.cos(wrist),
    edgeSin: Math.sin(wrist),
  };
}

// Weight is transferred to the leading foot halfway through a lunge.
// Keep it in world space as the waist catches up. Release immediately on
// a cancel, an opposing impulse or a change of facing.
const transfer = { a1: 0.076, a2: 0.084, a3: 0.118, a4: 0.178, charged: 0.169 };
function plantStep(p, r) {
  const a = p.atk,
    down = transfer[a?.n];
  if (!down || p.t < down || !p.ground || r.move === 'guard') {
    r.step = null;
    return 0;
  }
  if (r.step?.a !== a) r.step = { a, face: r.f, x: r.x + r.f * clamp(p.vx * r.f * 0.029, 0, 12) };
  if (r.f !== r.step.face) return 0;
  return clamp((r.step.x - r.x) * r.f, -15, 12) * smooth(down, down + 0.033, p.t);
}
