import { type GameObjects, type Input, Scene } from 'phaser';
import { LEVEL_1 } from '../data/level1';
import { Level, MAX_CARRY, type Cake, type Colour, type Guest, type Job, type Shape } from '../sim/level';

const INK = 0x2a1626;
const TEXT = { fontFamily: 'Verdana, sans-serif', fontSize: '20px', color: '#2a1626' };
const LIGHT_TEXT = { ...TEXT, color: '#fff1e0' };
const FILL = { pink: 0xed93b1, blue: 0x85b7eb };
const MARK = { pink: 0x72243e, blue: 0x0c447c };
const COLOURS: Colour[] = ['pink', 'blue'];
const SHAPES: Shape[] = ['round', 'square'];
const TABLES = [
  { x: 510, y: 230 },
  { x: 510, y: 480 },
];
const SEAT_OFFSET = { x: -120, y: 0 };
const TABLE_AREA = { width: 370, height: 220 };
const PHASE_TEXT = {
  empty: 'Drag a guest here',
  ordering: 'Ready to order',
  waiting: 'Waiting for cake',
  eating: 'Eating',
  paying: 'Ready to pay',
};
const CARRY_SLOTS = [180, 250];

const cakeTexture = (cake: Cake) => `cake-${cake.shape}-${cake.frosting ?? 'plain'}`;

function jobLabel(job: Job) {
  switch (job.kind) {
    case 'table':
      return `Table ${job.table + 1}`;
    case 'bake':
      return `Bake ${job.shape}`;
    case 'pickUp':
      return 'Pick up';
    case 'frost':
      return `Frost ${job.colour}`;
    case 'bin':
      return 'Bin';
  }
}

export class LevelScene extends Scene {
  private level!: Level;
  private guests!: Map<Guest, GameObjects.Image>;
  private dragged?: Guest;
  private tables!: { outline: GameObjects.Rectangle; status: GameObjects.Text; cake: GameObjects.Image }[];
  private player!: GameObjects.Container;
  private held!: GameObjects.Image[];
  private ovenCake!: GameObjects.Image;
  private ovenBar!: GameObjects.Rectangle;
  private chips!: { text: GameObjects.Text; job?: Job }[];
  private money!: GameObjects.Text;
  private served!: GameObjects.Text;
  private notice!: GameObjects.Text;
  private ended = false;

  constructor() {
    super('level');
  }

  create() {
    this.level = new Level(LEVEL_1);
    this.guests = new Map();
    this.dragged = undefined;
    this.ended = false;
    this.makeTextures();
    this.drawRoom();
    this.makeTables();
    this.makeKitchen();
    this.makePlayer();
    this.makeBars();
  }

  update(_time: number, delta: number) {
    // A tab left in the background must not skip the level ahead when it returns.
    this.level.update(Math.min(delta / 1000, 0.1));
    this.showGuests();
    this.showTables();
    this.showKitchen();
    this.showBars();
    if (this.level.finished && !this.ended) this.showEnd();
  }

  private makeTextures() {
    // The textures outlive a scene restart.
    if (this.textures.exists('guest-pink')) return;
    const g = this.add.graphics();
    for (const colour of COLOURS) {
      g.fillStyle(0xf5c4b3).fillCircle(32, 18, 16).lineStyle(2, INK).strokeCircle(32, 18, 16);
      this.fillPattern(g, 'square', colour, 8, 38, 48);
      g.generateTexture(`guest-${colour}`, 64, 90).clear();
    }
    for (const shape of SHAPES) {
      for (const frosting of [undefined, ...COLOURS]) {
        this.fillPattern(g, shape, frosting, 4, 4, 48);
        g.generateTexture(cakeTexture({ shape, frosting }), 56, 56).clear();
      }
    }
    g.destroy();
  }

  /** Pink always has dots and blue always has stripes, so colour is never the only clue. */
  private fillPattern(g: GameObjects.Graphics, shape: Shape, colour: Colour | undefined, x: number, y: number, size: number) {
    const r = size / 2;
    const halfWidth = (dy: number) => (shape === 'round' ? Math.sqrt(r * r - dy * dy) : r);
    g.fillStyle(colour ? FILL[colour] : 0xfac775).lineStyle(2, INK);
    if (shape === 'round') g.fillCircle(x + r, y + r, r);
    else g.fillRect(x, y, size, size);
    if (colour) {
      g.fillStyle(MARK[colour]);
      for (let dy = 8 - r; dy < r - 4; dy += 11) {
        const half = halfWidth(dy);
        if (colour === 'blue') g.fillRect(x + r - half, y + r + dy - 2, half * 2, 4);
        else for (let dx = 8 - r; dx < r - 4; dx += 11) if (Math.abs(dx) < half - 4) g.fillCircle(x + r + dx, y + r + dy, 3);
      }
    }
    if (shape === 'round') g.strokeCircle(x + r, y + r, r);
    else g.strokeRect(x, y, size, size);
  }

