import { type GameObjects, Geom, type Input, Scene } from 'phaser';
import { GUEST_TYPES, type GuestType } from '../data/guests';
import { LEVELS } from '../data/levels';
import { isTutorialDone, saveResult, saveTutorialDone } from '../save';
import { Level, MAX_CARRY, MAX_HEARTS, type Cake, type Colour, type Guest, type Job, type Shape } from '../sim/level';
import { LESSONS } from '../sim/tutorial';
import { BUTTON, ignoreClicksBriefly, INK, LIGHT_TEXT, TEXT } from './style';

const FILL = { pink: 0xed93b1, blue: 0x85b7eb };
const MARK = { pink: 0x72243e, blue: 0x0c447c };
const COLOURS: Colour[] = ['pink', 'blue'];
const SHAPES: Shape[] = ['round', 'square'];
/** From where the player stands to the middle of the table. */
const TABLE_OFFSET = { x: -105, y: -10 };
const SEAT_OFFSET = { x: -120, y: 0 };
/** The clickable area reaches from the chair to the player. x is its middle, from the table. */
const TABLE_AREA = { x: -35, width: 280, height: 220 };
const PHASE_TEXT = {
  empty: 'Drag a guest here',
  ordering: 'Ready to order',
  waiting: 'Waiting for cake',
  eating: 'Eating',
  paying: 'Ready to pay',
};
const CARRY_SLOTS = [180, 250];
const TYPES = Object.keys(GUEST_TYPES) as GuestType[];
/** A tutorial lesson or a real level, by its position in the list. */
export type LevelStart = { lesson: number } | { level: number };
type PanelButton = [label: string, onClick: () => void];
type GuestView = { image: GameObjects.Image; name: GameObjects.Text; hearts: GameObjects.Text };

