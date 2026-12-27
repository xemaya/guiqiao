// A brittle lacquer or jade guard breaks along the last cut. Local hashes
// keep the spray fixed during hitstop and out of the combat RNG.
import { M } from '../batch.js';
import { clamp, hash } from '../util.js';

export function drawFracture(b, q) {
  const { x, y, side, seed, heavy } = q,
    age = q.t / q.life;
  const u = 1 - (1 - age) ** 3;
  const a = (1 - age) ** 2;
  const reach = heavy ? 1.14 : 1;
  // Short dark wake, pale split and a few foil edges moving with the stroke.
  if (age < 0.52) {
    const k = (1 - age / 0.52) ** 2;
    for (const s of [-1, 1]) {
      const w = reach * (46 + 154 * u) * s;
      const tipX = x + side * w;
      const tipY = y + w * (heavy ? 0.68 : 0.32);
      b.seam(x, y, tipX, tipY, 18 * k, [0.066, 0.039, 0.022, 0.86 * k], M.TRACE, 0, 1, seed + s);
      b.seam(x, y, tipX, tipY, 8 * k, [1, 0.79, 0.37, 0.92 * k], M.BEAM, 0.32, 1, seed + s);
    }
    b.glow(x, y, 88, [1, 0.72, 0.21, 1], k * 0.77);
  }
  for (let i = 0; i < 22; ++i) {
    const n = seed + i * 9.7,
      z = hash(n + 0.7);
    const dir = (i % 4 === 0 ? -1 : 1) * side;
    const speed = (52 + 155 * z) * reach;
    const dx = dir * speed * u;
    const dy = (hash(n + 1) * 1.4 - 0.43) * speed * u + 35 * u - 89 * age * age;
    const px = x + dx,
      py = y + dy;
    const angle = Math.atan2(dy, dx) + (hash(n + 2) - 0.5) * age * 9;
    const size = (2 + hash(n + 3) * 8) * (0.64 + 0.48 * a);
    const vx = Math.cos(angle) * size,
      vy = Math.sin(angle) * size;
    const alpha = clamp((1 - age) * (1.7 + z));
    if (i % 3 === 1) {
      b.quad(px, py, size * 3.4, size * 1.2, angle, [0.045, 0.038, 0.04, alpha * 0.68], M.INK, 0, n);
      continue;
    }
    const edge = [px + vy * 0.32, py - vx * 0.32],
      tip = [px + vx * 1.4, py + vy * 1.4];
    b.shape(
      [tip, [px - vy * 0.47, py + vx * 0.47], [px - vx, py - vy], edge],
      [0.39, 0.16, 0.046, alpha],
      M.PAPER,
      0,
      0.55,
    );
    b.shape([tip, [px - vx, py - vy], edge], [1, 0.84, 0.5, alpha], M.GLOW, 0.35 * a, 0.3);
  }
}
