import { type GameObjects, Geom, type Input, Scene } from 'phaser';
import { LEVELS } from '../data/levels';
import { withUpgrades } from '../data/upgrades';
import { isTutorialDone, loadUpgrades, saveResult, saveTutorialDone, shopMoney } from '../save';
import { Level, MAX_CARRY, type Cake, type Colour, type Guest, type Job, type Point, type Shape } from '../sim/level';
import { LESSONS } from '../sim/tutorial';
import { GuestView } from './guests';
import { OvenView } from './ovens';
import { addEffects, addNeon, addRain, type Effects, loadArt, OWNER, TRAY_CAKES } from './scenery';
import { addSoundButton, play } from './sound';
import { addButton, addCard, ignoreClicksBriefly, INK, LIGHT_TEXT, PAPER, TEXT, upright } from './style';

const MARK = { pink: 0xa8285f, blue: 0x0c5a9c };
const COLOURS: Colour[] = ['pink', 'blue'];
const SHAPES: Shape[] = ['round', 'square'];
/** From where the player stands to the middle of the table. */
const TABLE_OFFSET = { x: -105, y: -10 };
/** The clickable area reaches from the order slip to the player, and up to the guest's head. Its middle, from the table. */
const TABLE_AREA = { x: -35, y: -30, width: 280, height: 250 };
/** Only what the player can do something about. */
const PHASE_TEXT = { empty: '', ordering: 'Ready to order', waiting: '', eating: '', paying: 'Ready to pay' };
const SLIP_TEXT = { empty: '', ordering: '?', waiting: '', eating: '', paying: '$' };
const CARRY_SLOTS = [190, 262];
/** The room's picture has holes for the glass in the door and the window. */
const GLASS = { x: 30, y: 70, width: 800, height: 146 };
/** From the middle of a table to its order slip, the plate, and where a seated guest's picture is centred. */
const SLIP = { x: -136, y: -92 };
const PLATE = { x: 48, y: 16 };
const SEATED = { x: -9, y: -63 };
/** Where the first guest in the queue stands, by the middle of the picture, and the gap to the next. */
const QUEUE = { x: 62, y: 162, gap: 96, height: 405 };
/** Drawn to the right of the spot they stand on, clear of the table. Further by the kitchen, or the tray hides a guest's face. */
const ownerX = (x: number) => x + 22 + 28 * Math.min(1, Math.max(0, (x - 740) / 60));
/** A tutorial lesson or a real level, by its position in the list. */
export type LevelStart = { lesson: number } | { level: number };
type PanelButton = [label: string, onClick: () => void];
type TableView = {
  x: number;
  y: number;
  outline: GameObjects.Rectangle;
  status: GameObjects.Text;
  /** The order, pinned up beside the guest. */
  slip: GameObjects.Image;
  slipText: GameObjects.Text;
  plate: GameObjects.Image;
  cake: GameObjects.Image;
  /** As last shown, to notice what is new. */
  served: boolean;
  bites: number;
};
const clock = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
const cakeFrame = ({ shape, frosting }: Cake) => `cake-${shape}-${frosting ?? 'plain'}`;

