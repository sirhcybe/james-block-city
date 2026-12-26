import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { voice } from '../audio/voice';
import { landSquash } from '../art/anim';
import { burstPuff, burstStars, pulseRing } from '../art/minigameFx';
import { RS } from '../art/renderScale';
import {
  addScenery,
  coneTexture,
  craneMastTexture,
  jibTexture,
  slabTexture,
  stackBlockTexture,
} from '../art/scenery';
import { GAME_H, GAME_W, PALETTE } from '../config';
import { BlockStackModel, type BSEvent } from '../systems/builderMinigames';
import { drawBackdrop, MinigameScene } from './minigameKit';
import { centerStageCamera, STAGE_BLEED } from './stageCamera';

const GROUND = 660;
const BLOCK_H = 46;
const HOOK_Y = 176;
const COLORS = [PALETTE.fireRed, PALETTE.builderYellow, PALETTE.harborTeal, PALETTE.policeBlue];

/**
 * Block Stack (Builder minigame, polished in spec 013).
 */
export class BlockStackScene extends MinigameScene {
  private model!: BlockStackModel;
  private hanging!: Phaser.GameObjects.Image;
  private rope!: Phaser.GameObjects.Graphics;
  private stack!: Phaser.GameObjects.Container;
  private mastBeacon!: Phaser.GameObjects.Arc;
  private prevBlockX = 0;
  private smoothTilt = 0;

  constructor() {
    super('BlockStack');
  }

  protected defaultId(): string {
    return 'block-stack';
  }

  protected get score(): number {
    return this.model.score;
  }

  protected set score(v: number) {
    this.model.score = v;
  }

  override init(data: { id?: string; plays?: number; durationSec?: number }): void {
    super.init(data);
    this.model = new BlockStackModel(
      this.durationSec,
      this.plays,
      this.def.difficultyStepPerReplay,
    );
    this.prevBlockX = 0;
    this.smoothTilt = 0;
  }

