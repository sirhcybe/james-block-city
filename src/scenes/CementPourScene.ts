import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { voice } from '../audio/voice';
import { bakeCanvas, circlePath, clipped, css, paint, roundRectPath } from '../art/bake';
import { darken, lighten } from '../art/color';
import { iconKey } from '../art/menu';
import {
  burstConfetti,
  burstDroplets,
  burstPuff,
  burstStars,
  drawHazardBar,
  drawWoodGrain,
  pulseRing,
} from '../art/minigameFx';
import { RS } from '../art/renderScale';
import { addScenery, coneTexture } from '../art/scenery';
import { GAME_H, GAME_W, PALETTE } from '../config';
import { CementPourModel, type CPEvent } from '../systems/builderMinigames';
import { drawBackdrop, MinigameScene } from './minigameKit';
import { centerStageCamera, STAGE_BLEED } from './stageCamera';

const MOULD = { x: GAME_W / 2 - 120, y: 240, w: 240, h: 360 };
/** Bottom of the chute pipe the cement falls from. */
const PIPE_Y = 248;
const CP_STAGE = 'cp-stage';

/**
 * Cement Pour (Builder minigame, polished in spec 013).
 */
export class CementPourScene extends MinigameScene {
  private model!: CementPourModel;
  private fill!: Phaser.GameObjects.Graphics;
  private overlay!: Phaser.GameObjects.Graphics;
  private mixerImg!: Phaser.GameObjects.Image;
  private lastLevel = 0;
  private puffTimer = 0;

  constructor() {
    super('CementPour');
  }

  protected defaultId(): string {
    return 'cement-pour';
  }

  protected get score(): number {
    return this.model.score;
  }

  protected set score(v: number) {
    this.model.score = v;
  }

  override init(data: { id?: string; plays?: number; durationSec?: number }): void {
    super.init(data);
    this.model = new CementPourModel(this.durationSec, this.plays);
    this.lastLevel = 0;
    this.puffTimer = 0;
  }

