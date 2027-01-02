# Decisions

Smaller choices made while building version 1, with the reasons.

## Engine
- **A small extension instead of a patch.** Three added Go files expose a full-depth evaluation of any play. Without it, the plays most likely to be mistakes would be graded from a shallow search. See [docs/engine.md](docs/engine.md).
- **Equity without a cube, gammons counted.** There is no cube in the app, so a loss of 0.10 means a tenth of a point per game.
- **The engine always plays its best.** Difficulty levels are out of scope.

## Rules and play
- I always play the light checkers and bear off at the bottom right.
- The dice roll by themselves. Without a cube there is nothing to decide before a roll.
- A checker can be tapped or dragged, and can go to its final place in one move with both dice. That place is offered only if every way there gives the same board, because one way may hit a checker that the other misses. Plays that lead to the same board are the same play.
- A tap just beside a usable point counts for the nearest one, because the board's columns are narrower than a fingertip on a phone. Exactly between two it counts for neither, because a wrong move is worse than a second tap.
- The board reads touches itself and doesn't wait for the browser's clicks. An iPhone leaves out the click of a tap when the next tap follows quickly, so quick taps were lost. The dice also used to take the taps that landed on them.
- A checker is chosen as soon as I touch it. A tap may slide a little and is still a tap.
- Every touch that can't do what I meant gets an answer: the checker shakes and the line below the board says why.
- A dragged checker floats above my finger, and the point where it would land turns darkest. Let go elsewhere, it slides back and stays chosen. It can also be dragged off the board below to take it off.
- Undo slides the checker back, so that I see what was undone.
- With no legal move, the app shows the roll and waits for me to skip the turn.

