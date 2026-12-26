import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { voice } from '../audio/voice';
import { bakeCanvas, circlePath, clipped, css, paint, roundRectPath } from '../art/bake';
import { darken, lighten } from '../art/color';
import { iconKey } from '../art/menu';
import {
  burstConfetti,
  burstSparks,
  burstStars,
  drawBevelTile,
  drawWoodGrain,
} from '../art/minigameFx';
import { RS } from '../art/renderScale';
import { GAME_H, GAME_W, PALETTE } from '../config';
import { CopyBuildModel, type CBEvent } from '../systems/builderMinigames';
import { MinigameScene } from './minigameKit';
import { centerStageCamera, STAGE_BLEED } from './stageCamera';

/** Square colours: 0 = empty socket, then red, yellow, teal. */
const FILL = [0xe6ebf2, PALETTE.fireRed, PALETTE.builderYellow, PALETTE.harborTeal];
const CB_BG = 'cb-bg';

/**
 * Copy the Build (Builder minigame, polished in spec 013): blueprint clipboard on the left,
 * wooden workbench on the right, smooth flat-topped bevelled tiles (no studs!), pulsing center
 * arrow, juicy tap pop & sparkle celebration.
 */
export class CopyBuildScene extends MinigameScene {
  private model!: CopyBuildModel;
  private targetCells: Phaser.GameObjects.Image[] = [];
  private cells: Phaser.GameObjects.Image[] = [];
  private builtSize = 0;

  constructor() {
    super('CopyBuild');
  }

  protected defaultId(): string {
    return 'copy-the-build';
  }

  protected get score(): number {
    return this.model.score;
  }

  protected set score(v: number) {
    this.model.score = v;
  }

  override init(data: { id?: string; plays?: number; durationSec?: number }): void {
    super.init(data);
    this.model = new CopyBuildModel(this.durationSec, this.plays);
    this.cells = [];
    this.targetCells = [];
    this.builtSize = 0;
  }

  private tileKey(size: number, colorIdx: number, small: boolean): string {
    const dim = small ? (size === 2 ? 102 : 76) : size === 2 ? 178 : 128;
    const key = `cb-tile-${dim}-${colorIdx}`;
    if (!this.textures.exists(key)) {
      const pad = 8;
      bakeCanvas(this, key, (dim + pad * 2) * RS, (dim + pad * 2) * RS, (ctx) => {
        ctx.scale(RS, RS);
        ctx.translate(pad, pad);
        drawBevelTile(
          ctx,
          0,
          0,
          dim,
          dim,
          FILL[colorIdx]!,
          small ? 12 : 16,
          small ? 4.5 : 6,
          colorIdx === 0,
        );
      });
    }
    return key;
  }