const guestTexture = (guest: Guest) => `guest-${guest.type}-${guest.colour}`;
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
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
  private lesson?: number;
  private number = 0;
  /** The clickable area for each job, by its label, so a hint can outline it. */
  private areas!: Map<string, GameObjects.Rectangle>;
  private hintText!: GameObjects.Text;
  private outlines!: GameObjects.Rectangle[];
  private guests!: Map<Guest, GuestView>;
  private dragged?: Guest;
  private tables!: { x: number; y: number; outline: GameObjects.Rectangle; status: GameObjects.Text; cake: GameObjects.Image }[];
  private player!: GameObjects.Container;
  private held!: GameObjects.Image[];
  private ovenCake!: GameObjects.Image;
  private ovenBar!: GameObjects.Rectangle;
  private chips!: { text: GameObjects.Text; job?: Job }[];
  private money!: GameObjects.Text;
  private chain!: GameObjects.Text;
  private closing!: GameObjects.Text;
  private notice!: GameObjects.Text;
  private ended = false;

  constructor() {
    super('level');
  }

  init(start: LevelStart) {
    this.lesson = 'lesson' in start ? start.lesson : undefined;
    this.number = 'level' in start ? start.level : 0;
  }

  create() {
    this.level = new Level(this.lesson === undefined ? LEVELS[this.number] : LESSONS[this.lesson].data);
    this.areas = new Map();
    this.guests = new Map();
    this.dragged = undefined;
    this.ended = false;
    ignoreClicksBriefly(this);
    this.makeTextures();
    this.drawRoom();
    this.makeTables();
    this.makeKitchen();
    this.makePlayer();
    this.makeBars();
    this.makeHint();
  }

  update(_time: number, delta: number) {
    // Clicks still waiting when a round ends must not earn any more money.
    // A tab left in the background must not skip the level ahead when it returns.
    if (!this.ended) this.level.update(Math.min(delta / 1000, 0.1));
    this.showGuests();
    this.showTables();
    this.showKitchen();
    this.showBars();
    this.showEarnings();
    this.showHint();
    if (this.level.finished && !this.ended) this.showEnd();
  }

  private makeTextures() {
    // The textures outlive a scene restart.
    if (this.textures.exists('cake-round-plain')) return;
    const g = this.add.graphics();
    for (const type of TYPES) {
      for (const colour of COLOURS) {
        // Each type has its own outline: a hat, a grey bun, or a small body.
        const size = type === 'kid' ? 36 : 44;
        const head = 90 - size - 20;
        g.lineStyle(2, INK);
        if (type === 'grandma') g.fillStyle(0xb3b3b3).fillCircle(32, head - 15, 8).strokeCircle(32, head - 15, 8);
        g.fillStyle(0xf5c4b3).fillCircle(32, head, 15).strokeCircle(32, head, 15);
        if (type === 'grandma') g.fillStyle(0xb3b3b3).fillRect(18, head - 13, 28, 8);
        if (type === 'business') g.fillStyle(INK).fillRect(12, head - 12, 40, 5).fillRect(20, head - 21, 24, 10);
        this.fillPattern(g, 'square', colour, 32 - size / 2, 88 - size, size);
        g.generateTexture(`guest-${type}-${colour}`, 64, 90).clear();
      }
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
    this.tables = this.level.data.spots.tables.map((spot, table) => {
      const x = spot.x + TABLE_OFFSET.x;
      const y = spot.y + TABLE_OFFSET.y;
      const { seat } = this.level.tables[table];
      const outline = this.jobArea(x + TABLE_AREA.x, y, TABLE_AREA.width, TABLE_AREA.height, { kind: 'table', table });
      // Faded so that a guest in the same colour still stands out.
      const chair = this.add.graphics().setAlpha(0.4);
      this.fillPattern(chair, 'square', seat, x + SEAT_OFFSET.x - 44, y - 44, 88);
      this.add.circle(x, y, 66, 0xffffff).setStrokeStyle(2, INK);
      this.add.text(x, y - 40, `Table ${table + 1}`, TEXT).setOrigin(0.5);
      return {
        x,
        y,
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
    this.jobArea(x, y, width, height, job).setFillStyle(fill).setStrokeStyle(2, INK);
  }

  private jobArea(x: number, y: number, width: number, height: number, job: Job) {
    const area = this.add
      .rectangle(x, y, width, height)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => this.level.addJob({ ...job }));
    this.areas.set(jobLabel(job), area);
    return area;
  }

  private makePlayer() {
    const body = this.add.rectangle(0, 20, 64, 66, 0x9fe1cb).setStrokeStyle(2, INK);
    const head = this.add.circle(0, -34, 20, 0xf5c4b3).setStrokeStyle(2, INK);
    const label = this.add.text(0, 20, 'You', TEXT).setOrigin(0.5);
    this.player = this.add.container(0, 0, [body, head, label]).setDepth(5);
  }

  private makeBars() {
    this.add.text(24, 30, this.lesson === undefined ? `Level ${this.number + 1}` : 'Practice', LIGHT_TEXT).setOrigin(0, 0.5);
    this.money = this.add.text(140, 30, '', LIGHT_TEXT).setOrigin(0, 0.5);
    this.chain = this.add.text(390, 30, '', LIGHT_TEXT).setOrigin(0, 0.5);
    this.notice = this.add.text(690, 30, '', LIGHT_TEXT).setOrigin(0.5);
    this.closing = this.add.text(1120, 30, '', LIGHT_TEXT).setOrigin(1, 0.5);
    this.add
      .text(1268, 30, this.lesson === undefined ? 'Levels' : 'Skip', { ...TEXT, backgroundColor: '#fff1e0', padding: { x: 16, y: 8 } })
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => (this.lesson === undefined ? this.showMenu() : this.leaveTutorial()));
    this.add.text(24, 680, 'Carrying', TEXT).setOrigin(0, 0.5);
    for (const x of CARRY_SLOTS) this.add.rectangle(x, 680, 64, 64, 0xffffff).setStrokeStyle(2, INK);
    this.held = CARRY_SLOTS.slice(0, MAX_CARRY).map((x) => this.add.image(x, 680, 'cake-round-plain'));
    this.add.text(310, 680, 'Next clicks', TEXT).setOrigin(0, 0.5);
    this.chips = [];
  }

  private play(start: LevelStart) {
    this.scene.restart(start);
  }

  private showMenu() {
    this.scene.start('menu');
  }

  /** New players go straight on to level 1. Anyone replaying the tutorial came from the menu. */
  private leaveTutorial() {
    if (isTutorialDone()) return this.showMenu();
    saveTutorialDone();
    this.play({ level: 0 });
  }

  private makeHint() {
    this.hintText = this.add
      .text(530, 90, '', {
        ...TEXT,
        fontSize: '18px',
        align: 'center',
        wordWrap: { width: 590 },
        backgroundColor: '#ffffff',
        padding: { x: 10, y: 4 },
      })
      .setOrigin(0.5)
      .setDepth(6)
      .setVisible(false);
    this.outlines = this.tables.map(() => this.add.rectangle(0, 0, 0, 0).setStrokeStyle(6, 0xd9303e).setDepth(4).setVisible(false));
  }

  private showHint() {
    if (this.lesson === undefined) return;
    const { text, targets } = LESSONS[this.lesson].hint(this.level);
    this.hintText.setText(text).setVisible(!!text);
    this.outlines.forEach((outline, i) => {
      const area = targets[i] && this.areas.get(jobLabel(targets[i]));
      outline.setVisible(!!area);
      if (area) outline.setPosition(area.x, area.y).setSize(area.width, area.height);
    });
  }

  private showGuests() {
    const { queue, tables } = this.level;
    // A long queue squeezes up instead of running into the bottom bar.
    const gap = Math.min(92, 430 / (queue.length - 1));
    queue.forEach((guest, i) => {
      const view = this.guests.get(guest) ?? this.addGuest(guest);
      const y = 155 + (i && i * gap);
      if (guest !== this.dragged) view.image.setPosition(50, y);
      // Each guest can be grabbed anywhere in their own row: figure, name or hearts. Rows never overlap.
      (view.image.input!.hitArea as Geom.Rectangle).setTo(0, view.image.height / 2 + 10 - gap / 2, 190, gap);
      view.name.setPosition(90, y - 4);
      view.hearts.setPosition(90, y + 24);
    });
    tables.forEach(({ guest }, i) => {
      const view = guest && this.guests.get(guest);
      if (!view) return;
      const { x, y } = this.tables[i];
      view.image.setPosition(x + SEAT_OFFSET.x, y - 14);
      view.name.setPosition(x + SEAT_OFFSET.x - 44, y + 62);
      view.hearts.setPosition(x - 52, y - 86);
    });
    for (const [guest, { image, name, hearts }] of this.guests) {
      const full = Math.max(0, Math.ceil(guest.hearts));
      hearts.setText('♥'.repeat(full) + '♡'.repeat(MAX_HEARTS - full));
      if (queue.includes(guest) || tables.some((table) => table.guest === guest)) continue;
      // A guest can lose patience and leave while being dragged.
      if (this.dragged === guest) this.dragged = undefined;
      for (const part of [image, name, hearts]) part.destroy();
      this.guests.delete(guest);
    }
  }

  private addGuest(guest: Guest) {
    const image = this.add.image(0, 0, guestTexture(guest));
    image.setInteractive({
      draggable: true,
      useHandCursor: true,
      // Sized in showGuests, to fit the queue.
      hitArea: new Geom.Rectangle(),
      hitAreaCallback: Geom.Rectangle.Contains,
    });
    image.on('dragstart', () => {
      this.dragged = guest;
      image.setDepth(10);
    });
    image.on('drag', (pointer: Input.Pointer) => image.setPosition(pointer.x, pointer.y));
    image.on('dragend', (pointer: Input.Pointer) => {
      this.dragged = undefined;
      image.setDepth(0);
      const table = this.tables.findIndex(({ outline }) => outline.getBounds().contains(pointer.x, pointer.y));
      if (table < 0) return;
      this.level.seat(guest, table);
      // A seated guest must let clicks through to the table.
      if (!this.level.queue.includes(guest)) image.disableInteractive();
    });
    const view = {
      image,
      name: this.add.text(0, 0, GUEST_TYPES[guest.type].name, { ...TEXT, fontSize: '18px' }).setOrigin(0, 0.5),
      hearts: this.add.text(0, 0, '', { ...TEXT, fontSize: '22px', color: '#b3202e' }).setOrigin(0, 0.5),
    };
    this.guests.set(guest, view);
    return view;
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
    const { money, chain, closesIn, notice, carrying, jobs, data } = this.level;
    this.money.setText(data.goal ? `Money $${money} of $${data.goal}` : `Money $${money}`);
    this.chain.setText(chain > 1 ? `Chain x${chain}` : '');
    this.closing.setVisible(this.lesson === undefined);
    this.closing.setText(closesIn > 0 ? `Doors close in ${clock(Math.ceil(closesIn))}` : 'Doors closed');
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

  /** Floats each payment up from the player. */
  private showEarnings() {
    this.level.earnings.splice(0).forEach((earning, i) => {
      const { x, y } = this.level.player;
      const text = this.add
        .text(x, y - 70 - i * 26, earning, { ...TEXT, fontStyle: 'bold', backgroundColor: '#ffffff', padding: { x: 6, y: 2 } })
        .setOrigin(0.5)
        .setDepth(15);
      this.tweens.add({ targets: text, y: text.y - 40, alpha: 0, delay: 700, duration: 500, onComplete: () => text.destroy() });
    });
  }

  private showEnd() {
    this.ended = true;
    if (this.lesson !== undefined) {
      const { doneTitle, doneLines } = LESSONS[this.lesson];
      const next = this.lesson + 1;
      this.showPanel(doneTitle, doneLines, [
        next < LESSONS.length
          ? ['Next', () => this.play({ lesson: next })]
          : [isTutorialDone() ? 'Levels' : 'Start level 1', () => this.leaveTutorial()],
      ]);
      return;
    }
    const { money, stars, served, lost, data } = this.level;
    const level = this.number;
    saveResult(level, { money, stars });
    const lines = [
      `You made $${money}`,
      `Goal $${data.goal}, expert goal $${data.expertGoal}`,
      `${served} served, ${lost} left without paying`,
    ];
    const buttons: PanelButton[] = [
      [stars ? 'Play again' : 'Try again', () => this.play({ level })],
      ['Levels', () => this.showMenu()],
    ];
    if (stars && level + 1 < LEVELS.length) buttons.unshift(['Next level', () => this.play({ level: level + 1 })]);
    this.showPanel(['Goal missed', 'Goal reached', 'Expert goal reached'][stars], lines, buttons);
  }

  private showPanel(title: string, lines: string[], buttons: PanelButton[]) {
    ignoreClicksBriefly(this);
    // Interactive so that clicks can't reach the level underneath.
    this.add.rectangle(640, 360, 1280, 720, INK, 0.7).setInteractive().setDepth(20);
    this.add.rectangle(640, 360, 660, 360, 0xfff1e0).setStrokeStyle(4, INK).setDepth(20);
    this.add.text(640, 240, title, { ...TEXT, fontSize: '36px' }).setOrigin(0.5).setDepth(20);
    this.add.text(640, 335, lines, { ...TEXT, align: 'center', lineSpacing: 10 }).setOrigin(0.5).setDepth(20);
    buttons.forEach(([label, onClick], i) => {
      this.add
        .text(640 + (i - (buttons.length - 1) / 2) * 200, 455, label, BUTTON)
        .setOrigin(0.5)
        .setDepth(20)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', onClick);
    });
  }
}
