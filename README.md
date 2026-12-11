# Atomic Chess

Chess where every capture is an explosion. Take a piece and everything around it goes up too, your own pieces included. Blow up the enemy king to win.

**Live:** https://atomic-chess-game.vercel.app

**Status:** v1.1 (2026-12-04). Full atomic rules (checked against the reference perft counts), a bot that understands blasts, pass-and-play, an offline-installable app, and a phone layout.

![A capture mid-explosion](docs/screenshots/blast.webp)

**In short:** captures blow up the 3×3 area around them, pawns excepted. Get a blast next to the enemy king and you win on the spot.

![Home screen](docs/screenshots/home.webp)

![A game in progress](docs/screenshots/game.webp)

<img src="docs/screenshots/phone-blast.webp" alt="Phone layout during an explosion" width="300" />

## How to play

1. **Captures explode.** When a piece captures, the capturing piece, the captured piece and every piece except pawns on the eight surrounding squares are destroyed. This hits both colours.
2. **Blow up the king.** If an explosion destroys the enemy king, you win at once. Checkmate also wins. Stalemate is a draw.
3. **Kings cannot capture.** A king would blow itself up. You may not make any capture that destroys your own king, even if it destroys theirs too.
4. **Connected kings.** While the two kings stand next to each other, neither is in check, because capturing one would blow up the other. Kings may walk right up to each other, and this is a common way to escape.
5. **Not check, still deadly.** An enemy capture next to your king would destroy it, but that threat is not check, and nothing forces you to deal with it. On your turn, the squares where your opponent could set off such a blast pulse amber, your king gets a dashed ring, and the side panel names the squares.

Everything else is ordinary chess: castling (not out of or through check), en passant (it explodes around the square the pawn lands on), promotion, and draws by repetition, the fifty-move rule and insufficient material.

Modes: **Play a Bot** (Easy, Medium, Hard, Expert, as either colour) or **Pass & Play** on one device.

## Move list, review and polish (v1.3)

- **Review any move.** Click a move in the list, or use the ← and → keys (each step is one move by one side), to see the board as it stood then. Escape or "Back to the game" returns to the live position. You can't move while looking back.
- **Undo** takes back your last move, and against the bot it takes back the bot's reply too.
- **Rules overlay.** The rules open by themselves on your first visit. After that, press ? or tap Rules.
- **Captured pieces.** Each player bar shows the enemy pieces that are gone, including those blown up in a blast, and the material lead.
- **Sound and motion.** There are soft clicks for picking up a piece and for undo, and the newest move and freshly captured pieces animate in. All motion respects reduced-motion settings.
- **Final play-test (v1.3, 2026-12-04):** a Claude Haiku tester played the GitHub Pages build. Against Medium, it confirmed the rules open on the first game and stay closed after reload. A blast that took a knight and rook counted correctly in the captured strip. Review, the arrow keys, Escape, undo of both plies and phone width all worked, and no move was possible while looking back. Its finding: its "?" key arrived as Shift+/, so that now opens the rules too.

## Hints and Expert (v1.4)

- **Hint** (button or H) asks the Hard bot for a move and marks it with a teal ring on the piece and a pulsing target. The status line names the move, and the button counts how many hints you've used.
- **Expert** is a fourth bot level. It thinks about three seconds a move and searches deeper than Hard. The difficulty picker is now a 2×2 grid.
- **Live play-test (v1.4, 2026-12-04):** a Claude Haiku tester played two short games against Expert on the live site. Hints, the H key, the disabled Hint button during the bot's turn and the four-level picker all worked, with no console errors. Both games ended in a king explosion around move 5, so later play was not covered.

## v1.6

- On phones, a long row of captured pieces no longer stretches the page past the screen (it pushed the result buttons out of reach).
- Long games keep saving: the saved game is several times smaller, so it no longer outgrows the browser's storage.

## Quality pass (v1.5)

- **After the game:** the result shows moves played, hints used and pieces lost, and **Review game** steps through it from the start. The review controls have ‹ › buttons for phones and no longer cover the board.
- **Phones held sideways:** the board fits the screen with the panel beside it, and the rules and result scroll with **Got it** always in reach. Before this, the first-game rules ran off a sideways phone and could not be closed by tapping.
- **Saves:** the browser's Back and Forward return to your game, and the hint count survives a reload.
- **Fixes:** opening the rules after a game no longer brings the result back, and a bot worker that fails to load no longer hangs the game.

## Run it locally

```powershell
npm install
npm run dev        # http://127.0.0.1:5173
npm test           # engine, perft, bot and Atomic rule tests
npm run build      # type-check and build to dist/ (with the offline service worker)
```

Build for a sub-path (what the Foundry Arcade does): `npx vite build --base=/play/atomic-chess/`. You can also set `$env:BASE_PATH="/play/atomic-chess/"` before `npm run build`.

## How it works

