import { expect, test } from 'vitest';
import { Level } from './level';
import { LESSONS, type Lesson } from './tutorial';

function run(level: Level, seconds: number) {
  for (let t = 0; t < seconds; t += 1 / 60) level.update(1 / 60);
}

function start({ data }: Lesson) {
  const level = new Level(data);
  level.update(0);
  return level;
}

/** Does only what the hints outline. */
function followHints(level: Level, { hint }: Lesson) {
  for (let i = 0; i < 100 && !level.finished; i++) {
    const [target] = hint(level).targets;
    if (target && !level.jobs.length) level.addJob(target);
    run(level, 0.5);
  }
}

test('following the first lesson serves the guest', () => {
  const lesson = LESSONS[0];
  const level = start(lesson);
  expect(lesson.hint(level).targets).toEqual([{ kind: 'table', table: 0 }]);
  level.seat(level.queue[0], 0);
  followHints(level, lesson);
  expect(level.served).toBe(1);
});

test.each([
  ['wrong shape', { shape: 'square' as const }],
  ['wrong frosting', { shape: 'round' as const, frosting: 'blue' as const }],
])('the first lesson recovers from a cake with the %s', (_name, cake) => {
  const lesson = LESSONS[0];
  const level = start(lesson);
  level.seat(level.queue[0], 1);
  level.tables[1].phase = 'waiting';
  level.carrying = [cake];
  expect(lesson.hint(level).targets).toEqual([{ kind: 'bin' }]);
  followHints(level, lesson);
  expect(level.served).toBe(1);
});

test('the second lesson teaches a chain on both orders', () => {
  const lesson = LESSONS[1];
  const level = start(lesson);
  level.seat(level.queue[0], 0);
  expect(lesson.hint(level).targets).toEqual([{ kind: 'table', table: 1 }]);
  level.seat(level.queue[0], 1);
  lesson.hint(level).targets.forEach((target) => level.addJob(target));
  run(level, 3);
  expect(level.chain).toBe(2);
});

test('nobody leaves during a lesson, however long it takes', () => {
  for (const lesson of LESSONS) {
    const level = start(lesson);
    run(level, 300);
    expect(level.lost).toBe(0);
    expect(level.queue[0].hearts).toBe(1);
  }
});
