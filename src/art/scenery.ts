import type Phaser from 'phaser';
import { PALETTE } from '../config';
import {
  bakeCanvas,
  circlePath,
  clipped,
  css,
  ellipsePath,
  paint,
  polyPath,
  roundRectPath,
  type Ctx,
} from './bake';
import { darken, lighten } from './color';
import { drawBush, drawHazardBar } from './minigameFx';
import { RS } from './renderScale';

/**
 * Side-on scenery for the minigames (spec 009, enriched spec 013): tower fronts, windows, the
 * fire truck, crane mast & jib, stacking blocks, concrete slab, soot clouds, bushes, hydrant,
 * traffic cones, and toast. Baked once per size/colour at render scale; show them at 1/RS.
 */
const OL = PALETTE.outline;
const PAD = 18;

function bake(
  scene: Phaser.Scene,
  key: string,
  w: number,
  h: number,
  draw: (ctx: Ctx) => void,
): string {
  if (!scene.textures.exists(key)) {
    bakeCanvas(scene, key, (w + PAD * 2) * RS, (h + PAD * 2) * RS, (ctx) => {
      ctx.scale(RS, RS);
      ctx.translate(PAD, PAD);
      draw(ctx);
    });
  }
  return key;
}

/** Padding round every scenery texture (logical px): the picture's own box starts at (PAD, PAD). */
export const SCENERY_PAD = PAD;

/**
 * A tower front `w` × `h`: white wall, corner pilasters, subtle floor bands, shaded right edge,
 * and an overhanging cornice roof band in the accent colour with a highlight stripe.
 */
export function wallTexture(
  scene: Phaser.Scene,
  w: number,
  h: number,
  accent: number,
  band = 36,
): string {
  return bake(scene, `sc-wall-${w}x${h}-${accent.toString(16)}-${band}`, w, h, (ctx) => {
    roundRectPath(ctx, 0, 0, w, h, 4);
    paint(ctx, PALETTE.buildingWhite, null);
    clipped(ctx, () => {
      // Shaded right wall return (upper-left light rule).
      ctx.fillStyle = css(darken(PALETTE.buildingWhite, 0.1));
      ctx.fillRect(w - Math.min(46, w * 0.11), 0, 60, h);
      // Soft side pilasters for crisp architectural framing.
      ctx.fillStyle = css(darken(PALETTE.buildingWhite, 0.04));
      ctx.fillRect(0, 0, 14, h);
      ctx.fillStyle = css(darken(PALETTE.buildingWhite, 0.14));
      ctx.fillRect(w - 14, 0, 14, h);
      // Subtle floor molding lines.
      ctx.fillStyle = css(darken(PALETTE.buildingWhite, 0.06));
      for (let fy = band + 88; fy < h - 20; fy += 148) ctx.fillRect(0, fy, w, 5);
      // Drop shadow cast under the roof overhang.
      ctx.fillStyle = css(darken(PALETTE.buildingWhite, 0.16));
      ctx.fillRect(0, band - 8, w, 10);
      // Left highlight rim.
      ctx.fillStyle = css(0xffffff, 0.7);
      ctx.fillRect(4, 0, 5, h);
    });
    roundRectPath(ctx, 0, 0, w, h, 4);
    paint(ctx, null, OL, 6);
    // Cornice ledge + accent roof parapet band.
    roundRectPath(ctx, -14, -10, w + 28, band, 7);
    paint(ctx, accent, null);
    clipped(ctx, () => {
      ctx.fillStyle = css(lighten(accent, 0.28));
      ctx.fillRect(-14, -10, w + 28, band * 0.28);
      ctx.fillStyle = css(darken(accent, 0.18));
      ctx.fillRect(-14, -10 + band * 0.74, w + 28, band * 0.34);
      // Crisp white pinstripe near the roof top.
      ctx.fillStyle = css(0xffffff, 0.55);
      ctx.fillRect(-6, -4, w + 12, 3);
    });
    roundRectPath(ctx, -14, -10, w + 28, band, 7);
    paint(ctx, null, OL, 5);
  });
}

/**
 * A window `w` × `h` with a shaded frame, reflections, mullions, and a bevelled sill.
 */