The game was copied from the Foundry [chess starter](https://github.com/Zach-Shirley/chess-starter). It adds one variant file on top: [`src/variant/atomic.ts`](src/variant/atomic.ts).

- `applyMove` plays the ordinary move, then `explode` removes the capturer and every adjacent non-pawn, along with any castling rights that died in the blast.
- `pieceMoves` stops kings capturing. `isSquareAttacked` drops the king's attacks and returns false for a king next to the enemy king (connected kings).
- `isLegal`:
  - A move is illegal if it destroys your own king.
  - It is legal if it destroys theirs.
  - Otherwise your king must not be in check afterwards.
  - Castling is checked step by step.
- `outcome` declares the win when a king is gone. `evaluate` adds a small penalty for your own pieces crowding your king, since each one is a fuse.
- `blastThreats` finds the opponent's captures that would explode your king. The UI marks them amber and names them in the side panel.
- **The bot** (`src/bot.ts`) is an iterative-deepening alpha-beta search with quiescence. v1.1 added a transposition table, killer moves, a history score and principal variation search, so it reaches deeper in the same time. In an 8-game match at 0.3 s a move, the v1.1 search beat the v1.0 search 7–1.
- The explosion flash and board shudder are CSS ([`src/theme/variant.css`](src/theme/variant.css)), driven by `squareClassName` in [`src/variant/ui.tsx`](src/variant/ui.tsx). Captures play a synthesised boom.

## Verification

- **Automated (`npm test`, 118 tests):** the starter's perft, rules and bot suites, plus 14 Atomic tests:
  - **Perft from the start position:** 20, 400, 8,902, 197,326. These are the published atomic reference counts. Depth 4 differs from standard chess (197,281), so the explosions and the king rules are exercised.
  - **Explosions:** the capturer and adjacent non-pawns are removed and pawns survive. En passant explodes around the landing square. Castling rights die with an exploded rook.
  - **Kings:**
    - Kings cannot capture.
    - A capture that would destroy your own king is illegal.
    - Destroying the enemy king wins, even while you are in check.
    - Connected kings are not in check, and breaking contact onto an attacked line is illegal.
    - Checkmate still wins.
  - **Blast-danger warning:** it finds the opponent's capture next to your king.
  - **Bot:** it blows up the king when it can, it does not leave its king in blast range, and bot-vs-bot games stay legal and plain JSON.
- **Browser:**
  - The starter's `npm run e2e` played a full UI game against the Hard bot.
  - `node scripts/screenshots.mjs` played games at desktop and phone width with no console errors.
  - A Claude Haiku browser tester played the live site and found no bugs:
    - It played three games against the Easy bot: two lost to a king explosion, one won by exploding the bot's king.
    - It checked six explosions against the page before and after each one: capturer, captured piece and adjacent non-pawns gone, adjacent pawns kept, a non-adjacent rook untouched.
    - It found the rules card readable, played at phone width, and saw no console errors.
    - Both of its losses came from missing an enemy capture next to its own king, which led to the blast-danger warning.
- **Second play-test (v1.1, 2026-12-04):** a Claude Haiku tester played the live site again, against Hard and Medium, at desktop and phone width. It found no rule bugs: every explosion it checked was right, and Hard found a one-move king explosion at once. Its findings led to these fixes:
  - On a phone the rules card was taller than the screen. Dialogs now scroll inside the screen.
  - It wanted the blast-danger warning in words as well as colour. The side panel now names the squares.
  - The "+N" material badge now says what it measures.
- **Not tested:** real phones and tablets, installing the app on iOS.

## Known limitations

- No online play yet. The engine is ready for it (see the chess starter's notes).
- The bot is a general chess search with an atomic-aware evaluation. It finds blasts by searching, not from atomic opening theory.
- Insufficient material uses the standard chess test. A few endings that are draws in atomic (or wins, because of explosions) are not special-cased.

## Story

Zach is building a family of chess variants for the Foundry Arcade, one repo per variant, all copied from a shared starter. Atomic Chess was built in one session on 2026-12-03, after Amnesia Chess.

## AI assistance and Zach's role

Built by Claude (Anthropic) coding agents working in Zach's Foundry workflow. Zach chose the variant and set the requirements: tests, a bot that plays the variant, a rules card, an offline app with a configurable base path, a browser play-test and the publication standard. The agent wrote the rules, tests, bot evaluation, effects and docs. An AI browser tester played the live build.

## Attribution

- **Atomic chess** is a traditional chess variant, played on internet chess servers since the 1990s. The rules here follow the common server rules. This app is an independent implementation.
- Chess engine, bot, UI and art come from the Foundry chess starter. The renders are original three.js work, and the bot's evaluation tables come from Tomasz Michniewski's "Simplified Evaluation Function" (Chess Programming Wiki).
- Fonts: Inter and Unbounded (SIL Open Font License), bundled via Fontsource.
- Icons: Lucide (ISC License).

## License

None. All rights reserved; source is public to read.
