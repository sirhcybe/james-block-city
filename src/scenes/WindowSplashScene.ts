import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { voice } from '../audio/voice';
import { iconKey } from '../art/menu';
import { burstDroplets, burstPuff, burstSparks, burstStars, sprayArc } from '../art/minigameFx';
import { RS } from '../art/renderScale';
import {
  addScenery,
  bushTexture,
  hydrantTexture,
  paneTexture,
  sootTexture,
  wallTexture,
} from '../art/scenery';
import { GAME_H, GAME_W, PALETTE } from '../config';
import { WindowSplashModel, type WSEvent } from '../systems/fireMinigames';
import { drawBackdrop, MinigameScene } from './minigameKit';
import { centerStageCamera, STAGE_BLEED } from './stageCamera';

const COLS = 3;
const W = 190;
const H = 150;
const X0 = GAME_W / 2 - W;
const Y0 = 210;

/**
 * Window Splash (Fire minigame, polished in spec 013).
 */
export class WindowSplashScene extends MinigameScene {
  private model!: WindowSplashModel;
  private flames: Phaser.GameObjects.Image[] = [];
  private active = new Set<number>();
  private glows: Phaser.GameObjects.Rectangle[] = [];
  private soot: Phaser.GameObjects.Image[] = [];
  private emberTimer = 0;

  constructor() {
    super('WindowSplash');
  }

  protected defaultId(): string {
    return 'window-splash';
  }

  protected get score(): number {
    return this.model.score;
  }

  protected set score(v: number) {
    this.model.score = v;
  }

  override init(data: { id?: string; plays?: number; durationSec?: number }): void {
    super.init(data);
    this.model = new WindowSplashModel(
      this.durationSec,
      this.plays,
      this.def.difficultyStepPerReplay,
    );
    this.flames = [];
    this.active = new Set();
    this.glows = [];
    this.soot = [];
    this.emberTimer = 0;
  }

  private cell(i: number): { x: number; y: number } {
    return { x: X0 + (i % COLS) * W, y: Y0 + Math.floor(i / COLS) * H };
  }

