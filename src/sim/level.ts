import { GUEST_TYPES, type GuestType } from '../data/guests';

export type Shape = 'round' | 'square';
export type Colour = 'pink' | 'blue';
export type Point = { x: number; y: number };
export type Cake = { shape: Shape; frosting?: Colour };
/** A guest always orders frosting in their outfit colour. */
export type GuestData = { type: GuestType; colour: Colour; shape: Shape; arrives: number };
/** treated: has had their one cupcake. */
export type Guest = GuestData & { hearts: number; treated?: boolean };
export type Table = {
  seat: Colour;
  phase: 'empty' | 'ordering' | 'waiting' | 'eating' | 'paying';
  guest?: Guest;
  eatLeft: number;
};
export type Job =
  | { kind: 'table'; table: number }
  | { kind: 'bake'; shape: Shape }
  | { kind: 'pickUp'; oven: number }
  | { kind: 'frost'; colour: Colour }
  | { kind: 'bin' }
  | { kind: 'cupcake' }
  | { kind: 'case'; slot: number };
export type LevelData = {
  name: string;
  walkSpeed: number;
  bakeTime: number;
  eatTime: number;
  cakePrice: number;
  seatBonus: number;
  /** Dollars added for each step a chain grows: x2 pays this once, x3 twice, and so on. */
  chainBonus: number;
  goal: number;
  expertGoal: number;
  /** Hearts never drop below this. Anything above 0 means nobody leaves. */
  minHearts: number;
  /** How many cakes can bake at once. */
  ovens: number;
  /** What a kid pays for a cupcake. 0 means there are none. */
  cupcakePrice: number;
  /** The plain cakes in the display case when the doors open, one per slot. Empty means there is no case. */
  caseStock: Shape[];
  start: Point;
  spots: { tables: Point[]; oven: Point; frosting: Point; bin: Point };
  seats: Colour[];
  guests: GuestData[];
};
/** The actions that build a chain. Seating, the bin, cupcakes and the display case never make or break one. */
type Step = 'order' | 'bake' | 'pickUp' | 'frost' | 'serve' | 'collect';
/** Something the player should hear. */
export type Happening = Step | 'chain' | 'arrive' | 'seat' | 'ready' | 'leave' | 'refuse' | 'bin' | 'cupcake' | 'case';

export const MAX_HEARTS = 5;
export const MAX_CARRY = 2;
export const MAX_JOBS = 6;
const CUPCAKE_HEARTS = 3;
const NOTICE_SECONDS = 2.5;
const DOUBLE_TAP_SECONDS = 0.4;

export class Level {
  time = 0;
  money = 0;
  served = 0;
  lost = 0;
  chain = 0;
  /** Money just earned, for the scene to show and clear. */
  earnings: string[] = [];
  /** What just happened, for the scene to play and clear. */
  happened: Happening[] = [];
  notice = '';
  queue: Guest[] = [];
  tables: Table[];
  ovens: ({ shape: Shape; bakeLeft: number } | null)[];
  displayCase: (Cake | null)[];
  carrying: Cake[] = [];
  jobs: Job[] = [];
  player: Point;
  private coming: Guest[];
  private lastStep?: Step;
  private noticeEnds = 0;
  private chosen?: Cake;
  private lastCaseTap = { slot: -1, time: 0 };

  constructor(readonly data: LevelData) {
    this.player = { ...data.start };
    this.coming = data.guests.map((guest) => ({ ...guest, hearts: MAX_HEARTS }));
    this.tables = data.seats.map((seat) => ({ seat, phase: 'empty', eatLeft: 0 }));
    this.ovens = Array(data.ovens).fill(null);
    this.displayCase = data.caseStock.map((shape) => ({ shape }));
  }

  get finished() {
    return this.served + this.lost === this.data.guests.length;
  }

  /** 0 for a missed goal, 1 for the goal, 2 for the expert goal. Reaching a goal opens the next level. */
  get stars() {
    return this.money >= this.data.expertGoal ? 2 : this.money >= this.data.goal ? 1 : 0;
  }

  /** Seconds until the last guest has arrived. */
  get closesIn() {
    return Math.max(0, this.data.guests[this.data.guests.length - 1].arrives - this.time);
  }

