export type Shape = 'round' | 'square';
export type Colour = 'pink' | 'blue';
export type Point = { x: number; y: number };
export type Cake = { shape: Shape; frosting?: Colour };
/** A guest always orders frosting in their outfit colour. */
export type Guest = { colour: Colour; shape: Shape; arrives: number };
export type Table = {
  seat: Colour;
  phase: 'empty' | 'ordering' | 'waiting' | 'eating' | 'paying';
  guest?: Guest;
  eatLeft: number;
};
export type Job =
  | { kind: 'table'; table: number }
  | { kind: 'bake'; shape: Shape }
  | { kind: 'pickUp' }
  | { kind: 'frost'; colour: Colour }
  | { kind: 'bin' };
export type LevelData = {
  walkSpeed: number;
  bakeTime: number;
  eatTime: number;
  cakePrice: number;
  seatBonus: number;
  start: Point;
  spots: { tables: Point[]; oven: Point; frosting: Point; bin: Point };
  seats: Colour[];
  guests: Guest[];
};

export const MAX_CARRY = 2;
export const MAX_JOBS = 6;
const NOTICE_SECONDS = 2.5;

export class Level {
  time = 0;
  money = 0;
  served = 0;
  notice = '';
  queue: Guest[] = [];
  tables: Table[];
  oven: { shape: Shape; bakeLeft: number } | null = null;
  carrying: Cake[] = [];
  jobs: Job[] = [];
  player: Point;
  private coming: Guest[];
  private noticeEnds = 0;

  constructor(readonly data: LevelData) {
    this.player = { ...data.start };
    this.coming = [...data.guests];
    this.tables = data.seats.map((seat) => ({ seat, phase: 'empty', eatLeft: 0 }));
  }

  get finished() {
    return this.served === this.data.guests.length;
  }

  seat(guest: Guest, tableIndex: number) {
    const table = this.tables[tableIndex];
    if (!this.queue.includes(guest)) return;
    if (table.phase !== 'empty') return this.say('That table is taken');
    this.queue = this.queue.filter((g) => g !== guest);
    table.guest = guest;
    table.phase = 'ordering';
  }

  addJob(job: Job) {
    if (this.jobs.length >= MAX_JOBS) return this.say('Too many clicks waiting');
    this.jobs.push(job);
  }

  cancelJob(job: Job) {
    this.jobs = this.jobs.filter((j) => j !== job);
  }

  update(dt: number) {
    this.time += dt;
    if (this.time >= this.noticeEnds) this.notice = '';
    while (this.coming.length && this.coming[0].arrives <= this.time) {
      this.queue.push(this.coming.shift()!);
    }
    for (const table of this.tables) {
      if (table.phase !== 'eating') continue;
      table.eatLeft -= dt;
      if (table.eatLeft <= 0) table.phase = 'paying';
    }
    if (this.oven) this.oven.bakeLeft = Math.max(0, this.oven.bakeLeft - dt);
    this.work(dt);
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
      if (job.kind === 'pickUp' && this.oven && this.oven.bakeLeft > 0) return;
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
        return spots.bin;
    }
  }

  private perform(job: Job) {
    switch (job.kind) {
      case 'table':
        return this.useTable(this.tables[job.table]);
      case 'bake':
        if (this.oven) return this.say('The oven is full');
        this.oven = { shape: job.shape, bakeLeft: this.data.bakeTime };
        return;
      case 'pickUp':
        if (!this.oven) return this.say('The oven is empty');
        if (this.carrying.length >= MAX_CARRY) return this.say('Your hands are full');
        this.carrying.push({ shape: this.oven.shape });
        this.oven = null;
        return;
      case 'frost': {
        const plain = this.carrying.find((cake) => !cake.frosting);
        if (!plain) return this.say('You have no plain cake to frost');
        plain.frosting = job.colour;
        return;
      }
      case 'bin': {
        if (!this.carrying.length) return this.say('You have nothing to throw away');
        // Throw away a cake nobody is waiting for before one that somebody is.
        const unwanted = this.carrying.findIndex((cake) => !this.isWanted(cake));
        this.carrying.splice(Math.max(unwanted, 0), 1);
        return;
      }
    }
  }

  private useTable(table: Table) {
    const { guest } = table;
    if (!guest) return this.say('Drag a guest to this table first');
    switch (table.phase) {
      case 'ordering':
        table.phase = 'waiting';
        return;
      case 'waiting': {
        const index = this.carrying.findIndex(
          (cake) => cake.shape === guest.shape && cake.frosting === guest.colour,
        );
        if (index < 0) return this.say(`They want a ${guest.shape} ${guest.colour} cake`);
        this.carrying.splice(index, 1);
        table.phase = 'eating';
        table.eatLeft = this.data.eatTime;
        return;
      }
      case 'eating':
        return this.say('They are still eating');
      case 'paying':
        this.money += this.data.cakePrice + (guest.colour === table.seat ? this.data.seatBonus : 0);
        this.served += 1;
        table.phase = 'empty';
        table.guest = undefined;
    }
  }

  private isWanted(cake: Cake) {
    return this.tables.some(
      ({ phase, guest }) =>
        phase === 'waiting' &&
        guest?.shape === cake.shape &&
        (!cake.frosting || cake.frosting === guest.colour),
    );
  }

  private say(text: string) {
    this.notice = text;
    this.noticeEnds = this.time + NOTICE_SECONDS;
  }
}
