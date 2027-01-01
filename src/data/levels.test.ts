import { expect, test } from 'vitest';
import { Level, MAX_CARRY, type Job, type LevelData } from '../sim/level';
import { LEVELS } from './levels';

/** guests: how many they look after at once. pause: seconds they think before each decision. */
type Player = { guests: number; pause: number; matchesSeats: boolean };
const ONE_BY_ONE: Player = { guests: 1, pause: 1, matchesSeats: false };
const STEADY: Player = { guests: 2, pause: 2, matchesSeats: false };
const SKILLED: Player = { guests: 4, pause: 0.75, matchesSeats: true };

function play(data: LevelData, { guests, pause, matchesSeats }: Player) {
  const level = new Level(data);
  const click = (table: number) => level.addJob({ kind: 'table', table });
  while (!level.finished && level.time < 900) {
    for (let t = 0; t < pause; t += 1 / 60) level.update(1 / 60);
    for (const [index, { phase, seat }] of level.tables.entries()) {
      if (phase !== 'empty' || level.tables.filter((t) => t.guest).length >= guests) continue;
      const byHearts = [...level.queue].sort((a, b) => a.hearts - b.hearts);
      const next = (matchesSeats && byHearts.find((g) => g.colour === seat)) || byHearts[0];
      if (next) level.seat(next, index);
    }
    if (level.jobs.length) continue;
    const inPhase = (phase: string) => level.tables.flatMap((t, i) => (t.phase === phase ? [i] : []));
    // The least patient guests come first, as many as two hands can serve.
    const waiting = inPhase('waiting')
      .sort((a, b) => level.tables[a].guest!.hearts - level.tables[b].guest!.hearts)
      .slice(0, MAX_CARRY);
    const ordering = inPhase('ordering');
    const paying = inPhase('paying');
    if (level.carrying.length) {
      for (const cake of level.carrying) {
        click(
          level.tables.findIndex(
            (t, i) =>
              t.phase === 'waiting' &&
              t.guest!.shape === cake.shape &&
              t.guest!.colour === cake.frosting &&
              !level.jobs.some((job) => job.kind === 'table' && job.table === i),
          ),
        );
      }
      // Nobody is left for this cake: their guest gave up.
      if (level.jobs.some((job) => job.kind === 'table' && job.table < 0)) level.jobs = [{ kind: 'bin' }];
    } else if (ordering.length) ordering.forEach(click);
    else if (paying.length > 1 || (paying.length && !inPhase('eating').length)) paying.forEach(click);
    else if (waiting.length) {
      const orders = waiting.map((i) => level.tables[i].guest!);
      const jobs: Job[] = [
        ...orders.flatMap(({ shape }): Job[] => [{ kind: 'bake', shape }, { kind: 'pickUp' }]),
        ...orders.map(({ colour }): Job => ({ kind: 'frost', colour })),
      ];
      jobs.forEach((job) => level.addJob(job));
    }
  }
  return level;
}

test.each(LEVELS)('the goals of $name are fair', (data) => {
  expect(play(data, STEADY).money).toBeGreaterThanOrEqual(data.goal * 1.1);
  expect(play(data, SKILLED).money).toBeGreaterThanOrEqual(data.expertGoal * 1.05);
  // Serving one guest at a time is enough to learn on, but not for long.
  const wins = play(data, ONE_BY_ONE).money >= data.goal;
  expect(wins).toBe(LEVELS.indexOf(data) < 2);
});
