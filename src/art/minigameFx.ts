import Phaser from 'phaser';
import { PALETTE } from '../config';
import {
  bakeCanvas,
  circlePath,
  clipped,
  css,
  ellipsePath,
  paint,
  roundRectPath,
  type Ctx,
} from './bake';
import { darken, lighten } from './color';
import { HUD } from './hud';
import { RS } from './renderScale';

const OL = PALETTE.outline;

/**
 * Shared Canvas2D drawing primitives and lightweight, self-cleaning Phaser FX helpers for
 * minigames, Build It!, and interiors (spec 013).
 *
 * Drawing rules (docs/art-style.md): flat crisp fills, single upper-left light, rounded joins/caps,
 * thick #2B2D42 outlines, zero studs/pegs, seamless multi-puff silhouettes.
 */

/** Draw a unified cloud silhouette onto its own canvas (uses source-atop so there are no seams). */
export function drawSeamlessCloud(
  ctx: Ctx,
  cx: number,
  cy: number,
  w: number,
  h: number,
  fill = 0xffffff,
  shade = 0xdbeeff,
  outline = false,
  outlineWidth = 3,
): void {
  const puffs: [number, number, number, number][] = [
    [cx, cy + h * 0.14, w * 0.44, h * 0.28],
    [cx - w * 0.22, cy + h * 0.04, w * 0.24, h * 0.26],
    [cx + w * 0.18, cy - h * 0.04, w * 0.28, h * 0.34],
    [cx - w * 0.04, cy - h * 0.12, w * 0.24, h * 0.26],
    [cx + w * 0.34, cy + h * 0.14, w * 0.18, h * 0.2],
    [cx - w * 0.36, cy + h * 0.16, w * 0.16, h * 0.18],
  ];
  const traceAll = () => {
    for (const [px, py, rx, ry] of puffs) {
      ellipsePath(ctx, px, py, rx, ry);
      ctx.fill();
    }
  };
  if (outline) {
    // Paint expanded dark silhouette first so every puff joins under one clean outline.
    ctx.fillStyle = css(OL);
    for (const [px, py, rx, ry] of puffs) {
      ellipsePath(ctx, px, py, rx + outlineWidth, ry + outlineWidth);
      ctx.fill();
    }
  }
  ctx.fillStyle = css(fill);
  traceAll();
  // Soft cool underside tint, flat step (no muddy gradient), kept strictly inside the cloud.
  ctx.save();
  ctx.beginPath();
  for (const [px, py, rx, ry] of puffs) {
    ctx.moveTo(px + rx, py);
    ctx.ellipse(px, py, rx, ry, 0, 0, Math.PI * 2);
  }
  ctx.clip();
  ctx.fillStyle = css(shade);
  ctx.fillRect(cx - w, cy + h * 0.22, w * 2, h * 0.6);
  // Flat crisp base trim so clouds sit nicely like the title-screen style.
  ctx.fillStyle = css(lighten(fill, 0.2));
  ellipsePath(ctx, cx - w * 0.12, cy - h * 0.18, w * 0.18, h * 0.08);
  ctx.fill();
  ctx.restore();
}

/** Bake a seamless cloud texture once at render scale. */
export function cloudTexture(
  scene: Phaser.Scene,
  key = 'mg-cloud',
  outline = false,
  fill = 0xffffff,
  shade = 0xdff0ff,
): string {
  if (!scene.textures.exists(key)) {
    const w = 220;
    const h = 104;
    bakeCanvas(scene, key, w * RS, h * RS, (ctx) => {
      ctx.scale(RS, RS);
      drawSeamlessCloud(ctx, w / 2, h / 2 + 4, 176, 74, fill, shade, outline, 3.5);
    });
  }
  return key;
}