  private bakeStage(): void {
    if (this.textures.exists(CP_STAGE)) return;
    const OL = PALETTE.outline;
    const { x, y, w, h: mh } = MOULD;
    const cx = x + w / 2;
    bakeCanvas(this, CP_STAGE, GAME_W * RS, GAME_H * RS, (ctx) => {
      ctx.scale(RS, RS);
      // Textured construction soil ground.
      ctx.fillStyle = css(0xb98a5a);
      ctx.fillRect(0, 620, GAME_W, GAME_H - 620);
      ctx.fillStyle = css(0x9a6f43);
      ctx.fillRect(0, 620, GAME_W, 8);
      // Subtle soil pebbles & darker patches.
      for (const [px, py, r] of [
        [160, 650, 7],
        [310, 668, 5],
        [940, 646, 8],
        [1080, 672, 6],
        [1180, 642, 5],
        [440, 682, 6],
      ] as const) {
        circlePath(ctx, px, py, r);
        paint(ctx, 0x986d42, null, 0, 0.72);
      }
      // Small safety barricades on left & right.
      for (const bx of [210, 910]) {
        roundRectPath(ctx, bx + 16, 560, 12, 62, 3);
        paint(ctx, 0x8a8fa0, OL, 3.5);
        roundRectPath(ctx, bx + 132, 560, 12, 62, 3);
        paint(ctx, 0x8a8fa0, OL, 3.5);
        drawHazardBar(ctx, bx, 558, 160, 26, 5, 4);
      }
      // Recessed mould back cavity (slightly shaded off-white concrete form interior).
      roundRectPath(ctx, x, y, w, mh, 4);
      paint(ctx, 0xe8edf5, null);
      clipped(ctx, () => {
        ctx.fillStyle = css(0xd2d8e4);
        ctx.fillRect(x, y, 22, mh);
        ctx.fillRect(x, y, w, 18);
        // Subtle form-board plank horizontal seams inside back wall.
        ctx.strokeStyle = css(0xc6cdd9);
        ctx.lineWidth = 2.5;
        for (let sy = y + 60; sy < y + mh; sy += 60) {
          ctx.beginPath();
          ctx.moveTo(x, sy);
          ctx.lineTo(x + w, sy);
          ctx.stroke();
        }
      });
      // Plank deck across the top + tapered steel funnel hopper chute!
      const dx = x - 86;
      const dw = w + 172;
      roundRectPath(ctx, dx, 204, dw, 20, 5);
      paint(ctx, 0xc98a4b, null);
      clipped(ctx, () => {
        ctx.fillStyle = css(lighten(0xc98a4b, 0.25));
        ctx.fillRect(dx, 204, dw, 6);
        ctx.fillStyle = css(0xa9713a);
        ctx.fillRect(dx, 217, dw, 8);
        drawWoodGrain(ctx, dx, 204, dw, 20, darken(0xc98a4b, 0.35), 2, 0.35);
      });
      roundRectPath(ctx, dx, 204, dw, 20, 5);
      paint(ctx, null, OL, 4.5);
      // Tapered metal chute connecting mixer underside into the mould opening.
      ctx.beginPath();
      ctx.moveTo(cx - 30, 222);
      ctx.lineTo(cx + 30, 222);
      ctx.lineTo(cx + 15, PIPE_Y);
      ctx.lineTo(cx - 15, PIPE_Y);
      ctx.closePath();
      paint(ctx, 0x9aa2b4, null);
      clipped(ctx, () => {
        ctx.fillStyle = css(0xc9ced8);
        ctx.fillRect(cx - 30, 222, 18, PIPE_Y - 222);
        ctx.fillStyle = css(0x6e7487);
        ctx.fillRect(cx + 8, 222, 22, PIPE_Y - 222);
      });
      ctx.beginPath();
      ctx.moveTo(cx - 30, 222);
      ctx.lineTo(cx + 30, 222);
      ctx.lineTo(cx + 15, PIPE_Y);
      ctx.lineTo(cx - 15, PIPE_Y);
      ctx.closePath();
      paint(ctx, null, OL, 4.5);
      // Nozzles rim collar.
      roundRectPath(ctx, cx - 18, PIPE_Y - 4, 36, 9, 3);
      paint(ctx, 0x6e7487, OL, 3);

      // Diagonal timber support braces on left and right of the formwork.
      for (const side of [-1, 1] as const) {
        const bx = side < 0 ? x - 26 : x + w + 26;
        ctx.strokeStyle = css(OL);
        ctx.lineWidth = 18;
        ctx.beginPath();
        ctx.moveTo(bx, y + 80);
        ctx.lineTo(bx + side * 48, y + mh + 2);
        ctx.stroke();
        ctx.strokeStyle = css(0xb27a42);
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(bx, y + 80);
        ctx.lineTo(bx + side * 48, y + mh + 2);
        ctx.stroke();
      }
      // Heavy timber side formwork boards with grain, cross-battens & metal tie-bolts.
      for (const bx of [x - 26, x + w]) {
        roundRectPath(ctx, bx, y - 16, 26, mh + 18, 5);
        paint(ctx, 0xc98a4b, null);
        clipped(ctx, () => {
          ctx.fillStyle = css(lighten(0xc98a4b, 0.22));
          ctx.fillRect(bx, y - 16, 7, mh + 18);
          ctx.fillStyle = css(0xa9713a);
          ctx.fillRect(bx + 17, y - 16, 9, mh + 18);
          drawWoodGrain(ctx, bx, y - 16, 26, mh + 18, darken(0xc98a4b, 0.35), 4, 0.35);
        });
        roundRectPath(ctx, bx, y - 16, 26, mh + 18, 5);
        paint(ctx, null, OL, 4.5);
        // Horizontal tie-bolt plates.
        for (const by of [y + 60, y + 180, y + 300]) {
          circlePath(ctx, bx + 13, by, 5);
          paint(ctx, 0x8a8fa0, OL, 2.2);
        }
      }
      // Timber base slab.
      roundRectPath(ctx, x - 44, y + mh, w + 88, 22, 6);
      paint(ctx, 0xa9713a, null);
      clipped(ctx, () => {
        ctx.fillStyle = css(0xc98a4b);
        ctx.fillRect(x - 44, y + mh, w + 88, 8);
      });
      roundRectPath(ctx, x - 44, y + mh, w + 88, 22, 6);
      paint(ctx, null, OL, 4.5);
    });
  }

