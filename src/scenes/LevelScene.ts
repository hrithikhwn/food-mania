import artFrames from '../art/corner.json';
import { type GameObjects, Geom, type Input, Math as PhaserMath, Scene } from 'phaser';
import { GUEST_TYPES, type GuestType } from '../data/guests';
import { LEVELS } from '../data/levels';
import { withUpgrades } from '../data/upgrades';
import { isTutorialDone, loadUpgrades, saveResult, saveTutorialDone, shopMoney } from '../save';
import { Level, MAX_CARRY, MAX_HEARTS, type Cake, type Colour, type Guest, type Job, type Shape } from '../sim/level';
import { LESSONS } from '../sim/tutorial';
import { BUTTON, ignoreClicksBriefly, INK, LIGHT_TEXT, TEXT, upright } from './style';

const FILL = { pink: 0xed93b1, blue: 0x85b7eb };
const ART = new URL('../art/corner.webp', import.meta.url).href;
const WOOD = { light: 0xc99a6b, dark: 0x8a5a38 };
const MARK = { pink: 0x72243e, blue: 0x0c447c };
const COLOURS: Colour[] = ['pink', 'blue'];
const SHAPES: Shape[] = ['round', 'square'];
/** From where the player stands to the middle of the table. */
const TABLE_OFFSET = { x: -105, y: -10 };
const SEAT_OFFSET = { x: -120, y: 0 };
/** The clickable area reaches from the chair to the player. x is its middle, from the table. */
const TABLE_AREA = { x: -35, width: 280, height: 220 };
const PHASE_TEXT = {
  empty: 'Seat a guest',
  ordering: 'Ready to order',
  waiting: 'Wants cake',
  eating: 'Eating',
  paying: 'Ready to pay',
};
const CARRY_SLOTS = [180, 250];
/** The finished art covers the dining room's top row. Everything lower is still plain shapes. */
const CORNER = { x: 220, y: 60, bottom: 350 };
/** The window's glass, from the corner's top left. */
const GLASS = { x: 36, y: 14, width: 548, height: 116 };
/** From the middle of a drawn table to its order slip, the plate, and where a seated guest's picture is centred. */
const SLIP = { x: -136, y: -92 };
const PLATE = { x: 48, y: 16 };
const SEATED = { x: -9, y: -63 };
/** From where the owner stands to the cakes on the tray. */
const TRAY_CAKES = [{ x: -97, y: -64 }, { x: -50, y: -64 }];
/** Drawn a little to the right of the spot they stand on, clear of the table. */
const OWNER_X = 22;
const SLIP_TEXT = { empty: '', ordering: '?', waiting: '', eating: 'Yum', paying: '$' };
const TYPES = Object.keys(GUEST_TYPES) as GuestType[];
/** A tutorial lesson or a real level, by its position in the list. */
export type LevelStart = { lesson: number } | { level: number };
type PanelButton = [label: string, onClick: () => void];
type OvenView = {
  door: GameObjects.Rectangle;
  cake: GameObjects.Image;
  bar: GameObjects.Rectangle;
  ready: GameObjects.Text;
};
type TableView = {
  x: number;
  y: number;
  /** In the finished corner, with a booth and an order slip. */
  drawn: boolean;
  outline: GameObjects.Rectangle;
  status: GameObjects.Text;
  /** Shows the order: a paper slip, or a speech bubble at a plain table. */
  slip: GameObjects.Image | GameObjects.Graphics;
  slipText?: GameObjects.Text;
  plate: GameObjects.Image | GameObjects.Ellipse;
  cake: GameObjects.Image;
};
type GuestView = { image: GameObjects.Image; name: GameObjects.Text; hearts: GameObjects.Text };

