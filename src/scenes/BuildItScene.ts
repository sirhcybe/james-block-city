import Phaser from 'phaser';
import { sfx } from '../audio/sfx';
import { voice } from '../audio/voice';
import { bakeCanvas, circlePath, clipped, css, paint, roundRectPath } from '../art/bake';
import { HUD } from '../art/hud';
import type { IconName } from '../art/icons';
import { iconKey } from '../art/menu';
import {
  burstConfetti,
  burstPuff,
  burstSparks,
  burstStars,
  createSunburst,
  drawWoodGrain,
  pulseRing,
} from '../art/minigameFx';
import { RS } from '../art/renderScale';
import { darken, lighten } from '../art/color';
import { GAME_H, GAME_W, PALETTE } from '../config';
import {
  BuildJobModel,
  DEFAULT_BLUEPRINT,
  TOOLS,
  type BuildEvent,
  type Material,
  type PieceDef,
  type Tool,
} from '../systems/buildJob';
import type { GameState } from '../systems/GameState';
import { EV, STATE_KEY } from './keys';
import { addQuitButton, drawBackdrop, leaveMinigame } from './minigameKit';
import { centerStageCamera } from './stageCamera';

/** Blueprint unit in logical px, and where the blueprint paper sits. */
const U = 78;
const PAPER = { x: 150, y: 96, w: 720, h: 420 };
const TRAY_Y = 618;
const TOOL_X = 1090;
const TOOL_Y = [166, 300, 434];
const TOOL_R = 58;
const BOARD_KEY = 'buildit-board';

const MAT_COLOR: Record<Material, number> = {
  wood: 0xc98a4b,
  brick: 0xd8553f,
  steel: 0x8fa3bd,
};
const TOOL_MAT: Record<Tool, Material> = {
  hammer: 'wood',
  trowel: 'brick',
  wrench: 'steel',
};
const SITE_ICON: Record<string, IconName> = {
  'practice-wall': 'brick',
  dock: 'dock',
  lighthouse: 'lighthouse',
  'boat-shop': 'boat',
  bridge: 'bridge',
  'golden-tower': 'tower',
};

interface PieceView {
  box: Phaser.GameObjects.Container;
  def: PieceDef;
  home: { x: number; y: number };
  homeScale: number;
}

/**
 * Build It! (spec 008, polished in spec 013): the Builder's build minigame.
 */
export class BuildItScene extends Phaser.Scene {
  private model!: BuildJobModel;
  private site = '';
  private views: PieceView[] = [];
  private slotGhosts: Phaser.GameObjects.Graphics[] = [];
  private tools = new Map<Tool, Phaser.GameObjects.Container>();
  private toolIcons = new Map<Tool, Phaser.GameObjects.Image>();
  private toolGlows = new Map<Tool, Phaser.GameObjects.Arc>();
  private pips: Phaser.GameObjects.Arc[] = [];
  private origin = { x: 0, y: 0 };
  private closed = false;
  private busy = false;
  private saidTool = false;
  private toolPulse: Phaser.Tweens.Tween | null = null;
  private glowPulse: Phaser.Tweens.Tween | null = null;

  constructor() {
    super('BuildIt');
  }

  init(data: { site?: string; giant?: boolean }): void {
    const state = this.registry.get(STATE_KEY) as GameState;
    this.site = data.site ?? 'practice-wall';
    const bp = state.content.blueprints.find((b) => b.id === this.site) ?? DEFAULT_BLUEPRINT;
    this.model = new BuildJobModel(bp.pieces, !!data.giant);
    this.views = [];
    this.slotGhosts = [];
    this.tools = new Map();
    this.toolIcons = new Map();
    this.toolGlows = new Map();
    this.pips = [];
    this.closed = false;
    this.busy = false;
    this.saidTool = false;
    this.toolPulse = null;
    this.glowPulse = null;
  }