  create(): void {
    centerStageCamera(this);
    drawBackdrop(this, 'site');

    // Ground site strip, wooden fence & safety cones anchoring the construction yard.
    const yard = this.add.graphics();
    yard
      .fillStyle(0xb98a5a, 1)
      .fillRect(-STAGE_BLEED, GROUND + 10, GAME_W + STAGE_BLEED * 2, GAME_H + STAGE_BLEED - GROUND);
    yard.fillStyle(0x9a6f43, 1).fillRect(-STAGE_BLEED, GROUND + 10, GAME_W + STAGE_BLEED * 2, 7);
    // Subtle construction pebbles on the ground strip.
    yard.fillStyle(0x9a6f43, 0.7);
    for (const [px, py, r] of [
      [140, GROUND + 30, 6],
      [340, GROUND + 38, 5],
      [920, GROUND + 32, 7],
      [1100, GROUND + 40, 5],
      [1190, GROUND + 26, 6],
    ] as const) {
      yard.fillCircle(px, py, r);
    }
    // Small hazard fence on the right side of the yard.
    yard.lineStyle(4, PALETTE.outline, 1);
    for (const fx of [976, 1086]) {
      yard.fillStyle(0xc98a4b, 1).fillRect(fx, GROUND - 42, 12, 54);
      yard.strokeRect(fx, GROUND - 42, 12, 54);
    }
    yard.fillStyle(PALETTE.builderYellow, 1).fillRect(960, GROUND - 34, 154, 16);
    yard.fillStyle(PALETTE.outline, 1);
    for (let sx = 972; sx < 1098; sx += 38) {
      yard.fillTriangle(sx, GROUND - 18, sx + 16, GROUND - 18, sx + 22, GROUND - 34);
      yard.fillTriangle(sx, GROUND - 18, sx + 6, GROUND - 34, sx + 22, GROUND - 34);
    }
    yard.strokeRect(960, GROUND - 34, 154, 16);

    // Spare tidy block pile neatly on the left yard (stud-free).
    this.add
      .image(236, GROUND - 6, stackBlockTexture(this, 88, 32, PALETTE.harborTeal))
      .setScale(1 / RS);
    this.add
      .image(236, GROUND - 38, stackBlockTexture(this, 88, 32, PALETTE.fireRed))
      .setScale(1 / RS);
    addScenery(this, coneTexture(this), 344, GROUND - 38);
    addScenery(this, coneTexture(this), 900, GROUND - 38);

    // Tower crane mast & cab cleanly anchored on the right edge (zero overlap with hearts/pill!).
    addScenery(this, jibTexture(this, 960, 26), 216, 96).setFlipX(true);
    const mast = addScenery(this, craneMastTexture(this, GAME_H - 96), 1070, 70);
    mast.setFlipX(true);
    this.mastBeacon = this.add.circle(1127, 78, 12, PALETTE.fireRed, 0.25).setDepth(5);
    this.tweens.add({
      targets: this.mastBeacon,
      alpha: { from: 0.08, to: 0.55 },
      scale: { from: 0.85, to: 1.35 },
      duration: 650,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.stack = this.add.container(GAME_W / 2, 0).setDepth(4);
    const ground = this.add.image(0, GROUND, slabTexture(this, 360, 30)).setScale(1 / RS);
    this.stack.add(ground);
    this.rope = this.add.graphics().setDepth(6);
    this.hanging = this.add
      .image(GAME_W / 2, HOOK_Y, this.blockKey(0))
      .setScale(1 / RS)
      .setDepth(5);
    this.addTopBar('crane');
    voice.say('bs-intro', { interrupt: true });
    this.input.on('pointerdown', () => this.handle(this.model.drop()));
    this.input.keyboard?.on('keydown-SPACE', () => this.handle(this.model.drop()));
  }

  /** Texture for the n-th block's colour. */
  private blockKey(n: number): string {
    return stackBlockTexture(this, 150, BLOCK_H, COLORS[n % COLORS.length]!);
  }

  private topY(h: number): number {
    return GROUND - 15 - BLOCK_H / 2 - (h - 1) * BLOCK_H;
  }

  private handle(e: BSEvent | null): void {
    if (!e || e.type === 'finished') return;
    const x = GAME_W / 2 + e.x;
    const fallingKey = this.hanging.texture.key;
    const falling = this.add
      .image(x, HOOK_Y, fallingKey)
      .setScale(1 / RS)
      .setAngle(this.smoothTilt)
      .setDepth(5);
    this.hanging.setTexture(this.blockKey(this.model.score + 1));
    if (e.type === 'stacked') {
      const y = this.topY(e.height) + this.stack.y;
      const centered = Math.abs(e.x) < 16;
      this.tweens.add({
        targets: falling,
        y,
        angle: 0,
        duration: 320,
        ease: 'Quad.easeIn',
        onComplete: () => {
          falling.destroy();
          const b = this.add.image(e.x, this.topY(e.height), fallingKey).setScale(1 / RS);
          this.stack.add(b);
          landSquash(this, b, 0.14, 80);
          // Dust puff on landing at both corners.
          burstPuff(this, x - 56, y + BLOCK_H / 2 - 2, 0xf3e3c0, 3, 28, 12, -14);
          burstPuff(this, x + 56, y + BLOCK_H / 2 - 2, 0xf3e3c0, 3, 28, 12, -14);
          if (centered) {
            pulseRing(this, x, y, 48, PALETTE.coinGold, 6, 15);
            burstStars(this, x, y - 10, 6, 68, 0.22, 16);
          }
          sfx.play('thunk');
          this.good(x, y - 40);
          // Scroll the tower down so the top stays comfortably in view.
          const want = Math.max(0, (e.height - 6) * BLOCK_H);
          this.tweens.add({ ease: 'Quad.easeOut', targets: this.stack, y: want, duration: 300 });
        },
      });
      voice.say('bs-stack', { minGapMs: 2500 });
    } else {
      burstPuff(this, x, HOOK_Y + 20, 0xffffff, 4, 38, 12, -10);
      this.tweens.add({
        targets: falling,
        y: GAME_H + 80,
        angle: e.x > 0 ? 160 : -160,
        x: x + (e.x > 0 ? 160 : -160),
        duration: 700,
        ease: 'Quad.easeIn',
        onComplete: () => falling.destroy(),
      });
      sfx.play('boing', 1.2, 0.6);
      voice.say('bs-bounce', { minGapMs: 4000 });
      this.oops();
    }
  }

  update(_t: number, deltaMs: number): void {
    if (this.done) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    for (const e of this.model.update(dt)) if (e.type === 'finished') this.finish();
    const x = GAME_W / 2 + this.model.blockX;
    // Gentle pendulum sway proportional to trolley velocity.
    const vx = dt > 0 ? (this.model.blockX - this.prevBlockX) / dt : 0;
    this.prevBlockX = this.model.blockX;
    const targetTilt = Phaser.Math.Clamp(-vx * 0.025, -7, 7);
    this.smoothTilt += (targetTilt - this.smoothTilt) * Math.min(1, dt * 10);

    this.hanging.setPosition(x, HOOK_Y).setAngle(this.smoothTilt);
    // Detailed trolley with steel wheels, sheave, braided cable & hazard-striped hook block.
    const g = this.rope;
    g.clear();
    // Wheels sitting on the jib bottom boom.
    for (const wx of [x - 16, x + 16]) {
      g.fillStyle(PALETTE.outline, 1).fillCircle(wx, 118, 7);
      g.fillStyle(0xc9ced8, 1).fillCircle(wx, 118, 3.5);
    }
    // Trolley chassis.
    g.fillStyle(PALETTE.outline, 1).fillRoundedRect(x - 28, 116, 56, 17, 5);
    g.fillStyle(0xd9dce3, 1).fillRoundedRect(x - 24, 119, 48, 11, 3);
    // Pulley cable.
    g.lineStyle(6, PALETTE.outline, 1).lineBetween(x, 130, x, HOOK_Y - BLOCK_H / 2 - 12);
    g.lineStyle(2.5, 0x8a8fa0, 1).lineBetween(x, 130, x, HOOK_Y - BLOCK_H / 2 - 12);
    // Hazard-striped chunky hook clamp above the hanging block.
    g.fillStyle(PALETTE.outline, 1).fillRoundedRect(x - 18, HOOK_Y - BLOCK_H / 2 - 15, 36, 15, 4);
    g.fillStyle(PALETTE.builderYellow, 1).fillRoundedRect(
      x - 15,
      HOOK_Y - BLOCK_H / 2 - 12,
      30,
      9,
      2,
    );
    g.fillStyle(PALETTE.outline, 1).fillRect(x - 6, HOOK_Y - BLOCK_H / 2 - 12, 6, 9);
    g.fillRect(x + 6, HOOK_Y - BLOCK_H / 2 - 12, 6, 9);
    // Side clamp jaws.
    g.lineStyle(4, PALETTE.outline, 1);
    g.lineBetween(x - 12, HOOK_Y - BLOCK_H / 2 - 2, x - 20, HOOK_Y - BLOCK_H / 2 + 8);
    g.lineBetween(x + 12, HOOK_Y - BLOCK_H / 2 - 2, x + 20, HOOK_Y - BLOCK_H / 2 + 8);

    this.model.level = this.syncTopBar(this.model.elapsed, this.model.durationSec);
  }
}
