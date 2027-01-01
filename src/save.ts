const TUTORIAL_KEY = 'food-mania:tutorial-done';
const RESULTS_KEY = 'food-mania:results';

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