  private bakeStage(): void {
    if (this.textures.exists(CB_BG)) return;
    const OL = PALETTE.outline;
    bakeCanvas(this, CB_BG, GAME_W * RS, GAME_H * RS, (ctx) => {
      ctx.scale(RS, RS);
      // Background cream table & stripes are drawn full-bleed in create() for seamless widescreen/4:3.

      // Left: Blue blueprint clipboard with faint grid, corner pins & metallic binder clip.
      roundRectPath(ctx, 98, 198, 320, 344, 24);
      paint(ctx, OL, null, 0, 0.22);
      roundRectPath(ctx, 90, 188, 320, 344, 24);
      paint(ctx, PALETTE.policeBlue, null);
      clipped(ctx, () => {
        ctx.fillStyle = css(lighten(PALETTE.policeBlue, 0.18));
        ctx.fillRect(90, 188, 320, 22);
        ctx.fillStyle = css(darken(PALETTE.policeBlue, 0.16));
        ctx.fillRect(90, 510, 320, 24);
        ctx.strokeStyle = css(0xffffff, 0.18);
        ctx.lineWidth = 2;
        for (let gx = 122; gx < 400; gx += 32) {
          ctx.beginPath();
          ctx.moveTo(gx, 194);
          ctx.lineTo(gx, 526);
          ctx.stroke();
        }
        for (let gy = 220; gy < 526; gy += 32) {
          ctx.beginPath();
          ctx.moveTo(96, gy);
          ctx.lineTo(404, gy);
          ctx.stroke();
        }
      });
      roundRectPath(ctx, 90, 188, 320, 344, 24);
      paint(ctx, null, OL, 6);
      roundRectPath(ctx, 102, 200, 296, 320, 16);
      paint(ctx, null, 0xffffff, 2.5, 0.45);
      // Metallic top clip.
      roundRectPath(ctx, 204, 174, 92, 26, 8);
      paint(ctx, 0xb9bfcb, OL, 4.5);
      circlePath(ctx, 222, 187, 4);
      paint(ctx, 0x64697f, null);
      circlePath(ctx, 278, 187, 4);
      paint(ctx, 0x64697f, null);

      // Right: Warm wooden workbench tray with wood grain, plank seams & corner rivets.
      roundRectPath(ctx, 568, 140, 520, 502, 28);
      paint(ctx, OL, null, 0, 0.22);
      roundRectPath(ctx, 560, 130, 520, 502, 28);
      paint(ctx, 0xd8b473, null);
      clipped(ctx, () => {
        ctx.fillStyle = css(lighten(0xd8b473, 0.24));
        ctx.fillRect(560, 130, 520, 18);
        ctx.fillStyle = css(darken(0xd8b473, 0.16));
        ctx.fillRect(560, 610, 520, 26);
        drawWoodGrain(ctx, 560, 130, 520, 502, darken(0xd8b473, 0.35), 9, 0.25);
        // Subtle horizontal workbench plank joints.
        ctx.strokeStyle = css(darken(0xd8b473, 0.28), 0.45);
        ctx.lineWidth = 3;
        for (const py of [255, 380, 505]) {
          ctx.beginPath();
          ctx.moveTo(560, py);
          ctx.lineTo(1080, py);
          ctx.stroke();
        }
      });
      roundRectPath(ctx, 560, 130, 520, 502, 28);
      paint(ctx, null, OL, 6);
      // Inner recessed mat inside the workbench.
      roundRectPath(ctx, 588, 156, 464, 450, 20);
      paint(ctx, 0xc39a58, OL, 3, 0.42);
      // Corner rivets.
      for (const [rx, ry] of [
        [582, 152],
        [1058, 152],
        [582, 610],
        [1058, 610],
      ] as const) {
        circlePath(ctx, rx, ry, 7);
        paint(ctx, 0xb9bfcb, OL, 2.5);
      }
    });
  }

  create(): void {
    centerStageCamera(this);
    const bg = this.add.graphics().setDepth(-1);
    bg.fillStyle(0xf5e6c5, 1).fillRect(
      -STAGE_BLEED,
      -STAGE_BLEED,
      GAME_W + STAGE_BLEED * 2,
      GAME_H + STAGE_BLEED * 2,
    );
    bg.fillStyle(0xebd9b0, 0.45);
    const yTop = -STAGE_BLEED;
    const yBot = GAME_H + STAGE_BLEED;
    const shiftTop = (120 / GAME_H) * STAGE_BLEED;
    const shiftBot = (120 / GAME_H) * (GAME_H + STAGE_BLEED);
    for (let sx = -STAGE_BLEED - GAME_H; sx < GAME_W + STAGE_BLEED + GAME_H; sx += 90) {
      bg.fillPoints(
        [
          { x: sx + shiftTop, y: yTop },
          { x: sx + shiftTop + 40, y: yTop },
          { x: sx - shiftBot, y: yBot },
          { x: sx - shiftBot - 40, y: yBot },
        ],
        true,
      );
    }
    bg.fillStyle(0xffffff, 0.35).fillRect(
      -STAGE_BLEED,
      -STAGE_BLEED,
      GAME_W + STAGE_BLEED * 2,
      STAGE_BLEED + 92,
    );
    this.bakeStage();
    this.add
      .image(0, 0, CB_BG)
      .setOrigin(0, 0)
      .setScale(1 / RS);

    // Chunky pulsing arrow between the blueprint and the workbench.
    const arrow = this.add.graphics({ x: 486, y: 360 });
    const pts = [
      { x: -46, y: -18 },
      { x: 10, y: -18 },
      { x: 10, y: -40 },
      { x: 52, y: 0 },
      { x: 10, y: 40 },
      { x: 10, y: 18 },
      { x: -46, y: 18 },
    ];
    arrow.fillStyle(PALETTE.outline, 0.22).fillPoints(
      pts.map((p) => ({ x: p.x + 2, y: p.y + 6 })),
      true,
    );
    arrow.fillStyle(PALETTE.coinGold, 1).fillPoints(pts, true);
    arrow.lineStyle(5, PALETTE.outline, 1).strokePoints(pts, true);
    this.tweens.add({
      targets: arrow,
      x: 498,
      duration: 620,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.add.image(250, 146, iconKey('magnifier')).setScale(0.46 / RS);
    this.buildGrids();
    this.addTopBar('grid');
    this.draw();
    voice.say('cb-intro', { interrupt: true });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const k = Number(e.key);
      if (k >= 1 && k <= this.model.size * this.model.size) this.tap(k - 1);
    });
  }

