import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { voice } from '../audio/voice';
import { bakeCanvas, circlePath, clipped, css, paint, polyPath, roundRectPath } from '../art/bake';
import { darken, lighten, mix } from '../art/color';
import { HUD } from '../art/hud';
import type { IconName } from '../art/icons';
import { iconKey, MENU } from '../art/menu';
import {
  burstConfetti,
  burstPuff,
  burstStars,
  cloudTexture,
  createSunburst,
  drawBevelRoundButton,
  drawBush,
  drawTree,
} from '../art/minigameFx';
import { RS } from '../art/renderScale';
import { GAME_H, GAME_W, PALETTE } from '../config';
import type { GameState } from '../systems/GameState';
import { Hearts, heartsFor, levelFor, starMeter, Streak } from '../systems/round';
import { EV, STATE_KEY, type MinigameResult } from './keys';
import { addBleedRect, STAGE_BLEED } from './stageCamera';

export const BIG_TEXT: Phaser.Types.GameObjects.Text.TextStyle = {
  fontFamily: 'system-ui, sans-serif',
  fontSize: '44px',
  fontStyle: 'bold',
  color: '#ffffff',
  stroke: '#2B2D42',
  strokeThickness: 8,
  resolution: RS,
};

/** Where the top bar's parts sit (logical px). */
const BAR = {
  icon: { x: 54, y: 46 },
  score: { x: 96, y: 46 },
  meter: { x: 300, y: 46, w: 360, h: 26 },
  time: { x: 760, y: 46, w: 220, h: 18 },
  hearts: { x: 44, y: 112, gap: 44 },
};

export type Backdrop = 'sky' | 'site';

const MG_CLOUD = 'mg-cloud';
const MG_TOPBAR = 'mg-topbar';
const MG_RETRY_BTN = 'mg-oops-retry';

/** Draw a glossy rounded bar fill inside a Phaser Graphics object centred vertically on y=0. */
function drawBarFill(
  g: Phaser.GameObjects.Graphics,
  w: number,
  h: number,
  color: number,
  radius: number,
): void {
  g.clear();
  const clamped = Math.max(0, w);
  if (clamped < 2) return;
  const r = Math.min(radius, h / 2, clamped / 2);
  g.fillStyle(darken(color, 0.14), 1);
  g.fillRoundedRect(0, -h / 2, clamped, h, r);
  g.fillStyle(color, 1);
  g.fillRoundedRect(0, -h / 2, clamped, Math.max(2, h - 4), r);
  if (clamped > 10) {
    g.fillStyle(lighten(color, 0.42), 0.72);
    g.fillRoundedRect(3, -h / 2 + 2.5, clamped - 6, Math.max(2, h * 0.28), Math.max(1, r - 2));
  }
}

/**
 * A friendly backdrop for a minigame: multi-band sky, glowing sun with rotating rays,
 * seamless drifting clouds, and layered rolling hills with scenery silhouettes.
 */
