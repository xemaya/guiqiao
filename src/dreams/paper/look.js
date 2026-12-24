// White paper. The light has gone out of things and only ink is left.
import { look, AIR, PAPER } from '../../look.js';

export default look({
  lights: [{ ...PAPER, ink: 1 }],
  air: { count: 26, kind: () => AIR.scraps },
  paper: true,
  dust: false,
  groundTint: [0.1, 0.1, 0.105, 1],
  groundFog: 0.02,
});
