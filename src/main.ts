import { AUTO, Game, Scale, Scene } from 'phaser';

const WIDTH = 1280;
const HEIGHT = 720;

class Title extends Scene {
  create() {
    const style = { fontFamily: 'Georgia, serif', color: '#7a2e3a' };
    this.add
      .text(WIDTH / 2, HEIGHT / 2 - 40, 'Food Mania', { ...style, fontSize: '96px' })
      .setOrigin(0.5);
    this.add
      .text(WIDTH / 2, HEIGHT / 2 + 60, 'The diner opens soon', { ...style, fontSize: '32px' })
      .setOrigin(0.5);
  }
}

new Game({
  type: AUTO,
  width: WIDTH,
  height: HEIGHT,
  backgroundColor: '#fff1e0',
  scale: { mode: Scale.FIT, autoCenter: Scale.CENTER_BOTH },
  scene: Title,
});
