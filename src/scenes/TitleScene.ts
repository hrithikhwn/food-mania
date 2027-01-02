import { Scene } from 'phaser';
import { isTutorialDone } from '../save';
import { addNeon, addRain, loadArt, OWNER, TRAY_CAKES } from './scenery';
import { addSoundButton, play } from './sound';
import { addButton, ignoreClicksBriefly } from './style';

/** Who sits at the windows tonight: the middle of their table, their picture, and their cake. */
const GUESTS = [
  { x: 222, guest: 'regular-pink-happy', seat: 'pink', cake: 'cake-round-pink' },
  { x: 418, guest: 'grandma-blue-happy', seat: 'blue', cake: 'cake-square-blue' },
  { x: 872, guest: 'business-blue-bored', seat: 'blue' },
  { x: 1068, guest: 'kid-pink-happy', seat: 'pink', cake: 'cake-square-pink' },
];
const TABLE_Y = 466;
const DOOR = { x: 640, y: 440 };

/** A phone or tablet whose browser bars take space from the game. */
const bars = window.matchMedia('(pointer: coarse) and (display-mode: browser)');

/** The main menu: the diner from the street. */
export class TitleScene extends Scene {
  constructor() {
    super('title');
  }

  preload() {
    loadArt(this);
  }

  create() {
    ignoreClicksBriefly(this);
    this.add.image(0, 0, 'art', 'city').setOrigin(0);
    addRain(this, 0, 0, 1280, 720, 0.6);
    this.drawInside();
    this.add.image(0, 236, 'art', 'street').setOrigin(0);
    this.add.image(640, 132, 'art', 'board');
    addNeon(this, 640, 115, 'title');
    this.addOwner();
    addRain(this, 0, 600, 1280, 120, 0.35);
    const left = bars.matches ? 430 : 555;
    addButton(this, left, 662, 'Play', () => this.enter(), 1, true);
    addButton(this, left + 190, 662, 'Settings', () => this.scene.start('settings'), 1);
    // Browsers only allow full screen once the finger lifts.
    if (bars.matches) addButton(this, left + 394, 662, 'Full screen', () => this.input.once('pointerup', () => this.fillScreen()), 1);
    addSoundButton(this, 1226, 50);
  }

  private drawInside() {
    this.add.rectangle(100, 290, 1080, 290, 0xe8b368).setOrigin(0);
    this.add.rectangle(100, 290, 1080, 60, 0xffdc9a, 0.6).setOrigin(0);
    for (const { x, guest, seat, cake } of GUESTS) {
      this.add.image(x - 104, TABLE_Y - 75, 'art', `booth-${seat}`).setOrigin(0);
      const sitting = this.add.image(x - 9, TABLE_Y - 63, 'art', guest);
      this.tweens.add({ targets: sitting, y: TABLE_Y - 66, duration: 900 + x, ease: 'Sine.inOut', yoyo: true, repeat: -1 });
      if (cake) this.add.image(x + 52, TABLE_Y - 10, 'art', cake).setScale(0.8);
    }
  }

  /** Skates past with a cake, out of sight, and back again. */
  private addOwner() {
    const owner = this.add.container(1480, 562, [
      this.add.image(OWNER.x, OWNER.y, 'art', 'owner-glide').setOrigin(0),
      this.add.image(OWNER.x, OWNER.y, 'art', 'owner-tray').setOrigin(0),
      this.add.image(TRAY_CAKES[0].x + 22, TRAY_CAKES[0].y, 'art', 'cake-round-pink').setScale(0.85),
    ]);
    owner.setAngle(-4);
    this.tweens.add({
      targets: owner,
      x: -200,
      duration: 6500,
      yoyo: true,
      hold: 2500,
      repeat: -1,
      repeatDelay: 2500,
      // The drawing looks left.
      onYoyo: () => owner.setScale(-1, 1).setAngle(4),
      onRepeat: () => owner.setScale(1, 1).setAngle(-4),
    });
  }

  /** Safari on an iPhone has no full screen for games, only for a page opened from the home screen. */
  private fillScreen() {
    const explain = () => document.querySelector<HTMLDialogElement>('#home-screen')!.showModal();
    if (document.fullscreenEnabled) document.documentElement.requestFullscreen().catch(explain);
    else explain();
  }

  /** The camera goes in through the door. New players begin with the tutorial. */
  private enter() {
    this.input.enabled = false;
    play(this, 'arrive');
    const camera = this.cameras.main;
    camera.pan(DOOR.x, DOOR.y, 750, 'Sine.easeIn');
    camera.zoomTo(7, 750, 'Cubic.easeIn');
    camera.fade(750, 255, 220, 154);
    camera.once('camerafadeoutcomplete', () => (isTutorialDone() ? this.scene.start('menu') : this.scene.start('level', { lesson: 0 })));
  }
}
