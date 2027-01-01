import { Scene } from 'phaser';
import { LEVELS } from '../data/levels';
import { isTutorialDone, isUnlocked, loadResults } from '../save';
import type { LevelStart } from './LevelScene';
import { BUTTON, ignoreClicksBriefly, INK, TEXT } from './style';

const STARS = ['Goal not reached yet', 'Goal reached', 'Expert goal reached'];
const PER_ROW = 5;

export class MenuScene extends Scene {
  constructor() {
    super('menu');
  }

  create() {
    // New players begin with the tutorial.
    if (!isTutorialDone()) return this.play({ lesson: 0 });
    ignoreClicksBriefly(this);
    const results = loadResults();
    this.add.text(640, 70, 'Food Mania', { ...TEXT, fontSize: '44px' }).setOrigin(0.5);
    this.add.text(640, 120, 'Choose a level', TEXT).setOrigin(0.5);
    LEVELS.forEach(({ name, goal }, level) => {
      const x = 152 + (level % PER_ROW) * 244;
      const y = 260 + Math.floor(level / PER_ROW) * 220;
      const open = isUnlocked(level);
      const result = results[level];
      const card = this.add.rectangle(x, y, 228, 200, open ? 0xffffff : 0xe6d9cb).setStrokeStyle(2, INK);
      const lines = open
        ? [`Goal $${goal}`, result ? `Best $${result.money}` : '', result ? STARS[result.stars] : 'New']
        : ['Locked'];
      this.add.text(x, y - 64, `${level + 1}`, { ...TEXT, fontSize: '40px' }).setOrigin(0.5);
      this.add.text(x, y - 24, name, { ...TEXT, fontSize: '18px' }).setOrigin(0.5);
      this.add
        .text(x, y + 40, lines.filter(Boolean), { ...TEXT, fontSize: '16px', align: 'center', lineSpacing: 6 })
        .setOrigin(0.5);
      if (open) card.setInteractive({ useHandCursor: true }).on('pointerdown', () => this.play({ level }));
    });
    this.add
      .text(640, 655, 'Tutorial', BUTTON)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.play({ lesson: 0 }));
  }

  private play(start: LevelStart) {
    this.scene.start('level', start);
  }
}
