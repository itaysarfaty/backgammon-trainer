# The engine

The app uses [foochu/bgweb-api](https://github.com/foochu/bgweb-api), a Go port of GNU Backgammon's evaluation code, compiled to WebAssembly. This page records how it really behaves, checked against the source at the pinned commit and by running it. `tests/infrastructure/gnubg-engine.test.ts` covers the points that the app relies on.

## Build

`engine/UPSTREAM` pins the upstream commit and the Go version. `scripts/build-engine.sh` fetches that commit, adds the three files in `engine/extension`, and writes `engine/build/gnubg.wasm` with the `wasm_exec.js` of the same Go version. Building twice gives identical files, whose hashes are in `engine/SHA256SUMS`.

No upstream file is changed. The extension adds one function, described [below](#wasm_evaluate_after_play).

## Starting

- Go's `run()` resolves only when the program exits, which the engine never does by choice. The app waits for `wasm_get_moves` to appear instead. The engine registers it after loading its weights and tables.
- Calls are synchronous and block their thread, so the engine lives in a Web Worker and answers one request at a time.
- Some input makes the engine panic, such as `dice` with one number. After that the Go program has exited and every call returns `undefined`. The app treats this as a failure and starts a new worker for the next request.

## wasm_get_moves

Takes one JSON string and returns one JSON string.

| Input | Meaning |
| --- | --- |
| `board.x`, `board.o` | Each side's checkers by point, `"1"` to `"24"` and `"bar"`. Missing checkers count as borne off. |
| `player` | `"x"` or `"o"`, the side to move |
| `dice` | Two numbers; a double is sent once, such as `[3, 3]` |
| `max-moves` | Longest list to return. All plays when left out, none when 0. |
| `score-moves` | `false` lists legal plays without evaluating them. The default is `true`. |
| `cubeful` | Whether equities account for a doubling cube. The default is `false`, and the app sends `false`. |

**Result.** An array of plays, best first: `{ play: [{ from, to }], evaluation }`. Errors come back as `{ "error": "..." }` instead of an array.

**Perspective.** Each side is described in its own point numbers, where both move from 24 to 1. The plays use the numbers of the side to move, and the chances and equity are that side's too. The app always sends the side to move as `x`.

**Labels.** Points are strings. A checker enters from `"bar"` and is borne off to `"off"`. Each die is a separate step, so 24/20 with a 3-1 is `24/21` and `21/20`.

**No legal move.** An empty array, `[]`.

**One play per result.** Plays that lead to the same board are listed once, with one of the possible step orders. The app therefore compares final boards.

**Move limits.** The list is complete when `max-moves` is left out. Internally the engine has room for 3,875 plays and panics beyond that, which no reachable position comes near.

**Chances.** `win` counts every win, `winG` counts gammons and backgammons, and `winBG` only backgammons. The same goes for losses. So the equity without a cube is:

```
win - lose + (winG - loseG) + (winBG - loseBG)
```

Numbers have three decimals. The `info.cubeful` field repeats the setting used.

**Search depth.** The engine first evaluates every play without looking ahead. It keeps up to eight plays within 0.16 of the best, including the best itself, and searches those two plies deep. `info.plies` counts the play itself, so it says 3 for a full search and 1 for a play that was dropped early. If only one play survives the filter, nothing is searched deeply, and every play says 1. That happens with an opening 3-1.

**A flaw in the order.** After the deep search the engine sorts all plays together, including the ones that it dropped early, so a dropped play can come out first with its rough number. This happened in 10 of 869 searched positions from simulated games and cost at most 0.03. `GnubgEngine` therefore puts the fully searched plays first.

**Why not deeper.** In 431 such positions, searching three plies changed 32 first choices. A four-ply search judged 27 of them: 10 were better, 17 worse, and none by more than about 0.02. It took about twice as long for a typical roll, and over 4 s for the slowest tenth. Keeping up to 16 plays within 0.32 changed no first choice.

## wasm_evaluate_after_play

Equities from different depths can't be compared fairly, and a real mistake is often a play that the filter dropped. The port has an option for searching one chosen play deeply, but the JSON interface doesn't offer it, and its code for putting that play back in order looks wrong. So the extension adds this function.

It takes the same input as `wasm_get_moves`, except that `board` is the board **after** the play and `dice` is ignored. It returns one `evaluation`, at full depth, from the view of the side that just moved. It calls the same scoring code with the same settings. A test checks that it gives exactly the numbers of the normal ranking for plays searched in full.

`MistakeAnalyzer` uses it for my play, and for the best play, whenever they were not fully searched.

## Checks

- An opening 3-1 is played 8/5 6/5, for either side.
- The engine's legal plays match the app's own rules in every position of 40 random games.
- Upstream's own Go tests pass with Go 1.27.5, except `should_save_gammon`. It expects a fixed order among plays with the same score, and newer Go versions sort ties differently.

## Measurements

From `npm run engine:bench`, in Node 22 on a 2.3 GHz Xeon cloud machine. A phone will differ.

| | |
| --- | --- |
| WASM size | 22.7 MB, 10.8 MB with gzip |
| Load time, from memory | 0.48 s |
| Memory after loading | 83 MiB |
| Time per roll, opening position | median 0.73 s, slowest 1.5 s |
| Time per roll, middle game | median 0.40 s, slowest 0.9 s |
| Time per roll, race | median 0.25 s, slowest 0.6 s |
| `wasm_evaluate_after_play` | about 0.15 to 0.2 s |

The app starts ranking my plays as soon as the dice are rolled, so most of this time passes while I think.