export function drawBackdrop(scene: Phaser.Scene, kind: Backdrop = 'sky'): void {
  const sky = scene.add.graphics().setDepth(-21);
  const bands = 6;
  const bandH = Math.ceil(GAME_H / bands);
  const top = kind === 'site' ? 0x7ecbff : 0x85d0ff;
  const bot = kind === 'site' ? 0xd9f1ff : 0xcceeff;
  sky
    .fillStyle(top, 1)
    .fillRect(-STAGE_BLEED, -STAGE_BLEED, GAME_W + STAGE_BLEED * 2, STAGE_BLEED + 1);
  for (let i = 0; i < bands; i++) {
    sky.fillStyle(mix(top, bot, i / (bands - 1)), 1);
    sky.fillRect(-STAGE_BLEED, i * bandH, GAME_W + STAGE_BLEED * 2, bandH + 1);
  }
  sky.fillStyle(bot, 1).fillRect(-STAGE_BLEED, GAME_H, GAME_W + STAGE_BLEED * 2, STAGE_BLEED);

  // Full-bleed hills drawn directly in Graphics so nothing clips at x=0 or x=1280 on wide phones.
  if (kind === 'site') {
    sky.fillStyle(0xdfc184, 1).fillEllipse(290, GAME_H + 34, 1280, 430);
    sky.fillStyle(0xd8b878, 1).fillEllipse(1040, GAME_H + 54, 1240, 390);
    sky.fillStyle(0xc8a060, 1).fillEllipse(640, GAME_H + 124, GAME_W + STAGE_BLEED * 2, 420);
    sky.fillStyle(0xbd9454, 0.45).fillEllipse(640, GAME_H + 132, GAME_W + STAGE_BLEED * 2, 408);
    sky
      .fillStyle(0xc8a060, 1)
      .fillRect(-STAGE_BLEED, GAME_H - 12, GAME_W + STAGE_BLEED * 2, STAGE_BLEED + 24);
  } else {
    sky.fillStyle(0xa8e0b2, 0.7).fillEllipse(260, GAME_H + 40, 1320, 470);
    sky.fillStyle(0xa8e0b2, 0.7).fillEllipse(1080, GAME_H + 48, 1300, 430);
    sky.fillStyle(0x93dc74, 1).fillEllipse(300, GAME_H + 44, 1260, 420);
    sky.fillStyle(0x9de280, 1).fillEllipse(1040, GAME_H + 62, 1240, 380);
    sky.fillStyle(PALETTE.grass, 1).fillEllipse(640, GAME_H + 126, GAME_W + STAGE_BLEED * 2, 420);
    sky
      .fillStyle(PALETTE.grass, 1)
      .fillRect(-STAGE_BLEED, GAME_H - 12, GAME_W + STAGE_BLEED * 2, STAGE_BLEED + 24);
  }

  const key = `mg-backdrop-detail-${kind}`;
  if (!scene.textures.exists(key)) {
    bakeCanvas(scene, key, GAME_W, GAME_H, (ctx) => {
      // Sun halo + crisp warm disc (transparent sky behind so Graphics bands bleed seamlessly).
      circlePath(ctx, 1150, 120, 92);
      paint(ctx, 0xfff5b0, null, 0, 0.25);
      circlePath(ctx, 1150, 120, 72);
      paint(ctx, 0xfff3a0, null, 0, 0.45);
      circlePath(ctx, 1150, 120, 52);
      paint(ctx, 0xffe066, null);
      circlePath(ctx, 1138, 108, 34);
      paint(ctx, 0xffef9e, null, 0, 0.45);

      if (kind === 'site') {
        // Distant pale city skyline silhouette behind the sandy construction hills.
        ctx.fillStyle = css(0x9fd2f0, 0.65);
        const skyline: [number, number, number][] = [
          [20, 520, 70],
          [100, 460, 86],
          [198, 495, 62],
          [270, 430, 92],
          [380, 480, 74],
          [870, 470, 88],
          [972, 425, 96],
          [1082, 485, 68],
          [1160, 455, 86],
        ];
        for (const [bx, by, bw] of skyline) {
          ctx.fillRect(bx, by, bw, GAME_H - by);
          ctx.fillStyle = css(0xffffff, 0.3);
          for (let wy = by + 18; wy < GAME_H - 140; wy += 28) {
            for (let wx = bx + 12; wx < bx + bw - 18; wx += 22) {
              ctx.fillRect(wx, wy, 12, 16);
            }
          }
          ctx.fillStyle = css(0x9fd2f0, 0.65);
        }
      } else {
        // Tiny distant background trees and bushes (soft contrast, no heavy outlines).
        drawTree(ctx, 132, 578, 0.56, 0x62c459, 0);
        drawTree(ctx, 196, 566, 0.44, 0x5ab850, 0);
        drawTree(ctx, 1140, 588, 0.52, 0x62c459, 0);
        drawBush(ctx, 168, 632, 76, 38, 0x60c04e, 0);
        drawBush(ctx, 1110, 638, 86, 42, 0x60c04e, 0);
      }
    });
  }
  scene.add.image(0, 0, key).setOrigin(0, 0).setDepth(-20);
  // Subtle rotating sun rays behind clouds and stage.
  createSunburst(scene, 1150, 120, 260, 10, 0xfff5a8, 0.16, -19.5);
  // Seamless shaded cloud texture (no overlapping ellipse seams!).
  cloudTexture(scene, MG_CLOUD, false, 0xffffff, 0xdff0ff);
  // Clouds that drift across the full expanded viewport and wrap smoothly.
  const minX = -STAGE_BLEED - 140;
  const maxX = GAME_W + STAGE_BLEED + 140;
  const span = maxX - minX;
  for (let i = 0; i < 6; i++) {
    const y = 132 + (i % 4) * 54 + (i % 2) * 18;
    const c = scene.add
      .image(minX + (i * span) / 6, y, MG_CLOUD)
      .setScale((0.72 + (i % 3) * 0.18) / RS)
      .setDepth(-19);
    scene.tweens.add({
      targets: c,
      x: maxX,
      duration: (68 + i * 12) * 1000 * ((maxX - c.x) / span),
      onComplete: () => {
        c.x = minX;
        scene.tweens.add({
          targets: c,
          x: maxX,
          duration: (68 + i * 12) * 1000,
          repeat: -1,
        });
      },
    });
  }
}

