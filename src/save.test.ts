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
