/** Every tunable number in the app. Equity is in points per game, with no cube. */
export const config = {
  feedback: {
    /** Interrupt the game when a play loses at least this much. */
    interruptLoss: 0.1,
    /** Save a play for drilling when it loses at least this much. */
    mistakeLoss: 0.05,
    /** Number of mistakes shown in the review after a game. */
    reviewSize: 3,
    /** Changes in win and gammon chances below this are left out of explanations. */
    explainMinChange: 0.005,
  },
  drill: {
    positionsPerDay: 10,
    /** Days until the next repetition after each correct answer. */
    intervalsInDays: [1, 3, 7, 14, 30],
    /** An answer is correct when it loses less than this. */
    correctBelowLoss: 0.05,
    /** How many of the day's positions may be variations of saved mistakes. */
    variationsPerDay: 2,
    /** A variation's best play must beat the second best by at least this much. */
    variationMinGap: 0.05,
    /** Engine searches spent looking for one variation before giving up. */
    variationAttempts: 6,
  },
  progress: {
    /** A theme needs this many decisions before it can be named the costliest. */
    minDecisionsToHighlight: 5,
  },
  play: {
    /** Shortest time the engine appears to think, so that its turn can be followed. */
    engineMinThinkMs: 600,
  },
} as const;
