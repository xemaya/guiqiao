// One spring road, six lessons (lesson.js).
import { hash } from '../../util.js';
import { Level, G } from '../../level.js';

export default function level() {
  const props = [],
    frames = [],
    END = 8640;
  for (let i = 0; i < 14; i++)
    props.push({
      n: 'tree_spring',
      x: -700 + i * 780 + hash(i + 11) * 380,
      p: 0.62,
      w: 520 + hash(i + 50) * 190,
      y: -92,
      flip: hash(i + 9) > 0.5,
      fog: 0.26,
      base: 0.4,
    });
  for (let i = 0; i < 11; i++)
    props.push({
      n: 'tree_spring',
      x: -200 + i * 900 + hash(i + 230) * 380,
      p: 0.9,
      w: 860 + hash(i + 80) * 330,
      y: -70,
      flip: hash(i + 31) > 0.5,
      fog: 0.03,
      base: 0.16,
      tint: [0.8, 0.8, 0.84, 1],
    });
  props.push(
    { n: 'pavilion', x: 2900, p: 0.8, w: 480, y: -60, fog: 0.22, glow: 0.4, sway: 0 },
    { n: 'pavilion', x: 6400, p: 0.86, w: 540, y: -50, fog: 0.16, glow: 0.6, sway: 0 },
    { n: 'gate', x: END - 120, p: 1, w: 640, y: -8, fog: 0, tint: [0.8, 0.8, 0.84, 1], glow: 0.5, sway: 0 },
  );
  props.sort((a, b) => a.p - b.p);
  for (let i = 0; i < 7; i++)
    frames.push({
      n: 'fore_spring',
      x: 700 + i * 1280 + hash(i + 400) * 300,
      p: 1.35,
      w: 980,
      low: false,
      y: -345,
      flip: hash(i) > 0.5,
    });
  return new Level({
    mid: END / 2,
    props,
    frames,
    start: [0, 0],
    x0: -460,
    x1: END + 700,
    end: END,
    plats: [G(-900, 560), G(1190, END + 1200)],
    lookAt: () => 0,
    opens: -390,
    writing: [
      { at: 2240, x: 2560 },
      { at: 5380, x: 5720 },
      { at: 7900, x: 8260 },
    ],
  });
}