/** Draw a unified outlined bush clump (single outer outline, lit top puffs, shaded base). */
export function drawBush(
  ctx: Ctx,
  cx: number,
  baseY: number,
  w: number,
  h: number,
  color = 0x52b74a,
  lw = 4,
): void {
  const puffs: [number, number, number][] = [
    [cx - w * 0.3, baseY - h * 0.34, h * 0.38],
    [cx + w * 0.3, baseY - h * 0.32, h * 0.36],
    [cx, baseY - h * 0.48, h * 0.48],
  ];
  // Outer silhouette stroke pass.
  ctx.fillStyle = css(OL);
  for (const [px, py, r] of puffs) {
    circlePath(ctx, px, py, r + lw);
    ctx.fill();
  }
  ctx.fillRect(cx - w * 0.3, baseY - h * 0.32, w * 0.6, h * 0.32 + lw);
  // Fill body.
  ctx.fillStyle = css(color);
  for (const [px, py, r] of puffs) {
    circlePath(ctx, px, py, r);
    ctx.fill();
  }
  ctx.fillRect(cx - w * 0.3, baseY - h * 0.32, w * 0.6, h * 0.32);
  // Clipped shading band + upper-left highlight dots.
  ctx.save();
  ctx.beginPath();
  for (const [px, py, r] of puffs) {
    ctx.moveTo(px + r, py);
    ctx.arc(px, py, r, 0, Math.PI * 2);
  }
  ctx.rect(cx - w * 0.3, baseY - h * 0.32, w * 0.6, h * 0.32);
  ctx.clip();
  ctx.fillStyle = css(darken(color, 0.18));
  ctx.fillRect(cx - w, baseY - h * 0.22, w * 2, h * 0.38);
  ctx.fillRect(cx + w * 0.14, baseY - h, w, h * 1.4);
  ctx.fillStyle = css(lighten(color, 0.25));
  ellipsePath(ctx, cx - w * 0.08, baseY - h * 0.72, h * 0.24, h * 0.12);
  ctx.fill();
  ellipsePath(ctx, cx - w * 0.34, baseY - h * 0.5, h * 0.15, h * 0.08);
  ctx.fill();
  ctx.restore();
  // Clean flat bottom edge matching the rounded side puffs (no protruding whiskers).
  if (lw > 0) {
    ctx.strokeStyle = css(OL);
    ctx.lineWidth = lw;
    ctx.beginPath();
    ctx.moveTo(cx - w * 0.34, baseY);
    ctx.lineTo(cx + w * 0.34, baseY);
    ctx.stroke();
  }
}

/** Draw a simple flat-cartoon round or blossom tree. */
export function drawTree(
  ctx: Ctx,
  cx: number,
  baseY: number,
  scale = 1,
  leafColor = 0x52b74a,
  lw = 4,
): void {
  const tw = 16 * scale;
  const th = 46 * scale;
  roundRectPath(ctx, cx - tw / 2, baseY - th, tw, th, 4 * scale);
  paint(ctx, PALETTE.trunk, null);
  clipped(ctx, () => {
    ctx.fillStyle = css(darken(PALETTE.trunk, 0.2));
    ctx.fillRect(cx + 1, baseY - th, tw, th);
  });
  roundRectPath(ctx, cx - tw / 2, baseY - th, tw, th, 4 * scale);
  paint(ctx, null, OL, lw);

  const puffs: [number, number, number][] = [
    [cx - 22 * scale, baseY - 56 * scale, 22 * scale],
    [cx + 22 * scale, baseY - 56 * scale, 21 * scale],
    [cx, baseY - 76 * scale, 28 * scale],
  ];
  ctx.fillStyle = css(OL);
  for (const [px, py, r] of puffs) {
    circlePath(ctx, px, py, r + lw);
    ctx.fill();
  }
  ctx.fillStyle = css(leafColor);
  for (const [px, py, r] of puffs) {
    circlePath(ctx, px, py, r);
    ctx.fill();
  }
  ctx.save();
  ctx.beginPath();
  for (const [px, py, r] of puffs) {
    ctx.moveTo(px + r, py);
    ctx.arc(px, py, r, 0, Math.PI * 2);
  }
  ctx.clip();
  ctx.fillStyle = css(darken(leafColor, 0.16));
  ctx.fillRect(cx + 8 * scale, baseY - 120 * scale, 80 * scale, 100 * scale);
  ctx.fillRect(cx - 80 * scale, baseY - 46 * scale, 160 * scale, 30 * scale);
  ctx.fillStyle = css(lighten(leafColor, 0.26));
  ellipsePath(ctx, cx - 10 * scale, baseY - 88 * scale, 13 * scale, 7 * scale);
  ctx.fill();
  ellipsePath(ctx, cx - 28 * scale, baseY - 64 * scale, 9 * scale, 5 * scale);
  ctx.fill();
  ctx.restore();
}

