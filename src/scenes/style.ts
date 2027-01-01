import type { Scene } from 'phaser';

export const INK = 0x2a1626;
/** A phone held sideways shows the game at about half size, so no text goes below 22px. */
export const TEXT = { fontFamily: 'Verdana, sans-serif', fontSize: '26px', color: '#2a1626' };
export const LIGHT_TEXT = { ...TEXT, color: '#fff1e0' };
/** A filled text button. */
export const BUTTON = { ...LIGHT_TEXT, backgroundColor: '#7a2e3a', padding: { x: 24, y: 18 } };

/** A phone held upright, where the game would be too small to play. */
export const upright = window.matchMedia('(orientation: portrait) and (pointer: coarse) and (max-width: 600px)');

/** Call when a new screen appears, so the second half of a double-click can't press something on it. */
export function ignoreClicksBriefly(scene: Scene) {
  scene.input.enabled = false;
  scene.time.delayedCall(300, () => (scene.input.enabled = true));
}
