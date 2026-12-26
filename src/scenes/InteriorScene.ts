import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { voice } from '../audio/voice';
import { bakeCanvas, circlePath, clipped, css, paint, polyPath, roundRectPath } from '../art/bake';
import { darken, lighten } from '../art/color';
import { HUD } from '../art/hud';
import { iconKey } from '../art/menu';
import {
  burstConfetti,
  burstDroplets,
  burstPuff,
  burstSparks,
  burstStars,
  drawSeamlessCloud,
  drawWoodGrain,
  sprayArc,
} from '../art/minigameFx';
import { RS } from '../art/renderScale';
import { addScenery, toastTexture } from '../art/scenery';
import { GAME_H, GAME_W, PALETTE } from '../config';
import { EV } from './keys';
import { centerStageCamera, STAGE_BLEED } from './stageCamera';

/** One grumpy little flame in a room, put out with two sprays. */
interface RoomFlame {
  x: number;
  y: number;
  hp: number;
  img: Phaser.GameObjects.Image;
  glow: Phaser.GameObjects.Arc;
}

/** Tap target size around each flame (logical px). */
const FLAME_HIT = 170;
const KITCHEN_BG = 'interior-kitchen-bg';

const ROOMS: Record<string, { x: number; y: number }[]> = {
  kitchen: [
    { x: 420, y: 368 }, // the toaster
    { x: 820, y: 222 }, // the curtain
    { x: 1010, y: 392 }, // the frying pan
  ],
};

/**
 * Inside a building (spec 004, transformed into a cozy detailed kitchen in spec 013).
 */
export class InteriorScene extends Phaser.Scene {
  private room = 'kitchen';
  private flames: RoomFlame[] = [];
  private done = false;
  private emberTimer = 0;
  private left = false;

  constructor() {
    super('Interior');
  }

  init(data: { room?: string }): void {
    this.room = data.room ?? 'kitchen';
    this.flames = [];
    this.done = false;
    this.emberTimer = 0;
    this.left = false;
  }

