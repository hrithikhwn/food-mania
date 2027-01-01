import { AUTO, Game, Scale } from 'phaser';
import { LevelScene } from './scenes/LevelScene';
import { MenuScene } from './scenes/MenuScene';

new Game({
  type: AUTO,
  width: 1280,
  height: 720,
  backgroundColor: '#fff1e0',
  scale: { mode: Scale.FIT, autoCenter: Scale.CENTER_BOTH },
  scene: [MenuScene, LevelScene],
});