export function paneTexture(scene: Phaser.Scene, w: number, h: number): string {
  return bake(scene, `sc-pane-${w}x${h}`, w, h, (ctx) => {
    // Sill drop shadow.
    roundRectPath(ctx, -8, h + 5, w + 16, 10, 4);
    paint(ctx, OL, null, 0, 0.15);
    // Outer white frame rim.
    roundRectPath(ctx, -5, -5, w + 10, h + 10, 7);
    paint(ctx, 0xe8edf5, OL, 3.5);
    // Glass fill.
    roundRectPath(ctx, 0, 0, w, h, 4);
    paint(ctx, PALETTE.windowBlue, null);
    clipped(ctx, () => {
      // Slightly deeper top glass tint for depth.
      ctx.fillStyle = css(darken(PALETTE.windowBlue, 0.09));
      ctx.fillRect(0, 0, w, h * 0.24);
      // Reflection diagonal bands.
      ctx.fillStyle = css(lighten(PALETTE.windowBlue, 0.38));
      for (const [x0, bw] of [
        [w * 0.08, w * 0.18],
        [w * 0.35, w * 0.07],
      ] as const) {
        ctx.beginPath();
        ctx.moveTo(x0 + h * 0.52, 0);
        ctx.lineTo(x0 + h * 0.52 + bw, 0);
        ctx.lineTo(x0 + bw, h);
        ctx.lineTo(x0, h);
        ctx.closePath();
        ctx.fill();
      }
      // Inner bottom ledge shade.
      ctx.fillStyle = css(darken(PALETTE.windowBlue, 0.18));
      ctx.fillRect(0, h - 8, w, 8);
      // Subtle curtain hint on tall panes.
      if (h > 70) {
        ctx.fillStyle = css(0xffffff, 0.24);
        ctx.fillRect(0, 0, 14, h);
        ctx.fillRect(w - 14, 0, 14, h);
      }
    });
    // Cross bars (outlined subtly so they pop cleanly).
    const barW = Math.max(4.5, Math.min(w, h) * 0.075);
    ctx.lineCap = 'butt';
    ctx.strokeStyle = css(OL, 0.22);
    ctx.lineWidth = barW + 2;
    ctx.beginPath();
    ctx.moveTo(w / 2, 2);
    ctx.lineTo(w / 2, h - 2);
    if (h > 70) {
      ctx.moveTo(2, h / 2);
      ctx.lineTo(w - 2, h / 2);
    }
    ctx.stroke();
    ctx.strokeStyle = css(0xf4f6fa);
    ctx.lineWidth = barW;
    ctx.beginPath();
    ctx.moveTo(w / 2, 2);
    ctx.lineTo(w / 2, h - 2);
    if (h > 70) {
      ctx.moveTo(2, h / 2);
      ctx.lineTo(w - 2, h / 2);
    }
    ctx.stroke();
    ctx.lineCap = 'round';
    roundRectPath(ctx, 0, 0, w, h, 4);
    paint(ctx, null, OL, 4.5);
    // Bevelled sill sitting under the window.
    roundRectPath(ctx, -10, h - 2, w + 20, 13, 4);
    paint(ctx, 0xd9dce3, null);
    clipped(ctx, () => {
      ctx.fillStyle = css(0xf4f6fa);
      ctx.fillRect(-10, h - 2, w + 20, 4);
      ctx.fillStyle = css(0x9ea5b5);
      ctx.fillRect(-10, h + 7, w + 20, 6);
    });
    roundRectPath(ctx, -10, h - 2, w + 20, 13, 4);
    paint(ctx, null, OL, 4);
  });
}

function wheel(ctx: Ctx, x: number, y: number, r: number): void {
  circlePath(ctx, x, y, r);
  paint(ctx, 0x3a3d4a, OL, 5);
  // Subtle rubber tread highlight.
  ctx.strokeStyle = css(0x55596a);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x, y, r - 4.5, Math.PI * 1.15, Math.PI * 1.6);
  ctx.stroke();
  circlePath(ctx, x, y, r * 0.52);
  paint(ctx, 0xc9ced8, OL, 3);
  // Lug spokes.
  ctx.strokeStyle = css(OL, 0.45);
  ctx.lineWidth = 2;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 0.18, y + Math.sin(a) * r * 0.18);
    ctx.lineTo(x + Math.cos(a) * r * 0.42, y + Math.sin(a) * r * 0.42);
    ctx.stroke();
  }
  circlePath(ctx, x, y, r * 0.17);
  paint(ctx, OL, null);
}

/** Size of the fire truck picture (its box; wheels touch the bottom edge). */
export const TRUCK_W = 280;
export const TRUCK_H = 104;