/** Draw subtle wood-grain lines clipped inside a rectangle. */
export function drawWoodGrain(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  rows = 3,
  alpha = 0.28,
): void {
  ctx.save();
  ctx.strokeStyle = css(color, alpha);
  ctx.lineWidth = 2.5;
  for (let i = 1; i <= rows; i++) {
    const yy = y + (h * i) / (rows + 1);
    ctx.beginPath();
    ctx.moveTo(x + 8, yy);
    ctx.quadraticCurveTo(x + w * 0.35, yy + (i % 2 ? -3 : 3), x + w * 0.65, yy);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + w * 0.72, yy + 2);
    ctx.lineTo(x + w - 10, yy + 1);
    ctx.stroke();
  }
  ctx.restore();
}

/** Draw a smooth flat-topped bevelled square tile (zero studs/pegs!). */
export function drawBevelTile(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  color: number,
  radius = 12,
  lw = 5,
  empty = false,
): void {
  roundRectPath(ctx, x, y, w, h, radius);
  paint(ctx, color, null);
  clipped(ctx, () => {
    // Top lit lip & left rim.
    ctx.fillStyle = css(lighten(color, empty ? 0.35 : 0.28));
    ctx.fillRect(x, y, w, Math.max(8, h * 0.14));
    ctx.fillRect(x, y, Math.max(6, w * 0.08), h);
    // Bottom & right shaded bevel.
    ctx.fillStyle = css(darken(color, empty ? 0.09 : 0.18));
    ctx.fillRect(x, y + h - Math.max(9, h * 0.15), w, h);
    ctx.fillRect(x + w - Math.max(7, w * 0.09), y, w, h);
    // Inner smooth recessed flat face (purely flat & stud-free).
    const ins = Math.max(10, Math.min(w, h) * 0.14);
    roundRectPath(ctx, x + ins, y + ins, w - ins * 2, h - ins * 2, Math.max(4, radius * 0.55));
    paint(ctx, empty ? darken(color, 0.04) : lighten(color, 0.04), null);
    if (!empty) {
      // Soft top-left specular bar.
      roundRectPath(
        ctx,
        x + ins + 6,
        y + ins + 5,
        Math.max(16, (w - ins * 2) * 0.42),
        Math.max(5, h * 0.06),
        4,
      );
      paint(ctx, 0xffffff, null, 0, 0.55);
    }
  });
  if (empty) {
    // Subtle inner dashed frame so empty sockets read immediately without text.
    ctx.save();
    ctx.strokeStyle = css(darken(color, 0.24), 0.7);
    ctx.lineWidth = 3;
    ctx.setLineDash([8, 6]);
    roundRectPath(ctx, x + 12, y + 12, w - 24, h - 24, Math.max(4, radius * 0.5));
    ctx.stroke();
    ctx.restore();
  }
  roundRectPath(ctx, x, y, w, h, radius);
  paint(ctx, null, OL, lw);
}

/** Bake a chunky bevelled round button with bottom rim, top shine, and outline. */
export function drawBevelRoundButton(
  ctx: Ctx,
  cx: number,
  cy: number,
  r: number,
  color: number,
  lw = 6,
): void {
  // Ground shadow lip.
  circlePath(ctx, cx, cy + 7, r);
  paint(ctx, darken(color, 0.36), null);
  circlePath(ctx, cx, cy + 7, r);
  paint(ctx, null, OL, lw);
  // Main dome.
  circlePath(ctx, cx, cy, r);
  paint(ctx, color, null);
  circlePath(ctx, cx, cy - r * 0.06, r * 0.83);
  paint(ctx, lighten(color, 0.2), null);
  // Soft specular arc on upper left.
  ctx.strokeStyle = css(0xffffff, 0.58);
  ctx.lineWidth = Math.max(3, r * 0.08);
  ctx.beginPath();
  ctx.arc(cx, cy - r * 0.06, r * 0.68, Math.PI * 1.12, Math.PI * 1.42);
  ctx.stroke();
  circlePath(ctx, cx, cy, r);
  paint(ctx, null, OL, lw);
}

/** Bake a diagonal hazard-stripe rectangle clipped to `roundRectPath`. */
export function drawHazardBar(
  ctx: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r = 4,
  lw = 3,
): void {
  roundRectPath(ctx, x, y, w, h, r);
  paint(ctx, PALETTE.builderYellow, null);
  clipped(ctx, () => {
    ctx.fillStyle = css(OL);
    const step = Math.max(10, h * 0.9);
    for (let sx = x - h; sx < x + w + h; sx += step * 2) {
      ctx.beginPath();
      ctx.moveTo(sx, y + h);
      ctx.lineTo(sx + step, y + h);
      ctx.lineTo(sx + step + h * 0.75, y);
      ctx.lineTo(sx + h * 0.75, y);
      ctx.closePath();
      ctx.fill();
    }
  });
  roundRectPath(ctx, x, y, w, h, r);
  paint(ctx, null, OL, lw);
}

