// 羽人. The same outfit follows each person from the string down to their first step.
import { Figure } from '../figure.js';

export function feathered(as, scale = 0.88) {
  const pose = as === 'fan' ? 'girl' : as === 'spear' ? 'sage' : 'man';
  return new Figure('sky', 'wing', {
    hip: 78,
    first: 'sleep',
    scale,
    names: {
      sleep: pose,
      dance: pose,
      glide: pose,
      walk0: pose,
      walk1: pose,
      hurt: pose,
      sit: pose + 'Sit',
    },
  });
}