/** A side-on fire truck facing right: cab in front, deck behind, hose reel, mirror & lockers. */
export function fireTruckTexture(scene: Phaser.Scene): string {
  return bake(scene, 'sc-firetruck', TRUCK_W, TRUCK_H, (ctx) => {
    const red = PALETTE.fireRed;
    const floor = TRUCK_H - 22;
    // Emergency light bar base + blue/red domes.
    roundRectPath(ctx, 200, 1, 38, 15, 6);
    paint(ctx, 0x3a3d4a, OL, 3.5);
    roundRectPath(ctx, 203, 3, 16, 11, 4);
    paint(ctx, PALETTE.policeBlue, OL, 2.5);
    roundRectPath(ctx, 219, 3, 16, 11, 4);
    paint(ctx, PALETTE.fireRed, OL, 2.5);
    // Cab.
    roundRectPath(ctx, 176, 13, 96, floor - 13, 14);
    paint(ctx, red, null);
    clipped(ctx, () => {
      ctx.fillStyle = css(lighten(red, 0.2));
      ctx.fillRect(176, 13, 96, 10);
      ctx.fillStyle = css(0xffffff);
      ctx.fillRect(176, 54, 96, 8);
      ctx.fillStyle = css(darken(red, 0.16));
      ctx.fillRect(176, floor - 16, 96, 16);
    });
    roundRectPath(ctx, 176, 13, 96, floor - 13, 14);
    paint(ctx, null, OL, 5);
    // Windshield with highlight and wiper.
    roundRectPath(ctx, 204, 23, 56, 29, 7);
    paint(ctx, PALETTE.windowBlue, OL, 4);
    ctx.strokeStyle = css(0xffffff, 0.85);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(213, 45);
    ctx.lineTo(226, 30);
    ctx.moveTo(226, 45);
    ctx.lineTo(234, 36);
    ctx.stroke();
    // Door seam, handle & side mirror.
    ctx.strokeStyle = css(OL);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(198, 22);
    ctx.lineTo(198, floor - 10);
    ctx.moveTo(205, 58);
    ctx.lineTo(214, 58);
    ctx.stroke();
    roundRectPath(ctx, 256, 32, 9, 14, 3);
    paint(ctx, 0x3a3d4a, OL, 2.5);
    // Deck behind the cab, with white + gold stripes, locker doors & wheel arches.
    roundRectPath(ctx, 4, 34, 180, floor - 34, 10);
    paint(ctx, red, null);
    clipped(ctx, () => {
      ctx.fillStyle = css(lighten(red, 0.22));
      ctx.fillRect(4, 34, 180, 9);
      ctx.fillStyle = css(0xffffff);
      ctx.fillRect(4, 54, 180, 8);
      ctx.fillStyle = css(PALETTE.coinGold);
      ctx.fillRect(4, 62, 180, 4);
      ctx.fillStyle = css(darken(red, 0.16));
      ctx.fillRect(4, floor - 12, 180, 12);
    });
    roundRectPath(ctx, 4, 34, 180, floor - 34, 10);
    paint(ctx, null, OL, 5);
    // Roll-up shutter panels.
    roundRectPath(ctx, 92, 42, 44, 34, 4);
    paint(ctx, 0xd9dce3, OL, 3);
    ctx.strokeStyle = css(0x8a8fa0);
    ctx.lineWidth = 2.5;
    for (let sy = 49; sy < 74; sy += 6) {
      ctx.beginPath();
      ctx.moveTo(95, sy);
      ctx.lineTo(133, sy);
      ctx.stroke();
    }
    // Side locker handle + hose coil box.
    roundRectPath(ctx, 22, 44, 24, 26, 5);
    paint(ctx, 0xc9ced8, OL, 3);
    circlePath(ctx, 34, 57, 7);
    paint(ctx, PALETTE.coinGold, OL, 2);
    ctx.strokeStyle = css(OL);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(64, 66);
    ctx.lineTo(64, floor - 6);
    ctx.moveTo(148, 66);
    ctx.lineTo(148, floor - 6);
    ctx.stroke();
    // Rear step, chrome front bumper, headlight, grille, tail light.
    roundRectPath(ctx, -2, floor - 10, 16, 10, 3);
    paint(ctx, 0xc9ced8, OL, 3.5);
    roundRectPath(ctx, 258, floor - 14, 22, 13, 4);
    paint(ctx, 0xc9ced8, OL, 4);
    circlePath(ctx, 264, 61, 6.5);
    paint(ctx, 0xfff1a8, OL, 3);
    roundRectPath(ctx, 2, 43, 8, 15, 3);
    paint(ctx, PALETTE.coinGold, OL, 3);
    // Dark wheel arches.
    for (const wx of [60, 214]) {
      ctx.fillStyle = css(0x2b2d42, 0.35);
      ctx.beginPath();
      ctx.arc(wx, floor, 25, Math.PI, 0);
      ctx.closePath();
      ctx.fill();
    }
    wheel(ctx, 60, floor, 22);
    wheel(ctx, 214, floor, 22);
  });
}