/**
 * Shared bones of every minigame scene (spec 003+, top bar and hearts from spec 008, polished
 * in spec 013).
 */
export abstract class MinigameScene extends Phaser.Scene {
  protected id = '';
  protected plays = 0;
  protected state!: GameState;
  protected done = false;
  private closed = false;
  /** Oops screens in a row on this visit (each gives the next try more hearts). */
  protected fails = 0;
  protected hearts = new Hearts(0);
  protected streak = new Streak();
  /** Level inside the round (1 = start); models read it to speed up. */
  protected level = 1;
  private durationOverride: number | undefined;

  private quitBtn: Phaser.GameObjects.Image | null = null;
  private scoreLabel: Phaser.GameObjects.Text | null = null;
  private shownScore = 0;
  private meterFill: Phaser.GameObjects.Graphics | null = null;
  private meterProxy = { w: 0 };
  private meterStars: Phaser.GameObjects.Image[] = [];
  private shownStars = 1;
  private timeFill: Phaser.GameObjects.Graphics | null = null;
  private lastLowTime = false;
  private heartImgs: Phaser.GameObjects.Image[] = [];

  init(data: { id?: string; plays?: number; fails?: number; durationSec?: number }): void {
    this.id = data.id ?? this.defaultId();
    this.plays = data.plays ?? 0;
    this.fails = data.fails ?? 0;
    this.durationOverride = data.durationSec;
    this.state = this.registry.get(STATE_KEY) as GameState;
    this.done = false;
    this.closed = false;
    this.level = 1;
    this.streak = new Streak();
    this.hearts = new Hearts(heartsFor(this.def.hearts, this.fails));
    this.scoreLabel = null;
    this.meterFill = null;
    this.meterProxy = { w: 0 };
    this.timeFill = null;
    this.lastLowTime = false;
    this.meterStars = [];
    this.heartImgs = [];
    this.shownScore = 0;
    this.shownStars = 1;
    // Every minigame gets the back arrow once its own create() has drawn the board.
    this.events.once(Phaser.Scenes.Events.CREATE, () => {
      this.quitBtn = addQuitButton(this, () => this.quit());
    });
  }

  /** Leave without finishing: no coins, no fuss, straight back to the city. */
  quit(): void {
    if (this.closed) return;
    if (this.done && !this.failed) return;
    this.closed = true;
    leaveMinigame(this);
  }

  protected abstract defaultId(): string;
  /** The current score (for paying and for the test hook). */
  protected abstract get score(): number;
  protected abstract set score(v: number);

  protected get def() {
    return this.state.content.minigames.find((m) => m.id === this.id)!;
  }

  // ---------------------------------------------------------------------------------------------
  // Top bar
  // ---------------------------------------------------------------------------------------------