  create(): void {
    centerStageCamera(this);
    drawBackdrop(this, 'site');
    // Detailed blueprint drafting paper, grained timber tray, and riveted pegboard tool panel.
    if (!this.textures.exists(BOARD_KEY)) {
      const OL = PALETTE.outline;
      bakeCanvas(this, BOARD_KEY, GAME_W * RS, GAME_H * RS, (ctx) => {
        ctx.scale(RS, RS);
        // Blueprint paper with shadow, drafting grid, double white border & corner tape.
        roundRectPath(ctx, PAPER.x + 7, PAPER.y + 11, PAPER.w, PAPER.h, 22);
        paint(ctx, OL, null, 0, 0.22);
        roundRectPath(ctx, PAPER.x, PAPER.y, PAPER.w, PAPER.h, 22);
        paint(ctx, 0x2f6fde, null);
        clipped(ctx, () => {
          ctx.fillStyle = css(lighten(0x2f6fde, 0.16));
          ctx.fillRect(PAPER.x, PAPER.y, PAPER.w, 24);
          ctx.fillStyle = css(darken(0x2f6fde, 0.15));
          ctx.fillRect(PAPER.x, PAPER.y + PAPER.h - 22, PAPER.w, 24);
          ctx.strokeStyle = css(0xffffff, 0.17);
          ctx.lineWidth = 2;
          for (let x = PAPER.x + 40; x < PAPER.x + PAPER.w; x += 40) {
            ctx.beginPath();
            ctx.moveTo(x, PAPER.y + 8);
            ctx.lineTo(x, PAPER.y + PAPER.h - 8);
            ctx.stroke();
          }
          for (let y = PAPER.y + 40; y < PAPER.y + PAPER.h; y += 40) {
            ctx.beginPath();
            ctx.moveTo(PAPER.x + 8, y);
            ctx.lineTo(PAPER.x + PAPER.w - 8, y);
            ctx.stroke();
          }
        });
        roundRectPath(ctx, PAPER.x + 12, PAPER.y + 12, PAPER.w - 24, PAPER.h - 24, 14);
        paint(ctx, null, 0xffffff, 2.5, 0.45);
        roundRectPath(ctx, PAPER.x, PAPER.y, PAPER.w, PAPER.h, 22);
        paint(ctx, null, OL, 6);
        // Cute drafting masking-tape strips on the top corners.
        for (const [tx, rot] of [
          [PAPER.x + 34, -0.52],
          [PAPER.x + PAPER.w - 34, 0.52],
        ] as const) {
          ctx.save();
          ctx.translate(tx, PAPER.y + 8);
          ctx.rotate(rot);
          roundRectPath(ctx, -28, -9, 56, 18, 3);
          paint(ctx, 0xfff3c4, OL, 2.5, 0.88);
          ctx.restore();
        }
        // Wooden parts tray shelf with bevel, wood grain & plank rim.
        roundRectPath(ctx, 146, TRAY_Y - 70, GAME_W - 160, 160, 20);
        paint(ctx, OL, null, 0, 0.22);
        roundRectPath(ctx, 140, TRAY_Y - 78, GAME_W - 160, 160, 20);
        paint(ctx, 0x7a5230, null);
        roundRectPath(ctx, 140, TRAY_Y - 78, GAME_W - 160, 144, 20);
        paint(ctx, 0xa87444, null);
        clipped(ctx, () => {
          ctx.fillStyle = css(lighten(0xa87444, 0.24));
          ctx.fillRect(140, TRAY_Y - 78, GAME_W - 160, 16);
          drawWoodGrain(ctx, 140, TRAY_Y - 78, GAME_W - 160, 144, darken(0xa87444, 0.35), 4, 0.3);
        });
        // Recessed interior shadow lip inside tray.
        roundRectPath(ctx, 158, TRAY_Y - 62, GAME_W - 196, 114, 14);
        paint(ctx, 0x8e6036, OL, 2.5, 0.4);
        roundRectPath(ctx, 140, TRAY_Y - 78, GAME_W - 160, 160, 20);
        paint(ctx, null, OL, 6);
        // Pegboard tool panel with wood bevel, peg dots & corner rivets.
        roundRectPath(ctx, TOOL_X - 94, 98, 202, 422, 24);
        paint(ctx, OL, null, 0, 0.22);
        roundRectPath(ctx, TOOL_X - 101, 90, 202, 422, 24);
        paint(ctx, 0xf3e3c0, null);
        clipped(ctx, () => {
          ctx.fillStyle = css(0xffffff, 0.45);
          ctx.fillRect(TOOL_X - 101, 90, 202, 20);
          ctx.fillStyle = css(0xddc491);
          ctx.fillRect(TOOL_X - 101, 492, 202, 22);
          ctx.fillStyle = css(0xc6ab78, 0.35);
          for (let py = 122; py < 488; py += 28) {
            for (let px = TOOL_X - 78; px < TOOL_X + 86; px += 28) {
              circlePath(ctx, px, py, 2.5);
              ctx.fill();
            }
          }
        });
        roundRectPath(ctx, TOOL_X - 101, 90, 202, 422, 24);
        paint(ctx, null, OL, 6);
        for (const [rx, ry] of [
          [TOOL_X - 80, 110],
          [TOOL_X + 80, 110],
          [TOOL_X - 80, 492],
          [TOOL_X + 80, 492],
        ] as const) {
          circlePath(ctx, rx, ry, 5.5);
          paint(ctx, 0xb9bfcb, OL, 2.2);
        }
      });
    }
    this.add
      .image(0, 0, BOARD_KEY)
      .setOrigin(0, 0)
      .setScale(1 / RS);

    // Centre the picture on the paper.
    const ps = this.model.pieces;
    const minX = Math.min(...ps.map((p) => p.x));
    const maxX = Math.max(...ps.map((p) => p.x + p.w));
    const minY = Math.min(...ps.map((p) => p.y));
    const maxY = Math.max(...ps.map((p) => p.y + p.h));
    this.origin = {
      x: PAPER.x + PAPER.w / 2 - ((minX + maxX) / 2) * U,
      y: PAPER.y + PAPER.h / 2 - ((minY + maxY) / 2) * U,
    };

    // Slots: dashed ghosts tinted with the material they want.
    ps.forEach((p) => {
      const sg = this.add.graphics();
      const x = this.origin.x + p.x * U;
      const y = this.origin.y + p.y * U;
      sg.fillStyle(lighten(MAT_COLOR[p.material], 0.25), 0.55).fillRoundedRect(
        x + 3,
        y + 3,
        p.w * U - 6,
        p.h * U - 6,
        8,
      );
      this.drawPattern(sg, p.material, x + 3, y + 3, p.w * U - 6, p.h * U - 6, 0.25);
      sg.lineStyle(4, 0xffffff, 0.9);
      this.dashedRect(sg, x + 3, y + 3, p.w * U - 6, p.h * U - 6);
      this.slotGhosts.push(sg);
    });

    // Progress: the thing being built, and one pip per piece.
    this.add.image(60, 50, iconKey(SITE_ICON[this.site] ?? 'brick')).setScale(0.5 / RS);
    ps.forEach((_, i) => {
      const pip = this.add
        .circle(124 + i * 44, 50, 16, 0xffffff, 0.35)
        .setStrokeStyle(4, PALETTE.outline);
      this.pips.push(pip);
    });

    // Tray: the pieces, shuffled, a bit smaller than on the picture.
    const order = ps.map((_, i) => i);
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    const gap = 18;
    const total = ps.reduce((a, p) => a + p.w * U, 0);
    const room = GAME_W - 200 - gap * (ps.length + 1);
    const maxH = Math.max(...ps.map((p) => p.h * U));
    const scale = Math.min(0.8, room / total, 124 / maxH);
    let tx = 160 + gap + (room - total * scale) / 2;
    ps.forEach(() => this.views.push(null as unknown as PieceView));
    for (const i of order) {
      const p = ps[i]!;
      const w = p.w * U;
      const h = p.h * U;
      const home = { x: tx + (w * scale) / 2, y: TRAY_Y - 6 };
      tx += w * scale + gap;
      const box = this.add.container(home.x, home.y).setScale(scale).setDepth(10);
      const pg = this.add.graphics();
      this.drawPiece(pg, p.material, w, h);
      box.add(pg);
      box.setSize(Math.max(w, 90 / scale), Math.max(h, 90 / scale));
      box.setInteractive({ draggable: true, useHandCursor: true });
      this.views[i] = { box, def: p, home, homeScale: scale };
      box.on('dragstart', () => this.onDragStart(i));
      box.on('drag', (_p: unknown, x: number, y: number) => this.onDrag(i, x, y));
      box.on('dragend', () => this.onDrop(i));
    }

    // Tools: mounted brass hooks on the pegboard + bevelled material-rimmed badges + textured chips.
    this.bakeToolAssets();
    TOOLS.forEach((tool, k) => {
      const mat = TOOL_MAT[tool];
      const ty = TOOL_Y[k]!;
      // Brass hanging peg stays mounted behind the tool even when it lifts off!
      const hook = this.add.graphics().setDepth(9);
      hook.fillStyle(PALETTE.outline, 0.25).fillRoundedRect(TOOL_X - 7, ty - TOOL_R - 8, 18, 22, 5);
      hook.fillStyle(PALETTE.coinGold, 1).fillRoundedRect(TOOL_X - 9, ty - TOOL_R - 11, 18, 22, 5);
      hook
        .lineStyle(3.5, PALETTE.outline, 1)
        .strokeRoundedRect(TOOL_X - 9, ty - TOOL_R - 11, 18, 22, 5);
      hook.fillStyle(PALETTE.outline, 1).fillCircle(TOOL_X, ty - TOOL_R - 3, 3.5);

      // Soft pulsing glow ring shown behind all three badges when a piece waits to be fastened.
      const halo = this.add.circle(TOOL_X, ty, TOOL_R + 8, PALETTE.coinGold, 0).setDepth(10);
      this.toolGlows.set(tool, halo);

      const c = this.add.container(TOOL_X, ty).setDepth(12);
      const badge = this.add.image(0, 2, `bi-badge-${tool}`).setScale(1 / RS);
      const toolImg = this.add.image(-3, -4, iconKey(tool)).setScale(0.84 / RS);
      const chip = this.add.image(34, 34, `bi-chip-${mat}`).setScale(1 / RS);
      c.add([badge, toolImg, chip]);
      c.setSize(TOOL_R * 2 + 16, TOOL_R * 2 + 16).setInteractive({ useHandCursor: true });
      c.on('pointerdown', () => this.pickTool(tool));
      c.setScale(0.94);
      this.tools.set(tool, c);
      this.toolIcons.set(tool, toolImg);
    });

    this.input.keyboard?.on('keydown', (e: KeyboardEvent) => {
      const n = Number(e.key);
      if (n >= 1 && n <= 3) this.pickTool(TOOLS[n - 1]!);
      if (e.code === 'Space' || e.code === 'Enter') this.debugPlaceNext();
    });
    addQuitButton(this, () => {
      if (this.closed) return;
      this.closed = true;
      leaveMinigame(this);
    });
    voice.say('bi-intro', { interrupt: true });
  }