/** A smooth flat-topped stacking block `w` × `h` (no studs!): crisp bevel + recessed face + shine. */
export function stackBlockTexture(
  scene: Phaser.Scene,
  w: number,
  h: number,
  color: number,
): string {
  return bake(scene, `sc-block-${w}x${h}-${color.toString(16)}`, w, h, (ctx) => {
    roundRectPath(ctx, 0, 0, w, h, 9);
    paint(ctx, color, null);
    clipped(ctx, () => {
      ctx.fillStyle = css(lighten(color, 0.3));
      ctx.fillRect(0, 0, w, h * 0.24);
      ctx.fillStyle = css(darken(color, 0.18));
      ctx.fillRect(0, h * 0.76, w, h * 0.26);
      ctx.fillRect(w - 14, 0, 14, h);
    });
    // Subtle smooth recessed inner panel for tactile block craft (no studs!).
    roundRectPath(ctx, 10, 9, w - 20, h - 18, 5);
    paint(ctx, lighten(color, 0.05), darken(color, 0.22), 2);
    roundRectPath(ctx, 14, 11, w * 0.28, 5, 2.5);
    paint(ctx, 0xffffff, null, 0, 0.68);
    circlePath(ctx, 14 + w * 0.34, 13.5, 2.5);
    paint(ctx, 0xffffff, null, 0, 0.55);
    roundRectPath(ctx, 0, 0, w, h, 9);
    paint(ctx, null, OL, 4.5);
  });
}

/** A crane jib `w` long: a yellow truss beam with lattice braces and bolted end caps. */
export function jibTexture(scene: Phaser.Scene, w: number, h: number): string {
  return bake(scene, `sc-jib-${w}x${h}`, w, h, (ctx) => {
    const y = PALETTE.builderYellow;
    roundRectPath(ctx, 0, 0, w, h, 5);
    paint(ctx, darken(y, 0.35), null);
    clipped(ctx, () => {
      ctx.strokeStyle = css(y);
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let x = 0, i = 0; x <= w + h; x += h, i++) {
        if (i === 0) ctx.moveTo(x, h);
        else ctx.lineTo(x, i % 2 ? 0 : h);
      }
      ctx.stroke();
      ctx.fillStyle = css(y);
      ctx.fillRect(0, 0, w, 7.5);
      ctx.fillRect(0, h - 7.5, w, 7.5);
      ctx.fillStyle = css(lighten(y, 0.35));
      ctx.fillRect(0, 0, w, 3);
      ctx.fillStyle = css(darken(y, 0.2));
      ctx.fillRect(0, h - 3, w, 3);
    });
    // End tip hazard plate.
    drawHazardBar(ctx, w - 30, 0, 30, h, 4, 3);
    roundRectPath(ctx, 0, 0, w, h, 5);
    paint(ctx, null, OL, 5);
  });
}

