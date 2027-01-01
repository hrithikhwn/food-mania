import type { Scene } from 'phaser';

export const INK = 0x2a1626;
export const TEXT = { fontFamily: 'Verdana, sans-serif', fontSize: '20px', color: '#2a1626' };
export const LIGHT_TEXT = { ...TEXT, color: '#fff1e0' };
/** A filled text button. */
export const BUTTON = { ...LIGHT_TEXT, backgroundColor: '#7a2e3a', padding: { x: 32, y: 18 } };

/** Call when a new screen appears, so the second half of a double-click can't press something on it. */
export function ignoreClicksBriefly(scene: Scene) {
  scene.input.enabled = false;
  scene.time.delayedCall(300, () => (scene.input.enabled = true));
}
