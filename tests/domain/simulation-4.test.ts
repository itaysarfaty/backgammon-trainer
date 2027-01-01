import { it } from 'vitest';
import { playRandomGame } from '../support/simulation';

// The 500 simulated games are split over four files, which run in parallel.
it('finishes games 375 to 499 legally', () => {
  for (let seed = 375; seed < 500; seed++) playRandomGame(seed);
});
