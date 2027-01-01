import { opponentOf, type Side } from '../domain/side';

/** I always play white. */
export const MY_SIDE: Side = 'white';
export const ENGINE_SIDE = opponentOf(MY_SIDE);
