import { LEVELS } from '../data/levels';
import type { Job, Level, LevelData } from './level';

/** What to do next, and the things on screen to outline. */
export type Hint = { text: string; targets: Job[] };
export type Lesson = { data: LevelData; hint: (level: Level) => Hint; doneTitle: string; doneLines: string[] };

const table = (index: number): Job => ({ kind: 'table', table: index });
const BIN_HINT: Hint = { text: 'Nobody ordered that cake. Click the bin to throw it away.', targets: [{ kind: 'bin' }] };
const practice = { ...LEVELS[0], goal: 0, expertGoal: 0, minHearts: 1 };

/** Reads the level as it is now, so the hint stays right after a mistake. */
function oneGuestHint(level: Level): Hint {
  const [waiting] = level.queue;
  if (waiting) {
    return {
      text: `Drag the guest to the ${waiting.colour} chair. Matching pays $${level.data.seatBonus} extra.`,
      targets: [table(level.data.seats.indexOf(waiting.colour))],
    };
  }
  const index = level.tables.findIndex(({ guest }) => guest);
  if (index < 0) return { text: '', targets: [] };
  const { phase, guest } = level.tables[index];
  const { shape, colour } = guest!;
  switch (phase) {
    case 'ordering':
      return { text: 'Click the table to take the order.', targets: [table(index)] };
    case 'eating':
      return {
        text: 'Hearts show patience. More hearts left means a bigger tip.',
        targets: [],
      };
    case 'paying':
      return { text: 'Click the table to collect the money and clear it.', targets: [table(index)] };
  }
  if (level.carrying.some((cake) => !level.isWanted(cake))) return BIN_HINT;
  const [cake] = level.carrying;
  if (cake?.frosting) return { text: 'Click the table to serve the cake.', targets: [table(index)] };
  if (cake) {
    return {
      text: `A ${colour} outfit always means ${colour} frosting. Click ${colour === 'pink' ? 'Pink' : 'Blue'}.`,
      targets: [{ kind: 'frost', colour }],
    };
  }
  if (level.ovens[0]) {
    return {
      text: 'Click the oven door. You will wait there until the cake is ready.',
      targets: [{ kind: 'pickUp', oven: 0 }],
    };
  }
  return {
    text: `They want a ${shape} cake. Click ${shape === 'round' ? 'Round' : 'Square'} on the oven.`,
    targets: [{ kind: 'bake', shape }],
  };
}

function twoGuestHint(level: Level): Hint {
  const tablesIn = (...phases: string[]) =>
    level.tables.flatMap(({ phase }, index) => (phases.includes(phase) ? [table(index)] : []));
  if (level.queue.length) {
    return { text: 'Two guests now. Seat each in the chair of their colour.', targets: tablesIn('empty') };
  }
  const ordering = tablesIn('ordering');
  if (ordering.length) {
    return {
      text: 'Take both orders in a row. A chain of the same job pays extra.',
      targets: ordering,
    };
  }
  if (level.carrying.some((cake) => !level.isWanted(cake))) return BIN_HINT;
  if (level.toFrost.length > 1) {
    return { text: 'The yellow box below is frosted first. Click the other cake to change that.', targets: [] };
  }
  if (tablesIn('waiting').length) {
    return {
      text: 'You can carry two cakes and click ahead. Bake, frost and serve both.',
      targets: [],
    };
  }
  if (tablesIn('eating').length) {
    return { text: 'Wait until both finish, then collect from both for a chain.', targets: [] };
  }
  return { text: 'Now collect from both tables in a row.', targets: tablesIn('paying') };
}

export const LESSONS: Lesson[] = [
  {
    // Eating takes longer here, to leave time to read about hearts.
    data: { ...practice, eatTime: 8, guests: [{ type: 'regular', colour: 'pink', shape: 'round', arrives: 0 }] },
    hint: oneGuestHint,
    doneTitle: 'First guest served',
    doneLines: ['That is the whole job.', 'Next, try two guests at once.'],
  },
  {
    data: {
      ...practice,
      guests: [
        { type: 'regular', colour: 'pink', shape: 'round', arrives: 0 },
        { type: 'regular', colour: 'blue', shape: 'square', arrives: 0 },
      ],
    },
    hint: twoGuestHint,
    doneTitle: 'You are ready',
    doneLines: [
      'In a real level, guests leave at zero hearts.',
      'Business people and kids lose patience fastest.',
      `Make $${LEVELS[0].goal} to win level 1.`,
    ],
  },
];