/** The texture and frame that show this guest. Only the regular is drawn so far. */
function guestPicture({ type, colour, hearts }: Guest, seated: boolean, eating = false): [texture: string, frame?: string] {
  if (type !== 'regular') return [`guest-${type}-${colour}`];
  const mood = eating || hearts > 3 ? 'happy' : hearts > 1.5 ? 'bored' : 'angry';
  return ['art', `regular-${colour}-${mood}${seated ? '' : '-queue'}`];
}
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
  private dragged?: Guest;
  private tables!: TableView[];
  private rain!: GameObjects.TileSprite[];
  private neon!: GameObjects.Image;
  private lamps!: GameObjects.Image[];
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
    if (!this.textures.exists('art')) this.load.atlas('art', ART, artFrames);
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
    this.dragged = undefined;
    this.ended = false;
    this.carried = 0;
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
    this.showWeather(delta);
    // Clicks still waiting when a round ends must not earn any more money.
    // A tab left in the background must not skip the level ahead when it returns.
    // A phone held upright shows a message over the game, so the round waits.
    if (!this.ended && !upright.matches) this.level.update(Math.min(delta / 1000, 0.1));
    this.showGuests();
    this.showTables();
    this.showKitchen();
    this.showPlayer();
    this.showBars();
    this.showEarnings();
    this.showHint();
    if (this.level.finished && !this.ended) this.showEnd();
  }

  private makeTextures() {
    // The textures outlive a scene restart.
    if (this.textures.exists('rain')) return;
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
        this.fillPattern(g, colour, 32 - size / 2, 88 - size, size);
        g.generateTexture(`guest-${type}-${colour}`, 64, 90).clear();
      }
    }
    g.fillStyle(0xfff1e0).lineStyle(2, INK).fillCircle(30, 24, 17).strokeCircle(30, 24, 17);
    g.fillStyle(0xd9303e).fillCircle(30, 8, 5).strokeCircle(30, 8, 5);
    const paper = [[12, 28], [48, 28], [42, 52], [18, 52]].map(([x, y]) => new PhaserMath.Vector2(x, y));
    g.fillStyle(0x97c459).fillPoints(paper, true).strokePoints(paper, true);
    g.generateTexture('cupcake', 60, 60).clear();
    // Each streak is drawn again past the edges, so the picture repeats without a seam.
    for (let i = 0; i < 46; i++) {
      const [x, y, length] = [PhaserMath.Between(0, 255), PhaserMath.Between(0, 255), PhaserMath.Between(10, 30)];
      g.lineStyle(PhaserMath.FloatBetween(1, 2), 0xb9d2f0, PhaserMath.FloatBetween(0.3, 0.8));
      for (const dx of [0, 256]) for (const dy of [0, -256]) g.lineBetween(x + dx, y + dy, x + dx - length * 0.25, y + dy + length);
    }
    g.generateTexture('rain', 256, 256).clear();
    g.destroy();
  }

  /** Pink always has dots and blue always has stripes, so colour is never the only clue. */
  private fillPattern(g: GameObjects.Graphics, colour: Colour, x: number, y: number, size: number) {
    g.fillStyle(FILL[colour]).fillRect(x, y, size, size).fillStyle(MARK[colour]);
    for (let dy = 8; dy < size - 4; dy += 11) {
      if (colour === 'blue') g.fillRect(x, y + dy - 2, size, 4);
      else for (let dx = 8; dx < size - 4; dx += 11) g.fillCircle(x + dx, y + dy, 3);
    }
    g.lineStyle(2, INK).strokeRect(x, y, size, size);
  }

  private drawChair(x: number, y: number, seat: Colour) {
    const g = this.add.graphics();
    g.fillStyle(WOOD.dark).lineStyle(2, INK);
    for (const post of [x - 48, x + 38]) g.fillRect(post, y - 56, 10, 106).strokeRect(post, y - 56, 10, 106);
    // Faded so that a guest in the same colour still stands out.
    const cushion = this.add.graphics().setAlpha(0.45);
    this.fillPattern(cushion, seat, x - 38, y - 46, 76);
  }

  private drawRoom() {
    const g = this.add.graphics();
    g.fillStyle(0xefefef).fillRect(0, 60, 220, 580);
    g.fillStyle(0xfaeeda).fillRect(840, 60, 440, 580);
    g.fillStyle(0x7a2e3a).fillRect(0, 0, 1280, 60);
    g.fillStyle(0xf5c4b3).fillRect(0, 640, 1280, 80);
    this.add.text(110, 84, 'Queue', TEXT).setOrigin(0.5);
    this.drawCorner();
  }

  private drawCorner() {
    const { x, y } = CORNER;
    this.add.image(x, y, 'art', 'sky').setOrigin(0);
    this.rain = [0.45, 0.9].map((alpha, i) =>
      this.add
        .tileSprite(x + GLASS.x, y + GLASS.y, GLASS.width, GLASS.height, 'rain')
        .setOrigin(0)
        .setAlpha(alpha)
        .setTilePosition(i * 90, i * 40),
    );
    this.neon = this.add.image(x + 412, y + 22, 'art', 'neon-glow').setOrigin(0);
    this.add.image(x + 412, y + 22, 'art', 'neon').setOrigin(0);
    this.add.image(x, y, 'art', 'room').setOrigin(0);
  }

  /** Rain, a humming neon sign and lamps that sway a little. */
  private showWeather(delta: number) {
    const t = this.time.now;
    this.rain.forEach((layer, i) => {
      layer.tilePositionY -= delta * (0.35 + i * 0.25);
      layer.tilePositionX += delta * (0.35 + i * 0.25) * 0.25;
    });
    this.neon.setAlpha(0.8 + 0.12 * Math.sin(t / 130) * Math.sin(t / 47) + 0.08 * Math.sin(t / 900));
    this.lamps.forEach((part, i) => part.setAngle(1.2 * Math.sin(t / 1100 + Math.floor(i / 2))));
  }

  private makeTables() {
    this.lamps = [];
    this.tables = this.level.data.spots.tables.map((spot, table) => {
      const x = spot.x + TABLE_OFFSET.x;
      const y = spot.y + TABLE_OFFSET.y;
      return y < CORNER.bottom ? this.makeDrawnTable(x, y, table) : this.makePlainTable(x, y, table);
    });
  }

  private makeDrawnTable(x: number, y: number, table: number): TableView {
    // Taller than a plain table's area, because the guest sits behind the table.
    const outline = this.jobArea(x + TABLE_AREA.x, y - 30, TABLE_AREA.width, 250, { kind: 'table', table });
    this.add.image(x - 104, y - 75, 'art', `booth-${this.level.tables[table].seat}`).setOrigin(0);
    this.add.image(x - 101, y - 5, 'art', 'table').setOrigin(0);
    this.lamps.push(
      this.add.image(x + 106, CORNER.y + 24, 'art', 'light').setOrigin(0.5, 0).setDepth(3).setBlendMode('ADD'),
      this.add.image(x + 106, CORNER.y - 20, 'art', 'lamp').setOrigin(0.5, 0).setDepth(3).setCrop(0, 20, 120, 40),
    );
    const slip = this.add.image(x + SLIP.x, y + SLIP.y, 'art', 'ticket').setDepth(2);
    return {
      x,
      y,
      drawn: true,
      outline,
      status: this.add
        .text(x, y + 76, '', { ...TEXT, fontSize: '22px', backgroundColor: '#fff8e3', padding: { x: 10, y: 3 } })
        .setOrigin(0.5)
        .setDepth(2),
      slip,
      slipText: this.add.text(slip.x, slip.y - 8, '', { ...TEXT, fontSize: '38px', fontStyle: 'bold', color: '#7a2e3a' }).setOrigin(0.5).setDepth(2),
      plate: this.add.image(x + PLATE.x, y + PLATE.y, 'art', 'plate').setDepth(2),
      cake: this.add.image(0, 0, 'art', 'cake-round-plain').setDepth(2),
    };
  }

  private makePlainTable(x: number, y: number, table: number): TableView {
    const outline = this.jobArea(x + TABLE_AREA.x, y, TABLE_AREA.width, TABLE_AREA.height, { kind: 'table', table });
    this.drawChair(x + SEAT_OFFSET.x, y, this.level.tables[table].seat);
    this.add.circle(x, y, 66, WOOD.light).setStrokeStyle(6, WOOD.dark);
    this.add.text(x, y - 40, `Table ${table + 1}`, TEXT).setOrigin(0.5);
    return {
      x,
      y,
      drawn: false,
      outline,
      status: this.add.text(x, y + 90, '', TEXT).setOrigin(0.5),
      slip: this.add
        .graphics()
        .fillStyle(0xffffff)
        .lineStyle(2, INK)
        .fillRoundedRect(x - 38, y - 24, 76, 74, 16)
        .strokeRoundedRect(x - 38, y - 24, 76, 74, 16)
        .fillTriangle(x - 36, y - 6, x - 36, y + 14, x - 66, y - 12)
        .lineBetween(x - 38, y - 6, x - 66, y - 12)
        .lineBetween(x - 66, y - 12, x - 38, y + 14),
      plate: this.add.ellipse(x, y + 34, 84, 34, 0xffffff).setStrokeStyle(2, INK),
      cake: this.add.image(x, y + 12, 'art', 'cake-round-plain'),
    };
  }

  private makeKitchen() {
    const g = this.add.graphics();
    g.fillStyle(0xd1d1d1).lineStyle(2, INK);
    for (const [y, height] of [[80, 220], [320, 180]]) g.fillRect(860, y, 400, height).strokeRect(860, y, 400, height);
    this.add.text(880, 92, 'Oven', TEXT);
    this.add.text(880, 328, 'Frosting', TEXT);
    SHAPES.forEach((shape, i) => {
      const x = 935 + i * 122;
      this.button(x, 205, 110, 130, 0xffffff, { kind: 'bake', shape });
      this.add.image(x, 190, 'art', cakeFrame({ shape }));
      this.add.text(x, 248, shape === 'round' ? 'Round' : 'Square', TEXT).setOrigin(0.5);
    });
    const { ovens, cupcakePrice, caseStock } = this.level.data;
    const height = 190 / ovens;
    this.ovens = Array.from({ length: ovens }, (_, i) => {
      const y = 95 + (i + 0.5) * height;
      const barY = y + height / 2 - (ovens > 1 ? 18 : 35);
      const door = this.button(1185, y, 120, height, 0x444444, { kind: 'pickUp', oven: i });
      const cake = this.add.image(1185, barY - (ovens > 1 ? 42 : 80), 'art', 'cake-round-plain');
      this.add.rectangle(1185, barY, 96, 14, 0x878787);
      const bar = this.add.rectangle(1137, barY, 96, 14, 0x97c459).setOrigin(0, 0.5);
      const ready = this.add
        .text(1185, barY, 'Ready!', { ...TEXT, fontSize: '24px', fontStyle: 'bold', backgroundColor: '#97c459', padding: { x: 8, y: 2 } })
        .setOrigin(0.5);
      return { door, cake, bar, ready };
    });
    COLOURS.forEach((colour, i) => {
      const x = 965 + i * 190;
      this.button(x, 425, 176, 120, 0xffffff, { kind: 'frost', colour });
      this.add.image(x, 405, 'art', cakeFrame({ shape: 'square', frosting: colour }));
      this.add.text(x, 460, colour === 'pink' ? 'Pink' : 'Blue', TEXT).setOrigin(0.5);
    });
    const row: Job[] = [{ kind: 'bin' }];
    if (cupcakePrice) row.push({ kind: 'cupcake' });
    caseStock.forEach((_, slot) => row.push({ kind: 'case', slot }));
    const width = (400 - 10 * (row.length - 1)) / row.length;
    this.stored = [];
    row.forEach((job, i) => {
      const x = 860 + width / 2 + i * (width + 10);
      const isBin = job.kind === 'bin';
      this.button(x, 565, width, 90, isBin ? 0xb3b3b3 : 0xffffff, job);
      this.add.text(x, isBin ? 565 : 594, jobLabel(job), isBin ? TEXT : { ...TEXT, fontSize: '22px' }).setOrigin(0.5);
      if (job.kind === 'cupcake') this.add.image(x, 552, 'cupcake');
      if (job.kind === 'case') this.stored.push(this.add.image(x, 551, 'art', 'cake-round-plain'));
    });
  }

  private button(x: number, y: number, width: number, height: number, fill: number, job: Job) {
    return this.jobArea(x, y, width, height, job).setFillStyle(fill).setStrokeStyle(2, INK);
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
    const part = (frame: string) => this.add.image(-129, -142, 'art', frame).setOrigin(0);
    this.owner = part('owner-stand');
    this.arm = part('owner-arm');
    this.onTray = TRAY_CAKES.map(({ x, y }) => this.add.image(x, y, 'art', 'cake-round-plain').setScale(0.85));
    this.player = this.add.container(0, 0, [this.owner, this.arm, ...this.onTray]).setDepth(5);
    this.player.setPosition(this.level.player.x + OWNER_X, this.level.player.y);
  }

  private showPlayer() {
    const { player, carrying } = this.level;
    const dx = player.x + OWNER_X - this.player.x;
    const gliding = Math.hypot(dx, player.y - this.player.y) > 0.5;
    // The drawing looks left. Standing still, the owner faces the tables, so the tray never covers the kitchen.
    const right = gliding && dx > 0.5;
    const sway = Math.sin(this.time.now / (gliding ? 90 : 420));
    this.player.setPosition(player.x + OWNER_X, player.y).setScale(right ? -1 : 1, 1 + 0.008 * sway);
    this.player.setAngle(gliding ? (right ? 4 : -4) : 0);
    this.owner.setFrame(`owner-${gliding ? 'glide' : 'stand'}${this.wheels}`);
    this.arm.setFrame(carrying.length ? 'owner-tray' : 'owner-arm');
    this.onTray.forEach((cake, i) => cake.setAngle(gliding ? 5 * sway * (i ? -1 : 1) : 0));
  }

  private makeBars() {
    this.add.text(24, 30, this.lesson === undefined ? `Level ${this.number + 1}` : 'Practice', LIGHT_TEXT).setOrigin(0, 0.5);
    this.money = this.add.text(165, 30, '', LIGHT_TEXT).setOrigin(0, 0.5);
    this.chain = this.add.text(490, 30, '', LIGHT_TEXT).setOrigin(0, 0.5);
    this.notice = this.add
      .text(530, 612, '', { ...LIGHT_TEXT, fontSize: '22px', backgroundColor: '#2a1626', padding: { x: 12, y: 4 } })
      .setOrigin(0.5)
      .setDepth(6);
    this.closing = this.add.text(1105, 30, '', LIGHT_TEXT).setOrigin(1, 0.5);
    this.add
      .text(1268, 30, this.lesson === undefined ? 'Levels' : 'Skip', { ...TEXT, backgroundColor: '#fff1e0', padding: { x: 16, y: 10 } })
      .setOrigin(1, 0.5)
      .setInteractive({ useHandCursor: true })
      .on('pointerdown', () => (this.lesson === undefined ? this.showMenu() : this.leaveTutorial()));
    this.heldLabel = this.add.text(12, 680, '', TEXT).setOrigin(0, 0.5);
    this.heldBoxes = CARRY_SLOTS.map((x, slot) => {
      // The clickable area is a little bigger than the box, for fingers.
      this.add.rectangle(x, 680, 70, 80).setInteractive({ useHandCursor: true }).on('pointerdown', () => this.level.frostFirst(slot));
      return this.add.rectangle(x, 680, 64, 64, 0xffffff).setStrokeStyle(2, INK);
    });
    this.held = CARRY_SLOTS.slice(0, MAX_CARRY).map((x) => this.add.image(x, 680, 'art', 'cake-round-plain'));
    this.add.text(305, 680, 'Next', TEXT).setOrigin(0, 0.5);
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
      .text(478, 352, '', {
        ...TEXT,
        fontSize: '22px',
        align: 'center',
        wordWrap: { width: 490 },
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
      view.image.setTexture(...guestPicture(guest, false));
      if (guest !== this.dragged) view.image.setPosition(50, y);
      // Each guest can be grabbed anywhere in their own row: figure, name or hearts. Rows never overlap.
      (view.image.input!.hitArea as Geom.Rectangle).setTo(0, view.image.height / 2 + 10 - gap / 2, 190, gap);
      view.name.setPosition(90, y - 4);
      view.hearts.setPosition(90, y + 24);
    });
    tables.forEach(({ guest }, i) => {
      const view = guest && this.guests.get(guest);
      if (!view) return;
      const { x, y, drawn } = this.tables[i];
      if (drawn) return this.showSeated(guest, view, this.tables[i], tables[i].phase === 'eating');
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

  private showSeated(guest: Guest, { image, name, hearts }: GuestView, { x, y }: TableView, eating: boolean) {
    const t = this.time.now;
    const [texture, frame] = guestPicture(guest, true, eating);
    // Someone eating bobs, someone about to leave shakes, and everyone else just breathes.
    const shake = !eating && guest.hearts <= 1.5 ? 1.5 * Math.sin(t / 28) : 0;
    const bob = eating ? 2 * Math.abs(Math.sin(t / 150)) : 0.8 * Math.sin(t / 600);
    image.setTexture(texture, frame).setDepth(1);
    if (frame) image.setPosition(x + SEATED.x + shake, y + SEATED.y - bob);
    else image.setPosition(x, y - 42);
    name.setVisible(false);
    hearts.setPosition(x + SLIP.x - 42, y + SLIP.y + 34).setDepth(2.5);
  }

  private addGuest(guest: Guest) {
    const image = this.add.image(0, 0, ...guestPicture(guest, false));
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
      name: this.add.text(0, 0, GUEST_TYPES[guest.type].name, { ...TEXT, fontSize: '23px' }).setOrigin(0, 0.5),
      hearts: this.add.text(0, 0, '', { ...TEXT, fontSize: '28px', color: '#b3202e' }).setOrigin(0, 0.5),
    };
    this.guests.set(guest, view);
    return view;
  }

  private showTables() {
    this.tables.forEach(({ x, y, drawn, outline, status, slip, slipText, plate, cake }, i) => {
      const { phase, guest, seat } = this.level.tables[i];
      status.setText(drawn ? `${i + 1}. ${PHASE_TEXT[phase]}` : PHASE_TEXT[phase]);
      // What they want is on the order slip. A cake on a plate has been served.
      slip.setVisible(drawn ? !!guest : phase === 'waiting');
      slipText?.setText(SLIP_TEXT[phase]);
      plate.setVisible(phase === 'eating');
      const showCake = guest && (phase === 'waiting' || phase === 'eating');
      cake.setVisible(!!showCake);
      if (showCake) cake.setFrame(cakeFrame({ shape: guest.shape, frosting: guest.colour }));
      if (drawn && phase === 'eating') cake.setPosition(x + PLATE.x, y + PLATE.y - 23);
      else if (drawn) cake.setPosition(x + SLIP.x, y + SLIP.y - 12);
      const open = this.dragged && phase === 'empty';
      outline.setStrokeStyle(seat === this.dragged?.colour ? 6 : 2, MARK[seat], open ? 1 : 0);
    });
  }

  private showKitchen() {
    const { ovens, displayCase } = this.level;
    this.ovens.forEach(({ door, cake, bar, ready }, i) => {
      const baking = ovens[i];
      const isReady = baking?.bakeLeft === 0;
      cake.setVisible(!!baking);
      bar.setVisible(!!baking);
      // A finished cake lights the oven and pulses until someone picks it up.
      door.setFillStyle(isReady ? 0xffd98a : 0x444444);
      ready.setVisible(isReady);
      const scale = isReady ? 1 + 0.1 * Math.sin(this.time.now / 130) : 1;
      cake.setScale(scale);
      ready.setScale(scale);
      if (!baking) return;
      cake.setFrame(cakeFrame({ shape: baking.shape }));
      bar.scaleX = 1 - baking.bakeLeft / this.level.data.bakeTime;
    });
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
    this.heldBoxes.forEach((box, i) => box.setFillStyle(hasChoice && carrying[i] === toFrost[0] ? 0xffd98a : 0xffffff));
    // A cake that was just picked up drops onto the tray.
    if (carrying.length > this.carried) this.tweens.add({ targets: this.onTray[carrying.length - 1], scale: { from: 1.4, to: 0.85 }, duration: 300 });
    this.carried = carrying.length;
    while (this.chips.length < jobs.length) this.addChip();
    let x = 385;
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
      .text(0, 680, '', { ...TEXT, fontSize: '22px', backgroundColor: '#ffffff', padding: { x: 8, y: 16 } })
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
        .text(x, y - 70 - i * 36, earning, { ...TEXT, fontStyle: 'bold', backgroundColor: '#ffffff', padding: { x: 6, y: 2 } })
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
    this.add.rectangle(640, 360, 900, 360, 0xfff1e0).setStrokeStyle(4, INK).setDepth(20);
    this.add.text(640, 222, title, { ...TEXT, fontSize: '36px' }).setOrigin(0.5).setDepth(20);
    this.add.text(640, 335, lines, { ...TEXT, align: 'center', lineSpacing: 4 }).setOrigin(0.5).setDepth(20);
    buttons.forEach(([label, onClick], i) => {
      this.add
        .text(640 + (i - (buttons.length - 1) / 2) * 215, 460, label, BUTTON)
        .setOrigin(0.5)
        .setDepth(20)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', onClick);
    });
  }
}
