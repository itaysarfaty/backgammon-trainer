import { it } from 'vitest';
import { playRandomGame } from '../support/simulation';

// The 500 simulated games are split over four files, which run in parallel.
it('finishes games 250 to 374 legally', () => {
  for (let seed = 250; seed < 375; seed++) playRandomGame(seed);
});
