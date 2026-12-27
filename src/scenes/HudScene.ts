import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { ACTION_SIZE, CHURCH_BTN_SIZE, COIN_SIZE, HUD, SIREN_SIZE, UNIFORM_SIZE } from '../art/hud';
import type { IconName } from '../art/icons';
import { iconKey } from '../art/menu';
import { RS } from '../art/renderScale';
import { UI } from '../art/ui';
import { fullscreenButton } from '../ui/fullscreen';
import { GAME_H, GAME_W } from '../config';
import type { InputMapper } from '../input/InputMapper';
import type { GameState } from '../systems/GameState';
import { arrowPlace } from '../systems/guide';
import {
  EV,
  HUD_HIT_KEY,
  HUD_INFO_KEY,
  INPUT_KEY,
  OPEN_JOBS_KEY,
  STATE_KEY,
  type HudInfo,
  type NativityHud,
} from './keys';
import {
  centerStageCamera,
  safeViewportBounds,
  STAGE_BLEED,
  type StageBounds,
} from './stageCamera';

const ACTION_INSET = { right: 110, bottom: 110 };
const SIREN_INSET = { right: 110, bottom: 270 };
const UNIFORM_INSET = { right: 80, top: 70 };
const CHURCH_INSET = { right: 210, top: 76 };
const LEFT_INSET = 54;
const TOP_COIN_INSET = 50;
const TOP_BADGE_INSET = 118;
const TOP_DONUT_INSET = 186;
/** The objective arrow keeps clear of the coin counter and the buttons. */
const ARROW_MARGIN = { left: 70, right: 230, top: 120, bottom: 70 };

/**
 * Screen-space overlay: coin counter (icon + number), carried donuts, the big Action button,
 * the Siren button (while driving), the touch joystick, the idle hint arrow and the mission stars.
 * No words anywhere.
 */
export class HudScene extends Phaser.Scene {
  private base!: Phaser.GameObjects.Image;
  private knob!: Phaser.GameObjects.Image;
  private coinIcon!: Phaser.GameObjects.Image;
  private coinText!: Phaser.GameObjects.Text;
  private donutIcon!: Phaser.GameObjects.Image;
  private donutText!: Phaser.GameObjects.Text;
  private action!: Phaser.GameObjects.Image;
  private siren!: Phaser.GameObjects.Image;
  private arrow!: Phaser.GameObjects.Image;
  private badges: Phaser.GameObjects.Image[] = [];
  private uniform!: Phaser.GameObjects.Image;
  private churchBtn!: Phaser.GameObjects.Image;
  private bounds: StageBounds = { left: 0, right: GAME_W, top: 0, bottom: GAME_H };
  private actionPos = { x: GAME_W - ACTION_INSET.right, y: GAME_H - ACTION_INSET.bottom };
  private sirenPos = { x: GAME_W - SIREN_INSET.right, y: GAME_H - SIREN_INSET.bottom };
  private uniformPos = { x: GAME_W - UNIFORM_INSET.right, y: UNIFORM_INSET.top };
  private churchPos = { x: GAME_W - CHURCH_INSET.right, y: CHURCH_INSET.top };
  private flakes: { img: Phaser.GameObjects.Image; speed: number; sway: number; phase: number }[] =
    [];
  private nativitySlots: {
    id: string;
    bg: Phaser.GameObjects.Image;
    icon: Phaser.GameObjects.Image;
    got: boolean;
  }[] = [];
  private nativityBar: Phaser.GameObjects.Graphics | null = null;
  private lastNativityKey = '';
  private state!: GameState;
  private shownCoins = 0;
  private lastAction: HudInfo['action'] | null = null;
  private tracker!: Phaser.GameObjects.Graphics;
  private trackerSig = '';

  constructor() {
    super('Hud');
  }

  private badgeSlot(index: number): { x: number; y: number } {
    return { x: this.bounds.left + LEFT_INSET + index * 70, y: this.bounds.top + TOP_BADGE_INSET };
  }