## Interface
- The look follows my portfolio, itay.fyi: warm paper, square corners, light titles in Atkinson Hyperlegible Next, and small lowercase labels in Geist Mono. Like the portfolio, it turns dark with the phone, unless I choose light or dark under Settings. The choice stays on the device, like the other setting. The colors are at the top of `app.css` and `board.css`.
- The portfolio's title bar is left out, because a fixed bar at the top of an iPhone covers content. The content scrolls instead.
- Nothing is boxed in, unlike on the portfolio. I found that its frame and lines made the app feel closed in and took space.
- The one exception is the navigation, which has a shaded band and icons. As bare words it didn't read as a menu. Its names are in the text's own typeface, because in the wide monospace one "progress" and "settings" nearly touched. The current screen has a solid icon and a bold name, without a line.
- Text is larger than on the portfolio (16px and 13px instead of 14px and 12px), because it is read at a glance during a game.
- The chosen checker has a thick edge. Gold is left for the computer's moves, so the two can't be mixed up.
- The board is as wide as the screen and as tall as the space between the words and the buttons, up to a limit. Its columns get longer and show up to seven checkers of a stack before a number. On a small screen it shrinks instead.
- The computer's line stands right above the board and mine right below it, alike, so the board lies between its two players. What just happened stands directly under my line, at the same left edge and in the size of a title, and then the buttons and the menu. This order never changes, in games, drills and mistakes. Centered between the board and the buttons, the words looked like an afterthought.
- While the engine loads, the computer's line says so.
- The fonts ship with the app, so it looks the same offline.
- Everything that changes stands right above the buttons, because my eyes are on the board and what I tap. A small title stays only where it tells me something, such as the count in a drill, the game's date on Review. Screens without a board open with one sentence.
- The words say only what the board and the dice don't. "Your turn", "Tap a checker" and "Find the best move" told me nothing, so they are left to screen readers. A game says what the computer rolled or captured, and why a touch didn't work. On my turn that is "Computer's last roll: 5, 3", so that it isn't taken for my own dice.
- A drill says in one line what I'm looking at, such as "The computer has a wall in front of you". Each line in `situation.ts` can be read off the board, and none gives the move away. Only the first position asks for my best move.
- Undo and Confirm keep their place through a whole game or drill, and are dimmed until they work. When they came and went, they left a hole that made the words above them float. Ink always means "you can do this".
- Words are never green or red, because the two together looked messy. Right and wrong have their color on the board, in the arrows and marks. The heading says the same in words.
- Nothing shows which checkers can move until I tap one. Tapping one shows where it can go, or says that it can't move. A setting marks the movable ones in advance; it is off at first and stays on the device, outside backups.
- The computer's turn is shown in steps: its roll, then each checker sliding to its place. A hit is named and rests longer. The times are in `config.ts`.
- A solid ridge joins the two halves, as on a real board. Captured checkers wait in the middle of it, mine above the computer's, under the word "captured", which is written along the ridge so that it covers no points. I chose this over a band across the middle and a thin line.
- My dice lie in the right half, where I would roll them, and the computer's in the left.
- Where a checker can go, the whole point darkens: dark when it takes one die, and a lighter brown when it takes more. Small dice, rings and shaded columns said the same in three ways, and were hard to read.
- A double shows two dice. Each stands for two moves and fades in two steps.
- The board in my turn shows only how things are now. "Show its move" plays the computer's last turn again, and then leaves it marked in gold until I go back. Marks that stayed on the board by themselves were confusing. The link goes away once I move a checker.
- The sentence about a move stands right above the buttons, so I tap, read and then look up at the board once. Above the board, my eyes had to jump to the top and back.
- A mistake looks the same in games, drills, Review and Progress. It opens with my move and what was wrong with it. The buttons are where Undo and Confirm were. The main one changes to the best move and back. Three words and an arrow in one row didn't look thought out. My move and the best move share one board, a tap apart, because a change in place is easier to see than two boards to scroll between.
- That board is the one after the move, so a hit checker is gone from its place. Before, each view mixed the start and the end.
- The board never moves during a drill or a game, also when a mistake is explained. All of it shares one layout, `StillScene`, where every part around the board has a fixed height. What to read is right below the board: one line that says what is going on, and a note under it.
- All rows of buttons follow the same rules, and come from one component, `Buttons`:
  - Each row has one main button, for what I mostly come to do there. It's dark and wide. When it's alone, it takes the whole row. Only beside a notice, such as a new version, is it as wide as its words.
  - A button beside it is light and half as wide.
  - What goes back or does less is on the left, such as Undo, Back, Cancel and New game after a game. What leads on is on the right.
  - Wherever a mistake is explained, the main button changes between my move and the best one. Continue, Next and Back are beside it.
  - Only Review has two small dark arrows, because there I go both ways.
  - A button that does nothing yet is dimmed and keeps its place.
  - Two equal choices, such as Save a copy and Restore, are both light and as wide.
  - A small action in a text or beside a heading is an underlined link.
