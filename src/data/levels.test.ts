import { expect, test } from 'vitest';
import { Level, MAX_CARRY, type Job, type LevelData } from '../sim/level';
import { LEVELS } from './levels';
import { UPGRADE_IDS, withUpgrades, type UpgradeId } from './upgrades';

/** guests: how many they look after at once. pause: seconds they think before each decision. */
type Player = { guests: number; pause: number };
const ONE_BY_ONE: Player = { guests: 1, pause: 1 };
const STEADY: Player = { guests: 2, pause: 2 };

function play(data: LevelData, { guests, pause }: Player) {
  const level = new Level(data);
  const click = (table: number) => level.addJob({ kind: 'table', table });
  while (!level.finished && level.time < 900) {
    for (let t = 0; t < pause; t += 1 / 60) level.update(1 / 60);
    for (const [index, { phase }] of level.tables.entries()) {
      if (phase !== 'empty' || level.tables.filter((t) => t.guest).length >= guests) continue;
      const [next] = [...level.queue].sort((a, b) => a.hearts - b.hearts);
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
      const fromCase: Job[] = [];
      const toBake = orders.filter(({ shape }) => {
        const slot = level.displayCase.findIndex((cake, i) => cake?.shape === shape && !fromCase.some((job) => job.kind === 'case' && job.slot === i));
        if (slot >= 0) fromCase.push({ kind: 'case', slot });
        return slot < 0;
      });
      const jobs: Job[] = [
        ...(data.ovens > 1
          ? [...toBake.map(({ shape }): Job => ({ kind: 'bake', shape })), ...toBake.map((_, oven): Job => ({ kind: 'pickUp', oven }))]
          : toBake.flatMap(({ shape }): Job[] => [{ kind: 'bake', shape }, { kind: 'pickUp', oven: 0 }])),
        ...fromCase,
        // Frosting goes on the cakes in the order they were picked up.
        ...[...toBake, ...orders.filter((guest) => !toBake.includes(guest))].map(({ colour }): Job => ({ kind: 'frost', colour })),
      ];
      // Cupcakes are handed out while the first cake bakes.
      const kids = [...level.queue, ...waiting.map((i) => level.tables[i].guest!)].filter((g) => g.type === 'kid' && !g.treated);
      if (data.cupcakePrice && kids.length) jobs.splice(data.ovens > 1 ? toBake.length : Math.min(1, toBake.length), 0, { kind: 'cupcake' });
      // Past the limit on waiting clicks, a real player adds the last one a moment later.
      level.jobs.push(...jobs);
    }
  }
  return level;
}

test.each(LEVELS)('the goals of $name are fair', (data) => {
  expect(play(data, STEADY).money).toBeGreaterThanOrEqual(data.goal * 1.1);
  // Serving one guest at a time is enough to learn on, but not for long.
  const wins = play(data, ONE_BY_ONE).money >= data.goal;
  expect(wins).toBe(LEVELS.indexOf(data) < 2);
});

test.each(LEVELS)('the expert goal of $name takes upgrades and good play', (data) => {
  const upgraded = withUpgrades(data, UPGRADE_IDS);
  expect(play(upgraded, STEADY).money).toBeGreaterThanOrEqual(data.expertGoal * 1.05);
  expect(play(data, STEADY).money).toBeLessThan(data.expertGoal);
  expect(play(upgraded, ONE_BY_ONE).money).toBeLessThan(data.expertGoal);
});

const total = (player: Player, owned: UpgradeId[]) =>
  LEVELS.reduce((sum, data) => sum + play(withUpgrades(data, owned), player).money, 0);

test.each(UPGRADE_IDS)('%s is worth buying', (id) => {
  expect(total(STEADY, [id])).toBeGreaterThan(total(STEADY, []));
});