  private layoutHud(): void {
    this.bounds = safeViewportBounds({
      width: this.scale.width,
      height: this.scale.height,
      canvas: this.game.canvas,
    });
    const { left, right, top, bottom } = this.bounds;
    this.actionPos = { x: right - ACTION_INSET.right, y: bottom - ACTION_INSET.bottom };
    this.sirenPos = { x: right - SIREN_INSET.right, y: bottom - SIREN_INSET.bottom };
    this.uniformPos = { x: right - UNIFORM_INSET.right, y: top + UNIFORM_INSET.top };
    this.churchPos = { x: right - CHURCH_INSET.right, y: top + CHURCH_INSET.top };

    this.coinIcon?.setPosition(left + LEFT_INSET, top + TOP_COIN_INSET);
    this.coinText?.setPosition(left + LEFT_INSET + COIN_SIZE / 2 + 10, top + TOP_COIN_INSET);
    this.donutIcon?.setPosition(left + LEFT_INSET, top + TOP_DONUT_INSET);
    this.donutText?.setPosition(left + LEFT_INSET + 34, top + TOP_DONUT_INSET);
    this.badges.forEach((b, i) => {
      const slot = this.badgeSlot(i);
      b.setPosition(slot.x, slot.y);
    });
    this.action?.setPosition(this.actionPos.x, this.actionPos.y);
    this.siren?.setPosition(this.sirenPos.x, this.sirenPos.y);
    this.uniform?.setPosition(this.uniformPos.x, this.uniformPos.y);
    this.churchBtn?.setPosition(this.churchPos.x, this.churchPos.y);
    // Force top-centered bars to redraw at the current top inset.
    this.trackerSig = '';
    this.lastNativityKey = '';
  }

  debugHudButton(name: 'action' | 'siren' | 'uniform' | 'church'): { x: number; y: number } {
    const p =
      name === 'action'
        ? this.actionPos
        : name === 'siren'
          ? this.sirenPos
          : name === 'uniform'
            ? this.uniformPos
            : this.churchPos;
    return { x: p.x, y: p.y };
  }