// -----------------------------------------------------------------------------------------------
// Lightweight self-cleaning FX helpers (Phaser tweens + destroy onComplete)
// -----------------------------------------------------------------------------------------------

const CONFETTI_COLORS = [
  PALETTE.fireRed,
  PALETTE.coinGold,
  PALETTE.harborTeal,
  PALETTE.policeBlue,
  PALETTE.donutPink,
  PALETTE.grass,
];

/** Burst colourful tumbling confetti rectangles from (x, y). */
export function burstConfetti(
  scene: Phaser.Scene,
  x: number,
  y: number,
  count = 20,
  depth = 48,
  spread = 220,
): void {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.45;
    const dist = spread * (0.45 + Math.random() * 0.7);
    const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length]!;
    const rect = scene.add
      .rectangle(x, y, 14, 9, color)
      .setStrokeStyle(2, OL)
      .setRotation(Math.random() * Math.PI)
      .setDepth(depth);
    const tx = x + Math.cos(a) * dist;
    const peakY = y + Math.sin(a) * dist * 0.75 - 40;
    scene.tweens.add({
      targets: rect,
      x: tx,
      y: peakY,
      angle: rect.angle + (Math.random() > 0.5 ? 240 : -240),
      duration: 380 + Math.random() * 140,
      ease: 'Quad.easeOut',
      onComplete: () => {
        scene.tweens.add({
          targets: rect,
          y: peakY + 180 + Math.random() * 120,
          x: tx + (Math.random() - 0.5) * 60,
          angle: rect.angle + (Math.random() > 0.5 ? 180 : -180),
          alpha: 0,
          duration: 560 + Math.random() * 260,
          ease: 'Quad.easeIn',
          onComplete: () => rect.destroy(),
        });
      },
    });
  }
}

/** Burst little outlined HUD stars radiating from (x, y). */
export function burstStars(
  scene: Phaser.Scene,
  x: number,
  y: number,
  count = 6,
  radius = 74,
  scale = 0.24,
  depth = 38,
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.random() * 0.25;
    const st = scene.add.image(x, y, HUD.star).setScale(0).setDepth(depth);
    scene.tweens.add({
      targets: st,
      x: x + Math.cos(a) * radius,
      y: y + Math.sin(a) * radius * 0.85,
      scale: scale / RS,
      angle: (Math.random() > 0.5 ? 1 : -1) * 140,
      duration: 280,
      ease: 'Quad.easeOut',
      onComplete: () => {
        scene.tweens.add({
          targets: st,
          alpha: 0,
          scale: 0,
          duration: 240,
          ease: 'Quad.easeIn',
          onComplete: () => st.destroy(),
        });
      },
    });
  }
}

/** Cartoon dust/smoke puff cluster rising and fading out. */
export function burstPuff(
  scene: Phaser.Scene,
  x: number,
  y: number,
  color = 0xf4f6fa,
  count = 5,
  spread = 56,
  depth = 24,
  rise = -24,
): void {
  for (let i = 0; i < count; i++) {
    const t = count === 1 ? 0 : i / (count - 1) - 0.5;
    const r = 8 + Math.random() * 7;
    const puff = scene.add
      .circle(x + t * spread * 0.5, y, r, color, 0.92)
      .setStrokeStyle(2.5, OL)
      .setScale(0.6)
      .setDepth(depth);
    scene.tweens.add({
      targets: puff,
      x: x + t * spread + (Math.random() - 0.5) * 16,
      y: y + rise - Math.random() * 22,
      scale: 1.35 + Math.random() * 0.3,
      alpha: 0,
      duration: 380 + Math.random() * 180,
      ease: 'Quad.easeOut',
      onComplete: () => puff.destroy(),
    });
  }
}