/** A vertical crane mast with operator cab and counterweight for Block Stack. */
export function craneMastTexture(scene: Phaser.Scene, h: number): string {
  const w = 160;
  return bake(scene, `sc-mast-${h}`, w, h, (ctx) => {
    const y = PALETTE.builderYellow;
    const mx = 86;
    const mw = 34;
    // Mast lattice.
    roundRectPath(ctx, mx, 48, mw, h - 48, 3);
    paint(ctx, darken(y, 0.35), null);
    clipped(ctx, () => {
      ctx.strokeStyle = css(y);
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let yy = 48, i = 0; yy <= h + mw; yy += mw * 0.9, i++) {
        if (i === 0) ctx.moveTo(mx, yy);
        else ctx.lineTo(i % 2 ? mx + mw : mx, yy);
      }
      ctx.stroke();
      ctx.fillStyle = css(y);
      ctx.fillRect(mx, 48, 7, h);
      ctx.fillRect(mx + mw - 7, 48, 7, h);
    });
    roundRectPath(ctx, mx, 48, mw, h - 48, 3);
    paint(ctx, null, OL, 4.5);
    // Support cable diagonal back to counterweight.
    ctx.strokeStyle = css(OL);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(mx + mw / 2, 16);
    ctx.lineTo(22, 62);
    ctx.moveTo(mx + mw / 2, 16);
    ctx.lineTo(w - 2, 62);
    ctx.stroke();
    // Counterweight jib arm + concrete block.
    drawHazardBar(ctx, 4, 56, 86, 22, 4, 4);
    roundRectPath(ctx, 8, 46, 38, 38, 5);
    paint(ctx, 0xb9bfcb, OL, 4.5);
    ctx.fillStyle = css(0x8a8fa0);
    ctx.fillRect(14, 62, 26, 4);
    ctx.fillRect(14, 71, 26, 4);
    // Apex pylon triangle.
    polyPath(ctx, [
      [mx - 4, 56],
      [mx + mw / 2, 8],
      [mx + mw + 4, 56],
    ]);
    paint(ctx, y, OL, 4.5);
    // Operator cab.
    roundRectPath(ctx, mx - 2, 84, 58, 48, 9);
    paint(ctx, y, OL, 4.5);
    roundRectPath(ctx, mx + 12, 92, 38, 24, 5);
    paint(ctx, PALETTE.windowBlue, OL, 3.5);
    ctx.strokeStyle = css(0xffffff, 0.78);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(mx + 18, 110);
    ctx.lineTo(mx + 26, 98);
    ctx.stroke();
    // Blinker light on apex.
    circlePath(ctx, mx + mw / 2, 8, 6);
    paint(ctx, PALETTE.fireRed, OL, 2.5);
  });
}

/** A concrete pad with chamfered seams and subtle hazard end caps for the block stack. */
export function slabTexture(scene: Phaser.Scene, w: number, h: number): string {
  return bake(scene, `sc-slab-${w}x${h}`, w, h, (ctx) => {
    roundRectPath(ctx, 0, 0, w, h, 7);
    paint(ctx, 0xb9bfcb, null);
    clipped(ctx, () => {
      ctx.fillStyle = css(0xe0e4ec);
      ctx.fillRect(0, 0, w, h * 0.36);
      ctx.fillStyle = css(0x8a8fa0);
      ctx.fillRect(0, h * 0.78, w, h * 0.24);
      for (let x = 36; x < w - 24; x += 58) ctx.fillRect(x, h * 0.36, 3, h);
    });
    drawHazardBar(ctx, 0, 0, 26, h, 5, 3);
    drawHazardBar(ctx, w - 26, 0, 26, h, 5, 3);
    roundRectPath(ctx, 0, 0, w, h, 7);
    paint(ctx, null, OL, 4.5);
  });
}

/** Cartoon outlined soot cloud smudge (for Window Splash fizzled windows). */
export function sootTexture(scene: Phaser.Scene, w = 128, h = 98): string {
  return bake(scene, `sc-soot-${w}x${h}`, w, h, (ctx) => {
    const cx = w / 2;
    const cy = h / 2;
    const puffs: [number, number, number][] = [
      [cx - 22, cy + 6, 26],
      [cx + 22, cy + 8, 25],
      [cx - 10, cy - 12, 24],
      [cx + 14, cy - 10, 22],
      [cx, cy + 12, 26],
    ];
    ctx.fillStyle = css(OL, 0.86);
    for (const [px, py, r] of puffs) {
      circlePath(ctx, px, py, r + 3.5);
      ctx.fill();
    }
    ctx.fillStyle = css(0x464a5c, 0.92);
    for (const [px, py, r] of puffs) {
      circlePath(ctx, px, py, r);
      ctx.fill();
    }
    ctx.fillStyle = css(0x64697f, 0.65);
    ellipsePath(ctx, cx - 12, cy - 14, 15, 9);
    ctx.fill();
    ellipsePath(ctx, cx + 10, cy + 2, 12, 7);
    ctx.fill();
  });
}

/** Small roadside bush texture. */
export function bushTexture(scene: Phaser.Scene, w = 110, h = 56, color = 0x52b74a): string {
  return bake(scene, `sc-bush-${w}x${h}-${color.toString(16)}`, w, h, (ctx) => {
    drawBush(ctx, w / 2, h - 2, w - 10, h - 8, color, 4);
  });
}