  create(): void {
    centerStageCamera(this);
    fullscreenButton.setPlacement('hud-right');
    this.events.on(Phaser.Scenes.Events.WAKE, () => fullscreenButton.setPlacement('hud-right'));
    this.events.on(Phaser.Scenes.Events.SLEEP, () => fullscreenButton.setPlacement('top-right'));
    const state = this.registry.get(STATE_KEY) as GameState;
    this.state = state;

    // Coins (top-left): icon + number. Numbers are fine for a 6-year-old.
    this.coinIcon = this.add.image(LEFT_INSET, TOP_COIN_INSET, HUD.coin).setScale(1 / RS);
    this.shownCoins = state.economy.coins;
    const textStyle: Phaser.Types.GameObjects.Text.TextStyle = {
      fontFamily: 'system-ui, sans-serif',
      fontSize: '44px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#2B2D42',
      strokeThickness: 8,
      resolution: RS,
    };
    this.coinText = this.add
      .text(LEFT_INSET + COIN_SIZE / 2 + 10, TOP_COIN_INSET, `${this.shownCoins}`, textStyle)
      .setOrigin(0, 0.5);
    this.donutIcon = this.add
      .image(LEFT_INSET, TOP_DONUT_INSET, HUD.donut)
      .setScale(1 / RS)
      .setVisible(false);
    this.donutText = this.add
      .text(LEFT_INSET + 34, TOP_DONUT_INSET, '0', { ...textStyle, fontSize: '36px' })
      .setOrigin(0, 0.5)
      .setVisible(false);

    // Mission tracker (top middle): one dot per step, small dots for a step's parts.
    this.tracker = this.add.graphics();
    this.trackerSig = '';

    // Badges earned (under the coins).
    this.badges = [];
    for (const b of state.save.data.badges) this.addBadge(b, false);

    // Big Action button (bottom-right) and Siren above it. Both ≥ 64 CSS px.
    this.action = this.add
      .image(this.actionPos.x, this.actionPos.y, HUD.actionIdle)
      .setScale(1 / RS)
      .setInteractive(this.circleHit(ACTION_SIZE), Phaser.Geom.Circle.Contains);
    this.action.on('pointerdown', () => {
      this.mapper()?.pressAction();
      this.press(this.action);
    });
    this.siren = this.add
      .image(this.sirenPos.x, this.sirenPos.y, HUD.siren)
      .setScale(1 / RS)
      .setVisible(false)
      .setInteractive(this.circleHit(SIREN_SIZE), Phaser.Geom.Circle.Contains);
    this.siren.on('pointerdown', () => {
      this.mapper()?.pressSiren();
      this.press(this.siren);
    });
    // Quick change (spec 005): with all three badges, switch uniforms from anywhere.
    this.uniform = this.add
      .image(this.uniformPos.x, this.uniformPos.y, HUD.uniform)
      .setScale(1 / RS)
      .setVisible(false)
      .setInteractive(this.circleHit(UNIFORM_SIZE), Phaser.Geom.Circle.Contains);
    this.uniform.on('pointerdown', () => {
      this.press(this.uniform);
      (this.registry.get(OPEN_JOBS_KEY) as (() => void) | undefined)?.();
    });
    // Festive Church shortcut button (spec 011): one tap takes you straight to Church Square!
    this.churchBtn = this.add
      .image(this.churchPos.x, this.churchPos.y, HUD.churchBtn)
      .setScale(1 / RS)
      .setInteractive(this.circleHit(CHURCH_BTN_SIZE), Phaser.Geom.Circle.Contains);
    this.churchBtn.setName('church-btn');
    this.churchBtn.on('pointerdown', () => {
      this.press(this.churchBtn);
      this.game.events.emit(EV.goToChurch);
    });
    this.tweens.add({
      targets: this.churchBtn,
      scale: { from: 1 / RS, to: 1.07 / RS },
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    // Anchor HUD controls to the real viewport edges (inset past any notch/cutout).
    this.layoutHud();
    const onResize = () => this.layoutHud();
    this.scale.on(Phaser.Scale.Events.RESIZE, onResize);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.scale.off(Phaser.Scale.Events.RESIZE, onResize);
    });

    // Lightweight pooled falling snowflakes across the full widescreen viewport (behind HUD buttons).
    this.flakes = [];
    for (let i = 0; i < 48; i++) {
      const img = this.add
        .image(
          Math.random() * (GAME_W + STAGE_BLEED * 2) - STAGE_BLEED,
          Math.random() * GAME_H,
          HUD.snow,
        )
        .setScale((0.45 + Math.random() * 0.65) / RS)
        .setAlpha(0.5 + Math.random() * 0.35)
        .setDepth(-5);
      this.flakes.push({
        img,
        speed: 26 + Math.random() * 34,
        sway: 12 + Math.random() * 18,
        phase: Math.random() * Math.PI * 2,
      });
    }
    this.nativitySlots = [];
    this.lastNativityKey = '';

    // The world ignores pointers that land on these buttons.
    this.registry.set(HUD_HIT_KEY, (x: number, y: number) => {
      const near = (p: { x: number; y: number }, r: number) => Math.hypot(x - p.x, y - p.y) <= r;
      return (
        near(this.actionPos, ACTION_SIZE / 2 + 6) ||
        (this.siren.visible && near(this.sirenPos, SIREN_SIZE / 2 + 6)) ||
        (this.uniform.visible && near(this.uniformPos, UNIFORM_SIZE / 2 + 6)) ||
        (this.churchBtn.visible && near(this.churchPos, CHURCH_BTN_SIZE / 2 + 6))
      );
    });

    this.base = this.add
      .image(0, 0, UI.stickBase)
      .setScale(1 / RS)
      .setVisible(false);
    this.knob = this.add
      .image(0, 0, UI.stickKnob)
      .setScale(1 / RS)
      .setVisible(false);
    this.arrow = this.add
      .image(0, 0, HUD.arrow)
      .setScale(1 / RS)
      .setOrigin(0.5, 1)
      .setVisible(false);
    this.tweens.add({
      ease: 'Sine.easeInOut',
      targets: this.arrow,
      scale: { from: 1 / RS, to: 1.15 / RS },
      duration: 380,
      yoyo: true,
      repeat: -1,
    });

    const offCoins = state.economy.onChange((c) => this.flyCoins(c.delta, c.coins));
    const onMission = (r: { stars: number }) => this.celebrate(r.stars);
    const onBadge = (job: string) => this.ceremony(job);
    // Finale parade (spec 007): night tint with twinkling lit windows, under the buttons.
    const night = this.add
      .rectangle(
        -STAGE_BLEED,
        -STAGE_BLEED,
        GAME_W + STAGE_BLEED * 2,
        GAME_H + STAGE_BLEED * 2,
        0x0b1640,
        0,
      )
      .setOrigin(0, 0)
      .setDepth(-10);
    const lights: Phaser.GameObjects.Arc[] = [];
    for (let i = 0; i < 20; i++) {
      const l = this.add
        .circle(
          Math.random() * (GAME_W + STAGE_BLEED * 2) - STAGE_BLEED,
          Math.random() * GAME_H * 0.8,
          3 + Math.random() * 3,
          0xffe680,
          0,
        )
        .setDepth(-9);
      lights.push(l);
    }
    const onNight = (on: boolean) => {
      this.tweens.add({ targets: night, fillAlpha: on ? 0.5 : 0, duration: 1500 });
      for (const l of lights) {
        this.tweens.killTweensOf(l);
        if (on)
          this.tweens.add({
            targets: l,
            fillAlpha: { from: 0.2, to: 0.95 },
            duration: 400 + Math.random() * 800,
            yoyo: true,
            repeat: -1,
            delay: Math.random() * 1500,
          });
        else this.tweens.add({ targets: l, fillAlpha: 0, duration: 800 });
      }
    };
    const onGlow = (on: boolean) => {
      this.tweens.add({ targets: night, fillAlpha: on ? 0.36 : 0, duration: 1200 });
      for (const l of lights) {
        this.tweens.killTweensOf(l);
        if (on)
          this.tweens.add({
            targets: l,
            fillAlpha: { from: 0.25, to: 0.98 },
            duration: 420 + Math.random() * 750,
            yoyo: true,
            repeat: -1,
            delay: Math.random() * 1000,
          });
        else this.tweens.add({ targets: l, fillAlpha: 0, duration: 800 });
      }
    };
    this.game.events.on(EV.night, onNight);
    this.game.events.on(EV.christmasGlow, onGlow);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.game.events.off(EV.night, onNight);
      this.game.events.off(EV.christmasGlow, onGlow);
    });
    this.game.events.on(EV.missionComplete, onMission);
    this.game.events.on(EV.badge, onBadge);
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      offCoins();
      this.game.events.off(EV.missionComplete, onMission);
      this.game.events.off(EV.badge, onBadge);
      this.registry.remove(HUD_HIT_KEY);
    });
  }

  private addBadge(job: string, pop: boolean): Phaser.GameObjects.Image {
    const slot = this.badgeSlot(this.badges.length);
    const img = this.add.image(slot.x, slot.y, HUD.badge(job)).setScale(pop ? 0 : 1 / RS);
    this.badges.push(img);
    if (pop) this.tweens.add({ targets: img, scale: 1 / RS, duration: 300, ease: 'Back.easeOut' });
    return img;
  }

  /** Badge ceremony: a big shiny badge spins in with sparkles, then flies to its HUD slot. */
  private ceremony(job: string): void {
    sfx.play('tada');
    sfx.play('sparkle');
    const cx = GAME_W / 2;
    const cy = GAME_H / 2 - 20;
    const shade = this.add
      .rectangle(
        -STAGE_BLEED,
        -STAGE_BLEED,
        GAME_W + STAGE_BLEED * 2,
        GAME_H + STAGE_BLEED * 2,
        0x000000,
        0,
      )
      .setOrigin(0, 0)
      .setDepth(70);
    this.tweens.add({ targets: shade, fillAlpha: 0.45, duration: 300 });
    const big = this.add
      .image(cx, cy, `${HUD.badge(job)}-big`)
      .setScale(0)
      .setDepth(72);
    this.tweens.add({
      targets: big,
      scale: 1 / RS,
      angle: 360,
      duration: 900,
      ease: 'Back.easeOut',
    });
    const sparkles: Phaser.GameObjects.Image[] = [];
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const st = this.add
        .image(cx, cy, HUD.star)
        .setScale(0.3 / RS)
        .setDepth(71);
      sparkles.push(st);
      this.tweens.add({
        targets: st,
        x: cx + Math.cos(a) * 230,
        y: cy + Math.sin(a) * 170,
        angle: 180,
        duration: 900,
        delay: 300,
        ease: 'Quad.easeOut',
      });
      this.tweens.add({ targets: st, alpha: 0, delay: 1800, duration: 600 });
    }
    this.time.delayedCall(3200, () => {
      const slot = this.badgeSlot(this.badges.length);
      this.tweens.add({
        targets: shade,
        fillAlpha: 0,
        duration: 400,
        onComplete: () => shade.destroy(),
      });
      this.tweens.add({
        targets: big,
        x: slot.x,
        y: slot.y,
        scale: 64 / 300 / RS,
        duration: 700,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          big.destroy();
          for (const s of sparkles) s.destroy();
          this.addBadge(job, true);
          sfx.play('pop', 1.3);
        },
      });
    });
  }

  private circleHit(size: number): Phaser.Geom.Circle {
    const c = (size / 2 + 4) * RS;
    return new Phaser.Geom.Circle(c, c, (size / 2) * RS);
  }

  private mapper(): InputMapper | undefined {
    return this.registry.get(INPUT_KEY) as InputMapper | undefined;
  }

  private press(img: Phaser.GameObjects.Image): void {
    this.tweens.add({
      ease: 'Quad.easeOut',
      targets: img,
      scale: 0.88 / RS,
      duration: 70,
      yoyo: true,
    });
  }

  /** Coins fly to the counter one by one; the counter ticks up with a rising ding. */
  private flyCoins(delta: number, total: number): void {
    if (delta <= 0) {
      // Spent in the Shop: just show the new total (coins only fly in when earned).
      this.shownCoins = total;
      this.coinText.setText(`${total}`);
      return;
    }
    const n = Math.min(delta, 12);
    for (let i = 0; i < n; i++) {
      const c = this.add
        .image(
          GAME_W / 2 + (Math.random() - 0.5) * 120,
          GAME_H / 2 + (Math.random() - 0.5) * 80,
          HUD.coin,
        )
        .setScale(1 / RS)
        .setDepth(50);
      this.tweens.add({
        targets: c,
        x: this.coinIcon.x,
        y: this.coinIcon.y,
        delay: i * 70,
        duration: 600,
        ease: 'Cubic.easeIn',
        onComplete: () => {
          c.destroy();
          sfx.coin();
          this.shownCoins =
            i === n - 1 ? total : Math.min(total, this.shownCoins + Math.ceil(delta / n));
          this.coinText.setText(`${this.shownCoins}`);
          this.tweens.add({
            ease: 'Quad.easeOut',
            targets: this.coinIcon,
            scale: 1.25 / RS,
            duration: 80,
            yoyo: true,
          });
        },
      });
    }
  }

  /** Mission done: stars pop in the middle of the screen. */
  private celebrate(stars: number): void {
    const items: Phaser.GameObjects.Image[] = [];
    for (let i = 0; i < 3; i++) {
      const img = this.add
        .image(
          GAME_W / 2 + (i - 1) * 130,
          GAME_H / 2 - 120 - (i === 1 ? 24 : 0),
          i < stars ? HUD.star : HUD.starEmpty,
        )
        .setScale(0)
        .setDepth(60);
      items.push(img);
      this.tweens.add({
        targets: img,
        scale: 1.2 / RS,
        delay: 250 * i,
        duration: 320,
        ease: 'Back.easeOut',
        onStart: () => (i < stars ? sfx.play('pop', 1 + i * 0.2) : undefined),
      });
    }
    this.time.delayedCall(3200, () =>
      this.tweens.add({
        targets: items,
        alpha: 0,
        duration: 400,
        onComplete: () => items.forEach((s) => s.destroy()),
      }),
    );
  }

  /**
   * Mission progress (spec 008): a row of dots, one per step. Done steps are gold with a tick,
   * the step you're on is a white ring, and under it small dots count its parts (flags passed,
   * fires out, robbers caught). Redrawn only when something changes.
   */
  private drawTracker(m: HudInfo['mission']): void {
    const sig = m ? `${m.goals}:${m.index}:${m.parts}:${m.partsDone}` : '';
    if (sig === this.trackerSig) return;
    this.trackerSig = sig;
    const g = this.tracker;
    g.clear();
    if (!m) return;
    const gap = 46;
    const x0 = GAME_W / 2 - ((m.goals - 1) * gap) / 2;
    const y = this.bounds.top + 40;
    g.fillStyle(0x2b2d42, 0.3);
    g.fillRoundedRect(x0 - 32, y - 26, (m.goals - 1) * gap + 64, 52, 26);
    g.lineStyle(5, 0x2b2d42, 1);
    if (m.goals > 1) g.lineBetween(x0, y, x0 + (m.goals - 1) * gap, y);
    for (let i = 0; i < m.goals; i++) {
      const x = x0 + i * gap;
      const done = i < m.index;
      const now = i === m.index;
      g.fillStyle(done ? 0xffd23f : now ? 0xffffff : 0x9aa0b0, 1);
      g.fillCircle(x, y, now ? 16 : 13);
      g.lineStyle(4, 0x2b2d42, 1);
      g.strokeCircle(x, y, now ? 16 : 13);
      if (done) {
        g.lineStyle(4, 0x2b2d42, 1);
        g.beginPath();
        g.moveTo(x - 6, y);
        g.lineTo(x - 1, y + 5);
        g.lineTo(x + 7, y - 5);
        g.strokePath();
      }
    }
    if (m.parts > 1) {
      const px = x0 + m.index * gap - ((m.parts - 1) * 20) / 2;
      for (let i = 0; i < m.parts; i++) {
        g.fillStyle(i < m.partsDone ? 0x7bd35a : 0xffffff, 1);
        g.fillCircle(px + i * 20, y + 38, 7);
        g.lineStyle(3, 0x2b2d42, 1);
        g.strokeCircle(px + i * 20, y + 38, 7);
      }
    }
  }

  private syncNativity(data: NativityHud | null): void {
    const key = data ? data.pieces.join(',') : '';
    if (key !== this.lastNativityKey) {
      this.lastNativityKey = key;
      this.nativityBar?.destroy();
      this.nativityBar = null;
      for (const s of this.nativitySlots) {
        s.bg.destroy();
        s.icon.destroy();
      }
      this.nativitySlots = [];
      if (data) {
        const gap = 60;
        const startX = GAME_W / 2 - ((data.pieces.length - 1) * gap) / 2;
        const barW = data.pieces.length * gap + 18;
        this.nativityBar = this.add.graphics().setDepth(-1);
        this.nativityBar.fillStyle(0x1b243b, 0.52);
        this.nativityBar.fillRoundedRect(GAME_W / 2 - barW / 2, this.bounds.top + 16, barW, 72, 36);
        this.nativityBar.lineStyle(3, 0xffd23f, 0.85);
        this.nativityBar.strokeRoundedRect(
          GAME_W / 2 - barW / 2,
          this.bounds.top + 16,
          barW,
          72,
          36,
        );
        data.pieces.forEach((id, i) => {
          const x = startX + i * gap;
          const y = this.bounds.top + 52;
          const bg = this.add.image(x, y, HUD.nativitySlot).setScale(1 / RS);
          const icon = this.add
            .image(x, y, iconKey(id as IconName))
            .setScale(0.36 / RS)
            .setAlpha(0.32);
          this.nativitySlots.push({ id, bg, icon, got: false });
        });
      }
    }
    if (!data) return;
    for (const slot of this.nativitySlots) {
      const got = data.collected.includes(slot.id);
      if (got && !slot.got) {
        slot.got = true;
        slot.icon.setAlpha(1);
        this.tweens.add({
          targets: slot.icon,
          scale: { from: 0.56 / RS, to: 0.38 / RS },
          duration: 300,
          ease: 'Back.easeOut',
        });
      }
    }
  }

  update(time: number, delta: number): void {
    const dt = Math.min(delta, 50) / 1000;
    const t = time / 1000;
    for (const f of this.flakes) {
      f.img.y += f.speed * dt;
      f.img.x += Math.sin(t + f.phase) * f.sway * dt;
      if (f.img.y > GAME_H + 12) {
        f.img.y = -12;
        f.img.x = Math.random() * (GAME_W + STAGE_BLEED * 2) - STAGE_BLEED;
      }
      if (f.img.x < -STAGE_BLEED - 12) f.img.x = GAME_W + STAGE_BLEED + 12;
      if (f.img.x > GAME_W + STAGE_BLEED + 12) f.img.x = -STAGE_BLEED - 12;
    }

    const info = this.registry.get(HUD_INFO_KEY) as HudInfo | undefined;
    const js = this.mapper()?.joystick;
    const show = !!js?.active;
    this.base.setVisible(show);
    this.knob.setVisible(show);
    if (js && show) {
      this.base.setPosition(js.origin.x, js.origin.y);
      this.knob.setPosition(js.knob.x, js.knob.y);
    }
    if (!info) return;

    if (info.action !== this.lastAction) {
      this.lastAction = info.action;
      this.action.setTexture(
        info.action === 'enter'
          ? HUD.actionEnter
          : info.action === 'exit'
            ? HUD.actionExit
            : info.action === 'net'
              ? HUD.actionNet
              : info.action === 'hose'
                ? HUD.actionHose
                : info.action === 'blast'
                  ? HUD.actionBlast
                  : HUD.actionIdle,
      );
      if (info.action !== 'none')
        this.tweens.add({
          ease: 'Quad.easeOut',
          targets: this.action,
          scale: 1.12 / RS,
          duration: 140,
          yoyo: true,
        });
    }
    // Siren while driving; on foot the same button blows a police whistle.
    this.siren.setVisible(true);
    this.uniform.setVisible(this.state.progress.badges.length >= 3);
    this.siren.setTexture(info.sirenOn ? HUD.sirenOn : HUD.siren);

    this.drawTracker(info.nativity ? null : info.mission);
    this.syncNativity(info.nativity);

    const donuts = info.donuts > 0;
    this.donutIcon.setVisible(donuts);
    this.donutText.setVisible(donuts).setText(`${info.donuts}`);

    if (info.hint) {
      // On screen: the arrow bounces above the target. Off screen: it sits on the edge of the
      // screen (clear of the buttons) and points the way to go.
      const vw = this.bounds.right - this.bounds.left;
      const vh = this.bounds.bottom - this.bounds.top;
      const a = arrowPlace(
        { x: info.hint.x - this.bounds.left, y: info.hint.y - this.bounds.top },
        vw,
        vh,
        ARROW_MARGIN,
      );
      const ax = a.x + this.bounds.left;
      const ay = a.y + this.bounds.top;
      const bob = Math.sin(this.time.now / 160) * 8;
      if (a.onScreen) this.arrow.setPosition(ax, ay - 6 + bob).setRotation(0);
      else
        this.arrow
          .setPosition(ax + Math.cos(a.angle) * bob, ay + Math.sin(a.angle) * bob)
          .setRotation(a.angle - Math.PI / 2);
      this.arrow.setVisible(true);
    } else this.arrow.setVisible(false);
  }
}
