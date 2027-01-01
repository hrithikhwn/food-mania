import { expect, test } from 'vitest';
import { LEVEL_1 } from '../data/level1';
import { Level, type Job } from './level';

const table = (index: number): Job => ({ kind: 'table', table: index });

function run(level: Level, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) level.update(1 / 60);
}

function start() {
  const level = new Level(LEVEL_1);
  level.update(0);
  return level;
}

test('one guest goes through all seven steps, with clicks queued ahead', () => {
  const level = start();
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
  expect(level.money).toBe(25);
  expect(level.served).toBe(1);
});

test('a seat of the other colour pays no bonus', () => {
  const level = start();
  level.seat(level.queue[0], 1);
  Object.assign(level.tables[1], { phase: 'paying' });
  level.addJob(table(1));
  run(level, 2);
  expect(level.money).toBe(20);
});

test('a taken table refuses a second guest, who stays in the queue', () => {
  const level = start();
  run(level, 6);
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

test('level 1 can be finished', () => {
  const level = start();
  for (let i = 0; i < 300 && !level.finished; i++) {
    run(level, 1);
    const free = level.tables.findIndex((t) => t.phase === 'empty');
    if (free >= 0 && level.queue.length) level.seat(level.queue[0], free);
    if (level.jobs.length) continue;
    level.tables.forEach(({ phase, guest }, index) => {
      if (phase === 'ordering' || phase === 'paying') level.addJob(table(index));
      if (phase === 'waiting' && guest && !level.jobs.length) {
        level.addJob({ kind: 'bake', shape: guest.shape });
        level.addJob({ kind: 'pickUp' });
        level.addJob({ kind: 'frost', colour: guest.colour });
        level.addJob(table(index));
      }
    });
  }
  expect(level.finished).toBe(true);
  expect(level.queue).toEqual([]);
});
