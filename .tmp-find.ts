import { LEVELS } from '../src/core/levels';
import { parseLevel, tileAt } from '../src/core/level';

LEVELS.forEach((lv, i) => {
  const b = parseLevel(lv);
  let interior = 0;
  for (let y = 0; y < b.rows; y++) {
    for (let x = 0; x < b.cols; x++) {
      if (tileAt(b, x, y) === 'void' && x > 0 && y > 0 && x < b.cols - 1 && y < b.rows - 1) interior++;
    }
  }
  if (interior > 0) console.log('level', i + 1, lv.name, 'interior voids:', interior);
});
