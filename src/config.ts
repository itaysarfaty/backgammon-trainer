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
    /** The chance of being hit must differ by at least this much to be mentioned. */
    explainMinRisk: 0.1,
    /** The shortest row of pairs that is called a wall. */
    explainMinWall: 3,
  },
  drill: {
    positionsPerDay: 10,
    /** How many opening rolls may fill places that no due position needs. The starter set fills the rest. */
    openingsPerDay: 3,
    /** From this many steps less to go, a drill says that a side is ahead. */
    minLeadSteps: 5,
    /** The cost of a missed position that was saved before costs were kept. */
    unknownCost: 0.1,
    /** Days until the next repetition after each correct answer. */
    intervalsInDays: [1, 3, 7, 14, 30],
    /** How many of the day's positions may be variations of saved mistakes. */
    variationsPerDay: 2,
    /** A variation's best play must beat the second best by at least this much. */
    variationMinGap: 0.05,
    /** Engine searches spent looking for one variation before giving up. */
    variationAttempts: 10,
    /** At least this share of the plays that follow a lesson must be good, or it says too little. */
    lessonMinShare: 0.34,
  },
  practice: {
    boardsPerRound: 5,
    /** A topic with fewer boards than this can't be practiced, because every round would be much the same. */
    minBoards: 10,
  },
  habits: {
    /** Habits are read from this many of the latest decisions with a lesson. */
    window: 150,
  },
  trend: {
    /** Fewer games than this say nothing about whether I'm getting better. */
    minGames: 6,
    /** At least this many games go into each point of the line. */
    gamesPerShare: 3,
    maxShares: 8,
    /** A change in the share of good moves that is smaller than this doesn't count. */
    minChange: 0.05,
  },
  skills: {
    /** A skill is rated by this many of the latest moves that needed it. */
    window: 30,
    /** And not before there are this many. */
    minMoves: 5,
    /** The share of good moves from which a skill is strong, and below which it needs work. */
    strong: 0.8,
    weak: 0.6,
  },
  progress: {
    /** A theme needs this many decisions before advice can be about it. */
    minDecisionsToHighlight: 5,
    /** And this many mistakes, because one can be a slip. */
    minMistakesToHighlight: 2,
  },
  play: {
    /** The computer's turn is shown in steps, so that it can be followed. First its roll, for this long. */
    showRollMs: 700,
    /** Then each checker slides to its place, one after the other. */
    slideMs: 380,
    /** The rest after a checker has moved. */
    afterMoveMs: 220,
    /** The rest after a checker has hit one of mine, which also slides to the bar. */
    afterHitMs: 950,
    /** My own checkers slide faster, because I know where they go. */
    mySlideMs: 150,
  },
} as const;