/** Splash of outlined water droplets fanning out from (x, y). */
export function burstDroplets(
  scene: Phaser.Scene,
  x: number,
  y: number,
  count = 9,
  color: number = PALETTE.windowBlue,
  spread = 64,
  depth = 28,
): void {
  for (let i = 0; i < count; i++) {
    const a = -Math.PI + (i / Math.max(1, count - 1)) * Math.PI + (Math.random() - 0.5) * 0.2;
    const d = spread * (0.55 + Math.random() * 0.65);
    const fill = i % 3 === 0 ? 0xffffff : color;
    const drop = scene.add
      .circle(x, y, 5 + Math.random() * 5, fill, 0.95)
      .setStrokeStyle(2, OL)
      .setDepth(depth);
    const tx = x + Math.cos(a) * d;
    const peakY = y + Math.sin(a) * d * 0.8 - 10;
    scene.tweens.add({
      targets: drop,
      x: tx,
      y: peakY,
      duration: 210 + Math.random() * 70,
      ease: 'Quad.easeOut',
      onComplete: () => {
        scene.tweens.add({
          targets: drop,
          y: peakY + 62 + Math.random() * 26,
          alpha: 0,
          scale: 0.4,
          duration: 240,
          ease: 'Quad.easeIn',
          onComplete: () => drop.destroy(),
        });
      },
    });
  }
}

/** Quick colored spark burst (wood sawdust, brick mortar, metal sparks, flame embers). */
export function burstSparks(
  scene: Phaser.Scene,
  x: number,
  y: number,
  color: number,
  count = 6,
  spread = 54,
  depth = 38,
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
    const dist = spread * (0.5 + Math.random() * 0.6);
    const dot = scene.add
      .circle(x, y, 4 + Math.random() * 3.5, i % 2 === 0 ? color : lighten(color, 0.45))
      .setStrokeStyle(2, OL)
      .setDepth(depth);
    scene.tweens.add({
      targets: dot,
      x: x + Math.cos(a) * dist,
      y: y + Math.sin(a) * dist - 10,
      scale: 0.2,
      alpha: 0,
      duration: 320 + Math.random() * 140,
      ease: 'Quad.easeOut',
      onComplete: () => dot.destroy(),
    });
  }
}

/** Curved water spray arc of foaming beads travelling from (x0, y0) to (x1, y1). */
export function sprayArc(
  scene: Phaser.Scene,
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  count = 8,
  depth = 28,
): void {
  const cx = (x0 + x1) / 2;
  const cy = Math.min(y0, y1) - 100;
  for (let i = 0; i < count; i++) {
    const p = { t: 0 };
    const bead = scene.add
      .circle(x0, y0, 6 + (i % 3) * 2.5, i % 3 === 0 ? 0xffffff : PALETTE.windowBlue)
      .setStrokeStyle(2, OL)
      .setDepth(depth);
    const jx = (Math.random() - 0.5) * 26;
    const jy = (Math.random() - 0.5) * 22;
    scene.tweens.add({
      targets: p,
      t: 1,
      delay: i * 24,
      duration: 240,
      ease: 'Quad.easeOut',
      onUpdate: () => {
        const u = 1 - p.t;
        bead.setPosition(
          u * u * x0 + 2 * u * p.t * cx + p.t * p.t * (x1 + jx),
          u * u * y0 + 2 * u * p.t * cy + p.t * p.t * (y1 + jy),
        );
      },
      onComplete: () => {
        bead.destroy();
      },
    });
  }
}

/** Expanding outlined ring pulse (centered landing, sweet-spot pour, tool hint). */
export function pulseRing(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
  color = PALETTE.coinGold,
  lw = 7,
  depth = 30,
): void {
  const ring = scene.add.circle(x, y, radius).setStrokeStyle(lw, color, 1).setDepth(depth);
  scene.tweens.add({
    targets: ring,
    scale: 1.55,
    alpha: 0,
    duration: 460,
    ease: 'Quad.easeOut',
    onComplete: () => ring.destroy(),
  });
}

/** Create a gently spinning flat sunburst disc (for celebrations & sun rays). */
export function createSunburst(
  scene: Phaser.Scene,
  x: number,
  y: number,
  radius: number,
  rays = 12,
  color = 0xfff3a0,
  alpha = 0.28,
  depth = 40,
): Phaser.GameObjects.Graphics {
  const g = scene.add.graphics({ x, y }).setDepth(depth);
  g.fillStyle(color, alpha);
  const step = (Math.PI * 2) / rays;
  for (let i = 0; i < rays; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.45;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(Math.cos(a0) * radius, Math.sin(a0) * radius);
    g.lineTo(Math.cos(a1) * radius, Math.sin(a1) * radius);
    g.closePath();
    g.fillPath();
  }
  scene.tweens.add({
    targets: g,
    angle: 360,
    duration: 24000,
    repeat: -1,
  });
  return g;
}