  // ---------------------------------------------------------------------------------------------
  // Drawing
  // ---------------------------------------------------------------------------------------------

  private bakeToolAssets(): void {
    const OL = PALETTE.outline;
    for (const tool of TOOLS) {
      const mat = TOOL_MAT[tool];
      const rim = MAT_COLOR[mat];
      const badgeKey = `bi-badge-${tool}`;
      if (!this.textures.exists(badgeKey)) {
        const size = TOOL_R * 2 + 20;
        const cx = size / 2;
        const cy = size / 2 - 2;
        bakeCanvas(this, badgeKey, size * RS, size * RS, (ctx) => {
          ctx.scale(RS, RS);
          // Soft bottom drop lip.
          circlePath(ctx, cx, cy + 7, TOOL_R);
          paint(ctx, darken(rim, 0.36), null);
          circlePath(ctx, cx, cy + 7, TOOL_R);
          paint(ctx, null, OL, 5.5);
          // Material-colored outer bevel rim.
          circlePath(ctx, cx, cy, TOOL_R);
          paint(ctx, rim, null);
          clipped(ctx, () => {
            ctx.fillStyle = css(lighten(rim, 0.25));
            ctx.fillRect(0, 0, size, cy - 10);
          });
          circlePath(ctx, cx, cy, TOOL_R);
          paint(ctx, null, OL, 5.5);
          // Crisp bright cream-white inner dish so the tool icon pops cleanly.
          circlePath(ctx, cx, cy, TOOL_R - 9);
          paint(ctx, 0xfffdf7, OL, 3);
          circlePath(ctx, cx, cy + 2, TOOL_R - 13);
          paint(ctx, 0xf1f4fa, null, 0, 0.45);
          // Glossy upper-left rim highlight arc.
          ctx.strokeStyle = css(0xffffff, 0.72);
          ctx.lineWidth = 4;
          ctx.beginPath();
          ctx.arc(cx, cy, TOOL_R - 4.5, Math.PI * 1.1, Math.PI * 1.48);
          ctx.stroke();
        });
      }
      const chipKey = `bi-chip-${mat}`;
      if (!this.textures.exists(chipKey)) {
        const cw = 44;
        const ch = 30;
        const pad = 4;
        bakeCanvas(this, chipKey, (cw + pad * 2) * RS, (ch + pad * 2) * RS, (ctx) => {
          ctx.scale(RS, RS);
          ctx.translate(pad, pad);
          const c = MAT_COLOR[mat];
          roundRectPath(ctx, 1, 3, cw, ch, 7);
          paint(ctx, OL, null, 0, 0.25);
          roundRectPath(ctx, 0, 0, cw, ch, 7);
          paint(ctx, c, null);
          clipped(ctx, () => {
            ctx.fillStyle = css(lighten(c, 0.26));
            ctx.fillRect(0, 0, cw, 6);
            ctx.fillStyle = css(darken(c, 0.16));
            ctx.fillRect(0, ch - 6, cw, 6);
            if (mat === 'wood') {
              drawWoodGrain(ctx, 0, 0, cw, ch, darken(c, 0.35), 2, 0.8);
            } else if (mat === 'brick') {
              ctx.strokeStyle = css(lighten(c, 0.58), 0.9);
              ctx.lineWidth = 2.6;
              ctx.beginPath();
              ctx.moveTo(0, ch / 2);
              ctx.lineTo(cw, ch / 2);
              ctx.moveTo(cw * 0.5, 0);
              ctx.lineTo(cw * 0.5, ch / 2);
              ctx.moveTo(cw * 0.26, ch / 2);
              ctx.lineTo(cw * 0.26, ch);
              ctx.moveTo(cw * 0.74, ch / 2);
              ctx.lineTo(cw * 0.74, ch);
              ctx.stroke();
            } else {
              for (const [rx, ry] of [
                [10, 9],
                [cw - 10, 9],
                [10, ch - 9],
                [cw - 10, ch - 9],
              ] as const) {
                circlePath(ctx, rx, ry, 3);
                paint(ctx, darken(c, 0.42), null);
              }
            }
          });
          roundRectPath(ctx, 0, 0, cw, ch, 7);
          paint(ctx, null, OL, 3.5);
        });
      }
    }
  }