  /** Draw the shared top bar. Call once from create(), after the scene's own background. */
  protected addTopBar(icon: IconName): void {
    const D = 30;
    const OL = PALETTE.outline;
    if (!this.textures.exists(MG_TOPBAR)) {
      bakeCanvas(this, MG_TOPBAR, GAME_W * RS, 100 * RS, (ctx) => {
        ctx.scale(RS, RS);
        // Outlined bevelled score pill (top-left).
        roundRectPath(ctx, 14, 15, 218, 68, 34);
        paint(ctx, OL, null, 0, 0.25);
        roundRectPath(ctx, 14, 11, 218, 68, 34);
        paint(ctx, 0x2b3e63, null, 0, 0.88);
        clipped(ctx, () => {
          ctx.fillStyle = css(0x476599, 0.65);
          ctx.fillRect(14, 11, 218, 28);
        });
        roundRectPath(ctx, 14, 11, 218, 68, 34);
        paint(ctx, null, OL, 5);
        // Star meter track with drop shadow & recessed gloss track.
        const m = BAR.meter;
        roundRectPath(ctx, m.x - 5, m.y - m.h / 2 - 2, m.w + 10, m.h + 10, 18);
        paint(ctx, OL, null, 0, 0.22);
        roundRectPath(ctx, m.x - 5, m.y - m.h / 2 - 5, m.w + 10, m.h + 10, 18);
        paint(ctx, OL, null);
        roundRectPath(ctx, m.x, m.y - m.h / 2, m.w, m.h, 13);
        paint(ctx, 0xeef2f7, null);
        clipped(ctx, () => {
          ctx.fillStyle = css(0xd2d8e4);
          ctx.fillRect(m.x, m.y - m.h / 2, m.w, 6);
        });
        // Time bar track.
        const t = BAR.time;
        roundRectPath(ctx, t.x - 5, t.y - t.h / 2 - 2, t.w + 10, t.h + 10, 14);
        paint(ctx, OL, null, 0, 0.22);
        roundRectPath(ctx, t.x - 5, t.y - t.h / 2 - 5, t.w + 10, t.h + 10, 14);
        paint(ctx, OL, null);
        roundRectPath(ctx, t.x, t.y - t.h / 2, t.w, t.h, 9);
        paint(ctx, 0xeef2f7, null);
        clipped(ctx, () => {
          ctx.fillStyle = css(0xd2d8e4);
          ctx.fillRect(t.x, t.y - t.h / 2, t.w, 5);
        });
        // Bevelled pocket-watch clock icon beside the time bar.
        const cx = t.x - 32;
        const cy = t.y;
        circlePath(ctx, cx, cy + 3, 18);
        paint(ctx, OL, null, 0, 0.22);
        // Little top button & side ears.
        roundRectPath(ctx, cx - 5, cy - 23, 10, 8, 3);
        paint(ctx, PALETTE.coinGold, OL, 3.5);
        circlePath(ctx, cx, cy, 18);
        paint(ctx, 0xffffff, OL, 4.5);
        circlePath(ctx, cx, cy, 13);
        paint(ctx, 0xf2f6fc, null);
        // Clock tick marks (12, 3, 6, 9).
        ctx.strokeStyle = css(OL, 0.45);
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 4; i++) {
          const a = (i * Math.PI) / 2;
          ctx.beginPath();
          ctx.moveTo(cx + Math.cos(a) * 10, cy + Math.sin(a) * 10);
          ctx.lineTo(cx + Math.cos(a) * 13, cy + Math.sin(a) * 13);
          ctx.stroke();
        }
        // Clock hands & centre pin.
        ctx.strokeStyle = css(OL);
        ctx.lineWidth = 3.5;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx, cy - 9);
        ctx.moveTo(cx, cy);
        ctx.lineTo(cx + 7.5, cy + 3);
        ctx.stroke();
        circlePath(ctx, cx, cy, 2.8);
        paint(ctx, PALETTE.fireRed, null);
      });
    }
    this.add
      .image(0, 0, MG_TOPBAR)
      .setOrigin(0, 0)
      .setScale(1 / RS)
      .setDepth(D);
    this.add
      .image(BAR.icon.x, BAR.icon.y, iconKey(icon))
      .setScale(0.48 / RS)
      .setDepth(D + 1);
    this.scoreLabel = this.add
      .text(BAR.score.x, BAR.score.y, '0', BIG_TEXT)
      .setOrigin(0, 0.5)
      .setDepth(D + 1);

    // Star meter: true rounded glossy bar inside the recessed track.
    const m = BAR.meter;
    const marks = starMeter(0, this.def.tiers);
    this.meterFill = this.add.graphics({ x: m.x, y: m.y }).setDepth(D + 1);
    drawBarFill(this.meterFill, 0, m.h, PALETTE.coinGold, 13);
    this.meterStars = [0, marks.mark2, 1].map((k, i) =>
      this.add
        .image(m.x + m.w * k, m.y, i === 0 ? HUD.star : HUD.starEmpty)
        .setScale(0.46 / RS)
        .setDepth(D + 2),
    );

    // Time bar: rounded glossy bar emptying smoothly.
    const t = BAR.time;
    this.timeFill = this.add.graphics({ x: t.x, y: t.y }).setDepth(D + 1);
    drawBarFill(this.timeFill, t.w, t.h, PALETTE.harborTeal, 9);

    // Hearts (only in games that have them).
    for (let i = 0; i < this.hearts.max; i++) {
      this.heartImgs.push(
        this.add
          .image(BAR.hearts.x + i * BAR.hearts.gap, BAR.hearts.y, iconKey('heart'))
          .setScale(0.32 / RS)
          .setDepth(D + 1),
      );
    }
  }

  /**
   * Keep the top bar up to date. Call every frame with how far through the round we are.
   * Returns the level, for the scene to hand to its model.
   */
  protected syncTopBar(elapsed: number, durationSec: number): number {
    const score = this.score;
    if (score !== this.shownScore && this.scoreLabel) {
      const up = score > this.shownScore;
      this.shownScore = score;
      this.scoreLabel.setText(`${score}`);
      if (up)
        this.tweens.add({
          ease: 'Quad.easeOut',
          targets: this.scoreLabel,
          scale: 1.35,
          duration: 90,
          yoyo: true,
        });
      const meter = starMeter(score, this.def.tiers);
      if (this.meterFill) {
        const targetW = BAR.meter.w * meter.fill;
        this.tweens.killTweensOf(this.meterProxy);
        this.tweens.add({
          targets: this.meterProxy,
          w: targetW,
          duration: 240,
          ease: 'Quad.easeOut',
          onUpdate: () => {
            if (this.meterFill)
              drawBarFill(this.meterFill, this.meterProxy.w, BAR.meter.h, PALETTE.coinGold, 13);
          },
        });
      }
      if (meter.stars > this.shownStars) {
        for (let i = this.shownStars; i < meter.stars; i++) {
          const st = this.meterStars[i];
          if (!st) continue;
          st.setTexture(HUD.star);
          burstStars(this, st.x, st.y, 6, 48, 0.2, 34);
          this.tweens.add({
            ease: 'Sine.easeInOut',
            targets: st,
            scale: 0.8 / RS,
            angle: 360,
            duration: 380,
            yoyo: true,
          });
        }
        this.shownStars = meter.stars;
        sfx.play('sparkle', 1.2);
      }
      const level = levelFor(score, this.def.levelEvery);
      if (level > this.level) {
        this.level = level;
        this.levelUp();
      }
    }
    if (this.timeFill) {
      const left = Math.max(0, 1 - elapsed / Math.max(1, durationSec));
      const low = left < 0.2;
      const color = low ? PALETTE.fireRed : PALETTE.harborTeal;
      drawBarFill(this.timeFill, BAR.time.w * left, BAR.time.h, color, 9);
      if (low && !this.lastLowTime) {
        this.lastLowTime = true;
        this.tweens.add({
          targets: this.timeFill,
          alpha: 0.65,
          duration: 280,
          yoyo: true,
          repeat: -1,
          ease: 'Sine.easeInOut',
        });
      }
    }
    return this.level;
  }

  /** The round's length (a test can shorten it). */
  protected get durationSec(): number {
    return this.durationOverride ?? this.def.durationSec;
  }

  private levelUp(): void {
    sfx.play('tada', 1.4, 0.5);
    voice.say('level-up', { minGapMs: 20000 });
    burstStars(this, GAME_W / 2, 150, 8, 120, 0.26, 35);
    const banner = this.add
      .container(GAME_W / 2, 150)
      .setDepth(36)
      .setScale(0);
    const g = this.add.graphics();
    g.fillStyle(PALETTE.outline, 0.25).fillRoundedRect(-150, -37, 300, 88, 44);
    g.fillStyle(PALETTE.coinGold, 1).fillRoundedRect(-150, -44, 300, 88, 44);
    g.fillStyle(lighten(PALETTE.coinGold, 0.35), 0.7).fillRoundedRect(-138, -36, 276, 22, 11);
    g.lineStyle(6, PALETTE.outline, 1).strokeRoundedRect(-150, -44, 300, 88, 44);
    banner.add(g);
    // Picture only: an up arrow and the level number.
    const arrow = this.add.graphics();
    const pts = [
      { x: -110, y: 8 },
      { x: -84, y: -26 },
      { x: -58, y: 8 },
      { x: -72, y: 8 },
      { x: -72, y: 28 },
      { x: -96, y: 28 },
      { x: -96, y: 8 },
    ];
    arrow.fillStyle(0xffffff, 1).fillPoints(pts, true);
    arrow.lineStyle(4, PALETTE.outline, 1).strokePoints(pts, true);
    banner.add(arrow);
    banner.add(
      this.add.text(30, 0, `${this.level}`, { ...BIG_TEXT, fontSize: '56px' }).setOrigin(0.5),
    );
    this.tweens.add({ targets: banner, scale: 1, duration: 260, ease: 'Back.easeOut' });
    this.tweens.add({
      targets: banner,
      alpha: 0,
      y: 110,
      delay: 1100,
      duration: 350,
      onComplete: () => banner.destroy(),
    });
  }

  // ---------------------------------------------------------------------------------------------
  // Good / oops
  // ---------------------------------------------------------------------------------------------

  /** Something went right at (x, y): a "+n" floats up with sparkles, and the streak grows. */
  protected good(x: number, y: number, n = 1): void {
    const t = this.add
      .text(x, y, `+${n}`, { ...BIG_TEXT, fontSize: '42px', color: '#FFD23F' })
      .setOrigin(0.5)
      .setScale(0.4)
      .setDepth(34);
    this.tweens.add({
      targets: t,
      scale: 1.08,
      duration: 140,
      ease: 'Back.easeOut',
      onComplete: () => {
        this.tweens.add({
          targets: t,
          y: y - 74,
          alpha: 0,
          duration: 620,
          ease: 'Quad.easeOut',
          onComplete: () => t.destroy(),
        });
      },
    });
    if (this.streak.hit() && this.hearts.gain()) {
      const img = this.heartImgs[this.hearts.left - 1];
      if (img) {
        img.setAlpha(1).clearTint();
        burstStars(this, img.x, img.y, 5, 36, 0.16, 33);
        this.tweens.add({
          ease: 'Quad.easeOut',
          targets: img,
          scale: 0.5 / RS,
          duration: 160,
          yoyo: true,
        });
      }
      sfx.play('sparkle', 0.9);
      voice.say('heart-back', { minGapMs: 15000 });
    }
  }

  /** A mistake: lose a heart (a little shake + puff). With none left the round stops with "Oops!". */
  protected oops(): void {
    if (this.done) return;
    this.streak.miss();
    if (!this.hearts.enabled) return;
    const last = this.hearts.lose();
    const img = this.heartImgs[this.hearts.left];
    if (img) {
      burstPuff(this, img.x, img.y, 0x9ea5b5, 4, 34, 33, -12);
      this.tweens.add({
        ease: 'Quad.easeOut',
        targets: img,
        scale: 0.46 / RS,
        duration: 90,
        yoyo: true,
      });
      img.setTint(0x555a6b).setAlpha(0.55);
    }
    this.cameras.main.shake(140, 0.004);
    if (last) this.time.delayedCall(450, () => this.fail());
  }

  private failed = false;

  private ensureRetryButton(): void {
    if (this.textures.exists(MG_RETRY_BTN)) return;
    bakeCanvas(this, MG_RETRY_BTN, 200 * RS, 206 * RS, (ctx) => {
      ctx.scale(RS, RS);
      const cx = 100;
      const cy = 98;
      drawBevelRoundButton(ctx, cx, cy, 88, PALETTE.grass, 7);
      // Seamless outlined circular retry arrow centred cleanly in the dome.
      const r = 37;
      const drawArrow = (lw: number, color: number) => {
        ctx.strokeStyle = css(color);
        ctx.lineWidth = lw;
        ctx.beginPath();
        ctx.arc(cx, cy, r, -Math.PI * 0.25, Math.PI * 1.28, false);
        ctx.stroke();
        // Triangular arrowhead at the end angle (-0.25*PI = top-right).
        const tipX = cx + Math.cos(-Math.PI * 0.25) * r;
        const tipY = cy + Math.sin(-Math.PI * 0.25) * r;
        ctx.save();
        ctx.translate(tipX, tipY);
        ctx.rotate(Math.PI * 0.22);
        polyPath(ctx, [
          [-20, -13],
          [16, 0],
          [-20, 13],
        ]);
        if (color === PALETTE.outline) {
          paint(ctx, color, color, lw - 10);
        } else {
          paint(ctx, color, null);
        }
        ctx.restore();
      };
      drawArrow(22, PALETTE.outline);
      drawArrow(11, 0xffffff);
    });
  }

  /** Out of hearts: a friendly "Oops!" with a go-again button. No coins, and nothing lost. */
  fail(): void {
    if (this.done) return;
    this.done = true;
    this.failed = true;
    this.quitBtn?.destroy();
    this.ensureRetryButton();
    sfx.play('shrug');
    voice.say('minigame-oops', { interrupt: true });
    addBleedRect(this, 0x162038, 0.48).setDepth(40);
    // Friendly bevelled cream card keeping the hearts cleanly separated from scene art.
    const next = heartsFor(this.def.hearts, this.fails + 1);
    const cardW = Math.max(460, next * 82 + 120);
    const cardH = 160;
    const card = this.add
      .graphics()
      .setDepth(41)
      .setScale(0.6)
      .setPosition(GAME_W / 2, 232);
    card
      .fillStyle(PALETTE.outline, 0.28)
      .fillRoundedRect(-cardW / 2, -cardH / 2 + 10, cardW, cardH, 34);
    card.fillStyle(0xfff9ea, 1).fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 34);
    card
      .lineStyle(4, 0xffffff, 0.85)
      .strokeRoundedRect(-cardW / 2 + 8, -cardH / 2 + 8, cardW - 16, cardH - 16, 26);
    card
      .lineStyle(7, PALETTE.outline, 1)
      .strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 34);
    this.tweens.add({ targets: card, scale: 1, duration: 240, ease: 'Back.easeOut' });
    for (let i = 0; i < next; i++) {
      const h = this.add
        .image(GAME_W / 2 + (i - (next - 1) / 2) * 76, 232, iconKey('heart'))
        .setScale(0)
        .setDepth(42);
      this.tweens.add({
        targets: h,
        scale: 0.56 / RS,
        delay: 220 + i * 100,
        duration: 260,
        ease: 'Back.easeOut',
      });
    }
    const button = (x: number, key: string, scale: number, cb: () => void) => {
      const b = this.add
        .image(x, 440, key)
        .setScale(scale / RS)
        .setDepth(42);
      b.setInteractive({ useHandCursor: true });
      b.once('pointerup', cb);
      return b;
    };
    // Back stays at (490, 440) and Retry stays at (720, 440).
    const again = button(GAME_W / 2 + 80, MG_RETRY_BTN, 1.0, () => this.retry());
    this.tweens.add({
      ease: 'Sine.easeInOut',
      targets: again,
      scale: 1.06 / RS,
      angle: { from: -6, to: 6 },
      duration: 560,
      yoyo: true,
      repeat: -1,
    });
    button(GAME_W / 2 - 150, MENU.back, 0.95, () => {
      sfx.play('pop');
      this.quit();
    });
    this.input.keyboard?.once('keydown-SPACE', () => this.retry());
    this.input.keyboard?.once('keydown-ENTER', () => this.retry());
  }

  /** Have another go, with more hearts. */
  retry(): void {
    if (this.closed || !this.failed) return;
    this.failed = false;
    sfx.play('pop', 1.2);
    this.scene.restart({
      id: this.id,
      plays: this.plays,
      fails: this.fails + 1,
      durationSec: this.durationOverride,
    });
  }

  /** End of the round: pay by tier, celebrate with sunburst + confetti, then return to city. */
  finish(): void {
    if (this.done) return;
    this.done = true;
    this.quitBtn?.destroy();
    const coins = this.state.finishMinigame(this.id, this.score);
    voice.say('minigame-done', { interrupt: true });
    sfx.play('tada');
    addBleedRect(this, 0x162038, 0.4).setDepth(40);
    // Warm spinning sunburst behind the reward card.
    createSunburst(this, GAME_W / 2, 260, 480, 14, 0xfff3a0, 0.24, 40.5);
    // Bevelled reward card framing stars + coin pay.
    const cardW = 540;
    const cardH = 310;
    const card = this.add
      .graphics()
      .setDepth(41)
      .setScale(0.6)
      .setPosition(GAME_W / 2, 286);
    card
      .fillStyle(PALETTE.outline, 0.28)
      .fillRoundedRect(-cardW / 2, -cardH / 2 + 12, cardW, cardH, 36);
    card.fillStyle(0xfff9ea, 1).fillRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 36);
    card
      .fillStyle(0xffffff, 0.65)
      .fillRoundedRect(-cardW / 2 + 16, -cardH / 2 + 14, cardW - 32, 34, 17);
    card
      .lineStyle(5, PALETTE.coinGold, 0.9)
      .strokeRoundedRect(-cardW / 2 + 10, -cardH / 2 + 10, cardW - 20, cardH - 20, 28);
    card
      .lineStyle(7, PALETTE.outline, 1)
      .strokeRoundedRect(-cardW / 2, -cardH / 2, cardW, cardH, 36);
    this.tweens.add({ targets: card, scale: 1, duration: 280, ease: 'Back.easeOut' });
    const stars = coins >= 30 ? 3 : coins >= 15 ? 2 : 1;
    burstConfetti(this, GAME_W / 2, 210, 28, 43, 280);
    for (let i = 0; i < 3; i++) {
      const s = this.add
        .image(
          GAME_W / 2 + (i - 1) * 130,
          224 - (i === 1 ? 20 : 0),
          i < stars ? HUD.star : HUD.starEmpty,
        )
        .setScale(0)
        .setDepth(42);
      this.tweens.add({
        targets: s,
        scale: (i === 1 ? 1.24 : 1.08) / RS,
        delay: 160 * i,
        duration: 320,
        ease: 'Back.easeOut',
        onComplete: () => {
          if (i < stars) burstStars(this, s.x, s.y, 5, 56, 0.2, 43);
        },
      });
    }
    // Fix coin scale bug: previously tweened `coin` from 0.6 to 1 instead of 1.6 / RS!
    const coinTarget = 1.6 / RS;
    const coin = this.add
      .image(GAME_W / 2 - 74, 364, HUD.coin)
      .setScale(0.6 / RS)
      .setDepth(42);
    const txt = this.add
      .text(GAME_W / 2 - 14, 364, `+${coins}`, {
        ...BIG_TEXT,
        fontSize: '64px',
        color: '#FFD23F',
        strokeThickness: 10,
      })
      .setOrigin(0, 0.5)
      .setScale(0.6)
      .setDepth(42);
    this.tweens.add({
      targets: coin,
      scale: coinTarget,
      delay: 180,
      duration: 320,
      ease: 'Back.easeOut',
    });
    this.tweens.add({
      targets: txt,
      scale: 1,
      delay: 180,
      duration: 320,
      ease: 'Back.easeOut',
    });
    const back = this.add
      .image(GAME_W / 2, 540, HUD.check)
      .setScale(1 / RS)
      .setDepth(42)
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
    const close = () => this.close({ id: this.id, score: this.score, coins });
    back.once('pointerup', close);
    this.input.keyboard?.once('keydown-SPACE', close);
    this.input.keyboard?.once('keydown-ENTER', close);
    this.time.delayedCall(8000, close);
  }

  private close(result: MinigameResult): void {
    if (this.closed) return;
    this.closed = true;
    this.scene.stop();
    this.scene.resume('City');
    this.scene.wake('Hud');
    this.game.events.emit(EV.minigameComplete, result);
  }

  /** Test hook: end now with a given score. */
  debugFinish(score: number): void {
    this.score = score;
    this.finish();
  }

  /** Test hooks: lose a heart; what the top bar shows. */
  debugOops(): void {
    this.oops();
  }

  debugRound() {
    return {
      id: this.id,
      score: this.score,
      hearts: this.hearts.left,
      maxHearts: this.hearts.max,
      level: this.level,
      failed: this.failed,
      fails: this.fails,
      bar: !!this.scoreLabel && !!this.meterFill && !!this.timeFill,
    };
  }
}