  create(): void {
    centerStageCamera(this);
    drawBackdrop(this, 'site');
    const soil = this.add.graphics().setDepth(-2);
    soil
      .fillStyle(0xb98a5a, 1)
      .fillRect(-STAGE_BLEED, 620, GAME_W + STAGE_BLEED * 2, GAME_H + STAGE_BLEED - 620);
    soil.fillStyle(0x9a6f43, 1).fillRect(-STAGE_BLEED, 620, GAME_W + STAGE_BLEED * 2, 8);
    this.bakeStage();
    this.add
      .image(0, 0, CP_STAGE)
      .setOrigin(0, 0)
      .setScale(1 / RS);
    addScenery(this, coneTexture(this), MOULD.x - 106, 578);
    addScenery(this, coneTexture(this), MOULD.x + MOULD.w + 64, 578);

    const cx = MOULD.x + MOULD.w / 2;
    this.fill = this.add.graphics().setDepth(3);
    this.overlay = this.add.graphics().setDepth(6);
    this.mixerImg = this.add
      .image(cx, 162, iconKey('mixer'))
      .setScale(1.06 / RS)
      .setDepth(5);
    this.addTopBar('bucket');
    voice.say('cp-intro', { interrupt: true });
    this.input.on('pointerdown', () => this.model.press());
    this.input.on('pointerup', () => this.handle(this.model.release()));
    this.input.keyboard?.on('keydown-SPACE', () => this.model.press());
    this.input.keyboard?.on('keyup-SPACE', () => this.handle(this.model.release()));
  }

  private handle(e: CPEvent | null): void {
    if (!e || e.type !== 'poured') return;
    const targetY = MOULD.y + MOULD.h * (1 - this.model.line);
    const cx = MOULD.x + MOULD.w / 2;
    this.good(MOULD.x + MOULD.w + 96, targetY, e.points);
    if (e.spilled) {
      sfx.play('splash');
      burstDroplets(this, cx, MOULD.y + 8, 12, 0xa0a6b4, 96, 12);
      burstPuff(this, cx, MOULD.y, 0xd9dce3, 5, 86, 11, -18);
      voice.say('cp-spill', { minGapMs: 6000 });
      this.oops();
    } else if (e.points === 3) {
      sfx.play('tada', 1.2, 0.6);
      pulseRing(this, cx, targetY, 58, PALETTE.coinGold, 7, 14);
      burstStars(this, cx, targetY - 8, 8, 84, 0.24, 15);
      burstConfetti(this, cx, targetY - 12, 18, 14, 140);
      voice.say('cp-great', { interrupt: true });
    } else if (e.points === 2) {
      sfx.play('pop', 1.2);
      burstStars(this, cx, targetY - 8, 5, 58, 0.18, 15);
      voice.say('cp-ok', { minGapMs: 3000 });
    } else sfx.play(e.diff > 0 ? 'splash' : 'thunk');
  }

