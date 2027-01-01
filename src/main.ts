import { AUTO, Game, Scale } from 'phaser';
import { LevelScene } from './scenes/LevelScene';
import { MenuScene } from './scenes/MenuScene';
import { SettingsScene } from './scenes/SettingsScene';
import { ShopScene } from './scenes/ShopScene';
import { upright } from './scenes/style';
import { TitleScene } from './scenes/TitleScene';

const turnPhone = document.getElementById('turn-phone')!;
const showTurnPhone = () => (turnPhone.hidden = !upright.matches);
upright.addEventListener('change', showTurnPhone);
showTurnPhone();

new Game({
  type: AUTO,
  width: 1280,
  height: 720,
  backgroundColor: '#2a1626',
  scale: { mode: Scale.FIT, autoCenter: Scale.CENTER_BOTH },
  scene: [TitleScene, MenuScene, LevelScene, ShopScene, SettingsScene],
});
