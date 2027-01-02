import { Geom, type GameObjects, type Scene } from 'phaser';
import { MAX_HEARTS, type Guest, type Point } from '../sim/level';
import type { Effects } from './scenery';
import { addCard } from './style';

// Places for a standing guest are the middle of the picture, and the feet are this far below.
const FEET = 68;
const DOORWAY = { x: 110, y: 154 };
const OUTSIDE = { x: 110, y: 140 };
/** Newcomers walk down beside the queue, and everyone leaves along it. */
const LANE = 150;
/** Seconds seen through the glass, and seconds in the air on the way to a seat or up from it. */
const AT_GLASS = 0.4;
const HOP = 0.24;
/** In pixels: a second of walking, a second of storming out, and one step. */
const WALK = 340;
const STORM = 470;
const STEP = 24;
/** A seated guest is drawn bigger than one in the queue. */
const SEATED_SCALE = 1.4;

/** One guest on screen, from the door to the door. The rules know nothing of the walking. */
export class GuestView {
  readonly body: GameObjects.Image;
  private legs: GameObjects.Image;
  private tag: GameObjects.Rectangle;
  private hearts: GameObjects.Image;
  private at: Point = { ...OUTSIDE };
  private age = 0;
  private entering = true;
  private moving = false;
  private stride = 0;
  private hop?: { from: Point; time: number };
  private seat?: Point;
  private route: Point[] = [];
  private outside = 0;
  private mood = 'happy';
  /** A short wobble, for landing in a seat, a new mood or a bite. */
  private wobble = { size: 0, time: 0 };

  constructor(
    scene: Scene,
    private guest: Guest,
    private effects: Effects,
  ) {
    this.legs = scene.add.image(0, 0, 'art', this.legsFrame(0));
    this.body = scene.add.image(0, 0, 'art', this.frame('-queue')).setInteractive({
      draggable: true,
      useHandCursor: true,
      // Sized by the scene, to fit the queue.
      hitArea: new Geom.Rectangle(),
      hitAreaCallback: Geom.Rectangle.Contains,
    });
    this.tag = addCard(scene, 0, 0, 120, 32);
    this.hearts = scene.add.image(0, 0, 'art', 'hearts-5');
  }

  /** In or near the doorway, on the way through it. */
  get atDoor() {
    return (this.entering || this.leaving) && Math.hypot(this.at.x - DOORWAY.x, this.at.y - DOORWAY.y) < 50;
  }

  private get leaving() {
    return this.outside > 0 || this.route.length > 0;
  }

  waitInQueue(place: Point, dragTo: Point | undefined, dt: number) {
    this.age += dt;
    const atGlass = this.age < AT_GLASS;
    let scale = 1;
    if (dragTo) {
      this.entering = false;
      this.at = { ...dragTo };
      this.moving = true;
      this.stride += dt * 150;
    } else if (atGlass) {
      const near = this.age / AT_GLASS;
      this.at.y = OUTSIDE.y + (DOORWAY.y - OUTSIDE.y) * near;
      this.moving = true;
      this.stride += dt * 150;
      scale = 0.85 + 0.15 * near;
    } else {
      const beside = this.entering && Math.abs(place.y - this.at.y) > 4;
      if (this.walk(beside ? { x: LANE, y: place.y } : place, WALK, dt) && !beside) this.entering = false;
    }
    // Newcomers pass behind the queue, so a tap there still grabs the guest who was waiting.
    this.body.setAlpha(Math.min(1, this.age / 0.2)).setDepth(dragTo ? 10 : atGlass ? -2 : this.entering ? -0.5 : 0);
    this.watchMood(this.guest.hearts, dt);
    this.stand(scale, 4);
    const tag = dragTo ? place : this.at;
    for (const part of [this.tag, this.hearts]) part.setVisible(!atGlass).setPosition(tag.x + 88, tag.y - 28);
    this.showHearts();
  }

  sit(seat: Point, slip: Point, eating: boolean, dt: number) {
    if (!this.seat) this.hop = { from: { ...this.at }, time: 0 };
    this.seat = seat;
    this.tag.setVisible(false);
    // Patience waits while they eat, and the order is done.
    this.hearts.setVisible(!eating).setPosition(slip.x, slip.y + 30).setDepth(2.5).setScale(0.88);
    this.showHearts();
    if (this.hop) {
      if (!this.fly(seat, 1, SEATED_SCALE, dt)) return;
      this.shake(-0.14);
    }
    this.watchMood(eating ? MAX_HEARTS : this.guest.hearts, dt);
    const spring = this.spring();
    const t = this.body.scene.time.now;
    // Someone eating bobs, someone about to leave shakes, and everyone else just breathes.
    const shaking = !eating && this.guest.hearts <= 1.5 ? 1.5 * Math.sin(t / 28) : 0;
    const bob = eating ? 2 * Math.abs(Math.sin(t / 150)) : 0.8 * Math.sin(t / 600);
    this.legs.setVisible(false);
    // The table's edge cuts the picture off at the bottom, so that is where it must not move.
    this.body
      .setFrame(this.frame(''))
      .setDepth(1)
      .setAngle(0)
      .setScale(1 - spring / 2, 1 + spring)
      .setPosition(seat.x + shaking, seat.y - bob - 100 * spring);
  }

