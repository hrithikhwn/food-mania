import { beforeEach, expect, test, vi } from 'vitest';

let stored: Map<string, string>;
const KEY = 'food-mania:results';
/** Loads the module again, as a page reload would. */
const reload = () => {
  vi.resetModules();
  return import('./save');
};

beforeEach(() => {
  stored = new Map();
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => stored.get(key) ?? null,
    setItem: (key: string, value: string) => stored.set(key, value),
  });
});

test('reaching a goal opens the next level, also after a reload', async () => {
  const save = await reload();
  expect([0, 1].map(save.isUnlocked)).toEqual([true, false]);
  save.saveResult(0, { money: 200, stars: 0 });
  expect(save.isUnlocked(1)).toBe(false);
  save.saveResult(0, { money: 300, stars: 1 });
  const later = await reload();
  expect([0, 1, 2].map(later.isUnlocked)).toEqual([true, true, false]);
});

test('a worse round keeps the best result', async () => {
  const save = await reload();
  save.saveResult(1, { money: 500, stars: 2 });
  save.saveResult(1, { money: 100, stars: 0 });
  expect(save.loadResults()).toEqual([undefined, { money: 500, stars: 2 }]);
});

test.each(['not json', '{}', 'null', '[{"money":"lots","stars":9}, 7, null]'])('damaged data %s is ignored', async (text) => {
  stored.set(KEY, text);
  const save = await reload();
  expect(save.loadResults().filter(Boolean)).toEqual([]);
  save.saveResult(0, { money: 300, stars: 1 });
  expect(save.isUnlocked(1)).toBe(true);
});

test('blocked storage still remembers until the page closes', async () => {
  const blocked = () => {
    throw new Error('blocked');
  };
  vi.stubGlobal('localStorage', { getItem: blocked, setItem: blocked });
  const save = await reload();
  save.saveTutorialDone();
  save.saveResult(0, { money: 300, stars: 1 });
  expect(save.isTutorialDone()).toBe(true);
  expect(save.isUnlocked(1)).toBe(true);
});

test('an upgrade is bought once, only with enough money, and kept after a reload', async () => {
  const save = await reload();
  save.saveResult(0, { money: 299, stars: 1 });
  save.buyUpgrade('skates');
  expect(save.loadUpgrades()).toEqual([]);
  save.saveResult(0, { money: 350, stars: 1 });
  save.buyUpgrade('skates');
  save.buyUpgrade('skates');
  // A worse replay adds nothing and takes nothing away.
  save.saveResult(0, { money: 100, stars: 0 });
  const later = await reload();
  expect([later.loadUpgrades(), later.shopMoney()]).toEqual([['skates'], 50]);
});

test.each(['not json', '{}', 'null', '["rocket", 7, null]'])('damaged upgrades %s are ignored', async (text) => {
  stored.set('food-mania:upgrades', text);
  const save = await reload();
  expect(save.loadUpgrades()).toEqual([]);
  save.saveResult(0, { money: 400, stars: 1 });
  expect(save.shopMoney()).toBe(400);
});

test('a reset clears levels, money, upgrades and the tutorial, but keeps the volume', async () => {
  const save = await reload();
  save.saveTutorialDone();
  save.saveResult(0, { money: 900, stars: 2 });
  save.buyUpgrade('skates');
  save.saveVolume('rain', 2);
  save.resetProgress();
  const later = await reload();
  expect([later.isTutorialDone(), later.isUnlocked(1), later.shopMoney(), later.loadUpgrades()]).toEqual([false, false, 0, []]);
  expect(later.loadVolume('rain')).toBe(2);
});

test.each([['0', 0], ['3', 3], ['5', 5], ['6', 5], ['-1', 5], ['2.5', 5], ['loud', 5]])('a saved volume of %s loads as %i', async (text, steps) => {
  stored.set('food-mania:sounds-volume', text);
  const save = await reload();
  expect(save.loadVolume('sounds')).toBe(steps);
});