  update(t: number, deltaMs: number): void {
    if (this.done) return;
    const sec = t / 1000;
    const dt = Math.min(deltaMs, 50) / 1000;
    for (const e of this.model.update(dt)) if (e.type === 'finished') this.finish();
    this.model.stage = this.syncTopBar(this.model.elapsed, this.model.durationSec);

    const { x, y, w, h: mh } = MOULD;
    const cx = x + w / 2;
    const rising = this.model.level > this.lastLevel + 1e-4;
    this.lastLevel = this.model.level;

    // Mixer truck gently rattles/tilts while pouring cement!
    if (rising) {
      this.mixerImg.setPosition(cx + Math.sin(sec * 38) * 2, 162 + Math.cos(sec * 44) * 1.5);
      this.mixerImg.setAngle(Math.sin(sec * 24) * 2.8);
      this.puffTimer += dt;
      if (this.puffTimer > 0.22) {
        this.puffTimer = 0;
        burstPuff(this, cx - 44, 146, 0xeef2f7, 2, 22, 4, -22);
      }
    } else {
      this.mixerImg.setPosition(cx, 162 + Math.sin(sec * 4) * 1.2);
      this.mixerImg.setAngle(0);
    }

    const g = this.fill;
    g.clear();
    const lv = Math.min(1.15, this.model.level);
    const h = mh * Math.min(1, lv);
    const top = y + mh - h;
    if (h > 0) {
      // Wet cement fill with lit upper-left surface sheen, right shadow & aggregate pebbles.
      g.fillStyle(0xa0a6b4, 1).fillRect(x, top, w, h);
      g.fillStyle(0x888f9e, 1).fillRect(x + w - 34, top, 34, h);
      g.fillStyle(0xc5cad4, 1).fillRect(x, top, w, Math.min(14, h));
      g.fillStyle(0xe8edf5, 0.55).fillRect(x + 12, top + 3, w * 0.45, Math.min(5, h));
      g.fillStyle(0x7e8596, 1);
      for (const [px, py, pr] of [
        [40, 56, 5.5],
        [120, 128, 6.5],
        [72, 214, 5],
        [170, 276, 6],
        [34, 318, 5],
        [152, 92, 4.5],
      ] as const) {
        if (py < h - 8) g.fillCircle(x + px, y + mh - py, pr);
      }
      // Subtle animated wave crests on top of wet cement while pouring.
      if (rising && h > 10) {
        g.fillStyle(0xd9dee8, 0.9);
        for (let k = 0; k < 4; k++) {
          const wx = x + 28 + k * 56 + Math.sin(sec * 9 + k) * 8;
          g.fillEllipse(wx, top + 2, 28, 7);
        }
      }
    }
    if (rising) {
      const sway = Math.sin(sec * 26) * 2.5;
      const streamH = Math.max(0, top - PIPE_Y + 6);
      g.lineStyle(24, PALETTE.outline, 0.9).lineBetween(cx + sway, PIPE_Y, cx, top);
      g.fillStyle(0xa0a6b4, 1).fillRect(cx - 10 + sway * 0.5, PIPE_Y, 20, streamH);
      g.fillStyle(0xd9dee8, 1).fillRect(cx - 8 + sway * 0.5, PIPE_Y, 6, streamH);
      // Seamless foaming splash crown blending straight into the wet cement top.
      g.fillStyle(0xd9dee8, 1).fillEllipse(cx, top + 2, 70 + Math.sin(sec * 22) * 8, 16);
      g.fillStyle(0xf4f6fa, 0.8).fillEllipse(cx - 8, top, 36, 7);
    }

    // Overflow spill puddle + target red chevron bar drawn cleanly on overlay layer.
    const o = this.overlay;
    o.clear();
    if (lv > 1) {
      o.fillStyle(0xa0a6b4, 1).fillEllipse(cx, y - 6, w * 1.28, 42);
      o.fillStyle(0xc5cad4, 0.8).fillEllipse(cx - 32, y - 12, w * 0.52, 16);
      o.lineStyle(5, PALETTE.outline, 1).strokeEllipse(cx, y - 6, w * 1.28, 42);
    }
    // Bold dashed target red line with inward pointing arrow tabs!
    const ly = y + mh * (1 - this.model.line);
    const pulse = 1 + Math.sin(sec * 6) * 0.08;
    o.lineStyle(12, PALETTE.outline, 1).lineBetween(x - 48, ly, x + w + 48, ly);
    o.lineStyle(6, PALETTE.fireRed, 1).lineBetween(x - 48, ly, x + w + 48, ly);
    for (const side of [-1, 1] as const) {
      const tx = side < 0 ? x - 48 : x + w + 48;
      const tipX = tx - side * 20 * pulse;
      const pts = [
        { x: tx + side * 8, y: ly - 15 },
        { x: tx + side * 8, y: ly + 15 },
        { x: tipX, y: ly },
      ];
      o.fillStyle(PALETTE.fireRed, 1).fillPoints(pts, true);
      o.lineStyle(4, PALETTE.outline, 1).strokePoints(pts, true);
    }
  }
}
