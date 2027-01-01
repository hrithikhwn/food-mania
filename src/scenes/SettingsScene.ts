import { type GameObjects, Scene } from 'phaser';
import { loadVolume, MAX_VOLUME, resetProgress, type Volume } from '../save';
import { addNight, loadArt } from './scenery';
import { addSoundButton, play, setVolume } from './sound';
import { addButton, addCard, ignoreClicksBriefly, INK, LIGHT_TEXT, TEXT } from './style';

const FULL = 0xf2b84b;
const EMPTY = 0xefe1c4;

export class SettingsScene extends Scene {
  private speaker!: GameObjects.Image;

  constructor() {
    super('settings');
  }

  preload() {
    loadArt(this);
  }

  create({ asking = false }: { asking?: boolean }) {
    ignoreClicksBriefly(this);
    addNight(this);
    this.speaker = addSoundButton(this, 1226, 50);
    this.add.text(640, 66, 'Settings', { ...LIGHT_TEXT, fontSize: '44px', fontStyle: 'bold' }).setOrigin(0.5);
    addCard(this, 640, 350, 860, 460);
    this.addVolume(180, 'Sounds', 'sounds');
    this.addVolume(284, 'Rain', 'rain');
    this.add.text(250, 392, 'Tutorial', TEXT).setOrigin(0, 0.5);
    addButton(this, 900, 392, 'Play again', () => this.scene.start('level', { lesson: 0 }));
    // Nothing can bring progress back, so one wrong tap must not erase it.
    this.add
      .text(250, 510, asking ? ['This erases every level,', 'all money and all upgrades.'] : 'Progress', { ...TEXT, lineSpacing: 2 })
      .setOrigin(0, 0.5);
    if (asking) {
      // Keep is where the first tap was.
      addButton(this, 930, 510, 'Keep', () => this.scene.restart({}));
      addButton(this, 760, 510, 'Erase', () => {
        resetProgress();
        this.scene.start('title');
      });
    } else addButton(this, 900, 510, 'Start over', () => this.scene.restart({ asking: true }));
    addButton(this, 640, 650, 'Main menu', () => this.scene.start('title'));
  }

  private addVolume(y: number, label: string, volume: Volume) {
    this.add.text(250, y, label, TEXT).setOrigin(0, 0.5);
    const steps = Array.from({ length: MAX_VOLUME }, (_, i) =>
      this.add.rectangle(700 + i * 40, y, 28, 44).setStrokeStyle(3, INK).setRounded(8),
    );
    const draw = () => steps.forEach((step, i) => step.setFillStyle(i < loadVolume(volume) ? FULL : EMPTY));
    const change = (by: number) => {
      setVolume(this, volume, Math.min(MAX_VOLUME, Math.max(0, loadVolume(volume) + by)));
      this.speaker.setFrame('sound-on');
      draw();
      play(this, 'order');
    };
    addButton(this, 624, y, '−', () => change(-1));
    addButton(this, 936, y, '+', () => change(1));
    draw();
  }
}