- The board has the same size and place on Play, Drill, Review and the example on Progress, so nothing moves when I change tabs. A part that a screen doesn't show, such as the title on Play or the steps on Review, still keeps its room.
- The first line of these words is always in the same place, and there is clear room between the buttons and the menu. Both lines fit on the narrowest phone.
- The board is as low as possible, in reach of a thumb. So there is only one low row of buttons, and a tall screen leaves its spare room above the board instead of making the board taller.
- While a drill answer is checked, the checkers stay where I put them.
- Both views show the whole turn, in one color. With arrows only for the part that differs, the best move looked unfinished.
- Each of the two moves has one short sentence. Mine says what was wrong, and the best move's is something to remember: a rule that holds in every such position, because the aim is to play better next time. "Why" used to be a third view, which nobody should have to ask for. Only when the boards show no reason does a sentence give a number, and then a single one. Percentages and tables were too much, even behind a tap.
- The board marks the checkers that a sentence is about: the ones I left open in red, and a checker I could have captured or a new pair in green.
- Arrows are straight, one for each die. With a double it's one for each checker, from where it starts to where it ends, because four dice would be too many. The start is a faded outline and the end a solid checker.
- On screen a checker is captured, never "hit". That is a backgammon term, and its label beside a checker in the middle said nothing to me. The code and these notes say hit.
- Review shows only what one mistake needs: which game it's from, the board, a heading with a reason, and the buttons. The steps to go matter during a game, not when looking back. Two arrows go back and forward. Which mistake it is, such as "1 of 3", is only for screen readers: there are three at most, and it was clutter everywhere it was tried.
- Nothing uses backgammon terms or points, and move notation such as "13/7" is shown nowhere, because it was too technical. Moves are shown with arrows, a gammon is a "double win", and progress is the share of good moves.
- My own checkers slide too, but faster than the computer's.
- The pace suits a quick game: the computer's usual turn takes about two seconds. A capture still rests longer than any other move.
- The dice roll where they lie, with a small hop while their faces change. Dice that flew in spinning took longer and drew too much attention.
- The Home Screen app on an iPhone starts 36px below the status bar, because the blur there reaches past the bar. The distance was measured on a real screenshot.
- The page itself never scrolls. Only the area above the navigation does, and only when a screen is too tall for it. On an iPhone's Home Screen the whole page could slide under the status bar even when it fitted.
- On screen the engine is called the computer, and each theme has a plain name with a short meaning. Both texts are in `src/ui/format.ts`.

## Feedback
- A move in a game that loses at least 0.10 gets one clue and a second try before the best move is shown. I find more by looking again than by being told. Smaller mistakes don't stop the game, and nothing offers help before I have chosen a move.
- The clue is the same one that a drill gives. I can try once more or keep my move, and then my move is compared with the best one. There is no third try.
- The game goes on from the move I end with: the second one, or the first if I keep it.
- Only the first try counts for Progress, Review and the drills. It is saved before the clue shows, while the saved game still waits for the move. A decision about a roll that is still to be played is how the app knows, after a restart, that I was on my second try. So a game's turn can differ from its decision.
- On the second try "Keep mine" has the place of Undo until I move a checker. There is nothing to undo before that, so the row stays at two buttons. The dice don't roll again, because it's the same roll.
- A play is forced when there is at most one possible final board. Forced plays are neither graded nor counted.
- If a deeper search shows that my play beats the engine's first choice, the loss is zero.
- The review shows only plays that lost at least 0.05, so it may show fewer than three.
- A lesson is a claim about all plays of a position, not a reason from the engine, which gives none. It is named only when every good play does it, every play that doesn't is a mistake, and at least a third of the plays that do it are good. In 279 positions from simulated games, 100 had a lesson. Searching the best plays on both sides to full depth confirmed 99 of them, and the other missed the 0.05 line by 0.01.
- A lesson is shown only when my move followed it and was good, or ignored it and was a mistake. It replaces the facts about the boards. Other positions show no lesson.
- Without a lesson, an explanation names the first thing that the best move does on the board and mine doesn't: a hit, fewer rolls that hit me, checkers off, a longer wall, a new pair near home, or a back checker on its way. These are facts about the two boards, picked in that order, and not a claim about what the engine valued most.
- Only when the boards show no difference does it turn to the engine's numbers, and names the biggest gain, such as "Wins more often". Differences under half a percentage point are left out.
- The chance of being hit counts every roll that can hit any of my checkers, even one that has little to lose.

