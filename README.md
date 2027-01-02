# Backgammon Trainer

A mistake coach for backgammon that works offline. Play games against GNU Backgammon, see which moves cost you and why, and drill those positions until they stick.

Everything runs in the browser, including the engine. There is no server and no account, and your data stays on your device.

**Live app:** https://backgammon-trainer-flame.vercel.app/

- **Play** full games. The app interrupts only when a move loses 0.10 points or more. You then get a clue and a second try before it shows the best move.
- **Review** the three costliest mistakes of each game, with both plays on the board and, where there is one, the lesson to take away. You can play on from any of them to see where another move leads.
- **Drill** ten positions a day: your own mistakes, variations of them, opening rolls, and a built-in set from the middle of the game. Mistakes you have fixed come back on a new board. A wrong answer gets a hint and a second try.
- **Progress** shows whether you're getting better over all your games, how strong your skills are, and what to work on next. Practice that in rounds of five, as often as you like.

## Use it on a phone

Open the [live app](https://backgammon-trainer-flame.vercel.app/) while online and wait until Settings says "Works offline." The first load is about 11 MB. On an iPhone, add the app to the Home Screen, then open it from there **once while online**, because iOS gives Home Screen apps their own storage. Use Settings > Save a copy now and then to keep a copy of your data.

## Develop

Needs Node 22 or later. Go is needed only to rebuild the engine.

```sh
npm ci
npm run dev          # development server, without offline support
npm run build        # production build in dist/
npm run preview      # serve the production build
npm run lint
npm run typecheck
npm test             # unit tests, with the real engine and 500 simulated games
node scripts/make-starter-set.mjs   # make the built-in drill positions again, about 20 minutes
npm run test:e2e     # offline test of the production build; run the build first
```

The end-to-end test needs a browser: run `npx playwright install chromium` once, or set `CHROMIUM_PATH`.

Every push to `main` is checked by GitHub Actions and deployed by Vercel as a static site.

## Architecture

```
src/domain          Rules of the game: Board, Dice, Play, Position, TurnBuilder, Game, themes
src/application     GameSession, PlayOn, MistakeAnalyzer, DrillScheduler, DrillSession, Practice, VariationGenerator, ...
src/infrastructure  The engine in a Web Worker, IndexedDB, the service worker, clock and dice
src/ui              React components and hooks; all styling is in src/ui/styles
src/main.tsx        Creates the objects above and connects them
src/config.ts       Every threshold and interval
```

Each layer may import only from the ones above it in this list, except that the UI doesn't touch the infrastructure, and lint enforces this. The application layer defines interfaces such as `BackgammonEngine` and `MistakeRepository`, which the infrastructure implements. Dependencies go in through constructors, including the random source and the clock, so tests are repeatable.

More detail: [how the engine behaves](docs/engine.md), [how positions are tagged](docs/themes.md), and [decisions made along the way](DECISIONS.md).

## Rebuild the engine

The compiled engine is in the repository, so this is needed only to change it.

```sh
npm run engine:build   # needs git and Go; downloads the pinned Go version if yours differs
npm test
npm run engine:bench
```

The script builds the upstream commit pinned in `engine/UPSTREAM` together with the files in `engine/extension`. It writes the WebAssembly file, the matching `wasm_exec.js` and their checksums. Commit them all together.

## License

Copyright (C) 2027 itay. This program is free software: you can redistribute it and modify it under the terms of the [GNU General Public License](LICENSE), version 3 or, at your option, any later version. It comes with no warranty.

It builds on the work of others:

- [GNU Backgammon](https://www.gnu.org/software/gnubg/), by its authors: the evaluation code, neural network weights and bearoff databases. GPL, version 3 or later.
- [bgweb-api](https://github.com/foochu/bgweb-api), by Rami Keränen: the Go port and JSON interface. Its own [license file](licenses/bgweb-api-MIT.txt) is MIT, while its README states that it is based on GNU Backgammon under the GPL, so this project treats the whole engine as GPL.
- [Atkinson Hyperlegible Next](https://github.com/googlefonts/atkinson-hyperlegible-next) and [Geist Mono](https://github.com/vercel/geist-font): the fonts. SIL Open Font License, [here](licenses/atkinson-hyperlegible-next-OFL.txt) and [here](licenses/geist-mono-OFL.txt).
- [Go](https://go.dev): `wasm_exec.js` and the runtime inside the WebAssembly file. [BSD license](licenses/go-BSD.txt).

The complete source of the engine is the pinned upstream commit plus `engine/extension`, built by `scripts/build-engine.sh`.
