import { it } from 'vitest';
import { playRandomGame } from '../support/simulation';

// The 500 simulated games are split over four files, which run in parallel.
it('finishes games 125 to 249 legally', () => {
  for (let seed = 125; seed < 250; seed++) playRandomGame(seed);
});
