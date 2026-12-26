import type Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { voice } from '../audio/voice';
import { characterFrameKey } from '../art/characters';
import { MG, MG_CAR_COLORS, ROAD } from '../art/minigame';
import { burstPuff, burstStars, cloudTexture } from '../art/minigameFx';
import { RS, WT } from '../art/renderScale';
import { GAME_W, PALETTE } from '../config';
import { TrafficHelperModel, type THEvent } from '../systems/minigames';
import { MinigameScene } from './minigameKit';

const CROSS_X = 640;
const WAIT_Y = 505;
const ARRIVE_Y = 268;

/**
 * Traffic Helper, "Ducks Crossing" (Cop minigame, polished in spec 013).
 */
export class TrafficHelperScene extends MinigameScene {
  private model!: TrafficHelperModel;
  private light!: Phaser.GameObjects.Image;
  private lightHalo!: Phaser.GameObjects.Arc;
  private carImgs = new Map<number, Phaser.GameObjects.Image>();
  private carPrevX = new Map<number, number>();
  private brakeGlows = new Map<number, Phaser.GameObjects.Arc>();
  private walkerImgs = new Map<number, Phaser.GameObjects.Image>();
  private puffTimer = 0;

  constructor() {
    super('TrafficHelper');
  }

  protected defaultId(): string {
    return 'traffic-helper';
  }

  protected get score(): number {
    return this.model.score;
  }

  protected set score(v: number) {
    this.model.score = v;
  }

  override init(data: { id?: string; plays?: number; fails?: number; durationSec?: number }): void {
    super.init(data);
    this.model = new TrafficHelperModel(
      this.durationSec,
      this.plays,
      this.def.difficultyStepPerReplay,
    );
    this.carImgs = new Map();
    this.carPrevX = new Map();
    this.brakeGlows = new Map();
    this.walkerImgs = new Map();
    this.puffTimer = 0;
  }

