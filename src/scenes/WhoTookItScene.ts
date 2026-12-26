import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { voice } from '../audio/voice';
import {
  bakeCanvas,
  circlePath,
  clipped,
  css,
  ellipsePath,
  paint,
  roundRectPath,
} from '../art/bake';
import { BIG_CHAR_SCALE, bigCharacterKey, CHAR_FOOT_Y, CHAR_H } from '../art/characters';
import { darken, lighten, mix } from '../art/color';
import { iconKey } from '../art/menu';
import { burstConfetti, burstPuff, burstStars } from '../art/minigameFx';
import { RS, WT } from '../art/renderScale';
import { GAME_H, GAME_W, PALETTE } from '../config';
import { WhoTookItModel, type Clue, type Round, type WTIEvent } from '../systems/whoTookIt';
import { MinigameScene } from './minigameKit';
import { centerStageCamera, STAGE_BLEED } from './stageCamera';

const FEET_Y = 600;
const SPACING = 210;
const WTI_BG = 'wti-bg';
const CLUE_ICON: Record<Clue, 'donut' | 'feather' | 'sock'> = {
  frosting: 'donut',
  feather: 'feather',
  sock: 'sock',
};

/**
 * Who Took It? (Cop minigame, polished in spec 013): police station line-up room with spotlights,
 * height ruler ticks, framed clue clipboard, outlined frosting clue with sprinkles, breathing bob,
 * arc shuffle hops, confetti & dust puff feedback.
 */
export class WhoTookItScene extends MinigameScene {
  private model!: WhoTookItModel;
  private suspects: Phaser.GameObjects.Container[] = [];
  private clueCard!: Phaser.GameObjects.Image;

  constructor() {
    super('WhoTookIt');
  }

  protected defaultId(): string {
    return 'who-took-it';
  }

  protected get score(): number {
    return this.model.score;
  }

  protected set score(v: number) {
    this.model.score = v;
  }

  override init(data: { id?: string; plays?: number; durationSec?: number }): void {
    super.init(data);
    this.model = new WhoTookItModel(this.durationSec, this.plays, this.def.difficultyStepPerReplay);
    this.suspects = [];
  }

  private suspectX(i: number): number {
    return GAME_W / 2 + (i - 2) * SPACING;
  }

