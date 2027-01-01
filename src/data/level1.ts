import type { LevelData } from '../sim/level';

// Positions are in the 1280x720 game space: where the player stands to use each thing.
export const LEVEL_1: LevelData = {
  walkSpeed: 420,
  bakeTime: 4,
  eatTime: 4,
  cakePrice: 20,
  seatBonus: 5,
  start: { x: 730, y: 300 },
  spots: {
    tables: [
      { x: 650, y: 240 },
      { x: 650, y: 490 },
    ],
    oven: { x: 800, y: 210 },
    frosting: { x: 800, y: 430 },
    bin: { x: 800, y: 590 },
  },
  seats: ['pink', 'blue'],
  guests: [
    { colour: 'pink', shape: 'round', arrives: 0 },
    { colour: 'blue', shape: 'square', arrives: 5 },
    { colour: 'blue', shape: 'round', arrives: 14 },
    { colour: 'pink', shape: 'square', arrives: 20 },
    { colour: 'pink', shape: 'round', arrives: 30 },
    { colour: 'blue', shape: 'square', arrives: 34 },
  ],
};
