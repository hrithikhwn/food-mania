const TUTORIAL_KEY = 'food-mania:tutorial-done';

// Browsers can block storage. The game must still run, just without remembering.
export function isTutorialDone() {
  try {
    return localStorage.getItem(TUTORIAL_KEY) === 'yes';
  } catch {
    return false;
  }
}

export function saveTutorialDone() {
  try {
    localStorage.setItem(TUTORIAL_KEY, 'yes');
  } catch {
    // The tutorial will simply show again next time.
  }
}
