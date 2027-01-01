import { Scene } from 'phaser';
import { UPGRADE_IDS, UPGRADES, type UpgradeId } from '../data/upgrades';
import { buyUpgrade, loadUpgrades, shopMoney } from '../save';
import { addNight, loadArt } from './scenery';
import { addButton, addCard, ignoreClicksBriefly, LIGHT_TEXT, TEXT } from './style';

/** level: the one to offer next, when the player comes from a finished round. asking: waits for a second tap to buy. */
export type ShopStart = { level?: number; asking?: UpgradeId };

const PICTURES: Record<UpgradeId, string> = {
  skates: 'owner-glide-fast',
  displayCase: 'case',
  cupcakes: 'treat',
  fastOven: 'oven-tall-lit',
  secondOven: 'oven-short',
};

export class ShopScene extends Scene {
  constructor() {
    super('shop');
  }

  preload() {
    loadArt(this);
  }

  create({ level, asking }: ShopStart) {
    ignoreClicksBriefly(this);
    const money = shopMoney();
    const owned = loadUpgrades();
    addNight(this);
    this.add.text(640, 52, 'Shop', { ...LIGHT_TEXT, fontSize: '44px', fontStyle: 'bold' }).setOrigin(0.5);
    this.add.text(640, 108, `You have $${money} to spend`, LIGHT_TEXT).setOrigin(0.5);
    this.add.text(640, 146, 'Your best round in each level counts', { ...LIGHT_TEXT, fontSize: '22px' }).setOrigin(0.5);
    UPGRADE_IDS.forEach((id, i) => {
      const { name, text, price } = UPGRADES[id];
      const x = 152 + i * 244;
      const isOwned = owned.includes(id);
      addCard(this, x, 375, 228, 380, isOwned ? 0xdcebc8 : undefined);
      const picture = this.add.image(x, 252, 'art', PICTURES[id]);
      picture.setScale(Math.min(1, 110 / picture.height));
      this.add.text(x, 336, name, { ...TEXT, fontSize: '24px', fontStyle: 'bold' }).setOrigin(0.5);
      this.add
        .text(x, 358, text, { ...TEXT, fontSize: '22px', align: 'center', lineSpacing: 2, wordWrap: { width: 210 } })
        .setOrigin(0.5, 0);
      if (isOwned) this.add.text(x, 522, 'Owned', { ...TEXT, fontStyle: 'bold' }).setOrigin(0.5);
      else if (money < price) {
        this.add
          .text(x, 522, [`$${price}`, `$${price - money} to go`], { ...TEXT, fontSize: '22px', align: 'center', lineSpacing: 2 })
          .setOrigin(0.5);
      } else {
        // There are no refunds, so one wrong tap must not buy anything.
        addButton(this, x, 522, `${asking === id ? 'Sure?' : 'Buy'} $${price}`, () => {
          if (asking === id) buyUpgrade(id);
          this.scene.restart({ level, asking: asking === id ? undefined : id });
        });
      }
    });
    addButton(this, level === undefined ? 640 : 510, 650, 'Levels', () => this.scene.start('menu'));
    if (level !== undefined) addButton(this, 780, 650, `Play level ${level + 1}`, () => this.scene.start('level', { level }));
  }
}
