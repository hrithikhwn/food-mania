import { Scene } from 'phaser';
import { UPGRADE_IDS, UPGRADES, type UpgradeId } from '../data/upgrades';
import { buyUpgrade, loadUpgrades, shopMoney } from '../save';
import { BUTTON, ignoreClicksBriefly, INK, TEXT } from './style';

/** level: the one to offer next, when the player comes from a finished round. asking: waits for a second tap to buy. */
export type ShopStart = { level?: number; asking?: UpgradeId };

export class ShopScene extends Scene {
  constructor() {
    super('shop');
  }

  create({ level, asking }: ShopStart) {
    ignoreClicksBriefly(this);
    const money = shopMoney();
    const owned = loadUpgrades();
    this.add.text(640, 60, 'Shop', { ...TEXT, fontSize: '44px' }).setOrigin(0.5);
    this.add.text(640, 118, `You have $${money} to spend`, TEXT).setOrigin(0.5);
    this.add.text(640, 158, 'Your best round in each level counts', { ...TEXT, fontSize: '22px' }).setOrigin(0.5);
    UPGRADE_IDS.forEach((id, i) => {
      const { name, text, price } = UPGRADES[id];
      const x = 152 + i * 244;
      const isOwned = owned.includes(id);
      this.add.rectangle(x, 375, 228, 350, isOwned ? 0xdcebc8 : 0xffffff).setStrokeStyle(2, INK);
      this.add.text(x, 240, name, { ...TEXT, fontSize: '25px' }).setOrigin(0.5);
      this.add
        .text(x, 345, text, { ...TEXT, fontSize: '23px', align: 'center', lineSpacing: 4, wordWrap: { width: 204 } })
        .setOrigin(0.5);
      if (isOwned) this.add.text(x, 500, 'Owned', TEXT).setOrigin(0.5);
      else if (money < price) {
        this.add
          .text(x, 490, [`$${price}`, `$${price - money} to go`], { ...TEXT, fontSize: '23px', align: 'center', lineSpacing: 6 })
          .setOrigin(0.5);
      } else {
        // There are no refunds, so one wrong tap must not buy anything.
        this.button(x, 500, `${asking === id ? 'Sure?' : 'Buy'} $${price}`, () => {
          if (asking === id) buyUpgrade(id);
          this.scene.restart({ level, asking: asking === id ? undefined : id });
        });
      }
    });
    this.button(level === undefined ? 640 : 500, 645, 'Levels', () => this.scene.start('menu'));
    if (level !== undefined) this.button(780, 645, `Play level ${level + 1}`, () => this.scene.start('level', { level }));
  }

  private button(x: number, y: number, label: string, onClick: () => void) {
    this.add.text(x, y, label, BUTTON).setOrigin(0.5).setInteractive({ useHandCursor: true }).on('pointerdown', onClick);
  }
}