  private drawRoom() {
    const g = this.add.graphics();
    g.fillStyle(0xefefef).fillRect(0, 60, 220, 580);
    g.fillStyle(0xfaeeda).fillRect(840, 60, 440, 580);
    g.fillStyle(0x7a2e3a).fillRect(0, 0, 1280, 60);
    g.fillStyle(0xf5c4b3).fillRect(0, 640, 1280, 80);
    this.add.text(110, 84, 'Queue', TEXT).setOrigin(0.5);
  }

  private makeTables() {
    this.tables = TABLES.map(({ x, y }, table) => {
      const { seat } = this.level.tables[table];
      const outline = this.add
        .rectangle(x, y, TABLE_AREA.width, TABLE_AREA.height)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.level.addJob({ kind: 'table', table }));
      // Faded so that a guest in the same colour still stands out.
      const chair = this.add.graphics().setAlpha(0.4);
      this.fillPattern(chair, 'square', seat, x + SEAT_OFFSET.x - 44, y - 44, 88);
      this.add.circle(x, y, 66, 0xffffff).setStrokeStyle(2, INK);
      this.add.text(x, y - 40, `Table ${table + 1}`, TEXT).setOrigin(0.5);
      return {
        outline,
        status: this.add.text(x, y + 86, '', TEXT).setOrigin(0.5),
        cake: this.add.image(x, y + 12, 'cake-round-plain'),
      };
    });
  }

  private makeKitchen() {
    const g = this.add.graphics();
    g.fillStyle(0xd1d1d1).lineStyle(2, INK);
    for (const [y, height] of [[80, 220], [320, 180]]) g.fillRect(860, y, 400, height).strokeRect(860, y, 400, height);
    this.add.text(880, 94, 'Oven', TEXT);
    this.add.text(880, 334, 'Frosting', TEXT);
    SHAPES.forEach((shape, i) => {
      const x = 935 + i * 122;
      this.button(x, 205, 110, 130, 0xffffff, { kind: 'bake', shape });
      this.add.image(x, 190, cakeTexture({ shape }));
      this.add.text(x, 248, shape === 'round' ? 'Round' : 'Square', TEXT).setOrigin(0.5);
    });
    this.button(1185, 190, 120, 190, 0x444444, { kind: 'pickUp' });
    this.ovenCake = this.add.image(1185, 170, 'cake-round-plain');
    this.add.rectangle(1185, 250, 96, 14, 0x878787);
    this.ovenBar = this.add.rectangle(1137, 250, 96, 14, 0x97c459).setOrigin(0, 0.5);
    COLOURS.forEach((colour, i) => {
      const x = 965 + i * 190;
      this.button(x, 425, 176, 120, FILL[colour], { kind: 'frost', colour });
      this.add.image(x, 405, cakeTexture({ shape: 'square', frosting: colour }));
      this.add.text(x, 460, colour === 'pink' ? 'Pink' : 'Blue', TEXT).setOrigin(0.5);
    });
    this.button(1060, 565, 400, 90, 0xb3b3b3, { kind: 'bin' });
    this.add.text(1060, 565, 'Bin', TEXT).setOrigin(0.5);
  }

  private button(x: number, y: number, width: number, height: number, fill: number, job: Job) {
    this.add
      .rectangle(x, y, width, height, fill)
      .setStrokeStyle(2, INK)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.level.addJob({ ...job }));
  }

  private makePlayer() {
    const body = this.add.rectangle(0, 20, 64, 66, 0x9fe1cb).setStrokeStyle(2, INK);
    const head = this.add.circle(0, -34, 20, 0xf5c4b3).setStrokeStyle(2, INK);
    const label = this.add.text(0, 20, 'You', TEXT).setOrigin(0.5);
    this.player = this.add.container(0, 0, [body, head, label]).setDepth(5);
  }

  private makeBars() {
    this.add.text(24, 30, 'Level 1', LIGHT_TEXT).setOrigin(0, 0.5);
    this.money = this.add.text(200, 30, '', LIGHT_TEXT).setOrigin(0, 0.5);
    this.notice = this.add.text(640, 30, '', LIGHT_TEXT).setOrigin(0.5);
    this.served = this.add.text(1256, 30, '', LIGHT_TEXT).setOrigin(1, 0.5);
    this.add.text(24, 680, 'Carrying', TEXT).setOrigin(0, 0.5);
    for (const x of CARRY_SLOTS) this.add.rectangle(x, 680, 64, 64, 0xffffff).setStrokeStyle(2, INK);
    this.held = CARRY_SLOTS.slice(0, MAX_CARRY).map((x) => this.add.image(x, 680, 'cake-round-plain'));
    this.add.text(310, 680, 'Next clicks', TEXT).setOrigin(0, 0.5);
    this.chips = [];
  }

  private showGuests() {
    const { queue, tables } = this.level;
    queue.forEach((guest, i) => {
      const image = this.guests.get(guest) ?? this.addGuest(guest);
      if (guest !== this.dragged) image.setPosition(110, 155 + i * 92);
    });
    tables.forEach(({ guest }, i) => {
      if (guest) this.guests.get(guest)?.setPosition(TABLES[i].x + SEAT_OFFSET.x, TABLES[i].y - 14);
    });
    for (const [guest, image] of this.guests) {
      if (queue.includes(guest) || tables.some((table) => table.guest === guest)) continue;
      image.destroy();
      this.guests.delete(guest);
    }
  }

  private addGuest(guest: Guest) {
    const image = this.add.image(0, 0, `guest-${guest.colour}`).setInteractive({ draggable: true, useHandCursor: true });
    image.on('dragstart', () => {
      this.dragged = guest;
      image.setDepth(10);
    });
    image.on('drag', (_pointer: Input.Pointer, x: number, y: number) => image.setPosition(x, y));
    image.on('dragend', () => {
      this.dragged = undefined;
      image.setDepth(0);
      const table = this.tables.findIndex(({ outline }) => outline.getBounds().contains(image.x, image.y));
      if (table < 0) return;
      this.level.seat(guest, table);
      // A seated guest must let clicks through to the table.
      if (!this.level.queue.includes(guest)) image.disableInteractive();
    });
    this.guests.set(guest, image);
    return image;
  }

  private showTables() {
    this.tables.forEach(({ outline, status, cake }, i) => {
      const { phase, guest, seat } = this.level.tables[i];
      status.setText(PHASE_TEXT[phase]);
      const showCake = guest && (phase === 'waiting' || phase === 'eating');
      cake.setVisible(!!showCake).setAlpha(phase === 'waiting' ? 0.45 : 1);
      if (showCake) cake.setTexture(cakeTexture({ shape: guest.shape, frosting: guest.colour }));
      const open = this.dragged && phase === 'empty';
      outline.setStrokeStyle(seat === this.dragged?.colour ? 6 : 2, MARK[seat], open ? 1 : 0);
    });
  }

  private showKitchen() {
    const { oven, player } = this.level;
    this.player.setPosition(player.x, player.y);
    this.ovenCake.setVisible(!!oven);
    this.ovenBar.setVisible(!!oven);
    if (!oven) return;
    this.ovenCake.setTexture(cakeTexture({ shape: oven.shape }));
    this.ovenBar.scaleX = 1 - oven.bakeLeft / this.level.data.bakeTime;
  }

  private showBars() {
    const { money, served, notice, carrying, jobs, data } = this.level;
    this.money.setText(`Money $${money}`);
    this.served.setText(`Served ${served} of ${data.guests.length}`);
    this.notice.setText(notice);
    this.held.forEach((image, i) => {
      image.setVisible(i < carrying.length);
      if (carrying[i]) image.setTexture(cakeTexture(carrying[i]));
    });
    while (this.chips.length < jobs.length) this.addChip();
    let x = 440;
    this.chips.forEach((chip, i) => {
      chip.job = jobs[i];
      chip.text.setVisible(!!chip.job);
      if (!chip.job) return;
      chip.text.setText(`${jobLabel(chip.job)}  ×`).setX(x);
      x += chip.text.width + 8;
    });
  }

  private addChip() {
    const text = this.add
      .text(0, 680, '', { ...TEXT, fontSize: '16px', backgroundColor: '#ffffff', padding: { x: 10, y: 18 } })
      .setOrigin(0, 0.5)
      .setInteractive({ useHandCursor: true });
    const chip: { text: GameObjects.Text; job?: Job } = { text };
    text.on('pointerdown', () => chip.job && this.level.cancelJob(chip.job));
    this.chips.push(chip);
  }

  private showEnd() {
    this.ended = true;
    const { money, time } = this.level;
    // Interactive so that clicks can't reach the level underneath.
    this.add.rectangle(640, 360, 1280, 720, INK, 0.7).setInteractive().setDepth(20);
    this.add.rectangle(640, 360, 560, 300, 0xfff1e0).setStrokeStyle(4, INK).setDepth(20);
    this.add.text(640, 270, 'Everyone is served', { ...TEXT, fontSize: '36px' }).setOrigin(0.5).setDepth(20);
    this.add.text(640, 330, `You made $${money} in ${Math.round(time)} seconds`, TEXT).setOrigin(0.5).setDepth(20);
    this.add
      .text(640, 420, 'Play again', { ...LIGHT_TEXT, backgroundColor: '#7a2e3a', padding: { x: 32, y: 18 } })
      .setOrigin(0.5)
      .setDepth(20)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.scene.restart());
  }
}
