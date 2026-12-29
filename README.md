# Hush Manor

A silly treasure heist for [Board](https://board.fun), played with the Arcade robots and ships. One to four robots sneak through a dark mansion, carry every treasure to the hatch in the middle, and try not to wake the Gulp: a wobbly black hole that can't see but hears every step.

Clear a floor to move up. There are ten, and any of them can be picked from the start.

## Getting started

You need Node 22.18 or newer.

```
npm install
npm run dev      # play in a browser, dragging toy pieces onto the board
npm test         # rules tests
```

## Putting it on a Board

1. Download the Arcade piece file (`.tflite`) from the Board developer site and save it as `public/model.tflite`. It belongs to Board, so it is not kept in this repository. The game cannot recognise pieces without it.
2. Run `npm run pack`. This makes `hush-manor.webapp.zip`.
3. Install that file on the Board. It replaces the version already there.

Leave `board.config.json` as it is: its IDs are how a Board knows a new build is the same game. The title screen shows the version, which is `VERSION` in `src/config.ts`.

`npm run demo` makes `demo/index.html`, the whole browser version in one page.

## Pieces

| Number | Piece | Power |
|---|---|---|
| 1 to 4 | Yellow, purple, orange, pink robot | Players |
| 5 | Pink ship | Siren: lures the Gulps |
| 6 | Yellow ship | Torch: lights the whole floor |
| 7 | Purple ship | Nap time: every Gulp sleeps |
| 8 | Orange ship | Turbo: every robot runs faster |

Each ship needs one minute to recharge.

## Where things are

| File | What it holds |
|---|---|
| `src/config.ts` | Numbers to tune in a playtest: speeds, loudness, rage, ship powers |
| `src/levels.ts` | The ten floors: maps, number of Gulps, light, loot |
| `src/game.ts` | The rules, with no drawing or input |
| `src/map.ts` | Walls, routes and line of sight |
| `src/house.ts`, `src/art.ts`, `src/render.ts` | The mansion, the characters, and everything drawn each frame |
| `src/lobby.ts` | Title, players and floor picker |
| `src/input.ts`, `src/audio.ts`, `src/main.ts` | Pieces and touch, sound, and wiring |
| `test/balance.ts` | Bots that play a floor to gauge difficulty: `node test/balance.ts <floor 1-10> <players> <rounds>` |

## Before release

- Remove the "Show piece numbers" button from the pause menu (`src/main.ts`). It is only for testing.
