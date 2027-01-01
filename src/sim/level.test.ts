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
  level.addJob({ kind: 'pickUp' });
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
  expect(level.oven?.shape).toBe('round');
  level.carrying = [{ shape: 'square' }, { shape: 'square' }];
  level.addJob({ kind: 'pickUp' });
  run(level, 1);
  expect(level.oven?.shape).toBe('round');
  expect(level.carrying).toHaveLength(2);
});

test('a cancelled click is never carried out', () => {
  const level = start();
  const bake: Job = { kind: 'bake', shape: 'round' };
  level.addJob(bake);
  level.cancelJob(bake);
  run(level, 2);
  expect(level.oven).toBeNull();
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
