import type { LevelData } from '../sim/level';

// Positions are in the 1280x720 game space: where the player stands to use each thing.
export const LEVEL_1: LevelData = {
  walkSpeed: 420,
  bakeTime: 4,
  eatTime: 4,
  cakePrice: 20,
  seatBonus: 5,
  chainBonus: 5,
  goal: 250,
  expertGoal: 450,
  minHearts: 0,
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
  // Pairs close together, so there is always someone else to think about.
  guests: [
    { type: 'regular', colour: 'pink', shape: 'round', arrives: 0 },
    { type: 'regular', colour: 'blue', shape: 'square', arrives: 3 },
    { type: 'grandma', colour: 'blue', shape: 'round', arrives: 16 },
    { type: 'regular', colour: 'pink', shape: 'square', arrives: 19 },
    { type: 'business', colour: 'pink', shape: 'round', arrives: 32 },
    { type: 'grandma', colour: 'blue', shape: 'square', arrives: 35 },
    { type: 'kid', colour: 'blue', shape: 'round', arrives: 48 },
    { type: 'regular', colour: 'pink', shape: 'round', arrives: 51 },
    { type: 'business', colour: 'blue', shape: 'square', arrives: 64 },
    { type: 'kid', colour: 'pink', shape: 'square', arrives: 67 },
    { type: 'regular', colour: 'blue', shape: 'round', arrives: 80 },
    { type: 'business', colour: 'pink', shape: 'round', arrives: 83 },
  ],
};