  private drawHexBolt(g: Phaser.GameObjects.Graphics, r: number): void {
    const pts = Array.from({ length: 6 }, (_, i) => {
      const a = (i * Math.PI) / 3;
      return { x: Math.cos(a) * r, y: Math.sin(a) * r };
    });
    g.fillStyle(0xd9dce3, 1).fillPoints(pts, true);
    g.lineStyle(3, PALETTE.outline, 1).strokePoints(pts, true);
    g.fillStyle(0x8a8fa0, 1).fillCircle(0, 0, r * 0.36);
  }

  private dashedRect(
    g: Phaser.GameObjects.Graphics,
    x: number,
    y: number,
    w: number,
    h: number,
  ): void {
    const dash = 14;
    for (let d = 0; d < w; d += dash * 2) {
      g.lineBetween(x + d, y, x + Math.min(w, d + dash), y);
      g.lineBetween(x + d, y + h, x + Math.min(w, d + dash), y + h);
    }
    for (let d = 0; d < h; d += dash * 2) {
      g.lineBetween(x, y + d, x, y + Math.min(h, d + dash));
      g.lineBetween(x + w, y + d, x + w, y + Math.min(h, d + dash));
    }
  }

  /** The marks that make a material readable without colour alone. */
  private drawPattern(
    g: Phaser.GameObjects.Graphics,
    m: Material,
    x: number,
    y: number,
    w: number,
    h: number,
    alpha: number,
  ): void {
    if (m === 'wood') {
      g.lineStyle(3, darken(MAT_COLOR.wood, 0.3), alpha);
      const rows = Math.max(1, Math.round(h / 22));
      for (let i = 1; i <= rows; i++) {
        const yy = y + (h * i) / (rows + 1);
        g.lineBetween(x + 10, yy, x + w * 0.45, yy);
        g.lineBetween(x + w * 0.55, yy + 3, x + w - 10, yy + 3);
      }
    } else if (m === 'brick') {
      g.lineStyle(3, lighten(MAT_COLOR.brick, 0.55), alpha);
      const rows = Math.max(2, Math.round(h / 26));
      for (let i = 1; i < rows; i++)
        g.lineBetween(x, y + (h * i) / rows, x + w, y + (h * i) / rows);
      for (let i = 0; i < rows; i++) {
        const off = i % 2 ? 0.25 : 0.5;
        for (let k = off; k < 1; k += 0.5) {
          const xx = x + w * k;
          g.lineBetween(xx, y + (h * i) / rows, xx, y + (h * (i + 1)) / rows);
        }
      }
    } else {
      g.fillStyle(darken(MAT_COLOR.steel, 0.35), alpha);
      const n = Math.max(2, Math.round(Math.max(w, h) / 50));
      for (let i = 0; i < n; i++) {
        const k = (i + 0.5) / n;
        if (w >= h) {
          g.fillCircle(x + w * k, y + 9, 4);
          g.fillCircle(x + w * k, y + h - 9, 4);
        } else {
          g.fillCircle(x + 9, y + h * k, 4);
          g.fillCircle(x + w - 9, y + h * k, 4);
        }
      }
    }
  }