  create(): void {
    this.cameras.main.setZoom(RS).setOrigin(0, 0);
    this.add
      .image(0, 0, MG.bg)
      .setOrigin(0, 0)
      .setScale(1 / RS);
    // Seamless shaded clouds drifting cleanly across the open sky.
    cloudTexture(this, 'mg-cloud', false, 0xffffff, 0xdff0ff);
    for (let i = 0; i < 3; i++) {
      const c = this.add
        .image(280 + i * 310, 118 + (i % 2) * 18, 'mg-cloud')
        .setScale((0.46 + i * 0.06) / RS)
        .setDepth(1);
      this.tweens.add({
        targets: c,
        x: c.x + 110,
        duration: 28000 + i * 6000,
        yoyo: true,
        repeat: -1,
        ease: 'Sine.easeInOut',
      });
    }
    // Pulsing glow behind the active signal lamp.
    this.lightHalo = this.add
      .circle(1090 + 65 * 0.92, 86 + 140 * 0.92, 50, PALETTE.grass, 0.25)
      .setDepth(4);
    this.tweens.add({
      targets: this.lightHalo,
      scale: { from: 0.92, to: 1.18 },
      alpha: { from: 0.16, to: 0.36 },
      duration: 620,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
    // Grounded traffic light resting cleanly on the far sidewalk pedestal!
    this.light = this.add
      .image(1090, 86, MG.light)
      .setOrigin(0, 0)
      .setScale(0.92 / RS)
      .setDepth(5);
    this.addTopBar('duck');

    // Tap anywhere (or press Space) to switch the light.
    this.input.on('pointerdown', () => this.toggle());
    this.input.keyboard?.on('keydown-SPACE', () => this.toggle());
    this.input.keyboard?.on('keydown-ENTER', () => this.toggle());

    voice.say('minigame-intro', { interrupt: true });
  }

  private toggle(): void {
    if (this.done) return;
    this.handle([this.model.toggleLight()]);
  }

  private handle(events: THEvent[]): void {
    for (const e of events) {
      if (e.type === 'light') {
        this.light.setTexture(e.red ? MG.lightRed : MG.light);
        this.lightHalo
          .setFillStyle(e.red ? PALETTE.fireRed : PALETTE.grass, 0.26)
          .setY(86 + (e.red ? 56 : 140) * 0.92);
        sfx.play('pop', e.red ? 0.8 : 1.2);
        this.tweens.add({
          ease: 'Quad.easeOut',
          targets: this.light,
          scaleY: 0.98 / RS,
          scaleX: 0.95 / RS,
          duration: 80,
          yoyo: true,
        });
      } else if (e.type === 'score') {
        sfx.play('quack', 1.1);
        const img = this.walkerImgs.get(e.walker);
        this.good(CROSS_X, ARRIVE_Y - 50);
        burstStars(this, CROSS_X, ARRIVE_Y - 26, 6, 56, 0.2, 18);
        if (img) {
          this.walkerImgs.delete(e.walker);
          this.tweens.add({
            ease: 'Quad.easeIn',
            targets: img,
            x: img.x + 260,
            y: img.y - 26,
            alpha: 0,
            duration: 900,
            onComplete: () => img.destroy(),
          });
        }
      } else if (e.type === 'miss') {
        sfx.play(e.reason === 'car' ? 'honk' : 'quack', e.reason === 'car' ? 1 : 0.7);
      } else if (e.type === 'scare') {
        // Honk! The walker flaps back to the kerb. Nobody is touched, ever.
        sfx.play('honk', 1.2);
        sfx.play('quack', 1.5, 0.8);
        const img = this.walkerImgs.get(e.walker);
        if (img) {
          burstPuff(this, img.x, WAIT_Y - 10, 0xffffff, 4, 42, 18, -16);
          img.y = WAIT_Y;
          this.tweens.add({
            ease: 'Quad.easeOut',
            targets: img,
            y: WAIT_Y - 46,
            duration: 130,
            yoyo: true,
            repeat: 1,
          });
          this.tweens.add({
            ease: 'Sine.easeInOut',
            targets: img,
            angle: { from: -14, to: 14 },
            duration: 70,
            yoyo: true,
            repeat: 3,
            onComplete: () => img.setAngle(0),
          });
        }
        if (e.hurt) {
          voice.say('th-scare', { minGapMs: 7000 });
          this.oops();
        }
      } else if (e.type === 'finished') {
        this.finish();
      }
    }
  }

  update(t: number, deltaMs: number): void {
    if (this.done) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    this.handle(this.model.update(dt));
    this.model.level = this.syncTopBar(this.model.elapsed, this.model.durationSec);
    this.sync(t / 1000, dt);
  }

  private sync(t: number, dt: number): void {
    const m = this.model;
    this.puffTimer += dt;
    const emitPuff = this.puffTimer >= 0.45;
    if (emitPuff) this.puffTimer = 0;

    // Cars with suspension bounce, brake glow when stopped, and gentle exhaust puffs.
    const seen = new Set<number>();
    for (const c of m.cars) {
      seen.add(c.id);
      let img = this.carImgs.get(c.id);
      let glow = this.brakeGlows.get(c.id);
      if (!img) {
        img = this.add
          .image(c.x, ROAD.laneY + 30, MG.car(c.id % MG_CAR_COLORS.length))
          .setOrigin(1, 0.95)
          .setScale(1 / RS)
          .setDepth(10);
        glow = this.add.circle(c.x - 130, ROAD.laneY - 12, 11, PALETTE.fireRed, 0).setDepth(11);
        this.carImgs.set(c.id, img);
        this.brakeGlows.set(c.id, glow);
        this.carPrevX.set(c.id, c.x);
      }
      const prev = this.carPrevX.get(c.id) ?? c.x;
      const moving = Math.abs(c.x - prev) > 0.25;
      this.carPrevX.set(c.id, c.x);
      const bounce = moving ? Math.sin(t * 22 + c.id) * 1.6 : Math.sin(t * 10 + c.id) * 0.5;
      img.setPosition(c.x, ROAD.laneY + 30 + bounce);
      if (glow) {
        glow.setPosition(c.x - 130, ROAD.laneY - 11 + bounce);
        glow.setAlpha(!moving && m.red ? 0.45 + Math.sin(t * 8) * 0.12 : 0);
      }
      if (emitPuff && c.x > 160 && c.x < GAME_W + 40 && Math.random() < 0.45) {
        const puff = this.add
          .circle(c.x - 140, ROAD.laneY + 14, 6, 0xeef2f7, 0.72)
          .setStrokeStyle(1.8, PALETTE.outline, 0.55)
          .setDepth(9);
        this.tweens.add({
          targets: puff,
          x: puff.x - 26,
          y: puff.y - 16,
          scale: 1.8,
          alpha: 0,
          duration: 500,
          ease: 'Quad.easeOut',
          onComplete: () => puff.destroy(),
        });
      }
    }
    for (const [id, img] of this.carImgs) {
      if (!seen.has(id)) {
        img.destroy();
        this.carImgs.delete(id);
        this.brakeGlows.get(id)?.destroy();
        this.brakeGlows.delete(id);
        this.carPrevX.delete(id);
      }
    }
    // Walkers: queue on the near sidewalk, cross up the crosswalk with a cheerful waddle.
    let queue = 0;
    for (const w of m.walkers) {
      let img = this.walkerImgs.get(w.id);
      if (!img) {
        img =
          w.kind === 'duck'
            ? this.add.image(CROSS_X - 80 * 6, WAIT_Y, MG.duck).setScale(0.92 / RS)
            : this.add
                .image(
                  CROSS_X - 80 * 6,
                  WAIT_Y,
                  characterFrameKey(w.id % 2 ? 'walkerGreen' : 'walkerRed', 'SE', 0),
                )
                .setScale(1.3 / WT);
        img.setOrigin(0.5, 0.9).setDepth(12);
        this.walkerImgs.set(w.id, img);
      }
      let tx: number;
      if (w.state === 'crossing') {
        tx = CROSS_X;
        const hop = w.kind === 'duck' ? Math.abs(Math.sin(w.t * Math.PI * 10)) * 5 : 0;
        img.y = WAIT_Y + (ARRIVE_Y - WAIT_Y) * w.t - hop;
        if (w.kind === 'duck') {
          img.setTexture(MG.duck);
          img.setAngle(Math.sin(w.t * Math.PI * 10) * 6);
        } else
          img.setTexture(
            characterFrameKey(
              w.id % 2 ? 'walkerGreen' : 'walkerRed',
              'NE',
              Math.floor(w.t * 8) % 2 ? 1 : 2,
            ),
          );
      } else {
        tx = CROSS_X - 80 * queue;
        queue++;
        if (w.kind === 'duck') {
          img.setTexture(w.waitedFor > 5 ? MG.duckSad : MG.duck);
          if (!this.tweens.isTweening(img)) {
            const speed = w.waitedFor > 5 ? 9 : 3.5;
            img.setAngle(Math.sin(t * speed + w.id) * (w.waitedFor > 5 ? 5 : 2));
          }
        }
        if (!this.tweens.isTweening(img)) img.y += (WAIT_Y - img.y) * 0.15;
      }
      img.x += (tx - img.x) * 0.15;
    }
  }

  /** Test hook: the light and who is where. */
  debugTraffic() {
    return {
      red: this.model.red,
      crossing: this.model.walkers.filter((w) => w.state === 'crossing').length,
      waiting: this.model.walkers.filter((w) => w.state === 'waiting').length,
      scares: this.model.scares,
    };
  }

  /** Test hook: switch the light. */
  debugToggle(): void {
    this.toggle();
  }
}