/**
 * The "go back" arrow (bottom-left, like the menus) that leaves a minigame part-way through
 * (playtest 2026-11-11: once started there was no way out). Esc does the same. Presses on it
 * never reach the game underneath (tap-anywhere games like Block Stack).
 */
export function addQuitButton(scene: Phaser.Scene, quit: () => void): Phaser.GameObjects.Image {
  const stop = (_p: unknown, _x: unknown, _y: unknown, ev: Phaser.Types.Input.EventData) =>
    ev.stopPropagation();
  const btn = scene.add
    .image(QUIT_POS.x, QUIT_POS.y, MENU.back)
    .setScale(QUIT_SCALE / RS)
    .setDepth(35)
    .setInteractive({ useHandCursor: true });
  btn.on('pointerdown', stop);
  btn.on('pointerup', (p: unknown, x: unknown, y: unknown, ev: Phaser.Types.Input.EventData) => {
    stop(p, x, y, ev);
    sfx.play('pop');
    quit();
  });
  scene.input.keyboard?.once('keydown-ESC', quit);
  return btn;
}

/** Where the quit arrow sits and how big (≥ 64 CSS px on a landscape phone). */
export const QUIT_POS = { x: 74, y: GAME_H - 74 };
const QUIT_SCALE = 0.75;

/** Back to the city without a result (a quit minigame, nothing to pay). */
export function leaveMinigame(scene: Phaser.Scene): void {
  scene.scene.stop();
  scene.scene.resume('City');
  scene.scene.wake('Hud');
  scene.game.events.emit(EV.menuClosed, {});
}

/** Close a picture menu (board, shop, job center) and tell the city what happened. */
export function closeMenu(scene: Phaser.Scene, result: Record<string, string> = {}): void {
  scene.scene.stop();
  scene.scene.resume('City');
  scene.scene.wake('Hud');
  scene.game.events.emit(EV.menuClosed, result);
}