  create(): void {
    centerStageCamera(this);
    drawBackdrop(this);
    // Ground sidewalk & bushes framing the base of the tower.
    const ground = this.add.graphics();
    ground
      .fillStyle(PALETTE.grass, 1)
      .fillRect(-STAGE_BLEED, 622, GAME_W + STAGE_BLEED * 2, GAME_H + STAGE_BLEED - 622);
    ground.fillStyle(0x5fb845, 1).fillRect(-STAGE_BLEED, 622, GAME_W + STAGE_BLEED * 2, 7);
    ground.fillStyle(PALETTE.sidewalk, 1).fillRect(X0 - 190, 616, W * COLS + 200, 26);
    ground.lineStyle(4, PALETTE.outline, 1).strokeRect(X0 - 190, 616, W * COLS + 200, 26);
    // Rooftop cornice vent behind the tower parapet, cleanly right of the time bar.
    const roof = this.add.graphics();
    roof.fillStyle(0xd9dce3, 1).fillRoundedRect(X0 + 430, 74, 86, 30, 5);
    roof.lineStyle(4, PALETTE.outline, 1).strokeRoundedRect(X0 + 430, 74, 86, 30, 5);
    roof.fillStyle(0x7ec8f2, 1).fillRect(X0 + 442, 82, 62, 10);

    // The tower front with a framed window, warm glow layer, outlined soot cloud, and flame.
    const wallW = W * COLS + 100;
    addScenery(this, wallTexture(this, wallW, 536, PALETTE.harborTeal, 32), X0 - 140, 100);
    // Grounded lobby doorway peeking beneath the window rows.
    const entry = this.add.graphics();
    entry.fillStyle(PALETTE.harborTeal, 1).fillRoundedRect(X0 + W - 54, 586, 108, 34, {
      tl: 10,
      tr: 10,
      bl: 0,
      br: 0,
    });
    entry.fillStyle(PALETTE.windowBlue, 1).fillRoundedRect(X0 + W - 40, 594, 34, 24, 3);
    entry.fillStyle(PALETTE.windowBlue, 1).fillRoundedRect(X0 + W + 6, 594, 34, 24, 3);
    entry.lineStyle(4, PALETTE.outline, 1).strokeRoundedRect(X0 + W - 54, 586, 108, 34, {
      tl: 10,
      tr: 10,
      bl: 0,
      br: 0,
    });

    const pane = paneTexture(this, 140, 110);
    const sootKey = sootTexture(this, 132, 102);
    for (let i = 0; i < 9; i++) {
      const c = this.cell(i);
      addScenery(this, pane, c.x - 70, c.y - 55);
      // Warm orange glow inside the glass while a flame is active.
      this.glows.push(this.add.rectangle(c.x, c.y, 132, 102, 0xff9f1c, 0));
      // Outlined cartoon soot cloud texture (replaces flat dark rectangle!).
      this.soot.push(addScenery(this, sootKey, c.x - 66, c.y - 51).setAlpha(0));
      const img = this.add.image(c.x, c.y + 12, iconKey('flame')).setScale(0);
      this.flames.push(img);
      // Generous fixed tap target covering the whole window cell.
      this.add
        .zone(c.x, c.y, W, H)
        .setInteractive()
        .on('pointerdown', () => this.handle(this.model.tap(i)));
    }
    // Foreground bushes & fire hydrant beside the tower.
    addScenery(this, bushTexture(this, 128, 56, 0x52b74a), X0 - 270, 578);
    addScenery(this, hydrantTexture(this), X0 - 196, 566).setDepth(2);
    addScenery(this, bushTexture(this, 138, 60, 0x62c459), X0 + wallW - 146, 576);
    addScenery(this, bushTexture(this, 96, 44, 0x52b74a), X0 + wallW - 86, 594);

    this.addTopBar('flame');
    voice.say('ws-intro', { interrupt: true });
    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 9) this.handle(this.model.tap(n - 1));
    });
  }

  private handle(e: WSEvent | null): void {
    if (!e) return;
    const idx = (e as { window?: number }).window ?? -1;
    const img = this.flames[idx];
    if (!img) return;
    if (e.type === 'pop') {
      this.active.add(idx);
      this.tweens.killTweensOf(img);
      this.tweens.add({ targets: img, scale: 0.88 / RS, duration: 180, ease: 'Back.easeOut' });
      const glow = this.glows[idx];
      if (glow) glow.setAlpha(0.32);
    } else if (e.type === 'splash') {
      this.active.delete(idx);
      sfx.play('splash');
      this.good(img.x, img.y - 34);
      // Arcing water spray from the ground + foaming droplets + clean window sparkle!
      sprayArc(this, GAME_W / 2 - 220, GAME_H - 10, img.x, img.y, 7, 22);
      burstDroplets(this, img.x, img.y, 10, PALETTE.windowBlue, 68, 22);
      burstStars(this, img.x, img.y - 8, 5, 52, 0.2, 23);
      burstPuff(this, img.x, img.y - 12, 0xffffff, 4, 46, 21, -26);
      const glow = this.glows[idx];
      if (glow) this.tweens.add({ targets: glow, alpha: 0, duration: 180 });
      this.tweens.killTweensOf(img);
      this.tweens.add({
        ease: 'Back.easeIn',
        targets: img,
        scale: 0,
        angle: 90,
        duration: 200,
        onComplete: () => img.setAngle(0),
      });
    } else if (e.type === 'fizzle') {
      this.active.delete(idx);
      this.tweens.killTweensOf(img);
      this.tweens.add({ ease: 'Back.easeIn', targets: img, scale: 0, duration: 250 });
      const glow = this.glows[idx];
      if (glow) this.tweens.add({ targets: glow, alpha: 0, duration: 200 });
      // Outlined cartoon soot smudge & rising smoke puffs!
      const soot = this.soot[idx];
      if (soot) {
        this.tweens.killTweensOf(soot);
        soot.setAlpha(0.95);
        this.tweens.add({ targets: soot, alpha: 0, delay: 560, duration: 950 });
      }
      burstPuff(this, img.x, img.y - 18, 0x5c6175, 5, 56, 21, -46);
      sfx.play('shrug', 1.1, 0.7);
      voice.say('ws-sooty', { minGapMs: 9000 });
      if (this.model.fizzled % 2 === 0) this.oops();
    }
  }

  update(t: number, deltaMs: number): void {
    if (this.done) return;
    const sec = t / 1000;
    const dt = Math.min(deltaMs, 50) / 1000;
    for (const e of this.model.update(dt)) {
      if (e.type === 'finished') this.finish();
      else this.handle(e);
    }
    this.emberTimer += dt;
    const spawnEmber = this.emberTimer >= 0.36;
    if (spawnEmber) this.emberTimer = 0;

    // Living flickering sway & glow pulse on every active flame!
    for (const idx of this.active) {
      const img = this.flames[idx];
      const glow = this.glows[idx];
      if (img && !this.tweens.isTweening(img)) {
        img.setAngle(Math.sin(sec * 11 + idx * 1.7) * 7);
        img.setScale(
          (0.86 + Math.sin(sec * 15 + idx) * 0.04) / RS,
          (0.9 + Math.cos(sec * 13 + idx) * 0.07) / RS,
        );
      }
      if (glow) glow.setAlpha(0.24 + Math.sin(sec * 14 + idx) * 0.1);
      if (spawnEmber && img && Math.random() < 0.45) {
        burstSparks(this, img.x, img.y - 24, 0xff9f1c, 2, 26, 20);
      }
    }
    this.model.level = this.syncTopBar(this.model.elapsed, this.model.durationSec);
  }
}