function jobLabel(job: Job) {
  switch (job.kind) {
    case 'table':
      return `Table ${job.table + 1}`;
    case 'bake':
      return job.shape === 'round' ? 'Round' : 'Square';
    case 'pickUp':
      return job.oven ? `Pick up ${job.oven + 1}` : 'Pick up';
    case 'frost':
      return job.colour === 'pink' ? 'Pink' : 'Blue';
    case 'bin':
      return 'Bin';
    case 'cupcake':
      return 'Treat';
    case 'case':
      return `Case ${job.slot + 1}`;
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
  /** Served or fed up, and on the way out. */
  private leaving!: GuestView[];
  private door!: GameObjects.Image;
  private effects!: Effects;
  private dragged?: Guest;
  private dragTo?: Point;
  private tables!: TableView[];
  private player!: GameObjects.Container;
  private held!: GameObjects.Image[];
  private heldBoxes!: GameObjects.Rectangle[];
  private heldLabel!: GameObjects.Text;
  /** The same cakes again, on the tray the player carries. */
  private onTray!: GameObjects.Image[];
  private owner!: GameObjects.Image;
  private arm!: GameObjects.Image;
  private wheels = '';
  private carried = 0;
  private ovens!: OvenView[];
  private stored!: GameObjects.Image[];
  private chips!: { text: GameObjects.Text; job?: Job }[];
  private money!: GameObjects.Text;
  private chain!: GameObjects.Text;
  private closing!: GameObjects.Text;
  private notice!: GameObjects.Text;
  private ended = false;

  constructor() {
    super('level');
  }

  preload() {
    loadArt(this);
  }

  init(start: LevelStart) {
    this.lesson = 'lesson' in start ? start.lesson : undefined;
    this.number = 'level' in start ? start.level : 0;
  }

  create() {
    this.level = new Level(
      this.lesson === undefined ? withUpgrades(LEVELS[this.number], loadUpgrades()) : LESSONS[this.lesson].data,
    );
    this.areas = new Map();
    this.guests = new Map();
    this.leaving = [];
    this.dragged = undefined;
    this.ended = false;
    this.carried = 0;
    ignoreClicksBriefly(this);
    this.effects = addEffects(this);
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
    // A phone held upright shows a message over the game, so the round waits.
    const dt = Math.min(delta / 1000, 0.1);
    if (!this.ended && !upright.matches) this.level.update(dt);
    this.showGuests(dt);
    this.showTables();
    this.showKitchen(dt);
    this.showPlayer();
    this.showBars();
    this.showEarnings();
    for (const event of this.level.happened.splice(0)) play(this, event, event === 'chain' ? this.level.chain : undefined);
    this.showHint();
    if (this.level.finished && !this.ended) this.showEnd();
  }

  private drawRoom() {
    const outside = this.add.layer().setDepth(-3);
    const before = this.children.length;
    this.add.image(0, -226, 'art', 'city').setOrigin(0);
    addRain(this, GLASS.x, GLASS.y, GLASS.width, GLASS.height);
    addNeon(this, 710, 122, 'neon');
    outside.add(this.children.list.slice(before));
    // Guests at the door are behind its glass, and the walls hide the rest of them.
    this.door = this.add.image(40, 78, 'art', 'door').setOrigin(0).setDepth(-1.5);
    this.add.image(0, 0, 'art', 'room').setOrigin(0).setDepth(-1);
  }

  private makeTables() {
    this.tables = this.level.data.spots.tables.map((spot, table) => {
      const x = spot.x + TABLE_OFFSET.x;
      const y = spot.y + TABLE_OFFSET.y;
      const outline = this.jobArea(x + TABLE_AREA.x, y + TABLE_AREA.y, TABLE_AREA.width, TABLE_AREA.height, { kind: 'table', table }).setRounded(18);
      this.add.image(x - 104, y - 75, 'art', `booth-${this.level.tables[table].seat}`).setOrigin(0);
      this.add.image(x - 101, y - 5, 'art', 'table').setOrigin(0);
      this.add.text(x - 74, y + 21, `${table + 1}`, { ...TEXT, fontSize: '22px', fontStyle: 'bold' }).setOrigin(0.5);
      if (y < 350) this.addLamp(x + 106);
      const slip = this.add.image(x + SLIP.x, y + SLIP.y, 'art', 'ticket').setDepth(2);
      return {
        x,
        y,
        outline,
        status: this.add
          .text(x, y + 74, '', { ...TEXT, fontSize: '22px', fontStyle: 'bold', backgroundColor: '#ffd98a', padding: { x: 10, y: 3 } })
          .setOrigin(0.5)
          .setDepth(2),
        slip,
        slipText: this.add.text(slip.x, slip.y - 12, '', { ...TEXT, fontSize: '38px', fontStyle: 'bold', color: '#7a2e3a' }).setOrigin(0.5).setDepth(2),
        plate: this.add.image(x + PLATE.x, y + PLATE.y, 'art', 'plate').setDepth(2),
        cake: this.add.image(0, 0, 'art', 'cake-round-plain').setDepth(2),
        served: false,
        bites: 0,
      };
    });
  }

  /** Hangs from the ceiling and sways a little. */
  private addLamp(x: number) {
    const lamp = [
      this.add.image(x, 84, 'art', 'light').setOrigin(0.5, 0).setDepth(3).setBlendMode('ADD'),
      this.add.image(x, 40, 'art', 'lamp').setOrigin(0.5, 0).setDepth(3).setCrop(0, 20, 120, 40),
    ];
    this.tweens.add({ targets: lamp, angle: { from: -1.2, to: 1.2 }, duration: 3400, ease: 'Sine.inOut', yoyo: true, repeat: -1 });
  }

  private makeKitchen() {
    SHAPES.forEach((shape, i) => {
      const x = 926 + i * 122;
      this.jobArea(x, 205, 118, 126, { kind: 'bake', shape });
      this.add.image(x, 191, 'art', `tin-${shape}`);
      this.add.text(x, 250, shape === 'round' ? 'Round' : 'Square', TEXT).setOrigin(0.5);
    });
    const { ovens, cupcakePrice, caseStock } = this.level.data;
    const height = 190 / ovens;
    this.ovens = Array.from({ length: ovens }, (_, i) => {
      const y = 95 + (i + 0.5) * height;
      this.jobArea(1185, y, 130, height, { kind: 'pickUp', oven: i });
      return new OvenView(this, 1185, y, ovens > 1 ? 'short' : 'tall', this.effects);
    });
    COLOURS.forEach((colour, i) => {
      const x = 965 + i * 196;
      this.jobArea(x, 412, 180, 132, { kind: 'frost', colour });
      this.add.image(x, 396, 'art', `tub-${colour}`);
      this.add.text(x, 462, colour === 'pink' ? 'Pink' : 'Blue', TEXT).setOrigin(0.5);
    });
    const row: Job[] = [{ kind: 'bin' }];
    if (cupcakePrice) row.push({ kind: 'cupcake' });
    caseStock.forEach((_, slot) => row.push({ kind: 'case', slot }));
    const width = (400 - 10 * (row.length - 1)) / row.length;
    this.stored = [];
    row.forEach((job, i) => {
      const x = 863 + width / 2 + i * (width + 10);
      this.jobArea(x, 556, width, 112, job);
      this.add.image(x, 541, 'art', job.kind === 'bin' ? 'bin' : job.kind === 'cupcake' ? 'treat' : 'case');
      this.add.text(x, 598, jobLabel(job), { ...TEXT, fontSize: '22px' }).setOrigin(0.5);
      if (job.kind === 'case') this.stored.push(this.add.image(x, 540, 'art', 'cake-round-plain').setScale(0.95));
    });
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
    const fast = this.lesson === undefined && this.level.data.walkSpeed > LEVELS[this.number].walkSpeed;
    this.wheels = fast ? '-fast' : '';
    const part = (frame: string) => this.add.image(OWNER.x, OWNER.y, 'art', frame).setOrigin(0);
    this.owner = part('owner-stand');
    this.arm = part('owner-arm');
    this.onTray = TRAY_CAKES.map(({ x, y }) => this.add.image(x, y, 'art', 'cake-round-plain').setScale(0.85));
    this.player = this.add.container(0, 0, [this.owner, this.arm, ...this.onTray]).setDepth(5);
    this.player.setPosition(ownerX(this.level.player.x), this.level.player.y);
  }

  private showPlayer() {
    const { player, carrying } = this.level;
    const x = ownerX(player.x);
    const dx = x - this.player.x;
    const gliding = Math.hypot(dx, player.y - this.player.y) > 0.5;
    // The drawing looks left. Standing still, the owner faces the tables, so the tray never covers the kitchen.
    const right = gliding && dx > 0.5;
    const sway = Math.sin(this.time.now / (gliding ? 90 : 420));
    this.player.setPosition(x, player.y).setScale(right ? -1 : 1, 1 + 0.008 * sway);
    this.player.setAngle(gliding ? (right ? 4 : -4) : 0);
    this.owner.setFrame(`owner-${gliding ? 'glide' : 'stand'}${this.wheels}`);
    this.arm.setFrame(carrying.length ? 'owner-tray' : 'owner-arm');
    this.onTray.forEach((cake, i) => cake.setAngle(gliding ? 5 * sway * (i ? -1 : 1) : 0));
  }

  private makeBars() {
    this.add.text(24, 26, this.lesson === undefined ? `Level ${this.number + 1}` : 'Practice', LIGHT_TEXT).setOrigin(0, 0.5);
    this.money = this.add.text(165, 26, '', LIGHT_TEXT).setOrigin(0, 0.5);
    this.chain = this.add.text(500, 26, '', { ...LIGHT_TEXT, color: '#ffd98a', fontStyle: 'bold' }).setOrigin(0, 0.5);
    this.notice = this.add
      .text(530, 612, '', { ...LIGHT_TEXT, fontSize: '22px', backgroundColor: '#2a1626', padding: { x: 12, y: 4 } })
      .setOrigin(0.5)
      .setDepth(6);
    addSoundButton(this, 1122, 25);
    this.closing = this.add.text(1090, 26, '', LIGHT_TEXT).setOrigin(1, 0.5);
    this.add
      .text(1268, 25, this.lesson === undefined ? 'Levels' : 'Skip', { ...TEXT, backgroundColor: '#fff8e3', padding: { x: 16, y: 6 } })
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => (this.lesson === undefined ? this.showMenu() : this.leaveTutorial()));
    this.heldLabel = this.add.text(16, 686, '', LIGHT_TEXT).setOrigin(0, 0.5);
    this.heldBoxes = CARRY_SLOTS.map((x, slot) => {
      // The clickable area is a little bigger than the box, for fingers.
      this.add.rectangle(x, 684, 72, 72).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.level.frostFirst(slot));
      return addCard(this, x, 686, 62, 60);
    });
    this.held = CARRY_SLOTS.slice(0, MAX_CARRY).map((x) => this.add.image(x, 685, 'art', 'cake-round-plain').setScale(0.9));
    this.add.text(318, 686, 'Next', LIGHT_TEXT).setOrigin(0, 0.5);
    this.chips = [];
  }

  private play(start: LevelStart) {
    this.scene.restart(start);
  }

  private showMenu() {
    this.scene.start('menu');
  }

  /** New players go straight on to level 1. Anyone replaying the tutorial goes back to the level list. */
  private leaveTutorial() {
    if (isTutorialDone()) return this.showMenu();
    saveTutorialDone();
    this.play({ level: 0 });
  }

  private makeHint() {
    this.hintText = this.add
      .text(530, 604, '', {
        ...TEXT,
        fontSize: '22px',
        align: 'center',
        wordWrap: { width: 590 },
        backgroundColor: '#fff8e3',
        padding: { x: 14, y: 6 },
      })
      .setOrigin(0.5)
      .setDepth(6)
      .setVisible(false);
    this.outlines = this.tables.map(() => this.add.rectangle(0, 0, 0, 0).setStrokeStyle(6, 0xd9303e).setRounded(14).setDepth(4).setVisible(false));
  }

  private showHint() {
    if (this.lesson === undefined) return;
    const { text, targets } = LESSONS[this.lesson].hint(this.level);
    // A message takes the same place for a moment.
    this.hintText.setText(text).setVisible(!!text && !this.level.notice);
    this.outlines.forEach((outline, i) => {
      const area = targets[i] && this.areas.get(jobLabel(targets[i]));
      outline.setVisible(!!area);
      if (area) outline.setPosition(area.x, area.y).setSize(area.width, area.height).setRounded(14);
    });
  }

  private showGuests(dt: number) {
    const { queue, tables } = this.level;
    // A long queue squeezes up instead of running into the bottom bar.
    const gap = Math.min(QUEUE.gap, QUEUE.height / (queue.length - 1));
    queue.forEach((guest, i) => {
      const view = this.guests.get(guest) ?? this.addGuest(guest);
      const { body } = view;
      view.waitInQueue({ x: QUEUE.x, y: QUEUE.y + (i && i * gap) }, guest === this.dragged ? this.dragTo : undefined, dt);
      // Each guest can be grabbed anywhere in their own row, hearts included. The next guest stands in front of the rest.
      (body.input!.hitArea as Geom.Rectangle).setTo(0, 0, 186, i < queue.length - 1 ? gap : body.height);
    });
    tables.forEach(({ guest, phase }, i) => {
      const { x, y } = this.tables[i];
      if (guest) this.guests.get(guest)?.sit({ x: x + SEATED.x, y: y + SEATED.y }, { x: x + SLIP.x, y: y + SLIP.y }, phase === 'eating', dt);
    });
    for (const [guest, view] of this.guests) {
      if (queue.includes(guest) || tables.some((table) => table.guest === guest)) continue;
      // A guest can lose patience and leave while being dragged.
      if (this.dragged === guest) this.dragged = undefined;
      this.guests.delete(guest);
      view.leave();
      this.leaving.push(view);
    }
    this.leaving = this.leaving.filter((view) => !view.walkOut(dt));
    const open = [...this.guests.values(), ...this.leaving].some((view) => view.atDoor);
    this.door.scaleX += ((open ? 0.16 : 1) - this.door.scaleX) * Math.min(1, 12 * dt);
  }

  private addGuest(guest: Guest) {
    const view = new GuestView(this, guest, this.effects);
    const { body } = view;
    body.on('dragstart', (pointer: Input.Pointer) => {
      this.dragged = guest;
      this.dragTo = { x: pointer.x, y: pointer.y };
    });
    body.on('drag', (pointer: Input.Pointer) => (this.dragTo = { x: pointer.x, y: pointer.y }));
    body.on('dragend', (pointer: Input.Pointer) => {
      this.dragged = undefined;
      const table = this.tables.findIndex(({ outline }) => outline.getBounds().contains(pointer.x, pointer.y));
      if (table < 0) return;
      this.level.seat(guest, table);
      // A seated guest must let clicks through to the table.
      if (!this.level.queue.includes(guest)) body.disableInteractive();
    });
    this.guests.set(guest, view);
    return view;
  }

  private showTables() {
    this.tables.forEach((view, i) => {
      const { x, y, outline, status, slip, slipText, plate, cake } = view;
      const { phase, guest, seat, eatLeft } = this.level.tables[i];
      status.setText(PHASE_TEXT[phase]).setVisible(!!PHASE_TEXT[phase]);
      // What they want is on the order slip. A cake on a plate has been served.
      slip.setVisible(!!guest && phase !== 'eating');
      slipText.setText(SLIP_TEXT[phase]);
      plate.setVisible(phase === 'eating' || phase === 'paying');
      const showCake = guest && (phase === 'waiting' || phase === 'eating');
      cake.setVisible(!!showCake);
      const bites = phase === 'eating' ? Math.min(2, Math.floor((1 - eatLeft / this.level.data.eatTime) * 3)) : 0;
      if (showCake) cake.setFrame(cakeFrame({ shape: guest.shape, frosting: guest.colour }) + (bites ? `-${bites}` : ''));
      if (phase === 'eating') cake.setPosition(x + PLATE.x, y + PLATE.y - 23);
      else cake.setPosition(x + SLIP.x, y + SLIP.y - 14);
      if (phase === 'eating' && !view.served) this.guests.get(guest!)?.cheer();
      view.served = phase === 'eating';
      if (bites > view.bites) {
        this.effects.crumbs.emitParticleAt(x + PLATE.x, y + PLATE.y - 20, 6);
        this.guests.get(guest!)?.shake(0.06);
      }
      view.bites = bites;
      const open = this.dragged && phase === 'empty';
      outline.setStrokeStyle(seat === this.dragged?.colour ? 6 : 2, MARK[seat], open ? 1 : 0);
    });
  }

  private showKitchen(dt: number) {
    const { ovens, displayCase, data } = this.level;
    this.ovens.forEach((oven, i) => oven.show(ovens[i], data.bakeTime, dt));
    this.stored.forEach((image, slot) => {
      const cake = displayCase[slot];
      image.setVisible(!!cake);
      if (cake) image.setFrame(cakeFrame(cake));
    });
  }

  private showBars() {
    const { money, chain, closesIn, notice, carrying, jobs, data } = this.level;
    this.money.setText(data.goal ? `Money $${money} of $${data.goal}` : `Money $${money}`);
    this.chain.setText(chain > 1 ? `Chain x${chain}` : '');
    this.closing.setVisible(this.lesson === undefined);
    this.closing.setText(closesIn > 0 ? `Doors close in ${clock(Math.ceil(closesIn))}` : 'Doors closed');
    this.notice.setText(notice).setVisible(!!notice);
    for (const images of [this.held, this.onTray]) {
      images.forEach((image, i) => {
        image.setVisible(i < carrying.length);
        if (carrying[i]) image.setFrame(cakeFrame(carrying[i]));
      });
    }
    const { toFrost } = this.level;
    const hasChoice = toFrost.length > 1;
    this.heldLabel.setText(hasChoice ? 'Frost first' : 'Carrying');
    this.heldBoxes.forEach((box, i) => box.setFillStyle(hasChoice && carrying[i] === toFrost[0] ? 0xffd98a : PAPER));
    // A cake that was just picked up drops onto the tray.
    if (carrying.length > this.carried) this.tweens.add({ targets: this.onTray[carrying.length - 1], scale: { from: 1.4, to: 0.85 }, duration: 300 });
    this.carried = carrying.length;
    while (this.chips.length < jobs.length) this.addChip();
    let x = 396;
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
      .text(0, 686, '', { ...TEXT, fontSize: '22px', backgroundColor: '#fff8e3', padding: { x: 8, y: 15 } })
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
        .text(x, y - 70 - i * 36, earning, { ...TEXT, fontStyle: 'bold', backgroundColor: '#fff8e3', padding: { x: 8, y: 3 } })
        .setOrigin(0.5)
        .setDepth(15);
      this.tweens.add({ targets: text, y: text.y - 40, alpha: 0, delay: 700, duration: 500, onComplete: () => text.destroy() });
    });
  }

  private showEnd() {
    this.ended = true;
    play(this, this.lesson === undefined && !this.level.stars ? 'lose' : 'win');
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
      `You have $${shopMoney()} to spend in the shop`,
    ];
    const hasNext = stars > 0 && level + 1 < LEVELS.length;
    const buttons: PanelButton[] = [
      [stars ? 'Play again' : 'Try again', () => this.play({ level })],
      ['Shop', () => this.scene.start('shop', { level: hasNext ? level + 1 : level })],
      ['Levels', () => this.showMenu()],
    ];
    if (hasNext) buttons.unshift(['Next level', () => this.play({ level: level + 1 })]);
    this.showPanel(['Goal missed', 'Goal reached', 'Expert goal reached'][stars], lines, buttons);
  }

  private showPanel(title: string, lines: string[], buttons: PanelButton[]) {
    ignoreClicksBriefly(this);
    // Interactive so that clicks can't reach the level underneath.
    this.add.rectangle(640, 360, 1280, 720, INK, 0.7).setInteractive().setDepth(20);
    addCard(this, 640, 360, 940, 370).setDepth(20);
    this.add.text(640, 226, title, { ...TEXT, fontSize: '38px', fontStyle: 'bold', color: '#7a2e3a' }).setOrigin(0.5).setDepth(20);
    this.add.text(640, 338, lines, { ...TEXT, align: 'center', lineSpacing: 4 }).setOrigin(0.5).setDepth(20);
    buttons.forEach(([label, onClick], i) => addButton(this, 640 + (i - (buttons.length - 1) / 2) * 225, 474, label, onClick, 20));
  }
}
