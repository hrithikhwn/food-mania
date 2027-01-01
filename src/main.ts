import { AUTO, Game, Scale } from 'phaser';
import { LevelScene } from './scenes/LevelScene';
import { MenuScene } from './scenes/MenuScene';
import { ShopScene } from './scenes/ShopScene';
import { upright } from './scenes/style';

const turnPhone = document.getElementById('turn-phone')!;
const showTurnPhone = () => (turnPhone.hidden = !upright.matches);
upright.addEventListener('change', showTurnPhone);
showTurnPhone();

new Game({
  type: AUTO,
  width: 1280,
  height: 720,
  backgroundColor: '#fff1e0',
  scale: { mode: Scale.FIT, autoCenter: Scale.CENTER_BOTH },
  scene: [MenuScene, LevelScene, ShopScene],
});