  /** A solid piece, centred on (0, 0). */
  private drawPiece(g: Phaser.GameObjects.Graphics, m: Material, w: number, h: number): void {
    const c = MAT_COLOR[m];
    g.clear();
    g.fillStyle(0x000000, 0.2).fillRoundedRect(-w / 2 + 3, -h / 2 + 6, w, h, 9);
    g.fillStyle(c, 1).fillRoundedRect(-w / 2, -h / 2, w, h, 9);
    g.fillStyle(lighten(c, 0.3), 1).fillRoundedRect(
      -w / 2 + 4,
      -h / 2 + 4,
      w - 8,
      Math.min(10, h / 3),
      5,
    );
    g.fillStyle(darken(c, 0.16), 1).fillRoundedRect(
      -w / 2 + 4,
      h / 2 - Math.min(9, h / 4),
      w - 8,
      Math.min(7, h / 4 - 2),
      4,
    );
    this.drawPattern(g, m, -w / 2, -h / 2, w, h, 0.9);
    g.lineStyle(5, PALETTE.outline, 1).strokeRoundedRect(-w / 2, -h / 2, w, h, 9);
  }

  private slotCentre(slot: number): { x: number; y: number } {
    const p = this.model.pieces[slot]!;
    return { x: this.origin.x + (p.x + p.w / 2) * U, y: this.origin.y + (p.y + p.h / 2) * U };
  }

  // ---------------------------------------------------------------------------------------------
  // Play
  // ---------------------------------------------------------------------------------------------

  private onDragStart(i: number): void {
    if (this.busy || !this.model.canDrag(i)) return;
    const v = this.views[i]!;
    this.tweens.killTweensOf(v.box);
    v.box.setDepth(30);
    this.tweens.add({ ease: 'Quad.easeOut', targets: v.box, scale: 1.06, duration: 100 });
    sfx.play('pop', 1.2, 0.6);
  }

  private onDrag(i: number, x: number, y: number): void {
    if (this.busy || !this.model.canDrag(i)) return;
    this.views[i]!.box.setPosition(x, y);
  }

  private onDrop(i: number): void {
    if (this.busy || !this.model.canDrag(i)) return;
    const v = this.views[i]!;
    const ev = this.model.drop(i, (v.box.x - this.origin.x) / U, (v.box.y - this.origin.y) / U);
    this.handle(ev);
  }