  private bakeRoom(): void {
    if (this.textures.exists(WTI_BG)) return;
    const OL = PALETTE.outline;
    bakeCanvas(this, WTI_BG, GAME_W * RS, GAME_H * RS, (ctx) => {
      ctx.scale(RS, RS);
      // Police station blue wall with subtle vertical paneling.
      for (let i = 0; i < 6; i++) {
        ctx.fillStyle = css(mix(0x88b4e8, 0xa8c8f2, i / 5));
        ctx.fillRect(0, i * 100, GAME_W, 102);
      }
      ctx.strokeStyle = css(0x6e98cc, 0.25);
      ctx.lineWidth = 3;
      for (let px = 64; px < GAME_W; px += 128) {
        ctx.beginPath();
        ctx.moveTo(px, 0);
        ctx.lineTo(px, FEET_Y - 12);
        ctx.stroke();
      }
      // Subtle translucent ceiling strip.
      ctx.fillStyle = css(0xffffff, 0.22);
      ctx.fillRect(0, 0, GAME_W, 92);
      // Overhead soft spotlight cones illuminating each of the 5 spots.
      for (let i = 0; i < 5; i++) {
        const sx = this.suspectX(i);
        ctx.fillStyle = css(0xfffbe0, 0.16);
        ctx.beginPath();
        ctx.moveTo(sx - 34, 0);
        ctx.lineTo(sx + 34, 0);
        ctx.lineTo(sx + 104, FEET_Y + 6);
        ctx.lineTo(sx - 104, FEET_Y + 6);
        ctx.closePath();
        ctx.fill();
      }
      // Height ruler stripes & crisp numeric ticks along left and right edges.
      ctx.font = 'bold 20px system-ui, sans-serif';
      ctx.textBaseline = 'middle';
      for (let idx = 0; idx < 5; idx++) {
        const y = 320 + idx * 56;
        ctx.strokeStyle = css(0xffffff, 0.65);
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(GAME_W, y);
        ctx.stroke();
        // Shorter half-inch ticks between lines.
        if (idx < 4) {
          ctx.strokeStyle = css(0xffffff, 0.35);
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(0, y + 28);
          ctx.lineTo(44, y + 28);
          ctx.moveTo(GAME_W - 44, y + 28);
          ctx.lineTo(GAME_W, y + 28);
          ctx.stroke();
        }
        const num = `${5 - idx}`;
        ctx.fillStyle = css(OL, 0.55);
        ctx.textAlign = 'left';
        ctx.fillText(num, 14, y - 12);
        ctx.textAlign = 'right';
        ctx.fillText(num, GAME_W - 14, y - 12);
      }
      // Baseboard trim above the floor.
      ctx.fillStyle = css(0x5d7aa3);
      ctx.fillRect(0, FEET_Y - 28, GAME_W, 18);
      // Light tiled station floor.
      ctx.fillStyle = css(0xd9dce3);
      ctx.fillRect(0, FEET_Y - 10, GAME_W, GAME_H - FEET_Y + 10);
      ctx.fillStyle = css(0xc8cdd8);
      for (let fy = FEET_Y + 14; fy < GAME_H; fy += 48) ctx.fillRect(0, fy, GAME_W, 4);
      ctx.strokeStyle = css(0xc2c7d4);
      ctx.lineWidth = 3;
      for (let fx = 0; fx <= GAME_W; fx += 160) {
        ctx.beginPath();
        ctx.moveTo(fx, FEET_Y - 10);
        ctx.lineTo(fx + (fx - GAME_W / 2) * 0.28, GAME_H);
        ctx.stroke();
      }
      // Floor line border.
      ctx.strokeStyle = css(OL);
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.moveTo(0, FEET_Y - 10);
      ctx.lineTo(GAME_W, FEET_Y - 10);
      ctx.stroke();
      // Subtle spotlight podium ovals for each suspect spot.
      for (let i = 0; i < 5; i++) {
        const sx = this.suspectX(i);
        ellipsePath(ctx, sx, FEET_Y + 4, 62, 16);
        paint(ctx, 0xfffbe0, 0xb6becb, 3, 0.72);
      }
      // Framed clue clipboard card at top center.
      const cx = GAME_W / 2 - 96;
      const cy = 96;
      const cw = 192;
      const ch = 152;
      roundRectPath(ctx, cx + 6, cy + 8, cw, ch, 20);
      paint(ctx, OL, null, 0, 0.24);
      roundRectPath(ctx, cx, cy, cw, ch, 20);
      paint(ctx, 0xd8a86a, OL, 6);
      roundRectPath(ctx, cx + 10, cy + 12, cw - 20, ch - 22, 14);
      paint(ctx, 0xffffff, OL, 3.5);
      // Faint highlight stripe across the paper.
      clipped(ctx, () => {
        ctx.fillStyle = css(0xf2f6fc);
        ctx.fillRect(cx + 10, cy + ch - 30, cw - 20, 22);
      });
      // Metallic clip at top of the clipboard.
      roundRectPath(ctx, GAME_W / 2 - 34, cy - 12, 68, 22, 7);
      paint(ctx, 0xb9bfcb, OL, 4);
      circlePath(ctx, GAME_W / 2, cy - 2, 4);
      paint(ctx, 0x64697f, null);
      // Subtle dividing dot between magnifier and clue icon.
      ctx.strokeStyle = css(darken(0xd9dce3, 0.15));
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(GAME_W / 2 - 14, cy + 32);
      ctx.lineTo(GAME_W / 2 - 14, cy + ch - 28);
      ctx.stroke();
    });
  }