  /** (Re)build both grids for the model's picture size (pictures grow to 3×3 at level 3). */
  private buildGrids(): void {
    for (const c of [...this.targetCells, ...this.cells]) c.destroy();
    this.targetCells = [];
    this.cells = [];
    const n = this.model.size;
    this.builtSize = n;
    const small = n === 2 ? 110 : 84;
    const big = n === 2 ? 190 : 140;
    for (let i = 0; i < n * n; i++) {
      const x = 250 + ((i % n) - (n - 1) / 2) * small;
      const y = 360 + (Math.floor(i / n) - (n - 1) / 2) * small;
      const img = this.add
        .image(x, y, this.tileKey(n, 0, true))
        .setScale(0)
        .setDepth(4);
      this.tweens.add({
        targets: img,
        scale: 1 / RS,
        delay: i * 40,
        duration: 240,
        ease: 'Back.easeOut',
      });
      this.targetCells.push(img);
    }
    for (let i = 0; i < n * n; i++) {
      const x = 820 + ((i % n) - (n - 1) / 2) * big;
      const y = 380 + (Math.floor(i / n) - (n - 1) / 2) * big;
      const img = this.add
        .image(x, y, this.tileKey(n, 0, false))
        .setScale(0)
        .setDepth(5)
        .setInteractive({ useHandCursor: true });
      img.on('pointerdown', () => this.tap(i));
      this.tweens.add({
        targets: img,
        scale: 1 / RS,
        delay: i * 45,
        duration: 260,
        ease: 'Back.easeOut',
      });
      this.cells.push(img);
    }
  }

  private draw(): void {
    const n = this.model.size;
    this.model.target.forEach((c, i) => this.targetCells[i]?.setTexture(this.tileKey(n, c, true)));
    this.model.grid.forEach((c, i) => this.cells[i]?.setTexture(this.tileKey(n, c, false)));
  }

  tap(i: number): void {
    const e: CBEvent | null = this.model.tap(i);
    const colIdx = this.model.grid[i] ?? 0;
    sfx.play('pop', 1 + colIdx * 0.1);
    const cell = this.cells[i];
    if (cell) {
      this.tweens.killTweensOf(cell);
      cell.setScale(0.84 / RS);
      this.tweens.add({
        ease: 'Back.easeOut',
        targets: cell,
        scale: 1 / RS,
        duration: 180,
      });
      if (colIdx > 0) burstSparks(this, cell.x, cell.y, FILL[colIdx]!, 5, 62, 12);
    }
    if (e?.type === 'matched') {
      sfx.play('tada', 1.2, 0.6);
      voice.say('cb-match', { interrupt: true });
      this.good(820, 150);
      burstConfetti(this, 820, 340, 22, 20, 200);
      burstStars(this, 820, 380, 8, 120, 0.24, 21);
      for (const c of this.cells) {
        this.tweens.add({
          ease: 'Quad.easeOut',
          targets: c,
          scale: 1.09 / RS,
          duration: 100,
          yoyo: true,
        });
      }
      if (this.model.size !== this.builtSize) this.buildGrids();
    }
    this.draw();
  }

  update(_t: number, deltaMs: number): void {
    if (this.done) return;
    const dt = Math.min(deltaMs, 50) / 1000;
    for (const e of this.model.update(dt)) if (e.type === 'finished') this.finish();
    this.model.level = this.syncTopBar(this.model.elapsed, this.model.durationSec);
  }

  /** Test hook: solve the current picture. */
  debugSolve(): void {
    this.model.target.forEach((c, i) => {
      while (this.model.grid[i] !== c && !this.model.finished) {
        const before = this.model.score;
        this.tap(i);
        if (this.model.score > before) return;
      }
    });
  }
}
