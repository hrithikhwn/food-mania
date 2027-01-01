import { expect, test } from 'vitest';
import type { GuestType } from '../data/guests';
import { LEVELS } from '../data/levels';
import { Level, type Guest, type GuestData, type Job, type LevelData } from './level';

const table = (index: number): Job => ({ kind: 'table', table: index });

// Fixed numbers, so tuning a real level never breaks the rules tests.
const guest = (type: GuestType, colour: 'pink' | 'blue' = 'pink'): GuestData => ({ type, colour, shape: 'round', arrives: 0 });
const DATA: LevelData = {
  ...LEVELS[0],
  walkSpeed: 420,
  bakeTime: 4,
  eatTime: 4,
  cakePrice: 20,
  seatBonus: 5,
  chainBonus: 5,
  seats: ['pink', 'blue'],
  guests: [guest('regular'), guest('regular', 'blue')],
};

function run(level: Level, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) level.update(1 / 60);
}

function start(guests = DATA.guests) {
  const level = new Level({ ...DATA, guests });
  level.update(0);
  return level;
}

test('one guest goes through all seven steps, with clicks queued ahead', () => {
  const level = start([guest('regular')]);
  level.seat(level.queue[0], 0);
  level.addJob(table(0));
  level.addJob({ kind: 'bake', shape: 'round' });
  level.addJob({ kind: 'pickUp', oven: 0 });
  level.addJob({ kind: 'frost', colour: 'pink' });
  level.addJob(table(0));
  run(level, 8);
  expect(level.tables[0].phase).toBe('eating');
  run(level, 4);
  expect(level.tables[0].phase).toBe('paying');
  level.addJob(table(0));
  run(level, 1);
  expect(level.tables[0].phase).toBe('empty');
  // $20 cake, $5 matching seat and $2 for each of five hearts.
  expect(level.money).toBe(35);
  expect(level.finished).toBe(true);
});

test('a seat of the other colour pays no bonus', () => {
  const level = start();
  level.seat(level.queue[0], 1);
  level.tables[1].phase = 'paying';
  level.addJob(table(1));
  run(level, 2);
  expect(level.money).toBe(30);
});

test('a taken table refuses a second guest, who stays in the queue', () => {
  const level = start();
  const [first, second] = level.queue;
  level.seat(first, 0);
  level.seat(second, 0);
  expect(level.tables[0].guest).toBe(first);
  expect(level.queue).toEqual([second]);
});

test('a wrong cake is refused and the bin takes it before a wanted one', () => {
  const level = start();
  level.seat(level.queue[0], 0);
  level.tables[0].phase = 'waiting';
  level.carrying = [{ shape: 'round' }, { shape: 'round', frosting: 'blue' }];
  level.addJob(table(0));
  level.addJob({ kind: 'bin' });
  run(level, 3);
  expect(level.tables[0].phase).toBe('waiting');
  expect(level.carrying).toEqual([{ shape: 'round' }]);
  expect(level.money).toBe(0);
});

test('a full oven keeps its cake, and full hands leave it there', () => {
  const level = start();
  level.addJob({ kind: 'bake', shape: 'round' });
  level.addJob({ kind: 'bake', shape: 'square' });
  run(level, 6);
  expect(level.ovens[0]?.shape).toBe('round');
  level.carrying = [{ shape: 'square' }, { shape: 'square' }];
  level.addJob({ kind: 'pickUp', oven: 0 });
  run(level, 1);
  expect(level.ovens[0]?.shape).toBe('round');
  expect(level.carrying).toHaveLength(2);
});

test('a cancelled click is never carried out', () => {
  const level = start();
  const bake: Job = { kind: 'bake', shape: 'round' };
  level.addJob(bake);
  level.cancelJob(bake);
  run(level, 2);
  expect(level.ovens[0]).toBeNull();
});

test.each([
  [99, 0],
  [100, 1],
  [199, 1],
  [200, 2],
])('$%i earns %i stars when the goals are $100 and $200', (money, stars) => {
  const level = new Level({ ...DATA, goal: 100, expertGoal: 200 });
  level.money = money;
  expect(level.stars).toBe(stars);
});

test('impatient guests leave first, from the queue and from a table', () => {
  const level = start([guest('business'), guest('kid'), guest('regular'), guest('grandma')]);
  level.seat(level.queue[0], 0);
  run(level, 41);
  expect(level.tables[0]).toMatchObject({ phase: 'empty', guest: undefined });
  expect(level.queue.map(({ type }) => type)).toEqual(['regular', 'grandma']);
  expect(level.lost).toBe(2);
  run(level, 60);
  expect(level.lost).toBe(4);
  expect(level.finished).toBe(true);
  expect(level.money).toBe(0);
});

test('hearts come back with service, hold while eating and decide the tip', () => {
  const level = start([guest('business')]);
  const [customer] = level.queue;
  level.seat(customer, 0);
  customer.hearts = 2;
  level.addJob(table(0));
  run(level, 1);
  expect(customer.hearts).toBeGreaterThan(2.8);
  level.tables[0].phase = 'eating';
  level.tables[0].eatLeft = 4;
  const before = customer.hearts;
  run(level, 3);
  expect(customer.hearts).toBe(before);
  level.tables[0].phase = 'paying';
  level.addJob(table(0));
  run(level, 0.1);
  expect(level.money).toBe(20 + 5 + 3 * 4);
});

