import type { GameObjects, Scene } from 'phaser';
import type { Shape } from '../sim/level';
import type { Effects } from './scenery';
import { INK, TEXT } from './style';

type Baking = { shape: Shape; bakeLeft: number };
/** From the top of the picture to the rack. */
const RACK = { tall: 114, short: 62 };
/** Seconds the door stays down when a cake goes in or comes out. */
const OPEN = 0.4;

/** An oven you can watch: the door folds down, and the cake rises behind the glass. */
export class OvenView {
  private top: number;
  private fire: GameObjects.Image;
  private cake: GameObjects.Image;
  private door: GameObjects.Image;
  private back: GameObjects.Rectangle;
  private bar: GameObjects.Rectangle;
  private ready: GameObjects.Text;
  private baking: Baking | null = null;
  private wasReady = false;
  private openFor = 0;
  /** From 0 for shut to 1 for all the way down. */
  private opened = 0;
  private nextSteam = 0;

  constructor(
    scene: Scene,
    private x: number,
    y: number,
    size: 'tall' | 'short',
    private effects: Effects,
  ) {
    const body = scene.add.image(x, y, 'art', `oven-${size}`);
    this.top = y - body.height / 2;
    this.fire = scene.add.image(x, y, 'art', `oven-${size}-lit`);
    // It stands on the rack and grows up from there.
    this.cake = scene.add.image(x, this.top + RACK[size], 'art', 'cake-round-plain').setOrigin(0.5, 0.9);
    this.door = scene.add.image(x, 0, 'art', `oven-${size}-door`).setOrigin(0.5, 1);
    this.door.y = this.top + this.door.height;
    const barY = y + body.height / 2 - (size === 'tall' ? 29 : 14);
    this.back = scene.add.rectangle(x, barY, 92, 14, 0xffffff).setStrokeStyle(2.5, INK);
    this.bar = scene.add.rectangle(x - 46, barY, 92, 14, 0x7fb069).setOrigin(0, 0.5);
    this.ready = scene.add
      .text(x, barY, 'Ready!', { ...TEXT, fontSize: '22px', fontStyle: 'bold', backgroundColor: '#a9d18e', padding: { x: 7, y: 1 } })
      .setOrigin(0.5);
  }

  show(baking: Baking | null, bakeTime: number, dt: number) {
    const { puffs } = this.effects;
    const t = this.door.scene.time.now;
    if (baking !== this.baking) {
      this.openFor = OPEN;
      // Taking a cake out lets the steam out with it.
      if (this.baking) puffs.emitParticleAt(this.x, this.door.y - 40, 7);
    }
    this.baking = baking;
    this.openFor -= dt;
    this.opened += ((this.openFor > 0 ? 1 : 0) - this.opened) * Math.min(1, 14 * dt);
    // Past the middle the door is seen from its inside, hanging below its hinges.
    this.door.scaleY = 1 - 1.28 * this.opened;

    const done = baking ? 1 - baking.bakeLeft / bakeTime : 0;
    const isReady = baking?.bakeLeft === 0;
    // A finished cake lights the oven, steams and pulses until someone picks it up.
    this.fire.setAlpha(isReady ? 0.92 + 0.08 * Math.sin(t / 130) : baking ? 0.2 + 0.4 * done + 0.05 * Math.sin(t / 90) : 0);
    if (isReady && !this.wasReady) puffs.emitParticleAt(this.x, this.top + 8, 5);
    if (isReady && t > this.nextSteam) {
      puffs.emitParticleAt(this.x + (Math.random() - 0.5) * 70, this.top + 6, 1);
      this.nextSteam = t + 260;
    }
    this.wasReady = isReady;

    const pulse = isReady ? 1 + 0.1 * Math.sin(t / 130) : 1;
    this.cake.setVisible(!!baking);
    for (const part of [this.back, this.bar]) part.setVisible(!!baking && !isReady);
    this.ready.setVisible(isReady).setScale(pulse);
    if (!baking) return;
    const risen = Math.min(1, done / 0.8);
    this.cake.setFrame(`cake-${baking.shape}-plain`).setScale((0.9 + 0.1 * risen) * pulse, (0.38 + 0.62 * risen + (isReady ? 0 : 0.02 * Math.sin(t / 110))) * pulse);
    this.bar.scaleX = done;
  }
}