## Drill
- A new mistake is first due the next day. After the 30-day step a position keeps returning every 30 days.
- A wrong first try gets a hint and a second try before the best move is shown. The hint is the same fact that the explanation opens with, so it can't contradict it.
- Only the first try counts. A position I got right with a hint still comes back the next day.
- Each missed position is asked once more at the end of the same drill, without a hint. That changes its mark for the day but not its schedule.
- An answer is correct when it loses less than 0.05, the same line that makes a play a mistake.
- Making the same mistake again in a game restarts its schedule.
- Opening rolls, starters and variations are scheduled only after I miss them. Otherwise they would crowd out real mistakes.
- A mistake that I have answered correctly comes back as a new board with the same theme and lesson, so that remembering the old board doesn't help. Without a lesson, the new board has the same theme and a clear best play. The answer moves the mistake's own schedule. If no new board is found in time, the old one is asked.
- A missed position first comes back unchanged, because the next day is about fixing that very mistake. Opening rolls always stay as they are.
- Up to two positions, the last ones before those repeats, become variations of that day's new mistakes. A mistake that gives up its place stays due.
- New boards are found in the background, so the drill can start at once. Positions that need one are asked last. In a test on 47 positions from simulated games, ten tries found a board for all 14 that had a lesson and for 26 of the other 33.
- Places that no due position needs go to three opening rolls and the starter set: 313 positions from 128 games that the engine played against itself. Each has a lesson, and the best plays on both sides were searched to full depth to confirm that ignoring it costs at least 0.08. Positions where it costs more than 0.70 were left out as too obvious.
- Starters come one per lesson in turn, the unseen ones first. There are fewest about bringing checkers home (11), because most such moves are equally good.
- Only if all of these are scheduled for later do the positions due soonest fill the rest.
- The finished drill only says how many I got right and to come back tomorrow. Advice has its place on Progress, and a second copy here was too much.
- A "clear best play" beats the second best by at least 0.05.
- On the development servers only, a finished drill can be replayed, to try out changes. A replay reads the real data but saves nothing, and leaving the screen ends it.

## Playing on from a mistake
- "Play from here" on Review goes back to the moment of a mistake, with the same roll, and the game goes on from there against the computer. Seeing where another move leads says more than an arrow.
- It is a game like any other, with the same clue and second try, and also shows the computer's last move. But it's kept in memory only. It makes no decision, finished game or drill card, and my unfinished game stays as it is.
- The link stands at the end of the heading's line, because the row below the board is full, and a place in the words would move with their length.
- Small words at the top say "replay" and "doesn't count" all the way through, with "Stop" beside them. The Review icon stays marked.
- Stopping, or the end of the game, leads back to the same mistake. A replay waits while I look at another screen, and the app doesn't restart into a new version until I leave it. Closing the app ends it.
- "Review mistakes" after a real game ends a replay, because I asked for that game's mistakes.

## Practice
- The tip on Progress starts a round of five boards about it, as often as I like. The daily drill stays once a day, because its days are what makes things stick.
- Some boards call for the skill and others don't, and the app never says so, because seeing when it applies is the skill. About capturing and about leaving, the others teach the opposite. The other skills have no opposite, so there the others have another lesson: capturing or leaving for pairs, and staying safe for bringing checkers home. Boards where the skill is possible come first among them, because those tempt. Two or three of the five call for it, in any order, so that counting gives nothing away.
- Starting a game asks opening rolls only. A third of them can make a pair, so they are mixed as they are.
- A tip about a kind of position asks only such positions, because others would have nothing to do with it. Practice isn't offered with fewer than ten boards, which would be much the same each round. That leaves out two kinds: moving past a waiting pair, and facing two pairs in my home.
- A wrong first try gets the drill's clue and a second try. A round doesn't ask the missed ones again at its end, so that five stays five.
- A missed board is due the next day, like any other miss. A right answer doesn't move a board that already has a day, because rounds can follow each other within minutes.
- A round never asks a board of today's drill, or one whose day has come, so the drill stays as it would have been.
- Boards that weren't asked lately come first, then those that don't wait for a day of their own.
- A round counts for nothing on Progress. It's kept in memory only, also while I look at another screen, and the app doesn't restart into a new version until I leave it. Each card is saved at once.
- "Stop" stands beside the count at the top. The row of buttons below the board belongs to the move.
- On the tip, Practice is the main button. "See where you missed it" became a link after the tip, because three buttons don't fit in a row.