test('repeating a step grows the chain; a different step restarts it', () => {
  const level = start();
  const [first, second] = level.queue;
  level.seat(first, 0);
  level.addJob(table(0));
  run(level, 1);
  expect(level.chain).toBe(1);
  // Seating and the bin leave a chain alone.
  level.seat(second, 1);
  level.addJob({ kind: 'bin' });
  level.addJob(table(1));
  run(level, 3);
  expect(level.chain).toBe(2);
  expect(level.money).toBe(5);
  level.addJob({ kind: 'bake', shape: 'round' });
  run(level, 2);
  expect(level.chain).toBe(1);
  expect(level.money).toBe(5);
});

test('two ovens bake at once, and each gives its own cake', () => {
  const level = new Level({ ...DATA, ovens: 2 });
  for (const shape of ['round', 'square', 'round'] as const) level.addJob({ kind: 'bake', shape });
  run(level, 1);
  expect(level.notice).toBe('The oven is full');
  run(level, 5);
  // Both are ready. The second oven holds the square cake.
  level.addJob({ kind: 'pickUp', oven: 1 });
  level.addJob({ kind: 'pickUp', oven: 1 });
  run(level, 0.1);
  expect(level.carrying).toEqual([{ shape: 'square' }]);
  expect(level.ovens.map((cake) => cake?.shape)).toEqual(['round', undefined]);
  expect(level.notice).toBe('The oven is empty');
});

test('a cupcake cheers up the least patient kid, once each, pays for it and leaves the chain alone', () => {
  const level = new Level({ ...DATA, cupcakePrice: 10, guests: [guest('business'), guest('kid'), guest('kid', 'blue')] });
  level.update(0);
  const [business, kid, other] = level.queue;
  [business.hearts, kid.hearts, other.hearts] = [1.5, 3, 1.5];
  level.chain = 2;
  for (let i = 0; i < 3; i++) level.addJob({ kind: 'cupcake' });
  run(level, 1);
  expect(business.hearts).toBeLessThan(1.5);
  expect(other.hearts).toBeGreaterThan(4);
  expect(kid.hearts).toBeGreaterThan(4);
  expect(level.notice).toBe('No kid needs a cupcake');
  expect(level.money).toBe(20);
  expect(level.chain).toBe(2);
});

test('the display case keeps a spare cake and gives it back', () => {
  const level = new Level({ ...DATA, caseStock: ['round', 'square'] });
  expect(level.displayCase).toEqual([{ shape: 'round' }, { shape: 'square' }]);
  level.displayCase = [null, null];
  const click = (slot: number) => {
    level.addJob({ kind: 'case', slot });
    run(level, 1);
  };
  const [spare, plain] = [{ shape: 'square', frosting: 'blue' } as const, { shape: 'round' } as const];
  level.carrying = [{ ...spare }];
  click(1);
  expect([level.carrying, level.displayCase]).toEqual([[], [null, spare]]);
  level.carrying = [{ ...plain }, { ...plain }];
  click(1);
  expect(level.notice).toBe('Your hands are full');
  expect(level.displayCase[1]).toEqual(spare);
  level.carrying.pop();
  click(1);
  expect([level.carrying, level.displayCase]).toEqual([[plain, spare], [null, null]]);
  level.carrying = [];
  click(0);
  expect(level.notice).toBe('You have no cake to put there');
});

test('moving a cake in and out of the display case earns nothing', () => {
  const level = new Level({ ...DATA, caseStock: ['round', 'square'] });
  for (let i = 0; i < 20; i++) {
    level.addJob({ kind: 'case', slot: i % 2 });
    run(level, 1);
  }
  expect(level.money).toBe(0);
});

test('a double-tap on the display case counts once, a later tap counts again', () => {
  const level = new Level({ ...DATA, caseStock: ['round'] });
  level.player = { ...DATA.spots.bin };
  const tap = (wait: number) => {
    level.addJob({ kind: 'case', slot: 0 });
    run(level, wait);
  };
  run(level, 1);
  tap(0.15);
  tap(1);
  expect(level.carrying).toEqual([{ shape: 'round' }]);
  tap(1);
  expect(level.displayCase).toEqual([{ shape: 'round' }]);
});

test('the chosen cake is frosted first, then the other one', () => {
  const level = new Level(DATA);
  level.carrying = [{ shape: 'round' }, { shape: 'square' }];
  level.frostFirst(1);
  level.frostFirst(5);
  for (const colour of ['pink', 'blue'] as const) level.addJob({ kind: 'frost', colour });
  run(level, 5);
  expect(level.carrying).toEqual([
    { shape: 'round', frosting: 'blue' },
    { shape: 'square', frosting: 'pink' },
  ]);
  // A frosted cake can't be chosen, and the choice is used up.
  level.carrying = [{ shape: 'round', frosting: 'pink' }, { shape: 'square' }, { shape: 'round' }];
  level.frostFirst(0);
  expect(level.toFrost).toEqual([{ shape: 'square' }, { shape: 'round' }]);
});

test('reports everything the player should hear, once each and in order', () => {
  const level = start();
  level.seat(level.queue[0], 0);
  level.seat(level.queue[0], 1);
  level.addJob(table(0));
  level.addJob(table(1));
  level.addJob({ kind: 'bake', shape: 'round' });
  level.addJob({ kind: 'pickUp', oven: 0 });
  level.addJob({ kind: 'bin' });
  level.addJob({ kind: 'bin' });
  run(level, 12);
  expect(level.happened).toEqual([
    'arrive', 'arrive', 'seat', 'seat', 'order', 'order', 'chain', 'bake', 'ready', 'pickUp', 'bin', 'refuse',
  ]);
});

test('a guest who gives up is heard leaving', () => {
  const level = start([guest('kid')]);
  run(level, 60);
  expect(level.happened).toEqual(['arrive', 'leave']);
});