  create(): void {
    centerStageCamera(this);
    const bg = this.add.graphics().setDepth(-1);
    const drawWing = (x0: number, w: number) => {
      bg.fillStyle(0x88b4e8, 1).fillRect(x0, -STAGE_BLEED, w, STAGE_BLEED + 1);
      for (let i = 0; i < 6; i++) {
        bg.fillStyle(mix(0x88b4e8, 0xa8c8f2, i / 5), 1).fillRect(x0, i * 100, w, 102);
      }
      bg.fillStyle(0xffffff, 0.22).fillRect(x0, 0, w, 92);
      bg.fillStyle(0x5d7aa3, 1).fillRect(x0, FEET_Y - 28, w, 18);
      bg.fillStyle(0xd9dce3, 1).fillRect(x0, FEET_Y - 10, w, GAME_H + STAGE_BLEED - FEET_Y + 10);
      bg.fillStyle(0xc8cdd8, 1);
      for (let fy = FEET_Y + 14; fy < GAME_H + STAGE_BLEED; fy += 48) bg.fillRect(x0, fy, w, 4);
      bg.lineStyle(6, PALETTE.outline, 1).lineBetween(x0, FEET_Y - 10, x0 + w, FEET_Y - 10);
    };
    drawWing(-STAGE_BLEED, STAGE_BLEED + 4);
    drawWing(GAME_W - 4, STAGE_BLEED + 4);
    this.bakeRoom();
    this.add
      .image(0, 0, WTI_BG)
      .setOrigin(0, 0)
      .setScale(1 / RS);
    this.add.image(GAME_W / 2 - 54, 174, iconKey('magnifier')).setScale(0.56 / RS);
    this.clueCard = this.add.image(GAME_W / 2 + 34, 174, iconKey('sock')).setScale(0.88 / RS);

    this.addTopBar('magnifier');

    voice.say('wti-intro', { interrupt: true });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 5) this.handle(this.model.tap(n - 1));
    });
  }

  private buildRound(r: Round): void {
    for (const s of this.suspects) s.destroy();
    this.suspects = [];
    this.clueCard.setTexture(iconKey(CLUE_ICON[r.clue]));
    this.clueCard.setScale(0.4 / RS);
    this.tweens.add({
      targets: this.clueCard,
      scale: 0.88 / RS,
      duration: 240,
      ease: 'Back.easeOut',
    });
    r.looks.forEach((look, i) => {
      const c = this.add.container(this.suspectX(i), FEET_Y + 200);
      const body = this.add
        .image(0, 0, bigCharacterKey(look))
        .setOrigin(0.5, CHAR_FOOT_Y / CHAR_H)
        .setScale(3 / (WT * BIG_CHAR_SCALE));
      c.add(body);
      if (i === r.culprit) c.add(this.clue(r.clue));
      c.setSize(150, 260);
      c.setInteractive(
        new Phaser.Geom.Rectangle(-75, -230, 150, 250),
        Phaser.Geom.Rectangle.Contains,
      );
      c.on('pointerdown', () => this.handle(this.model.tap(this.suspects.indexOf(c))));
      this.tweens.add({
        targets: c,
        y: FEET_Y,
        delay: i * 70,
        duration: 320,
        ease: 'Back.easeOut',
        onComplete: () => {
          // Staggered idle breathing bob so the line-up feels alive.
          this.tweens.add({
            targets: c,
            scaleY: 1.03,
            scaleX: 0.985,
            duration: 620 + (i % 3) * 110,
            delay: i * 90,
            yoyo: true,
            repeat: -1,
            ease: 'Sine.easeInOut',
          });
        },
      });
      this.suspects.push(c);
    });
  }

  /**
   * The clue on the culprit: frosting on his face (outlined with sprinkles!), a feather in his
   * hair, or a sock on his head.
   */
  private clue(clue: Clue): Phaser.GameObjects.GameObject {
    const k = this.model.clueScale;
    if (clue === 'frosting') {
      const blob = this.add.graphics();
      const ol = PALETTE.outline;
      // Outline pass first so the two overlapping pink blobs form one clean silhouette.
      blob.fillStyle(ol, 1);
      blob.fillEllipse(10, -118, 34 * k + 6, 16 * k + 6);
      blob.fillEllipse(-4, -112, 18 * k + 6, 12 * k + 6);
      blob.fillStyle(PALETTE.donutPink, 1);
      blob.fillEllipse(10, -118, 34 * k, 16 * k);
      blob.fillEllipse(-4, -112, 18 * k, 12 * k);
      // Soft pink sheen + tiny sprinkles!
      blob.fillStyle(lighten(PALETTE.donutPink, 0.45), 0.75);
      blob.fillEllipse(6, -121, 14 * k, 5 * k);
      const sprinkles: [number, number, number][] = [
        [2, -118, 0xffffff],
        [12, -121, PALETTE.coinGold],
        [18, -116, PALETTE.harborTeal],
        [-3, -113, 0xffffff],
      ];
      for (const [sx, sy, col] of sprinkles) {
        blob.fillStyle(col, 1);
        blob.fillCircle(sx * k, sy, Math.max(1.8, 2.3 * k));
      }
      return blob;
    }
    const img = this.add.image(
      clue === 'feather' ? 22 : 0,
      -178,
      iconKey(clue === 'feather' ? 'feather' : 'sock'),
    );
    img.setScale((0.55 * k) / RS).setAngle(clue === 'feather' ? 25 : -10);
    return img;
  }

  private handle(e: WTIEvent | null): void {
    if (!e) return;
    const c = this.suspects[(e as { suspect?: number }).suspect ?? -1];
    if (e.type === 'right' && c) {
      sfx.play('tada', 1.1, 0.7);
      voice.say('wti-right', { interrupt: true });
      this.good(c.x, FEET_Y - 250);
      burstConfetti(this, c.x, FEET_Y - 190, 16, 28, 130);
      burstStars(this, c.x, FEET_Y - 150, 6, 86, 0.24, 29);
      this.tweens.add({
        ease: 'Quad.easeOut',
        targets: c,
        y: FEET_Y - 64,
        duration: 180,
        yoyo: true,
        repeat: 1,
      });
    } else if (e.type === 'wrong' && c) {
      sfx.play('shrug');
      voice.say('wti-wrong', { minGapMs: 1500 });
      this.oops();
      burstPuff(this, c.x, FEET_Y - 14, 0xffffff, 5, 58, 24, -14);
      this.tweens.add({
        ease: 'Sine.easeInOut',
        targets: c,
        angle: { from: -9, to: 9 },
        duration: 85,
        yoyo: true,
        repeat: 2,
        onComplete: () => c.setAngle(0),
      });
    }
  }

  update(_t: number, deltaMs: number): void {
    if (this.done) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    for (const e of this.model.update(dt)) {
      if (e.type === 'round') this.buildRound(e.round);
      else if (e.type === 'shuffle') {
        const old = [...this.suspects];
        this.suspects = e.order.map((k) => old[k]!);
        this.suspects.forEach((c, i) => {
          const moved = Math.abs(c.x - this.suspectX(i)) > 4;
          this.tweens.add({
            targets: c,
            x: this.suspectX(i),
            duration: 480,
            ease: 'Sine.easeInOut',
          });
          if (moved) {
            // Playful little hop arc as suspects swap spots.
            this.tweens.add({
              targets: c,
              y: FEET_Y - 36 - (i % 2) * 18,
              duration: 240,
              yoyo: true,
              ease: 'Quad.easeOut',
            });
          }
        });
        sfx.play('whoosh', 1.2, 0.6);
      } else if (e.type === 'finished') this.finish();
    }
    this.model.level = this.syncTopBar(this.model.elapsed, this.model.durationSec);
  }

  /** Test hook: the culprit's index right now. */
  debugCulprit(): number {
    return this.model.round?.culprit ?? -1;
  }

  debugTap(i: number): void {
    this.handle(this.model.tap(i));
  }
}