  private bakeKitchen(): void {
    if (this.textures.exists(KITCHEN_BG)) return;
    const OL = PALETTE.outline;
    bakeCanvas(this, KITCHEN_BG, GAME_W * RS, GAME_H * RS, (ctx) => {
      ctx.scale(RS, RS);
      // Wall, wallpaper stripes, baseboard & hardwood floor are drawn full-bleed in create().
      // Soft ceiling pendant lamp cone & cord.
      ctx.fillStyle = css(0xfff8c4, 0.22);
      polyPath(ctx, [
        [520, 82],
        [620, 82],
        [800, 520],
        [340, 520],
      ]);
      ctx.fill();
      ctx.strokeStyle = css(OL);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(570, 0);
      ctx.lineTo(570, 62);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(570, 82, 46, Math.PI, 0);
      ctx.closePath();
      paint(ctx, PALETTE.harborTeal, OL, 4.5);
      circlePath(ctx, 570, 82, 11);
      paint(ctx, 0xfff5b0, OL, 3);

      // Cute wall clock on the left wall above the counter.
      circlePath(ctx, 320, 178, 36);
      paint(ctx, 0xffffff, OL, 4.5);
      circlePath(ctx, 320, 178, 29);
      paint(ctx, 0xf2f6fc, null);
      ctx.strokeStyle = css(OL);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(320, 178);
      ctx.lineTo(320, 158);
      ctx.moveTo(320, 178);
      ctx.lineTo(336, 184);
      ctx.stroke();
      circlePath(ctx, 320, 178, 3.5);
      paint(ctx, PALETTE.fireRed, null);

      // Floating wooden wall shelf with cute mug & plate above the counter.
      roundRectPath(ctx, 412, 240, 176, 14, 4);
      paint(ctx, 0xc98a4b, OL, 4);
      // Plate.
      circlePath(ctx, 464, 214, 24);
      paint(ctx, 0xffffff, OL, 3.5);
      circlePath(ctx, 464, 214, 15);
      paint(ctx, PALETTE.windowBlue, null, 0, 0.35);
      // Mug.
      roundRectPath(ctx, 514, 206, 28, 32, 5);
      paint(ctx, PALETTE.coinGold, OL, 3.5);
      ctx.strokeStyle = css(OL);
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(542, 222, 8, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();
      // Tiny potted herb on the shelf.
      polyPath(ctx, [
        [560, 238],
        [554, 218],
        [578, 218],
        [572, 238],
      ]);
      paint(ctx, 0xd86b4a, OL, 3);
      circlePath(ctx, 566, 212, 10);
      paint(ctx, 0x52b74a, OL, 3);

      // Pastel tile backsplash continuously behind counter & stove.
      for (let row = 0; row < 3; row++) {
        for (let col = 0; col < 15; col++) {
          const tx = 250 + col * 58;
          const ty = 326 + row * 34;
          ctx.fillStyle = css((row + col) % 2 === 0 ? 0xe5f4fb : 0xffffff);
          ctx.fillRect(tx, ty, 58, 34);
          ctx.strokeStyle = css(0xbdd5e6);
          ctx.lineWidth = 2;
          ctx.strokeRect(tx, ty, 58, 34);
        }
      }

      // Baseboard & hardwood plank floor are drawn full-bleed in create() for seamless edges.

      // Welcome mat by the door.
      roundRectPath(ctx, 48, 536, 146, 30, 8);
      paint(ctx, PALETTE.harborTeal, OL, 3.5);
      roundRectPath(ctx, 58, 542, 126, 18, 5);
      paint(ctx, lighten(PALETTE.harborTeal, 0.22), null);

      // Paneled wooden door (left) with brass doorknob & tiny glass pane.
      roundRectPath(ctx, 54, 286, 132, 234, 8);
      paint(ctx, 0xb87b45, null);
      clipped(ctx, () => {
        ctx.fillStyle = css(darken(0xb87b45, 0.14));
        ctx.fillRect(160, 286, 26, 234);
        drawWoodGrain(ctx, 54, 286, 132, 234, darken(0xb87b45, 0.3), 4, 0.25);
      });
      roundRectPath(ctx, 54, 286, 132, 234, 8);
      paint(ctx, null, OL, 5);
      roundRectPath(ctx, 76, 308, 88, 72, 6);
      paint(ctx, PALETTE.windowBlue, OL, 4);
      ctx.strokeStyle = css(0xffffff, 0.8);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(88, 368);
      ctx.lineTo(108, 322);
      ctx.stroke();
      roundRectPath(ctx, 76, 404, 88, 92, 6);
      paint(ctx, darken(0xb87b45, 0.08), OL, 3.5);
      circlePath(ctx, 162, 412, 8);
      paint(ctx, PALETTE.coinGold, OL, 3);

      // Kitchen cabinet counter (left-middle) with doors, gold knobs & wood bevel top.
      roundRectPath(ctx, 256, 422, 348, 98, 6);
      paint(ctx, 0xffffff, OL, 5);
      for (let i = 0; i < 3; i++) {
        const dx = 268 + i * 112;
        roundRectPath(ctx, dx, 438, 100, 72, 6);
        paint(ctx, 0xf2f6fc, 0xb8c2d4, 3);
        circlePath(ctx, dx + 82, 474, 4.5);
        paint(ctx, PALETTE.coinGold, OL, 2);
      }
      // Wooden countertop overhang.
      roundRectPath(ctx, 246, 412, 368, 16, 6);
      paint(ctx, 0xc98a4b, OL, 4.5);

      // Framed window with sunny sky, seamless cloud, curtain rod & draped curtains!
      roundRectPath(ctx, 718, 108, 204, 164, 8);
      paint(ctx, PALETTE.windowBlue, null);
      clipped(ctx, () => {
        ctx.fillStyle = css(0xb3e4ff);
        ctx.fillRect(718, 190, 204, 84);
        drawSeamlessCloud(ctx, 815, 162, 110, 46, 0xffffff, 0xdff0ff, false);
        circlePath(ctx, 876, 134, 22);
        paint(ctx, 0xffe066, null);
      });
      // Cross mullions.
      ctx.strokeStyle = css(0xffffff);
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.moveTo(820, 108);
      ctx.lineTo(820, 272);
      ctx.moveTo(718, 190);
      ctx.lineTo(922, 190);
      ctx.stroke();
      roundRectPath(ctx, 718, 108, 204, 164, 8);
      paint(ctx, null, OL, 5);
      // Window sill.
      roundRectPath(ctx, 704, 266, 232, 14, 5);
      paint(ctx, 0xffffff, OL, 4);
      // Curtain rod + end finials.
      roundRectPath(ctx, 682, 90, 276, 12, 6);
      paint(ctx, 0x8e623a, OL, 3.5);
      circlePath(ctx, 682, 96, 8);
      paint(ctx, PALETTE.coinGold, OL, 3);
      circlePath(ctx, 958, 96, 8);
      paint(ctx, PALETTE.coinGold, OL, 3);
      // Draped wavy curtains.
      for (const side of [0, 1] as const) {
        const cx0 = side === 0 ? 696 : 888;
        roundRectPath(ctx, cx0, 96, 56, 196, 10);
        paint(ctx, PALETTE.fireRed, null);
        clipped(ctx, () => {
          ctx.fillStyle = css(lighten(PALETTE.fireRed, 0.22));
          ctx.fillRect(cx0 + 8, 96, 12, 196);
          ctx.fillStyle = css(darken(PALETTE.fireRed, 0.18));
          ctx.fillRect(cx0 + 36, 96, 14, 196);
        });
        roundRectPath(ctx, cx0, 96, 56, 196, 10);
        paint(ctx, null, OL, 4.5);
      }

      // Detailed stove with burners, oven window, handle, knobs & cast-iron frying pan!
      roundRectPath(ctx, 926, 434, 190, 88, 7);
      paint(ctx, 0x3a3d4a, null);
      clipped(ctx, () => {
        ctx.fillStyle = css(0x52576b);
        ctx.fillRect(926, 434, 190, 16);
      });
      roundRectPath(ctx, 926, 434, 190, 88, 7);
      paint(ctx, null, OL, 5);
      // Stove control knobs.
      for (let i = 0; i < 4; i++) {
        circlePath(ctx, 958 + i * 42, 452, 7);
        paint(ctx, 0xd9dce3, OL, 2.5);
      }
      // Oven glass door + handle.
      roundRectPath(ctx, 948, 466, 146, 44, 6);
      paint(ctx, 0x262936, OL, 3.5);
      roundRectPath(ctx, 962, 474, 118, 28, 4);
      paint(ctx, 0x627394, null, 0, 0.65);
      roundRectPath(ctx, 974, 468, 94, 6, 3);
      paint(ctx, 0xc9ced8, OL, 2);
      // Cast-iron frying pan sitting on top of the stove!
      roundRectPath(ctx, 968, 420, 88, 16, 6);
      paint(ctx, 0x2b2d42, OL, 3.5);
      roundRectPath(ctx, 1052, 418, 52, 9, 4);
      paint(ctx, 0x3a3d4a, OL, 3);
    });
  }

  create(): void {
    centerStageCamera(this);
    this.bakeKitchen();
    const bg = this.add.graphics().setDepth(-1);
    // Seamless full-bleed cream wall, wallpaper stripes (aligned to sx = 0 + 72k), baseboard & floor.
    bg.fillStyle(0xfff4d9, 1).fillRect(
      -STAGE_BLEED,
      -STAGE_BLEED,
      GAME_W + STAGE_BLEED * 2,
      520 + STAGE_BLEED,
    );
    bg.fillStyle(0xfaecc6, 0.55);
    for (let sx = -72 * 9; sx < GAME_W + STAGE_BLEED; sx += 72) {
      bg.fillRect(sx, -STAGE_BLEED, 26, 520 + STAGE_BLEED);
    }
    // Pendant lamp cord extension for taller-than-16:9 screens.
    bg.lineStyle(4, PALETTE.outline, 1).lineBetween(570, -STAGE_BLEED, 570, 2);
    bg.fillStyle(0x8e623a, 1).fillRect(-STAGE_BLEED, 502, GAME_W + STAGE_BLEED * 2, 18);
    bg.fillStyle(0xd9b086, 1).fillRect(
      -STAGE_BLEED,
      520,
      GAME_W + STAGE_BLEED * 2,
      GAME_H + STAGE_BLEED - 520,
    );
    bg.lineStyle(3, 0xb5885c, 0.55);
    for (let fy = 560; fy < GAME_H + STAGE_BLEED; fy += 46) {
      bg.lineBetween(-STAGE_BLEED, fy, GAME_W + STAGE_BLEED, fy);
    }
    bg.lineStyle(2, 0x9c6e44, 0.14);
    for (let fy = 538; fy < GAME_H + STAGE_BLEED; fy += 46) {
      bg.lineBetween(-STAGE_BLEED, fy, GAME_W + STAGE_BLEED, fy);
      bg.lineBetween(-STAGE_BLEED, fy + 11, GAME_W + STAGE_BLEED, fy + 11);
    }
    bg.lineStyle(6, PALETTE.outline, 1).lineBetween(-STAGE_BLEED, 520, GAME_W + STAGE_BLEED, 520);
    this.add
      .image(0, 0, KITCHEN_BG)
      .setOrigin(0, 0)
      .setScale(1 / RS);
    // Toaster sitting squarely on top of the wooden countertop.
    this.add.image(420, 396, iconKey('toaster')).setScale(0.9 / RS);

    for (const p of ROOMS[this.room] ?? []) {
      const glow = this.add.circle(p.x, p.y, 52, 0xff9f1c, 0.28);
      const img = this.add.image(p.x, p.y, iconKey('flame')).setScale(0.9 / RS);
      const f: RoomFlame = { ...p, hp: 2, img, glow };
      this.add
        .zone(p.x, p.y, FLAME_HIT, FLAME_HIT)
        .setInteractive({ useHandCursor: true })
        .on('pointerdown', () => this.spray(f));
      this.flames.push(f);
    }
    this.input.keyboard?.on('keydown-SPACE', () => this.sprayNext());
    voice.say('kitchen-hello', { interrupt: true });
  }

  override update(t: number, deltaMs: number): void {
    const sec = t / 1000;
    this.emberTimer += Math.min(deltaMs, 50) / 1000;
    const emitEmber = this.emberTimer > 0.35;
    if (emitEmber) this.emberTimer = 0;

    this.flames.forEach((f, idx) => {
      if (f.hp <= 0) return;
      const base = f.hp === 2 ? 0.9 : 0.6;
      f.img.setAngle(Math.sin(sec * 12 + idx) * 6);
      f.img.setScale(
        (base + Math.sin(sec * 14 + idx) * 0.04) / RS,
        (base + 0.04 + Math.cos(sec * 12 + idx) * 0.08) / RS,
      );
      f.glow.setAlpha((f.hp === 2 ? 0.26 : 0.14) + Math.sin(sec * 15 + idx) * 0.08);
      if (emitEmber && Math.random() < 0.5) {
        burstSparks(this, f.x, f.y - 26, 0xff9f1c, 2, 24, 15);
      }
    });
  }

  /** Spray the next flame still burning (keyboard / test hook). */
  sprayNext(): void {
    const f = this.flames.find((x) => x.hp > 0);
    if (f) this.spray(f);
  }

  private spray(f: RoomFlame): void {
    if (this.done || f.hp <= 0) return;
    f.hp--;
    sfx.play('splash');
    // Arcing hose stream from bottom-left + foaming splash droplets!
    sprayArc(this, 140, 560, f.x, f.y, 8, 22);
    burstDroplets(this, f.x, f.y, 8, PALETTE.windowBlue, 62, 23);
    burstPuff(this, f.x, f.y - 16, 0xffffff, 4, 48, 21, -28);
    if (f.hp > 0) {
      f.img.setScale(0.6 / RS);
      return;
    }
    sfx.play('pop', 0.7);
    voice.say('pfft', { interrupt: true });
    this.tweens.add({ targets: f.glow, alpha: 0, duration: 250 });
    this.tweens.add({ ease: 'Back.easeIn', targets: f.img, scale: 0, alpha: 0, duration: 300 });
    burstStars(this, f.x, f.y - 10, 5, 50, 0.2, 24);
    if (this.flames.every((x) => x.hp <= 0)) this.finish();
  }

  private finish(): void {
    this.done = true;
    sfx.play('tada');
    voice.say('kitchen-done', { interrupt: true });
    // Cute smiling golden toast pops out of the toaster with confetti & sparkles!
    const toast = addScenery(this, toastTexture(this), 382, 344).setDepth(20);
    burstConfetti(this, 420, 320, 20, 25, 180);
    this.tweens.add({
      targets: toast,
      y: 230,
      angle: { from: -8, to: 8 },
      duration: 420,
      ease: 'Back.easeOut',
      yoyo: true,
      onComplete: () => {
        toast.setAngle(0);
        burstStars(this, 420, 332, 6, 62, 0.22, 24);
      },
    });
    const back = this.add
      .image(GAME_W / 2, 600, HUD.check)
      .setScale(1 / RS)
      .setDepth(30)
      .setInteractive(
        new Phaser.Geom.Circle(79 * RS, 79 * RS, 75 * RS),
        Phaser.Geom.Circle.Contains,
      );
    this.tweens.add({
      ease: 'Sine.easeInOut',
      targets: back,
      scale: 1.08 / RS,
      duration: 500,
      yoyo: true,
      repeat: -1,
    });
    const leave = () => this.leave();
    back.once('pointerup', leave);
    this.input.keyboard?.once('keydown-ENTER', leave);
    this.time.delayedCall(1200, () => this.input.keyboard?.once('keydown-SPACE', leave));
    this.time.delayedCall(6000, leave);
  }

  private leave(): void {
    if (this.left) return;
    this.left = true;
    this.scene.stop();
    this.scene.resume('City');
    this.scene.wake('Hud');
    this.game.events.emit(EV.interiorDone, { room: this.room });
  }

  /** Test hook: put every flame out. */
  debugAllOut(): void {
    for (const f of this.flames) while (f.hp > 0) this.spray(f);
  }

  /** Test hook: leave now (after finishing). */
  debugLeave(): void {
    if (this.done) this.leave();
  }
}