  private goHome(i: number): void {
    const v = this.views[i]!;
    v.box.setDepth(10);
    this.tweens.add({
      targets: v.box,
      x: v.home.x,
      y: v.home.y,
      scale: v.homeScale,
      duration: 260,
      ease: 'Back.easeOut',
    });
  }

  private handle(ev: BuildEvent | null): void {
    if (!ev) return;
    if (ev.type === 'missed') this.goHome(ev.piece);
    else if (ev.type === 'wrongSlot') {
      sfx.play('boing', 1.1, 0.6);
      voice.say('bi-wrong-slot', { minGapMs: 5000 });
      this.goHome(ev.piece);
    } else if (ev.type === 'placed') {
      const v = this.views[ev.piece]!;
      const c = this.slotCentre(ev.slot);
      this.slotGhosts[ev.slot]?.setVisible(false);
      v.box.setDepth(8).disableInteractive();
      this.tweens.add({
        targets: v.box,
        x: c.x,
        y: c.y,
        scale: 1,
        duration: 140,
        ease: 'Quad.easeOut',
      });
      // Loose until it's fixed: it wobbles and the tools wake up.
      this.tweens.add({
        ease: 'Sine.easeInOut',
        targets: v.box,
        angle: { from: -2.5, to: 2.5 },
        duration: 260,
        yoyo: true,
        repeat: -1,
        delay: 150,
      });
      sfx.play('thunk', 1.2);
      for (const t of this.tools.values()) t.setScale(1);
      for (const h of this.toolGlows.values()) h.setAlpha(0.28).setScale(1);
      this.toolPulse?.remove();
      this.toolPulse = this.tweens.add({
        ease: 'Sine.easeInOut',
        targets: [...this.tools.values()],
        scale: 1.07,
        duration: 420,
        yoyo: true,
        repeat: -1,
      });
      this.glowPulse?.remove();
      this.glowPulse = this.tweens.add({
        ease: 'Sine.easeInOut',
        targets: [...this.toolGlows.values()],
        scale: 1.15,
        alpha: 0.45,
        duration: 420,
        yoyo: true,
        repeat: -1,
      });
      for (const o of this.views) if (o.box.input?.enabled) o.box.setAlpha(0.5);
      voice.say(this.saidTool ? 'bi-tool-short' : 'bi-tool', { interrupt: !this.saidTool });
      this.saidTool = true;
    } else if (ev.type === 'wrongTool') {
      const t = this.tools.get(ev.tool)!;
      sfx.play('boing', 1.2, 0.6);
      voice.say('bi-wrong-tool', { minGapMs: 3500 });
      burstPuff(this, t.x, t.y, 0xffffff, 4, 42, 16, -10);
      this.tweens.add({
        targets: t,
        x: TOOL_X + 11,
        duration: 50,
        yoyo: true,
        repeat: 3,
        onComplete: () => t.setX(TOOL_X),
      });
      if (ev.hint) this.glow(ev.hint);
    } else if (ev.type === 'fixed') this.fix(ev.piece, ev.slot, ev.done);
  }

  /** After two wrong tools: double pulsing golden ring round the right one. */
  private glow(tool: Tool): void {
    const t = this.tools.get(tool)!;
    pulseRing(this, t.x, t.y, TOOL_R + 10, PALETTE.coinGold, 8, 11);
    this.time.delayedCall(260, () => {
      if (!this.closed) pulseRing(this, t.x, t.y, TOOL_R + 10, PALETTE.coinGold, 8, 11);
    });
  }

  pickTool(tool: Tool): void {
    if (this.busy || this.closed) return;
    this.handle(this.model.fasten(tool));
  }

