import type { Scene } from 'phaser';
import { play } from './sound';

export const INK = 0x2a1626;
/** A phone held sideways shows the game at about half size, so no text goes below 22px. */
export const TEXT = { fontFamily: 'Verdana, sans-serif', fontSize: '26px', color: '#2a1626' };
export const LIGHT_TEXT = { ...TEXT, color: '#fff1e0' };
/** The cream of every slip, card and label. */
export const PAPER = 0xfff8e3;
const BUTTON = 0xb4432c;

export function addCard(scene: Scene, x: number, y: number, width: number, height: number, fill = PAPER) {
  return scene.add.rectangle(x, y, width, height, fill).setStrokeStyle(3, INK).setRounded(12);
}

export function addButton(scene: Scene, x: number, y: number, label: string, onClick: () => void, depth = 0, big = false) {
  const text = scene.make.text({ x, y, text: label, style: { ...LIGHT_TEXT, fontSize: big ? '38px' : '26px', fontStyle: 'bold' } }, false).setOrigin(0.5).setDepth(depth);
  addCard(scene, x, y, text.width + (big ? 84 : 44), big ? 84 : 62, BUTTON).setDepth(depth).setInteractive({ useHandCursor: true }).on('pointerdown', () => {
    play(scene, 'tap');
    onClick();
  });
  scene.add.existing(text);
}

/** A phone held upright, where the game would be too small to play. */
export const upright = window.matchMedia('(orientation: portrait) and (pointer: coarse) and (max-width: 600px)');

/** Call when a new screen appears, so the second half of a double-click can't press something on it. */
export function ignoreClicksBriefly(scene: Scene) {
  scene.input.enabled = false;
  scene.time.delayedCall(300, () => (scene.input.enabled = true));
}