  seat(guest: Guest, tableIndex: number) {
    const table = this.tables[tableIndex];
    if (!this.queue.includes(guest)) return;
    if (table.phase !== 'empty') return this.say('That table is taken');
    this.queue = this.queue.filter((g) => g !== guest);
    table.guest = guest;
    table.phase = 'ordering';
    this.happened.push('seat');
  }

  addJob(job: Job) {
    if (job.kind === 'case') {
      // The second half of a double-tap would undo the first.
      const { slot, time } = this.lastCaseTap;
      if (slot === job.slot && this.time - time < DOUBLE_TAP_SECONDS) return;
      this.lastCaseTap = { slot: job.slot, time: this.time };
    }
    if (this.jobs.length >= MAX_JOBS) return this.say('Too many clicks waiting');
    this.jobs.push(job);
  }

  /** The plain cakes in the player's hands, the one to frost next first. */
  get toFrost() {
    return this.carrying.filter((cake) => !cake.frosting).sort((a, b) => Number(b === this.chosen) - Number(a === this.chosen));
  }

  /** Works at once, so it also changes a frosting click that is still waiting. */
  frostFirst(slot: number) {
    const cake = this.carrying[slot];
    if (cake && !cake.frosting) this.chosen = cake;
  }

  cancelJob(job: Job) {
    this.jobs = this.jobs.filter((j) => j !== job);
  }

  update(dt: number) {
    this.time += dt;
    if (this.time >= this.noticeEnds) this.notice = '';
    while (this.coming.length && this.coming[0].arrives <= this.time) {
      this.queue.push(this.coming.shift()!);
      this.happened.push('arrive');
    }
    for (const table of this.tables) {
      if (table.phase !== 'eating') continue;
      table.eatLeft -= dt;
      if (table.eatLeft <= 0) table.phase = 'paying';
    }
    this.losePatience(dt);
    for (const cake of this.ovens) {
      if (!cake?.bakeLeft) continue;
      cake.bakeLeft = Math.max(0, cake.bakeLeft - dt);
      if (!cake.bakeLeft) this.happened.push('ready');
    }
    this.work(dt);
  }

  private losePatience(dt: number) {
    const wait = (guest: Guest) => {
      guest.hearts = Math.max(this.data.minHearts, guest.hearts - dt / GUEST_TYPES[guest.type].secondsPerHeart);
    };
    this.queue.forEach(wait);
    const staying = this.queue.filter((guest) => guest.hearts > 0);
    for (const guest of this.queue) if (guest.hearts <= 0) this.leave(guest);
    this.queue = staying;
    for (const table of this.tables) {
      if (!table.guest || table.phase === 'eating') continue;
      wait(table.guest);
      if (table.guest.hearts > 0) continue;
      this.leave(table.guest);
      this.clear(table);
    }
  }

  private leave(guest: Guest) {
    this.lost += 1;
    this.say(`${GUEST_TYPES[guest.type].name} got tired of waiting and left`, 'leave');
  }

  private clear(table: Table) {
    table.phase = 'empty';
    table.guest = undefined;
  }

  private cheerUp(guest: Guest, hearts = 1) {
    guest.hearts = Math.min(MAX_HEARTS, guest.hearts + hearts);
  }

  private extendChain(step: Step) {
    this.chain = step === this.lastStep ? this.chain + 1 : 1;
    this.lastStep = step;
    this.happened.push(step);
    if (this.chain > 1) this.happened.push('chain');
    const bonus = (this.chain - 1) * this.data.chainBonus;
    if (bonus) this.earn(bonus, `Chain x${this.chain}`);
  }

  private earn(amount: number, reason: string) {
    this.money += amount;
    this.earnings.push(`${reason} +$${amount}`);
  }

  private work(seconds: number) {
    while (this.jobs.length) {
      const job = this.jobs[0];
      const spot = this.spotFor(job);
      const dx = spot.x - this.player.x;
      const dy = spot.y - this.player.y;
      const walkTime = Math.hypot(dx, dy) / this.data.walkSpeed;
      if (walkTime > seconds) {
        this.player.x += (dx * seconds) / walkTime;
        this.player.y += (dy * seconds) / walkTime;
        return;
      }
      this.player = { ...spot };
      seconds -= walkTime;
      // Clicking the oven early means waiting there for the cake.
      if (job.kind === 'pickUp' && (this.ovens[job.oven]?.bakeLeft ?? 0) > 0) return;
      this.jobs.shift();
      this.perform(job);
    }
  }

