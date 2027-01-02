# BooyaBakes

A browser time-management game: run a small cake diner alone. Seat guests, take orders, then bake, frost and serve every cake yourself before their hearts run out.

Built with TypeScript, [Phaser 4](https://phaser.io) and Vite.

## Run it

Needs Node 24.

```
npm install
npm run dev
```

`npm test` runs the game rules tests. `npm run build` type-checks and builds to `dist/`. Every push to `main` runs both, then deploys to GitHub Pages.

## Design

**One colour does three jobs.** A guest's outfit shows their matching seat (bonus money) and the frosting they will order, so you can plan from the queue. The cake shape is only revealed when you take the order.

**Chains work everywhere.** Repeating an action pays more each time, in the kitchen as well as the dining room. Switching actions breaks the chain. Seating a guest or using the bin never does.

**Seven steps per table:** seat, take order, bake, pick up, frost, serve, collect and clear. Toppings add an eighth in later levels.

### Version 1

- 10 levels of two to four minutes, growing from two tables to four, each with a money goal and a harder expert goal. Miss the goal and you retry.
- 3 cake shapes, 3 frostings, 2 toppings. Carry two items at once.
- Guests: Regular (balanced), Business person (impatient, tips well), Grandma (patient, tips little), Kid (impatient, calmed by a cupcake from the shop).
- Upgrades: faster wheels, cupcakes, hotter oven, display case, second oven. Shop money is the best round of every level added up, so replaying an easy level earns nothing extra. No level needs an upgrade for its normal goal. Expert goals are set for players who have some.
- Big click targets, and queued clicks can be cancelled. With two plain cakes in hand, click one in the bottom bar to frost it first.

Not in version 1: story, endless mode, more restaurants, multiplayer, online leaderboards.

### Architecture

Game rules never import Phaser, so they can be tested without graphics.

```
Click -> Scene -> Rules (sim) -> State -> Scene draws, animates, plays sound

src/
  sim/      rules: guests, hearts, orders, kitchen, chains, money
  scenes/   Title, Menu (level list), Level, Shop, Settings
  data/     levels, guests, upgrades (all the balance numbers)
  art/      the pictures, packed by `python art/draw.py`
  save.ts   progress, stored in the browser
```

## Roadmap

- [x] Setup: repo, starter project, live link
- [x] Playable prototype: one level in plain coloured shapes
- [x] Full rules: chains, hearts, goals, all four guests
- [x] Tutorial: two practice rounds for new players
- [x] 10 levels, with progress saved in the browser
- [x] Shop: five upgrades between levels
- [x] Art and sound
- [x] Main menu and settings
- [x] Guests who walk in, react and storm out, and ovens that open
- [ ] Polish: touch controls, balancing, release
