import type { Colour, GuestData, LevelData, Shape } from '../sim/level';
import type { GuestType } from './guests';

// Positions are in the 1280x720 game space: where the player stands to use each thing.
const TABLES: Record<number, Pick<LevelData, 'seats'> & { spots: LevelData['spots']['tables'] }> = {
  2: { seats: ['pink', 'blue'], spots: [{ x: 615, y: 240 }, { x: 615, y: 490 }] },
  3: { seats: ['pink', 'blue', 'blue'], spots: [{ x: 505, y: 240 }, { x: 505, y: 490 }, { x: 805, y: 240 }] },
  4: {
    seats: ['pink', 'blue', 'blue', 'pink'],
    spots: [{ x: 505, y: 240 }, { x: 505, y: 490 }, { x: 805, y: 240 }, { x: 805, y: 490 }],
  },
};

type Crowd = {
  tables: 2 | 3 | 4;
  /** Guests arrive in groups of this size, 3 seconds apart within a group. */
  group: number;
  /** Seconds from the start of one group to the start of the next. */
  gap: number;
  guests: [GuestType, Colour, Shape][];
};

function level(name: string, goal: number, expertGoal: number, { tables, group, gap, guests }: Crowd): LevelData {
  const { seats, spots } = TABLES[tables];
  return {
    name,
    goal,
    expertGoal,
    seats,
    spots: { tables: spots, oven: { x: 800, y: 210 }, frosting: { x: 800, y: 430 }, bin: { x: 800, y: 590 } },
    guests: guests.map(
      ([type, colour, shape], i): GuestData => ({
        type,
        colour,
        shape,
        arrives: Math.floor(i / group) * gap + (i % group) * 3,
      }),
    ),
    // Clear of every table and its labels.
    start: tables === 2 ? { x: 730, y: 300 } : { x: 805, y: 390 },
    walkSpeed: 420,
    bakeTime: 4,
    eatTime: 4,
    cakePrice: 20,
    seatBonus: 5,
    chainBonus: 5,
    minHearts: 0,
    ovens: 1,
    cupcakePrice: 0,
    caseStock: [],
  };
}

