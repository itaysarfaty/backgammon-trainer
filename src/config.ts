/** Every tunable number in the app. Equity is in points per game, with no cube. */
export const config = {
  feedback: {
    /** Interrupt the game when a play loses at least this much. */
    interruptLoss: 0.1,
    /** A play that loses at least this much is a mistake: it is saved for drilling, and wrong as a drill answer. */
    mistakeLoss: 0.05,
    /** From this loss on, a mistake is called big. */
    bigMistakeLoss: 0.2,
    /** Number of mistakes shown in the review after a game. */
    reviewSize: 3,
    /** Changes in win and gammon chances below this are left out of explanations. */
    explainMinChange: 0.005,
  },
  drill: {
    positionsPerDay: 10,
    /** Days until the next repetition after each correct answer. */
    intervalsInDays: [1, 3, 7, 14, 30],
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