  /** The cake is here. The happier the guest, the more hearts. */
  cheer() {
    this.shake(0.2);
    if (this.seat) this.effects.love.emitParticleAt(this.seat.x, this.seat.y - 60, 1 + Math.ceil(this.guest.hearts));
  }

  shake(size: number) {
    this.wobble = { size, time: 0 };
  }

  /** Starts the way out: happy after a cake, or storming off. */
  leave() {
    this.body.disableInteractive().setDepth(4).setAlpha(1);
    for (const part of [this.tag, this.hearts]) part.destroy();
    this.entering = false;
    this.mood = this.guest.hearts > 0 ? 'happy' : 'angry';
    if (this.seat) {
      const aisle = this.seat.y + (this.seat.y < 300 ? 120 : 90);
      this.hop = { from: this.seat, time: 0 };
      this.route = [{ x: this.seat.x - 121, y: aisle }, { x: 225, y: aisle }, DOORWAY];
    } else this.route = [{ x: LANE, y: this.at.y }, DOORWAY];
  }

  /** Returns true once the guest is out in the rain. */
  walkOut(dt: number) {
    const angry = this.mood === 'angry';
    if (this.hop) {
      this.fly(this.route[0], SEATED_SCALE, 1, dt);
      return false;
    }
    if (this.route.length) {
      const steps = Math.floor(this.stride / STEP);
      if (this.walk(this.route[0], angry ? STORM : WALK, dt)) this.route.shift();
      if (angry && Math.floor(this.stride / STEP) > steps) this.effects.puffs.emitParticleAt(this.at.x, this.at.y + FEET, 1);
      if (!this.route.length) this.outside = 0.01;
    } else {
      this.outside += dt;
      this.at.y = DOORWAY.y - 40 * this.outside;
      this.moving = true;
      this.stride += dt * 150;
      this.body.setDepth(-2).setAlpha(Math.max(0, 1 - this.outside / AT_GLASS));
    }
    this.stand(1, angry ? 8 : 5);
    if (this.outside < AT_GLASS) return false;
    this.body.destroy();
    this.legs.destroy();
    return true;
  }

  private walk(to: Point, speed: number, dt: number) {
    const [dx, dy] = [to.x - this.at.x, to.y - this.at.y];
    const left = Math.hypot(dx, dy);
    const far = Math.min(left, speed * dt);
    if (left) this.at = { x: this.at.x + (dx * far) / left, y: this.at.y + (dy * far) / left };
    this.stride += far;
    this.moving = left > 0.5;
    return left <= far;
  }

  /** In an arc between the floor and a seat. Returns true on landing. */
  private fly(to: Point, scaleFrom: number, scaleTo: number, dt: number) {
    const hop = this.hop!;
    hop.time += dt;
    const k = Math.min(1, hop.time / HOP);
    this.at = { x: hop.from.x + (to.x - hop.from.x) * k, y: hop.from.y + (to.y - hop.from.y) * k - 46 * Math.sin(Math.PI * k) };
    this.moving = true;
    this.stride += dt * 200;
    this.body.setDepth(4).setAlpha(1);
    this.stand(scaleFrom + (scaleTo - scaleFrom) * k, 0);
    if (k === 1) this.hop = undefined;
    return k === 1;
  }

  private stand(scale: number, bounce: number) {
    const swing = this.moving ? Math.sin((Math.PI * this.stride) / STEP) : 0;
    const spring = this.spring();
    this.body
      .setFrame(this.frame('-queue'))
      .setAngle(3 * swing)
      .setScale(scale * (1 - spring / 2), scale * (1 + spring))
      .setPosition(this.at.x, this.at.y - bounce * Math.abs(swing) - 72 * scale * spring);
    this.legs
      .setVisible(true)
      .setFrame(this.legsFrame(this.moving ? 1 + (Math.floor(this.stride / STEP) % 2) : 0))
      .setPosition(this.at.x, this.at.y + 42 * scale)
      .setScale(scale)
      .setAlpha(this.body.alpha)
      .setDepth(this.body.depth - 0.01);
  }

  private watchMood(hearts: number, dt: number) {
    this.wobble.time += dt;
    const mood = hearts > 3 ? 'happy' : hearts > 1.5 ? 'bored' : 'angry';
    if (mood !== this.mood) this.shake(mood === 'happy' ? 0.1 : -0.1);
    this.mood = mood;
  }

  private spring() {
    const { size, time } = this.wobble;
    return size * Math.exp(-7 * time) * Math.cos(20 * time);
  }

  private showHearts() {
    this.hearts.setFrame(`hearts-${Math.min(MAX_HEARTS, Math.max(0, Math.ceil(this.guest.hearts)))}`);
  }

  private frame(pose: '' | '-queue') {
    return `${this.guest.type}-${this.guest.colour}-${this.mood}${pose}`;
  }

  private legsFrame(step: number) {
    return `legs-${this.guest.type}-${this.guest.colour}-${step}`;
  }
}
