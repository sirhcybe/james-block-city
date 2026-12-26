import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { voice } from '../audio/voice';
import { iconKey } from '../art/menu';
import { burstHearts, burstStars } from './ladderFx';
import { RS } from '../art/renderScale';
import {
  addScenery,
  bushTexture,
  fireTruckTexture,
  hydrantTexture,
  paneTexture,
  SCENERY_PAD,
  TRUCK_H,
  wallTexture,
} from '../art/scenery';
import { GAME_H, GAME_W, PALETTE } from '../config';
import { LadderRescueModel, LR, type LREvent } from '../systems/fireMinigames';
import { drawBackdrop, MinigameScene } from './minigameKit';
import { centerStageCamera, STAGE_BLEED } from './stageCamera';

const GROUND = 640;
const FLOOR_H = 66;
const TOWER_X = 760;
const LADDER_X = 560;

/**
 * Ladder Rescue (Fire minigame, polished in spec 013).
 */
export class LadderRescueScene extends MinigameScene {
  private model!: LadderRescueModel;
  private ladder!: Phaser.GameObjects.Graphics;
  private cat!: Phaser.GameObjects.Image;
  private truckImg!: Phaser.GameObjects.Image;
  private beaconBlue!: Phaser.GameObjects.Arc;
  private beaconRed!: Phaser.GameObjects.Arc;
  private windowHalo!: Phaser.GameObjects.Rectangle;
  private catSliding = false;
  private truckBaseY = 0;
  private catBaseY = 0;

  constructor() {
    super('LadderRescue');
  }

  protected defaultId(): string {
    return 'ladder-rescue';
  }

  protected get score(): number {
    return this.model.score;
  }

  protected set score(v: number) {
    this.model.score = v;
  }

  override init(data: { id?: string; plays?: number; durationSec?: number }): void {
    super.init(data);
    this.model = new LadderRescueModel(
      this.durationSec,
      this.plays,
      this.def.difficultyStepPerReplay,
    );
    this.catSliding = false;
  }

  private floorY(f: number): number {
    return GROUND - f * FLOOR_H;
  }

