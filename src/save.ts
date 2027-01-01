import { UPGRADE_IDS, UPGRADES, type UpgradeId } from './data/upgrades';

const TUTORIAL_KEY = 'food-mania:tutorial-done';
const RESULTS_KEY = 'food-mania:results';
const UPGRADES_KEY = 'food-mania:upgrades';
const MUTED_KEY = 'food-mania:muted';
const VOLUME_KEYS = { sounds: 'food-mania:sounds-volume', rain: 'food-mania:rain-volume' };
export type Volume = keyof typeof VOLUME_KEYS;
export const MAX_VOLUME = 5;

/** stars: 0 for a missed goal, 1 for the goal, 2 for the expert goal. */
export type Result = { money: number; stars: number };

// Browsers can block storage. Progress then lasts until the page closes.
const memory = new Map<string, string>();

function read(key: string) {
  try {
    return localStorage.getItem(key) ?? memory.get(key);
  } catch {
    return memory.get(key);
  }
}

function write(key: string, value: string) {
  memory.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // Kept in memory above.
  }
}

export const isTutorialDone = () => read(TUTORIAL_KEY) === 'yes';
export const saveTutorialDone = () => write(TUTORIAL_KEY, 'yes');

export const isMuted = () => read(MUTED_KEY) === 'yes';
export const saveMuted = (muted: boolean) => write(MUTED_KEY, muted ? 'yes' : 'no');

/** Whole steps, from 0 for silent to MAX_VOLUME. */
export function loadVolume(volume: Volume) {
  const saved = Number(read(VOLUME_KEYS[volume]) ?? MAX_VOLUME);
  return Number.isInteger(saved) && saved >= 0 && saved <= MAX_VOLUME ? saved : MAX_VOLUME;
}
export const saveVolume = (volume: Volume, steps: number) => write(VOLUME_KEYS[volume], `${steps}`);

/** Back to a new player. Sound settings stay. */
export function resetProgress() {
  write(RESULTS_KEY, '[]');
  write(UPGRADES_KEY, '[]');
  write(TUTORIAL_KEY, 'no');
}

/** The best result for each level, by its position in the list. Levels never finished are missing. */
export function loadResults(): (Result | undefined)[] {
  try {
    const saved: unknown = JSON.parse(read(RESULTS_KEY) ?? '[]');
    if (!Array.isArray(saved)) return [];
    return saved.map((r) => (Number.isFinite(r?.money) && [0, 1, 2].includes(r.stars) ? r : undefined));
  } catch {
    // Damaged data: start again rather than break the game.
    return [];
  }
}

/** Keeps the best money and the best stars, so a worse round never loses progress. */
export function saveResult(level: number, { money, stars }: Result) {
  const results = loadResults();
  const best = results[level];
  results[level] = { money: Math.max(money, best?.money ?? 0), stars: Math.max(stars, best?.stars ?? 0) };
  write(RESULTS_KEY, JSON.stringify(results));
}

/** A level opens once the goal of the one before it has been reached. */
export const isUnlocked = (level: number) => level === 0 || (loadResults()[level - 1]?.stars ?? 0) > 0;

export function loadUpgrades(): UpgradeId[] {
  try {
    const saved: unknown = JSON.parse(read(UPGRADES_KEY) ?? '[]');
    return Array.isArray(saved) ? UPGRADE_IDS.filter((id) => saved.includes(id)) : [];
  } catch {
    return [];
  }
}

/** The best money of every level added up, minus what was spent. Replaying a level only adds what it improves. */
export function shopMoney() {
  const earned = loadResults().reduce((sum, result) => sum + (result?.money ?? 0), 0);
  const spent = loadUpgrades().reduce((sum, id) => sum + UPGRADES[id].price, 0);
  return Math.max(0, earned - spent);
}

export function buyUpgrade(id: UpgradeId) {
  const owned = loadUpgrades();
  if (owned.includes(id) || shopMoney() < UPGRADES[id].price) return;
  write(UPGRADES_KEY, JSON.stringify([...owned, id]));
}