/** Classic cartoon red fire hydrant. */
export function hydrantTexture(scene: Phaser.Scene): string {
  return bake(scene, 'sc-hydrant', 42, 60, (ctx) => {
    const red = PALETTE.fireRed;
    // Side nozzles.
    roundRectPath(ctx, 2, 22, 38, 12, 4);
    paint(ctx, 0xc9ced8, OL, 3.5);
    // Main barrel.
    roundRectPath(ctx, 10, 14, 22, 38, 5);
    paint(ctx, red, null);
    clipped(ctx, () => {
      ctx.fillStyle = css(lighten(red, 0.25));
      ctx.fillRect(10, 14, 7, 38);
      ctx.fillStyle = css(darken(red, 0.2));
      ctx.fillRect(26, 14, 8, 38);
    });
    roundRectPath(ctx, 10, 14, 22, 38, 5);
    paint(ctx, null, OL, 3.5);
    // Dome cap & top nut.
    ctx.beginPath();
    ctx.arc(21, 16, 12, Math.PI, 0);
    ctx.closePath();
    paint(ctx, red, OL, 3.5);
    roundRectPath(ctx, 17, 2, 8, 7, 2);
    paint(ctx, 0xc9ced8, OL, 3);
    // Center cap.
    circlePath(ctx, 21, 28, 5);
    paint(ctx, 0xc9ced8, OL, 2.5);
    // Base flange.
    roundRectPath(ctx, 6, 49, 30, 8, 3);
    paint(ctx, darken(red, 0.16), OL, 3.5);
  });
}

/** Orange safety cone with reflective white stripe. */
export function coneTexture(scene: Phaser.Scene): string {
  return bake(scene, 'sc-cone', 44, 52, (ctx) => {
    roundRectPath(ctx, 2, 41, 40, 9, 3);
    paint(ctx, PALETTE.coneOrange, OL, 3.5);
    polyPath(ctx, [
      [8, 42],
      [18, 6],
      [26, 6],
      [36, 42],
    ]);
    paint(ctx, PALETTE.coneOrange, null);
    clipped(ctx, () => {
      ctx.fillStyle = css(0xffffff);
      ctx.fillRect(4, 18, 36, 9);
      ctx.fillStyle = css(darken(PALETTE.coneOrange, 0.2));
      ctx.fillRect(24, 0, 18, 52);
      ctx.fillStyle = css(lighten(PALETTE.coneOrange, 0.25));
      ctx.fillRect(8, 0, 7, 52);
    });
    polyPath(ctx, [
      [8, 42],
      [18, 6],
      [26, 6],
      [36, 42],
    ]);
    paint(ctx, null, OL, 3.5);
  });
}

/** Cute golden toast slice (for the Kitchen interior completion pop!). */
export function toastTexture(scene: Phaser.Scene): string {
  return bake(scene, 'sc-toast', 76, 78, (ctx) => {
    const trace = (ox = 0) => {
      ctx.beginPath();
      ctx.moveTo(14 + ox, 70);
      ctx.lineTo(14 + ox, 34);
      ctx.arc(20 + ox, 24, 14, Math.PI * 0.72, Math.PI * 1.9);
      ctx.quadraticCurveTo(38 + ox, 4, 56 + ox, 14);
      ctx.arc(56 + ox, 24, 14, Math.PI * 1.1, Math.PI * 0.28);
      ctx.lineTo(62 + ox, 70);
      ctx.quadraticCurveTo(38 + ox, 74, 14 + ox, 70);
      ctx.closePath();
    };
    trace();
    paint(ctx, 0xb87333, OL, 5);
    ctx.save();
    ctx.translate(38, 40);
    ctx.scale(0.84, 0.84);
    ctx.translate(-38, -40);
    trace();
    paint(ctx, 0xf2c879, null);
    ctx.restore();
    // Little melty butter pat in the middle.
    roundRectPath(ctx, 29, 32, 18, 16, 4);
    paint(ctx, 0xfff3a0, OL, 3);
    // Happy eyes & smile on the toast!
    circlePath(ctx, 29, 54, 2.8);
    paint(ctx, OL, null);
    circlePath(ctx, 47, 54, 2.8);
    paint(ctx, OL, null);
    ctx.strokeStyle = css(OL);
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(38, 56, 6, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  });
}

/** Add a scenery texture so its own box (not the padding) has its top-left at (x, y). */
export function addScenery(
  scene: Phaser.Scene,
  key: string,
  x: number,
  y: number,
): Phaser.GameObjects.Image {
  return scene.add
    .image(x - PAD, y - PAD, key)
    .setOrigin(0, 0)
    .setScale(1 / RS);
}