  create(): void {
    centerStageCamera(this);
    drawBackdrop(this);
    const g = this.add.graphics();
    // Grass with crisp darker top edge and sidewalk pad under the tower + fire truck.
    g.fillStyle(PALETTE.grass, 1).fillRect(
      -STAGE_BLEED,
      GROUND,
      GAME_W + STAGE_BLEED * 2,
      GAME_H + STAGE_BLEED - GROUND,
    );
    g.fillStyle(0x5fb845, 1).fillRect(-STAGE_BLEED, GROUND, GAME_W + STAGE_BLEED * 2, 8);
    g.fillStyle(PALETTE.sidewalk, 1).fillRoundedRect(330, GROUND - 8, 720, 22, 6);
    g.fillStyle(0xb8bec9, 1).fillRect(330, GROUND + 6, 720, 8);
    g.lineStyle(4, PALETTE.outline, 1).strokeRoundedRect(330, GROUND - 8, 720, 22, 6);

    // Scenery bushes & hydrant framing the fire rescue stage.
    addScenery(this, bushTexture(this, 130, 58, 0x52b74a), 205, GROUND - 54);
    addScenery(this, bushTexture(this, 118, 52, 0x62c459), 1068, GROUND - 48);
    addScenery(this, hydrantTexture(this), 1034, GROUND - 56);

    // The tower with rooftop details, main rescue windows, and right-side architectural windows.
    const top = this.floorY(LR.floors + 0.55);
    const roofDetails = this.add.graphics();
    // Rooftop railing antenna & skylight vent box kept cleanly clear of the top time bar.
    roofDetails.lineStyle(4, PALETTE.outline, 1);
    roofDetails.lineBetween(TOWER_X + 232, top - 8, TOWER_X + 232, top - 52);
    roofDetails.fillStyle(PALETTE.fireRed, 1).fillCircle(TOWER_X + 232, top - 54, 6);
    roofDetails.lineStyle(3, PALETTE.outline, 1).strokeCircle(TOWER_X + 232, top - 54, 6);
    roofDetails.fillStyle(0xd9dce3, 1).fillRoundedRect(TOWER_X + 164, top - 22, 48, 18, 4);
    roofDetails
      .lineStyle(4, PALETTE.outline, 1)
      .strokeRoundedRect(TOWER_X + 164, top - 22, 48, 18, 4);
    roofDetails.fillStyle(0x7ec8f2, 1).fillRect(TOWER_X + 170, top - 17, 36, 7);

    addScenery(
      this,
      wallTexture(this, 300, GROUND - top, PALETTE.policeBlue, 24),
      TOWER_X - 40,
      top,
    );
    const pane = paneTexture(this, 80, 44);
    const sidePane = paneTexture(this, 56, 40);
    for (let f = 1; f <= LR.floors; f++) {
      addScenery(this, pane, TOWER_X, this.floorY(f) - 22);
      // Decorative right-column apartment windows for balanced architectural richness.
      if (f >= 2) {
        addScenery(this, sidePane, TOWER_X + 148, this.floorY(f) - 20);
      }
    }
    // Pulsing golden guide halo over whichever window the cat is perched in.
    this.windowHalo = this.add
      .rectangle(TOWER_X + 40, this.floorY(1), 98, 60, PALETTE.coinGold, 0.34)
      .setStrokeStyle(5, PALETTE.coinGold, 0.95)
      .setVisible(false);
    this.tweens.add({
      targets: this.windowHalo,
      alpha: { from: 0.18, to: 0.48 },
      scale: { from: 0.96, to: 1.07 },
      duration: 540,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Lobby door with striped awning, knob & entrance step.
    const door = this.add.graphics();
    door.fillStyle(0xc9ced8, 1).fillRoundedRect(TOWER_X + 140, GROUND - 10, 74, 12, 3);
    door
      .lineStyle(3.5, PALETTE.outline, 1)
      .strokeRoundedRect(TOWER_X + 140, GROUND - 10, 74, 12, 3);
    door.fillStyle(PALETTE.policeBlue, 1).fillRoundedRect(TOWER_X + 150, GROUND - 76, 54, 68, {
      tl: 10,
      tr: 10,
      bl: 0,
      br: 0,
    });
    door.fillStyle(PALETTE.windowBlue, 1).fillRoundedRect(TOWER_X + 162, GROUND - 64, 30, 22, 4);
    door.lineStyle(3, PALETTE.outline, 1).strokeRoundedRect(TOWER_X + 162, GROUND - 64, 30, 22, 4);
    door.lineStyle(4.5, PALETTE.outline, 1).strokeRoundedRect(TOWER_X + 150, GROUND - 76, 54, 68, {
      tl: 10,
      tr: 10,
      bl: 0,
      br: 0,
    });
    door.fillStyle(PALETTE.coinGold, 1).fillCircle(TOWER_X + 192, GROUND - 34, 4.5);
    // Cute canopy awning over lobby door.
    door.fillStyle(PALETTE.fireRed, 1).fillRoundedRect(TOWER_X + 138, GROUND - 88, 78, 16, 6);
    door.fillStyle(0xffffff, 1).fillRect(TOWER_X + 154, GROUND - 88, 14, 16);
    door.fillStyle(0xffffff, 1).fillRect(TOWER_X + 186, GROUND - 88, 14, 16);
    door.lineStyle(4, PALETTE.outline, 1).strokeRoundedRect(TOWER_X + 138, GROUND - 88, 78, 16, 6);

    // Fire truck at the bottom with flashing beacon glow halos & gentle idle rumble.
    this.truckBaseY = GROUND + 22 - TRUCK_H;
    this.truckImg = addScenery(this, fireTruckTexture(this), LADDER_X - 170, this.truckBaseY);
    this.beaconBlue = this.add
      .circle(LADDER_X + 41, this.truckBaseY + 8, 22, PALETTE.policeBlue, 0.35)
      .setDepth(6);
    this.beaconRed = this.add
      .circle(LADDER_X + 57, this.truckBaseY + 8, 22, PALETTE.fireRed, 0.1)
      .setDepth(6);

    this.ladder = this.add.graphics().setDepth(7);
    this.cat = this.add
      .image(TOWER_X + 40, this.floorY(1), iconKey('kitten'))
      .setScale(0.56 / RS)
      .setDepth(8);
    this.catBaseY = this.floorY(1);
    this.addTopBar('kitten');

    voice.say('lr-intro', { interrupt: true });
    this.input.on('pointerdown', () => this.handle(this.model.press()));
    this.input.on('pointerup', () => this.handle(this.model.release()));
    this.input.keyboard?.on('keydown-SPACE', (e: KeyboardEvent) => {
      if (!e.repeat) this.handle(this.model.press());
    });
    this.input.keyboard?.on('keyup-SPACE', () => this.handle(this.model.release()));
  }

  private handle(e: LREvent | null): void {
    if (!e) return;
    if (e.type === 'cat') {
      this.catSliding = false;
      this.catBaseY = this.floorY(e.floor);
      this.windowHalo.setPosition(TOWER_X + 40, this.catBaseY).setVisible(true);
      this.cat
        .setPosition(TOWER_X + 40, this.catBaseY)
        .setAlpha(1)
        .setScale(0);
      this.tweens.add({ targets: this.cat, scale: 0.56 / RS, duration: 250, ease: 'Back.easeOut' });
      sfx.play('pop', 1.4);
    } else if (e.type === 'saved') {
      this.catSliding = true;
      this.windowHalo.setVisible(false);
      sfx.play('tada', 1.2, 0.6);
      voice.say('lr-saved', { interrupt: true });
      this.good(this.cat.x - 64, this.cat.y - 24);
      burstStars(this, this.cat.x, this.cat.y - 10, 7, 56, 0.22, 16);
      burstHearts(this, this.cat.x, this.cat.y - 16, 4);
      this.tweens.add({
        targets: this.cat,
        x: LADDER_X,
        y: GROUND - 70,
        angle: -10,
        duration: 600,
        ease: 'Quad.easeIn',
        onComplete: () => {
          this.cat.setAngle(0);
          burstStars(this, LADDER_X, GROUND - 82, 5, 42, 0.18, 16);
        },
      });
      this.tweens.add({ targets: this.cat, alpha: 0, delay: 650, duration: 200 });
    } else if (e.type === 'miss') {
      sfx.play('shrug');
      voice.say('lr-miss', { minGapMs: 2500 });
      this.oops();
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
    // Alternating emergency roof beacons + gentle fire truck idle rumble.
    const flash = Math.sin(sec * 12) > 0;
    this.beaconBlue.setAlpha(flash ? 0.52 : 0.06);
    this.beaconRed.setAlpha(flash ? 0.06 : 0.52);
    this.truckImg.setY(this.truckBaseY - SCENERY_PAD + Math.sin(sec * 16) * 0.9);
    // Gentle cat waiting bob so it reads as alive and waving for help.
    if (!this.catSliding && this.cat.alpha > 0.5 && !this.tweens.isTweening(this.cat)) {
      this.cat.setY(this.catBaseY + Math.sin(sec * 5.2) * 3.5);
      this.cat.setAngle(Math.sin(sec * 3.4) * 5);
    }
    this.model.level = this.syncTopBar(this.model.elapsed, this.model.durationSec);
    this.drawLadder();
  }

  /**
   * The ladder swings up from the truck turntable with a hydraulic strut, dual rails, rungs,
   * and yellow safety tip caps.
   */
  private drawLadder(): void {
    const x0 = LADDER_X;
    const y0 = GROUND - 56;
    const x1 = TOWER_X - 42;
    const y1 = Math.min(y0 - 20, this.floorY(this.model.height));
    const len = Math.hypot(x1 - x0, y1 - y0);
    const ux = (x1 - x0) / len;
    const uy = (y1 - y0) / len;
    const nx = -uy * 13;
    const ny = ux * 13;
    const g = this.ladder;
    g.clear();
    // Hydraulic lift piston strut under the ladder.
    const px = x0 + ux * Math.min(72, len * 0.4);
    const py = y0 + uy * Math.min(72, len * 0.4);
    g.lineStyle(11, PALETTE.outline, 1).lineBetween(x0 + 48, y0 + 2, px, py);
    g.lineStyle(5, 0x8a8fa0, 1).lineBetween(x0 + 48, y0 + 2, px, py);
    const rails = (w: number, color: number) => {
      g.lineStyle(w, color, 1);
      g.lineBetween(x0 + nx, y0 + ny, x1 + nx, y1 + ny);
      g.lineBetween(x0 - nx, y0 - ny, x1 - nx, y1 - ny);
    };
    rails(13, PALETTE.outline);
    for (let d = 14; d < len - 6; d += 26) {
      const cx = x0 + ux * d;
      const cy = y0 + uy * d;
      g.lineStyle(9, PALETTE.outline, 1).lineBetween(cx + nx, cy + ny, cx - nx, cy - ny);
      g.lineStyle(5, 0xe8edf5, 1).lineBetween(cx + nx, cy + ny, cx - nx, cy - ny);
    }
    rails(7, 0xe8edf5);
    // Yellow safety bumper caps at the top tip resting on the wall.
    for (const [cx, cy] of [
      [x1 + nx, y1 + ny],
      [x1 - nx, y1 - ny],
    ] as const) {
      g.fillStyle(PALETTE.builderYellow, 1).fillCircle(cx, cy, 7);
      g.lineStyle(3, PALETTE.outline, 1).strokeCircle(cx, cy, 7);
    }
    // Chunky turntable bracket on the truck deck.
    g.fillStyle(PALETTE.outline, 1).fillCircle(x0, y0, 17);
    g.fillStyle(0xe8edf5, 1).fillCircle(x0, y0, 12);
    g.fillStyle(PALETTE.fireRed, 1).fillCircle(x0, y0, 6);
    g.lineStyle(2.5, PALETTE.outline, 1).strokeCircle(x0, y0, 6);
  }

  /** Test hook: raise to the cat and let go. */
  debugRescue(): void {
    this.model.press();
    while (this.model.height < this.model.cat) this.model.update(0.01);
    this.handle(this.model.release());
  }
}