## Progress
- The page answers three questions: am I getting better, what am I good at, and what do I work on next. With only the last one it said nothing about progress. The tip, its drawing and my latest mistake of that kind open with a tap.
- The line is the share of good moves over all my games, from the first to now, and says so in words at both ends. It doesn't count wins, because dice decide many games. Each point covers at least three games, and a change only counts when luck doesn't easily explain it. Before six games there is no line.
- Skills are rated in words, by the last 30 moves that needed them. They were chosen to come up in almost every game: in six simulated games, lessons about playing safe came up only twice, so that isn't a skill here.
- Everything on the page shares the same two edges, and the sentence stands right below its title. Spare height goes into the drawing, as on the board, because spread over the gaps it pulled the parts away from each other.
- Settings, backups and the version have a page of their own, so Progress is only about how I play.
- On Settings, each name stands above what it controls, with the same space between all of them. Everything but the license is in view, because small folded lines were hard to take in.
- Averages count decisions from games only. Drill positions are picked for being hard, so they would distort the trend.
- What to work on next is the weakest skill, and among equals the one whose mistakes cost the most, so it never contradicts the list above it. Only when no skill needs work is it a kind of position.
- The title of the advice is what to do, never a name. A name alone, such as "Waiting for a chance", told me nothing.
- Advice on a theme speaks to my side of it. Attacking and being attacked ask for different things, so the mistakes of each are counted apart, and only the one that fits is shown.
- The costliest theme is the one whose mistakes cost the most. Small losses in good moves used to count, so a theme with only good moves could be named.
- A theme needs 5 decisions, and 2 mistakes on the same side of it, before advice can be about it. Mixed positions are never named, because there is no one thing to practice.

## Data and offline
- A finished game is stored as the choices made in it, and replaying them gives every board. It takes about 260 bytes, and its drill cards about 100, where the plain records took 21 KB. With 1,000 games, Progress took 1.3 seconds to open and now takes 0.8 the first time and 0.2 after that.
- Packing keeps every move, grade and engine number. It drops only when each single move was made, which nothing showed. Moves keep their order, and the game keeps its time.
- A packed game or card is read back and compared before it replaces the record. One that would lose anything, such as a game from another starting board, stays a plain record.
- Packed data can only be read by the rules that packed it, so that format never changes. A test reads a game packed by the first release of it.
- Databases from before are packed the first time the app opens them, all at once or not at all. Backups from before can still be restored. An older version of the app can't open the new database or the new backups.
- Importing replaces all data, after showing what the file holds. Merging two histories would need rules that nobody has asked for.
- A turn's game state, grade and drill card are saved together, so closing the app can't leave half a turn.
- The app looks for a new version when it starts and each time it comes back into view. A new version is saved in the background and is there at the next start at the latest.
- A script at the top of the page watches for a new version taking over, because that can happen before the app itself has started. The app then used to call itself up to date until the next start.
- The app restarts into a new version by itself only if I haven't touched it since it opened or came back, and never while a turn is half made, a second try is open, a mistake is explained, a backup is open, or a round of practice or a replay goes on. Otherwise "Update now" under Settings does it, and a dot on Settings in the navigation says that it is waiting. Every finished turn is saved, so a restart between turns loses nothing.
- Settings shows when the version was built and whether it is the newest. A build time needs no one to remember to raise a number. On the development servers it is the time of the latest change to the code when the page was loaded.
- On the first visit the engine waits for the service worker to save it. That avoids downloading 11 MB twice, and in testing two downloads at once could make the browser drop the saved copy.

## Code
- Stored records are described once, as `zod` schemas in `records.ts`. Their types and the checks on imported files both come from there.
- All storage sits behind one `TrainingStorage`, so that changes that belong together are saved together.
- "Mistake" and "wrong drill answer" are the same test, `isMistake`, with one threshold in `config.ts`.

## Tools
- TypeScript 6.0, because typescript-eslint doesn't support 7 yet.
- `zod` checks backups and engine output, and `idb` wraps IndexedDB in promises.
- ESLint rejects imports that cross the layers the wrong way.
