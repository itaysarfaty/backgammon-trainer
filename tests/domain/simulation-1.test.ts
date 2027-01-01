import { it } from 'vitest';
import { playRandomGame } from '../support/simulation';

// The 500 simulated games are split over four files, which run in parallel.
it('finishes games 0 to 124 legally', () => {
  for (let seed = 0; seed < 125; seed++) playRandomGame(seed);
});
