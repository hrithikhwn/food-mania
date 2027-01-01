import { Scene } from 'phaser';
import { LEVELS } from '../data/levels';
import { isTutorialDone, isUnlocked, loadResults, shopMoney } from '../save';
import type { LevelStart } from './LevelScene';
import { addNeon, addNight, loadArt } from './scenery';
import { addSoundButton, play } from './sound';
import { addButton, addCard, ignoreClicksBriefly, LIGHT_TEXT, TEXT } from './style';

const PER_ROW = 5;
const LOCKED = 0x3a3358;

export class MenuScene extends Scene {
  constructor() {
    super('menu');
  }

  preload() {
    loadArt(this);
  }

  create() {
    // New players begin with the tutorial.
    if (!isTutorialDone()) return this.play({ lesson: 0 });
    ignoreClicksBriefly(this);
    const results = loadResults();
    addNight(this);
    addNeon(this, 640, 78, 'title');
    addSoundButton(this, 1226, 50);
    LEVELS.forEach(({ name, goal }, level) => {
      const x = 152 + (level % PER_ROW) * 244;
      const y = 250 + Math.floor(level / PER_ROW) * 214;
      const open = isUnlocked(level);
      const result = results[level];
      const card = addCard(this, x, y, 228, 196, open ? undefined : LOCKED);
      const style = open ? TEXT : LIGHT_TEXT;
      this.add.text(x, y - 62, `${level + 1}`, { ...style, fontSize: '42px', fontStyle: 'bold' }).setOrigin(0.5);
      this.add.text(x, y - 20, name, { ...style, fontSize: '23px' }).setOrigin(0.5);
      if (!open) this.add.text(x, y + 38, 'Locked', { ...style, fontSize: '22px' }).setOrigin(0.5);
      else {
        // One star for the goal, and two for the expert goal.
        for (const star of [0, 1]) this.add.image(x - 22 + star * 44, y + 20, 'art', star < (result?.stars ?? 0) ? 'star-full' : 'star-empty');
        this.add.text(x, y + 66, result ? `Best $${result.money}` : `Goal $${goal}`, { ...TEXT, fontSize: '22px' }).setOrigin(0.5);
      }
      if (open) card.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.play({ level }));
    });
    addButton(this, 510, 650, 'Tutorial', () => this.play({ lesson: 0 }));
    addButton(this, 770, 650, `Shop: $${shopMoney()}`, () => this.scene.start('shop', {}));
  }

  private play(start: LevelStart) {
    play(this, 'tap');
    this.scene.start('level', start);
  }
}