  /** The right tool lifts off its peg hook, performs its own fastening move, and returns home. */
  private fix(piece: number, slot: number, done: boolean): void {
    this.busy = true;
    const v = this.views[piece]!;
    const mat = this.model.pieces[piece]!.material;
    const tool: Tool = mat === 'wood' ? 'hammer' : mat === 'brick' ? 'trowel' : 'wrench';
    const toolIdx = TOOLS.indexOf(tool);
    const homeX = TOOL_X;
    const homeY = TOOL_Y[toolIdx]!;
    const key = iconKey(tool);
    this.toolPulse?.remove();
    this.toolPulse = null;
    this.glowPulse?.remove();
    this.glowPulse = null;
    for (const h of this.toolGlows.values()) h.setAlpha(0).setScale(1);
    for (const t of this.tools.values()) t.setScale(0.94);
    const badgeIcon = this.toolIcons.get(tool);
    badgeIcon?.setVisible(false);

    // Ensure the piece is cleanly seated in its exact slot (even if a slow frame cut the snap tween short).
    const c = this.slotCentre(slot);
    this.tweens.killTweensOf(v.box);
    v.box.setPosition(c.x, c.y).setScale(1).setAngle(0);
    const pw = v.def.w * U;
    const ph = v.def.h * U;
    const img = this.add
      .image(homeX, homeY, key)
      .setScale(0.84 / RS)
      .setDepth(40);

    const finishFix = () => {
      // Zip the tool back to its brass hook on the pegboard!
      this.tweens.add({
        targets: img,
        x: homeX,
        y: homeY,
        angle: 0,
        scale: 0.84 / RS,
        duration: 210,
        ease: 'Quad.easeInOut',
        onComplete: () => {
          img.destroy();
          if (badgeIcon) {
            badgeIcon.setVisible(true).setScale(0.55 / RS);
            this.tweens.add({
              targets: badgeIcon,
              scale: 0.84 / RS,
              duration: 180,
              ease: 'Back.easeOut',
            });
          }
        },
      });
      sfx.play('sparkle');
      burstStars(this, c.x, c.y, 6, 78, 0.24, 41);
      const pip = this.pips[this.model.fixedCount - 1];
      if (pip) {
        pip.setFillStyle(PALETTE.coinGold, 1);
        this.tweens.add({
          ease: 'Quad.easeOut',
          targets: pip,
          scale: 1.5,
          duration: 120,
          yoyo: true,
        });
      }
      for (const o of this.views) if (o.box.input?.enabled) o.box.setAlpha(1);
      this.busy = false;
      if (done) this.finish();
      else voice.say('bi-fixed', { minGapMs: 4000 });
    };

    if (tool === 'hammer') {
      // Hammer drives shiny steel nails flush into the wood plank with sawdust bursts!
      const nailXs = pw > 120 ? [-pw * 0.28, pw * 0.28] : [0];
      const nails = nailXs.map((nx) => {
        const ng = this.add.graphics({ x: nx, y: -ph * 0.16 - 10 });
        ng.fillStyle(0xd9dce3, 1).fillRect(-3, 0, 6, 14);
        ng.fillStyle(0xffffff, 1).fillRoundedRect(-7, -4, 14, 7, 3);
        ng.lineStyle(2.5, PALETTE.outline, 1).strokeRoundedRect(-7, -4, 14, 7, 3);
        v.box.add(ng);
        return ng;
      });
      const nailX = c.x + (nailXs[nailXs.length - 1] ?? 0);
      const nailTopY = c.y - ph * 0.16 - 4;
      // Hammer icon's striking face starts at +45° down-right; rotating to +45° aims it straight down flat onto the nail.
      const impactX = nailX - 24;
      const impactY = nailTopY - 31;
      const windX = impactX - 6;
      const windY = impactY - 30;
      this.tweens.add({
        targets: img,
        x: windX,
        y: windY,
        scale: 1.1 / RS,
        angle: -16,
        duration: 210,
        ease: 'Back.easeOut',
      });
      for (let k = 0; k < 3; k++) {
        this.time.delayedCall(220 + k * 155, () => {
          sfx.play('thunk', 1 + k * 0.16, 0.85);
          this.tweens.add({
            targets: img,
            x: impactX,
            y: impactY + k * 4.5,
            angle: 45,
            duration: 65,
            yoyo: true,
            ease: 'Quad.easeIn',
          });
          this.tweens.add({
            targets: v.box,
            scaleY: 0.92,
            duration: 60,
            yoyo: true,
            ease: 'Quad.easeOut',
          });
          for (const ng of nails) {
            this.tweens.add({
              targets: ng,
              y: -ph * 0.16 + k * 4.5,
              duration: 55,
              ease: 'Quad.easeIn',
            });
          }
          burstSparks(this, nailX, nailTopY + k * 4.5, 0xe5b87b, 6, 52, 42);
          if (k === 1) burstPuff(this, nailX, nailTopY + 4, 0xf7e7cb, 3, 38, 41, -14);
        });
      }
      this.time.delayedCall(740, () => {
        nails.forEach((ng) => {
          ng.clear();
          ng.fillStyle(0xd9dce3, 1).fillCircle(0, 4, 5.5);
          ng.lineStyle(2.5, PALETTE.outline, 1).strokeCircle(0, 4, 5.5);
          ng.setY(-ph * 0.08 + 2);
        });
        finishFix();
      });
    } else if (tool === 'trowel') {
      // Trowel sweeps smoothly side-to-side laying a crisp mortar line across the brick seam!
      const sweepW = Math.min(82, pw * 0.34);
      const seam = this.add.graphics({ x: -pw / 2 + 8, y: 0 });
      v.box.add(seam);
      this.tweens.add({
        targets: img,
        x: c.x - sweepW,
        y: c.y - 14,
        scale: 1.06 / RS,
        angle: -16,
        duration: 210,
        ease: 'Back.easeOut',
      });
      this.time.delayedCall(220, () => {
        sfx.play('pop', 1.0, 0.8);
        this.tweens.add({
          targets: img,
          x: c.x + sweepW,
          angle: 12,
          duration: 360,
          ease: 'Sine.easeInOut',
        });
        const prog = { k: 0 };
        this.tweens.add({
          targets: prog,
          k: 1,
          duration: 360,
          ease: 'Sine.easeInOut',
          onUpdate: () => {
            const len = Math.max(4, (pw - 16) * prog.k);
            seam.clear();
            seam.fillStyle(0xf2efe6, 0.92).fillRoundedRect(0, -3.5, len, 7, 3.5);
            seam
              .lineStyle(1.8, darken(MAT_COLOR.brick, 0.25), 0.55)
              .strokeRoundedRect(0, -3.5, len, 7, 3.5);
          },
        });
        [0.2, 0.5, 0.8].forEach((f, idx) => {
          this.time.delayedCall(idx * 120, () => {
            sfx.play('pop', 1.15 + idx * 0.12, 0.65);
            burstSparks(this, c.x - pw / 2 + pw * f, c.y, 0xf2efe6, 5, 42, 42);
            this.tweens.add({
              targets: v.box,
              scaleX: 1.03,
              scaleY: 0.97,
              duration: 60,
              yoyo: true,
              ease: 'Quad.easeOut',
            });
          });
        });
      });
      this.time.delayedCall(740, finishFix);
    } else {
      // Wrench snaps its open C-jaw straight onto the right hex bolt and ratchets clockwise!
      const bx = Math.min(48, pw * 0.3);
      const bolts = [-bx, bx].map((ox) => {
        const bg = this.add.graphics({ x: ox, y: 0 });
        this.drawHexBolt(bg, 10);
        v.box.add(bg);
        return bg;
      });
      // Pivot directly around the open C-jaw center (0.68, 0.32 in icon space).
      img.setOrigin(0.68, 0.32);
      this.tweens.add({
        targets: img,
        x: c.x + bx,
        y: c.y,
        scale: 1.1 / RS,
        angle: -10,
        duration: 210,
        ease: 'Back.easeOut',
      });
      for (let k = 0; k < 3; k++) {
        this.time.delayedCall(220 + k * 155, () => {
          sfx.play('thunk', 1.25 + k * 0.14, 0.75);
          this.tweens.add({
            targets: img,
            angle: 48,
            duration: 95,
            yoyo: true,
            ease: 'Quad.easeOut',
          });
          for (const bg of bolts) {
            this.tweens.add({
              targets: bg,
              angle: (k + 1) * 60,
              duration: 95,
              ease: 'Quad.easeOut',
            });
          }
          burstSparks(this, c.x + bx, c.y, PALETTE.coinGold, 6, 48, 42);
        });
      }
      this.time.delayedCall(740, () => {
        img.setOrigin(0.5, 0.5);
        finishFix();
      });
    }
  }

