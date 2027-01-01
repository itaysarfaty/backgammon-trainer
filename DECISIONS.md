# Decisions

Smaller choices made while building version 1, with the reasons.

## Engine
- **A small extension instead of a patch.** Three added Go files expose a full-depth evaluation of any play. Without it, the plays most likely to be mistakes would be graded from a shallow search. See [docs/engine.md](docs/engine.md).
- **Equity without a cube, gammons counted.** There is no cube in the app, so a loss of 0.10 means a tenth of a point per game.
- **The engine always plays its best.** Difficulty levels are out of scope.

## Rules and play
- I always play the light checkers and bear off at the bottom right.
- The dice roll by themselves. Without a cube there is nothing to decide before a roll.
- Each tap moves one checker by one die. Plays that lead to the same board are the same play.
- A tap just beside a usable point counts for it, because the board's columns are narrower than a fingertip on a phone.
- With no legal move, the app shows the roll and waits for me to skip the turn.

## Interface
- Each screen opens with one sentence that says what is going on or what to do next. The board keeps its place below it.
- Buttons appear only when they work. Blue always means "you can do this", and green and red only mean right and wrong.
- Nothing shows which checkers can move until I tap one. Tapping one shows where it can go, or says that it can't move. A setting under Progress marks the movable ones in advance; it is off at first and stays on the device, outside backups.
- The computer's turn is shown in steps: its roll, then each checker sliding to its place. A hit is named and rests longer. The times are in `config.ts`.
- A double shows two dice. Each stands for two moves and fades in two steps.
- Orange marks the computer's last move and any checker of mine that it hit.
- My move and the best move share one board, a tap apart, because a change in place is easier to see than two boards to scroll between.
- Arrows are straight, one for each checker from where it starts to where it ends, with no stops. The start is a faded outline and the end a solid checker.
- A loss has a name, such as "Mistake" or "Big mistake", next to its points. The engine's chances are under "See the numbers".
- On screen the engine is called the computer, and each theme has a plain name with a short meaning. Both texts are in `src/ui/format.ts`.

## Feedback
- A play is forced when there is at most one possible final board. Forced plays are neither graded nor counted.
- If a deeper search shows that my play beats the engine's first choice, the loss is zero.
- The review shows only plays that lost at least 0.05, so it may show fewer than three.
- Explanations name the biggest gain and the next biggest difference, rounded to whole percentages. They leave out differences under half a percentage point.

## Drill
- A new mistake is first due the next day. After the 30-day step a position keeps returning every 30 days.
- An answer is correct when it loses less than 0.05, the same line that makes a play a mistake.
- Making the same mistake again in a game restarts its schedule.
- Opening rolls and variations are scheduled only after I miss them. Otherwise they would crowd out real mistakes.
- Up to two of the day's last positions become variations of that day's mistakes. They are found in the background, so the drill can start at once. A mistake that gives up its place stays due.
- When due positions, variations and unscheduled opening rolls don't fill ten places, the positions due soonest do.
- A "clear best play" beats the second best by at least 0.05.

## Progress
- Averages count decisions from games only. Drill positions are picked for being hard, so they would distort the trend.
- A theme needs 5 decisions before it can be named the costliest.

## Data and offline
- Importing replaces all data, after showing what the file holds. Merging two histories would need rules that nobody has asked for.
- A turn's game state, grade and drill card are saved together, so closing the app can't leave half a turn.
- A new version waits until I press "Update now" under Progress or next start the app. Nothing reloads by itself.
- On the first visit the engine waits for the service worker to save it. That avoids downloading 11 MB twice, and in testing two downloads at once could make the browser drop the saved copy.

## Code
- Stored records are described once, as `zod` schemas in `records.ts`. Their types and the checks on imported files both come from there.
- All storage sits behind one `TrainingStorage`, so that changes that belong together are saved together.
- "Mistake" and "wrong drill answer" are the same test, `isMistake`, with one threshold in `config.ts`.

## Tools
- TypeScript 6.0, because typescript-eslint doesn't support 7 yet.
- `zod` checks backups and engine output, and `idb` wraps IndexedDB in promises.
- ESLint rejects imports that cross the layers the wrong way.