  private spotFor(job: Job): Point {
    const { spots } = this.data;
    switch (job.kind) {
      case 'table':
        return spots.tables[job.table];
      case 'bake':
      case 'pickUp':
        return spots.oven;
      case 'frost':
        return spots.frosting;
      case 'bin':
      case 'cupcake':
      case 'case':
        return spots.bin;
    }
  }

  private perform(job: Job) {
    switch (job.kind) {
      case 'table':
        return this.useTable(this.tables[job.table]);
      case 'bake':
        if (!this.ovens.includes(null)) return this.say('The oven is full');
        this.ovens[this.ovens.indexOf(null)] = { shape: job.shape, bakeLeft: this.data.bakeTime };
        return this.extendChain('bake');
      case 'pickUp': {
        const cake = this.ovens[job.oven];
        if (!cake) return this.say('The oven is empty');
        if (this.carrying.length >= MAX_CARRY) return this.say('Your hands are full');
        this.carrying.push({ shape: cake.shape });
        this.ovens[job.oven] = null;
        return this.extendChain('pickUp');
      }
      case 'frost': {
        const [plain] = this.toFrost;
        if (!plain) return this.say('You have no plain cake to frost');
        plain.frosting = job.colour;
        return this.extendChain('frost');
      }
      case 'bin': {
        if (!this.carrying.length) return this.say('You have nothing to throw away');
        this.putDown();
        this.happened.push('bin');
        return;
      }
      case 'cupcake': {
        const kids = [...this.queue, ...this.tables.flatMap(({ phase, guest }) => (guest && phase !== 'eating' ? [guest] : []))]
          .filter((guest) => guest.type === 'kid' && !guest.treated)
          .sort((a, b) => a.hearts - b.hearts);
        if (!kids.length) return this.say('No kid needs a cupcake');
        kids[0].treated = true;
        this.happened.push('cupcake');
        this.cheerUp(kids[0], CUPCAKE_HEARTS);
        return this.earn(this.data.cupcakePrice, 'Cupcake');
      }
      case 'case': {
        const stored = this.displayCase[job.slot];
        if (!stored && !this.carrying.length) return this.say('You have no cake to put there');
        if (stored && this.carrying.length >= MAX_CARRY) return this.say('Your hands are full');
        // No chain for this: moving one cake in and out would be free money.
        if (stored) this.carrying.push(stored);
        this.displayCase[job.slot] = stored ? null : this.putDown();
        this.happened.push('case');
        return;
      }
    }
  }

  /** Lets go of a cake nobody is waiting for before one that somebody is. */
  private putDown() {
    const unwanted = this.carrying.findIndex((cake) => !this.isWanted(cake));
    return this.carrying.splice(Math.max(unwanted, 0), 1)[0];
  }

  private useTable(table: Table) {
    const { guest } = table;
    if (!guest) return this.say('Drag a guest to this table first');
    switch (table.phase) {
      case 'ordering':
        table.phase = 'waiting';
        this.cheerUp(guest);
        return this.extendChain('order');
      case 'waiting': {
        const index = this.carrying.findIndex(
          (cake) => cake.shape === guest.shape && cake.frosting === guest.colour,
        );
        if (index < 0) return this.say(`They want a ${guest.shape} ${guest.colour} cake`);
        this.carrying.splice(index, 1);
        table.phase = 'eating';
        table.eatLeft = this.data.eatTime;
        this.cheerUp(guest);
        return this.extendChain('serve');
      }
      case 'eating':
        return this.say('They are still eating');
      case 'paying':
        this.earn(
          this.data.cakePrice +
            (guest.colour === table.seat ? this.data.seatBonus : 0) +
            Math.ceil(guest.hearts) * GUEST_TYPES[guest.type].tipPerHeart,
          'Paid',
        );
        this.served += 1;
        this.clear(table);
        return this.extendChain('collect');
    }
  }

  isWanted(cake: Cake) {
    return this.tables.some(
      ({ phase, guest }) =>
        phase === 'waiting' &&
        guest?.shape === cake.shape &&
        (!cake.frosting || cake.frosting === guest.colour),
    );
  }

  private say(text: string, why: Happening = 'refuse') {
    this.happened.push(why);
    this.notice = text;
    this.noticeEnds = this.time + NOTICE_SECONDS;
  }
}
