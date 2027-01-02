import { type GameObjects, Math as PhaserMath, type Scene, type Types } from 'phaser';
import frames from '../art/diner.json';

const ART = new URL('../art/diner.webp', import.meta.url).href;

export function loadArt(scene: Scene) {
  if (!scene.textures.exists('art')) scene.load.atlas('art', ART, frames);
}

/** Where the owner's pictures go, from the spot between the skates and the waist, and the cakes on the tray. */
export const OWNER = { x: -129, y: -142 };
export const TRAY_CAKES = [{ x: -97, y: -64 }, { x: -50, y: -64 }];

/** Two layers of falling rain. They move by themselves, and go when the scene does. */
export function addRain(scene: Scene, x: number, y: number, width: number, height: number, strength = 1) {
  if (!scene.textures.exists('rain')) makeRain(scene);
  for (const near of [0, 1]) {
    const layer = scene.add.tileSprite(x, y, width, height, 'rain').setOrigin(0).setAlpha((near ? 0.9 : 0.45) * strength);
    // Whole pictures in both directions, so the loop has no jump.
    const fall = { tilePositionY: { from: 1024, to: 0 }, tilePositionX: { from: 0, to: 256 } };
    scene.tweens.add({ targets: layer, ...fall, duration: near ? 1720 : 2920, repeat: -1 });
  }
}

/** Steam and dust, hearts, and crumbs. Each comes in bursts, in front of everyone. */
export type Effects = ReturnType<typeof addEffects>;
export function addEffects(scene: Scene) {
  const burst = (frame: string, config: Types.GameObjects.Particles.ParticleEmitterConfig) =>
    scene.add.particles(0, 0, 'art', { frame, emitting: false, ...config }).setDepth(6);
  return {
    puffs: burst('puff', { x: { min: -22, max: 22 }, y: { min: -8, max: 8 }, lifespan: { min: 600, max: 1000 }, speedX: { min: -28, max: 28 }, speedY: { min: -70, max: -25 }, scale: { start: 0.3, end: 1 }, alpha: { start: 0.7, end: 0 } }),
    love: burst('heart', { x: { min: -50, max: 50 }, y: { min: -20, max: 20 }, lifespan: { min: 700, max: 1100 }, speedX: { min: -80, max: 80 }, speedY: { min: -150, max: -70 }, scale: { start: 1, end: 0.5 }, alpha: { start: 1, end: 0, ease: 'Cubic.easeIn' } }),
    crumbs: burst('crumb', { lifespan: 500, speedX: { min: -70, max: 70 }, speedY: { min: -120, max: -40 }, gravityY: 500, scale: { min: 0.6, max: 1.1 } }),
  };
}

/** The glow behind a neon sign hums. */
export function addNeon(scene: Scene, x: number, y: number, name: 'neon' | 'title') {
  const glow = scene.add.image(x, y, 'art', `${name}-glow`);
  scene.tweens.add({ targets: glow, alpha: 0.72, duration: 900, ease: 'Sine.inOut', yoyo: true, repeat: -1 });
  scene.add.image(x, y, 'art', name);
}

/** The rainy city behind the menus. */
export function addNight(scene: Scene) {
  scene.add.image(0, 0, 'art', 'city').setOrigin(0);
  addRain(scene, 0, 0, 1280, 720, 0.45);
}

function makeRain(scene: Scene) {
  const g: GameObjects.Graphics = scene.add.graphics();
  // Each streak is drawn again past the edges, so the picture repeats without a seam.
  for (let i = 0; i < 46; i++) {
    const [x, y, length] = [PhaserMath.Between(0, 255), PhaserMath.Between(0, 255), PhaserMath.Between(10, 30)];
    g.lineStyle(PhaserMath.FloatBetween(1, 2), 0xb9d2f0, PhaserMath.FloatBetween(0.3, 0.8));
    for (const dx of [0, 256]) for (const dy of [0, -256]) g.lineBetween(x + dx, y + dy, x + dx - length * 0.25, y + dy + length);
  }
  g.generateTexture('rain', 256, 256).destroy();
}