  private finish(): void {
    if (this.closed) return;
    this.busy = true;
    sfx.play('tada');
    voice.say('bi-done', { interrupt: true });
    createSunburst(this, PAPER.x + PAPER.w / 2, PAPER.y + PAPER.h / 2, 340, 12, 0xfff3a0, 0.3, 45);
    burstConfetti(this, PAPER.x + PAPER.w / 2, PAPER.y + PAPER.h / 2 - 20, 26, 48, 250);
    // The whole picture jumps for joy, then back to the city where the real thing pops up.
    for (const v of this.views)
      this.tweens.add({
        ease: 'Quad.easeOut',
        targets: v.box,
        y: v.box.y - 26,
        duration: 180,
        yoyo: true,
        repeat: 1,
      });
    const big = this.add
      .image(PAPER.x + PAPER.w / 2, PAPER.y + PAPER.h / 2, HUD.check)
      .setScale(0)
      .setDepth(50);
    this.tweens.add({
      targets: big,
      scale: 1.2 / RS,
      delay: 500,
      duration: 300,
      ease: 'Back.easeOut',
    });
    this.time.delayedCall(1500, () => this.close());
  }

  private close(): void {
    if (this.closed) return;
    this.closed = true;
    this.scene.stop();
    this.scene.resume('City');
    this.scene.wake('Hud');
    this.game.events.emit(EV.menuClosed, {});
    this.game.events.emit(EV.buildDone, { spot: this.site });
  }

  // ---------------------------------------------------------------------------------------------
  // Keyboard play and test hooks
  // ---------------------------------------------------------------------------------------------

  /** Put the next piece into its slot (Space on a keyboard). */
  debugPlaceNext(): boolean {
    if (this.busy || this.closed) return false;
    const ev = this.model.placeNext();
    this.handle(ev);
    return !!ev;
  }

  /** Where a tray piece and its slot are (logical px), for drag tests. */
  debugDragPath(): { from: { x: number; y: number }; to: { x: number; y: number } } | null {
    const i = this.model.state.findIndex((_, k) => this.model.canDrag(k));
    if (i < 0) return null;
    return { from: { ...this.views[i]!.home }, to: this.slotCentre(i) };
  }

  debugState() {
    return {
      site: this.site,
      fixed: this.model.fixedCount,
      total: this.model.pieces.length,
      pending: this.model.pending,
      toolNeeded: this.model.toolNeeded,
      busy: this.busy,
    };
  }

  /** Build everything now and go back to the city. */
  debugFinish(): void {
    while (!this.model.done) {
      this.model.placeNext();
      const need = this.model.toolNeeded;
      if (need) this.model.fasten(need);
    }
    this.close();
  }
}