export const LEVELS: LevelData[] = [
  level('Opening night', 250, 520, {
    tables: 2,
    group: 2,
    gap: 16,
    guests: [
      ['regular', 'pink', 'round'], ['regular', 'blue', 'square'],
      ['grandma', 'blue', 'round'], ['regular', 'pink', 'square'],
      ['business', 'pink', 'round'], ['grandma', 'blue', 'square'],
      ['kid', 'blue', 'round'], ['regular', 'pink', 'round'],
      ['business', 'blue', 'square'], ['kid', 'pink', 'square'],
      ['regular', 'blue', 'round'], ['business', 'pink', 'round'],
    ],
  }),
  level('The regulars', 320, 620, {
    tables: 2,
    group: 2,
    gap: 15,
    guests: [
      ['regular', 'blue', 'round'], ['regular', 'pink', 'round'],
      ['regular', 'pink', 'square'], ['regular', 'blue', 'square'],
      ['grandma', 'pink', 'round'], ['regular', 'blue', 'round'],
      ['regular', 'pink', 'round'], ['kid', 'blue', 'square'],
      ['regular', 'blue', 'square'], ['regular', 'pink', 'square'],
      ['business', 'pink', 'round'], ['regular', 'blue', 'round'],
      ['regular', 'pink', 'square'], ['business', 'blue', 'square'],
    ],
  }),
  level('One more table', 400, 660, {
    tables: 3,
    group: 3,
    gap: 22,
    guests: [
      ['regular', 'pink', 'round'], ['regular', 'blue', 'square'], ['regular', 'blue', 'round'],
      ['grandma', 'pink', 'square'], ['regular', 'blue', 'round'], ['regular', 'blue', 'square'],
      ['kid', 'pink', 'round'], ['regular', 'pink', 'square'], ['regular', 'blue', 'round'],
      ['business', 'blue', 'round'], ['regular', 'pink', 'round'], ['grandma', 'blue', 'square'],
      ['regular', 'pink', 'square'], ['business', 'blue', 'round'], ['kid', 'blue', 'square'],
    ],
  }),
  level('Tea with Grandma', 450, 730, {
    tables: 3,
    group: 3,
    gap: 18,
    guests: [
      ['grandma', 'pink', 'round'], ['grandma', 'blue', 'round'], ['grandma', 'blue', 'square'],
      ['grandma', 'pink', 'square'], ['grandma', 'blue', 'round'], ['regular', 'blue', 'round'],
      ['grandma', 'blue', 'square'], ['grandma', 'pink', 'round'], ['kid', 'blue', 'round'],
      ['grandma', 'pink', 'round'], ['grandma', 'blue', 'square'], ['grandma', 'blue', 'round'],
      ['regular', 'pink', 'square'], ['grandma', 'blue', 'square'], ['grandma', 'blue', 'round'],
      ['business', 'pink', 'round'], ['grandma', 'blue', 'square'], ['grandma', 'blue', 'round'],
    ],
  }),
  level('School trip', 500, 840, {
    tables: 3,
    group: 3,
    gap: 22,
    guests: [
      ['kid', 'pink', 'round'], ['kid', 'blue', 'round'], ['kid', 'blue', 'square'],
      ['regular', 'pink', 'square'], ['kid', 'blue', 'square'], ['regular', 'blue', 'round'],
      ['kid', 'pink', 'square'], ['kid', 'blue', 'round'], ['grandma', 'blue', 'round'],
      ['kid', 'pink', 'round'], ['kid', 'blue', 'round'], ['kid', 'blue', 'square'],
      ['regular', 'blue', 'square'], ['kid', 'pink', 'round'], ['kid', 'blue', 'round'],
      ['kid', 'blue', 'square'], ['kid', 'pink', 'square'], ['regular', 'blue', 'round'],
    ],
  }),
  level('Full house', 520, 910, {
    tables: 4,
    group: 4,
    gap: 28,
    guests: [
      ['regular', 'pink', 'round'], ['regular', 'blue', 'round'], ['regular', 'pink', 'square'], ['regular', 'blue', 'square'],
      ['grandma', 'pink', 'round'], ['regular', 'blue', 'square'], ['business', 'blue', 'round'], ['regular', 'pink', 'square'],
      ['kid', 'blue', 'round'], ['regular', 'pink', 'round'], ['grandma', 'blue', 'square'], ['regular', 'pink', 'round'],
      ['regular', 'pink', 'square'], ['business', 'blue', 'round'], ['regular', 'blue', 'square'], ['kid', 'pink', 'round'],
      ['regular', 'blue', 'round'], ['grandma', 'pink', 'square'], ['regular', 'pink', 'round'], ['business', 'blue', 'square'],
    ],
  }),
  level('Night shift', 540, 1000, {
    tables: 4,
    group: 4,
    gap: 27,
    guests: [
      ['business', 'pink', 'round'], ['regular', 'blue', 'round'], ['business', 'blue', 'square'], ['regular', 'pink', 'square'],
      ['business', 'blue', 'round'], ['business', 'pink', 'square'], ['grandma', 'blue', 'round'], ['regular', 'pink', 'round'],
      ['regular', 'blue', 'square'], ['business', 'pink', 'round'], ['business', 'pink', 'square'], ['business', 'blue', 'round'],
      ['kid', 'pink', 'round'], ['business', 'blue', 'square'], ['regular', 'blue', 'round'], ['business', 'pink', 'square'],
      ['business', 'pink', 'round'], ['business', 'blue', 'round'], ['regular', 'pink', 'square'], ['business', 'blue', 'square'],
    ],
  }),
  level('Birthday party', 580, 1130, {
    tables: 4,
    group: 4,
    gap: 25,
    guests: [
      ['kid', 'pink', 'round'], ['kid', 'pink', 'round'], ['kid', 'blue', 'round'], ['grandma', 'blue', 'square'],
      ['kid', 'blue', 'square'], ['kid', 'blue', 'square'], ['grandma', 'pink', 'round'], ['kid', 'pink', 'square'],
      ['regular', 'pink', 'round'], ['kid', 'pink', 'round'], ['kid', 'blue', 'round'], ['kid', 'blue', 'round'],
      ['grandma', 'pink', 'square'], ['kid', 'pink', 'square'], ['kid', 'blue', 'square'], ['regular', 'blue', 'square'],
      ['kid', 'pink', 'round'], ['kid', 'blue', 'round'], ['grandma', 'blue', 'round'], ['kid', 'pink', 'round'],
      ['business', 'blue', 'square'], ['kid', 'pink', 'square'], ['kid', 'pink', 'round'], ['regular', 'blue', 'round'],
    ],
  }),
  level('The last bus', 600, 1120, {
    tables: 4,
    group: 4,
    gap: 23,
    guests: [
      ['regular', 'pink', 'round'], ['grandma', 'blue', 'round'], ['regular', 'blue', 'square'], ['kid', 'pink', 'square'],
      ['business', 'blue', 'round'], ['regular', 'pink', 'square'], ['grandma', 'blue', 'square'], ['regular', 'pink', 'round'],
      ['kid', 'blue', 'round'], ['business', 'pink', 'round'], ['regular', 'blue', 'round'], ['grandma', 'pink', 'square'],
      ['regular', 'pink', 'square'], ['business', 'blue', 'square'], ['kid', 'pink', 'round'], ['regular', 'blue', 'round'],
      ['grandma', 'blue', 'round'], ['business', 'pink', 'square'], ['regular', 'blue', 'square'], ['kid', 'pink', 'round'],
      ['business', 'pink', 'round'], ['kid', 'blue', 'square'], ['regular', 'blue', 'round'], ['regular', 'pink', 'square'],
    ],
  }),
  level('Midnight rush', 640, 1380, {
    tables: 4,
    group: 4,
    gap: 24,
    guests: [
      ['business', 'pink', 'round'], ['kid', 'blue', 'round'], ['regular', 'pink', 'square'], ['business', 'blue', 'square'],
      ['kid', 'pink', 'round'], ['business', 'blue', 'round'], ['grandma', 'blue', 'square'], ['regular', 'pink', 'round'],
      ['business', 'pink', 'square'], ['regular', 'blue', 'round'], ['kid', 'blue', 'square'], ['business', 'pink', 'round'],
      ['regular', 'blue', 'round'], ['kid', 'pink', 'square'], ['business', 'blue', 'round'], ['grandma', 'pink', 'square'],
      ['business', 'pink', 'round'], ['business', 'blue', 'square'], ['kid', 'pink', 'round'], ['regular', 'blue', 'round'],
      ['kid', 'blue', 'square'], ['business', 'pink', 'square'], ['regular', 'pink', 'round'], ['business', 'blue', 'round'],
      ['business', 'pink', 'square'], ['kid', 'blue', 'round'], ['business', 'pink', 'round'], ['regular', 'blue', 'square'],
    ],
  }),
];
