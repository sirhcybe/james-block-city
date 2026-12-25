import type Phaser from 'phaser';
import { PALETTE } from '../config';
import { bakeParts, type BakedMeta, type Part } from './blocks';
import { XMAS } from './christmas';
import { darken } from './color';
import { project } from './isoShapes';
import { drawStar } from './shapes2d';

/** All 8 collectible Nativity piece ids (in setup story order). */
export const NATIVITY_PIECES = [
  'manger',
  'mary',
  'joseph',
  'wisemen',
  'shepherd',
  'lamb',
  'angel',
  'bethlehemStar',
] as const;
export type NativityPieceId = (typeof NATIVITY_PIECES)[number];

export const NATIVITY_OUTLINE_KEY = 'nativity-outline';
export const nativityPickupKey = (id: string) => `nativity-pickup-${id}`;
export const nativityPropKey = (name: string) => `nativity-prop-${name}`;

type G = Phaser.GameObjects.Graphics;
const OL = PALETTE.outline;

/** Draw one of the 8 Nativity icons (shared by HUD progress bar, bubbles, pickups, and scene figures). */
export function drawNativityIcon(
  g: G,
  name: NativityPieceId,
  x: number,
  y: number,
  r: number,
  s: number,
): void {
  const ol = (w = 2.6) => g.lineStyle(Math.max(1.2, w * s), OL, 1);

  switch (name) {
    case 'manger': {
      // Soft golden glow behind Baby Jesus.
      g.fillStyle(XMAS.goldWarm, 0.45);
      g.fillCircle(x, y - r * 0.1, r * 0.95);
      // Wooden X-legs manger cradle.
      ol(3);
      g.lineStyle(Math.max(2, 4 * s), XMAS.woodDark, 1);
      g.lineBetween(x - r * 0.55, y + r * 0.1, x + r * 0.45, y + r * 0.85);
      g.lineBetween(x + r * 0.55, y + r * 0.1, x - r * 0.45, y + r * 0.85);
      // Golden hay bed.
      ol(2.4);
      g.fillStyle(XMAS.hay, 1);
      g.fillEllipse(x, y + r * 0.15, r * 1.45, r * 0.65);
      g.strokeEllipse(x, y + r * 0.15, r * 1.45, r * 0.65);
      // Wooden crib trough.
      g.fillStyle(XMAS.wood, 1);
      g.fillPoints(
        [
          { x: x - r * 0.72, y: y + r * 0.08 },
          { x: x + r * 0.72, y: y + r * 0.08 },
          { x: x + r * 0.52, y: y + r * 0.58 },
          { x: x - r * 0.52, y: y + r * 0.58 },
        ],
        true,
      );
      g.strokePoints(
        [
          { x: x - r * 0.72, y: y + r * 0.08 },
          { x: x + r * 0.72, y: y + r * 0.08 },
          { x: x + r * 0.52, y: y + r * 0.58 },
          { x: x - r * 0.52, y: y + r * 0.58 },
        ],
        true,
      );
      // Halo ring above baby's head.
      g.lineStyle(Math.max(1.5, 2.4 * s), XMAS.gold, 1);
      g.strokeCircle(x - r * 0.25, y - r * 0.26, r * 0.34);
      // Swaddled baby Jesus!
      ol(2.2);
      g.fillStyle(0xfff9ee, 1);
      g.fillEllipse(x + r * 0.16, y - r * 0.06, r * 0.78, r * 0.44);
      g.strokeEllipse(x + r * 0.16, y - r * 0.06, r * 0.78, r * 0.44);
      g.fillStyle(PALETTE.skin, 1);
      g.fillCircle(x - r * 0.25, y - r * 0.2, r * 0.26);
      g.strokeCircle(x - r * 0.25, y - r * 0.2, r * 0.26);
      g.fillStyle(OL, 1);
      g.fillCircle(x - r * 0.32, y - r * 0.22, Math.max(1, r * 0.05));
      g.fillCircle(x - r * 0.18, y - r * 0.22, Math.max(1, r * 0.05));
      return;
    }
    case 'mary': {
      // Blue hooded cloak over cream robe, warm smile.
      ol();
      g.fillStyle(0x4a8fe0, 1);
      g.fillRoundedRect(x - r * 0.56, y - r * 0.08, r * 1.12, r * 0.96, r * 0.28);
      g.strokeRoundedRect(x - r * 0.56, y - r * 0.08, r * 1.12, r * 0.96, r * 0.28);
      g.fillStyle(0xfdf5e6, 1);
      g.fillRoundedRect(x - r * 0.28, y + r * 0.02, r * 0.56, r * 0.84, r * 0.16);
      g.strokeRoundedRect(x - r * 0.28, y + r * 0.02, r * 0.56, r * 0.84, r * 0.16);
      // Hood around face.
      g.fillStyle(0x3a7bc8, 1);
      g.fillCircle(x, y - r * 0.32, r * 0.46);
      g.strokeCircle(x, y - r * 0.32, r * 0.46);
      g.fillStyle(PALETTE.skin, 1);
      g.fillCircle(x, y - r * 0.28, r * 0.34);
      g.strokeCircle(x, y - r * 0.28, r * 0.34);
      g.fillStyle(OL, 1);
      g.fillCircle(x - r * 0.12, y - r * 0.31, Math.max(1, r * 0.06));
      g.fillCircle(x + r * 0.12, y - r * 0.31, Math.max(1, r * 0.06));
      g.lineStyle(Math.max(1, 1.8 * s), OL, 1);
      g.beginPath();
      g.arc(x, y - r * 0.21, r * 0.12, 0.2, Math.PI - 0.2, false);
      g.strokePath();
      return;
    }
    case 'joseph': {
      // Wooden staff + warm brown robe & beard.
      ol(2.8);
      g.lineStyle(Math.max(2, 3.6 * s), XMAS.woodDark, 1);
      g.lineBetween(x + r * 0.62, y - r * 0.72, x + r * 0.62, y + r * 0.86);
      ol();
      g.fillStyle(0x8c5a36, 1);
      g.fillRoundedRect(x - r * 0.52, y - r * 0.06, r * 0.96, r * 0.94, r * 0.24);
      g.strokeRoundedRect(x - r * 0.52, y - r * 0.06, r * 0.96, r * 0.94, r * 0.24);
      g.fillStyle(0xd8b992, 1);
      g.fillRect(x - r * 0.22, y + r * 0.0, r * 0.36, r * 0.86);
      // Head + beard + headscarf.
      g.fillStyle(PALETTE.skin, 1);
      g.fillCircle(x - r * 0.04, y - r * 0.3, r * 0.34);
      g.strokeCircle(x - r * 0.04, y - r * 0.3, r * 0.34);
      g.fillStyle(0x5b3b24, 1);
      g.slice(x - r * 0.04, y - r * 0.25, r * 0.33, 0.15, Math.PI - 0.15, false);
      g.fillPath();
      g.fillStyle(0x6b4a32, 1);
      g.slice(x - r * 0.04, y - r * 0.36, r * 0.36, Math.PI, Math.PI * 2, false);
      g.fillPath();
      g.strokeCircle(x - r * 0.04, y - r * 0.3, r * 0.34);
      g.fillStyle(OL, 1);
      g.fillCircle(x - r * 0.16, y - r * 0.32, Math.max(1, r * 0.06));
      g.fillCircle(x + r * 0.08, y - r * 0.32, Math.max(1, r * 0.06));
      return;
    }
    case 'wisemen': {
      // Regal purple Wise Man wearing a golden crown and holding a golden gift chest.
      ol();
      g.fillStyle(0x7c43bd, 1);
      g.fillRoundedRect(x - r * 0.56, y - r * 0.04, r * 1.12, r * 0.92, r * 0.22);
      g.strokeRoundedRect(x - r * 0.56, y - r * 0.04, r * 1.12, r * 0.92, r * 0.22);
      g.fillStyle(XMAS.gold, 1);
      g.fillRect(x - r * 0.14, y - r * 0.04, r * 0.28, r * 0.92);
      // Head.
      g.fillStyle(0xc68a5e, 1);
      g.fillCircle(x, y - r * 0.28, r * 0.34);
      g.strokeCircle(x, y - r * 0.28, r * 0.34);
      // Golden crown.
      g.fillStyle(XMAS.gold, 1);
      const cr = [
        { x: x - r * 0.36, y: y - r * 0.48 },
        { x: x - r * 0.32, y: y - r * 0.88 },
        { x: x - r * 0.12, y: y - r * 0.66 },
        { x: x, y: y - r * 0.94 },
        { x: x + r * 0.12, y: y - r * 0.66 },
        { x: x + r * 0.32, y: y - r * 0.88 },
        { x: x + r * 0.36, y: y - r * 0.48 },
      ];
      g.fillPoints(cr, true);
      g.strokePoints(cr, true);
      // Eyes & smile.
      g.fillStyle(OL, 1);
      g.fillCircle(x - r * 0.12, y - r * 0.3, Math.max(1, r * 0.06));
      g.fillCircle(x + r * 0.12, y - r * 0.3, Math.max(1, r * 0.06));
      // Gift box!
      g.fillStyle(XMAS.hollyRed, 1);
      g.fillRoundedRect(x - r * 0.28, y + r * 0.24, r * 0.56, r * 0.4, r * 0.08);
      g.strokeRoundedRect(x - r * 0.28, y + r * 0.24, r * 0.56, r * 0.4, r * 0.08);
      g.fillStyle(XMAS.gold, 1);
      g.fillRect(x - r * 0.05, y + r * 0.24, r * 0.1, r * 0.4);
      return;
    }
    case 'shepherd': {
      // Curved shepherd's crook + olive tunic + headpiece.
      ol(2.8);
      g.lineStyle(Math.max(2, 3.6 * s), XMAS.wood, 1);
      g.lineBetween(x + r * 0.58, y - r * 0.55, x + r * 0.58, y + r * 0.86);
      g.beginPath();
      g.arc(x + r * 0.4, y - r * 0.55, r * 0.19, Math.PI, 0, false);
      g.strokePath();
      ol();
      g.fillStyle(0x558b57, 1);
      g.fillRoundedRect(x - r * 0.52, y - r * 0.06, r * 0.96, r * 0.94, r * 0.24);
      g.strokeRoundedRect(x - r * 0.52, y - r * 0.06, r * 0.96, r * 0.94, r * 0.24);
      // Headcloth + face.
      g.fillStyle(0xf2e4c9, 1);
      g.fillCircle(x - r * 0.04, y - r * 0.34, r * 0.42);
      g.strokeCircle(x - r * 0.04, y - r * 0.34, r * 0.42);
      g.fillStyle(PALETTE.skin, 1);
      g.fillCircle(x - r * 0.04, y - r * 0.28, r * 0.32);
      g.strokeCircle(x - r * 0.04, y - r * 0.28, r * 0.32);
      g.fillStyle(OL, 1);
      g.fillCircle(x - r * 0.15, y - r * 0.3, Math.max(1, r * 0.06));
      g.fillCircle(x + r * 0.07, y - r * 0.3, Math.max(1, r * 0.06));
      g.lineStyle(Math.max(1, 1.8 * s), OL, 1);
      g.beginPath();
      g.arc(x - r * 0.04, y - r * 0.21, r * 0.11, 0.2, Math.PI - 0.2, false);
      g.strokePath();
      return;
    }
    case 'lamb': {
      // Fluffy white cloud lamb with cute dark legs, face & floppy ears!
      ol(2.4);
      g.fillStyle(0x3f4152, 1);
      g.fillRect(x - r * 0.45, y + r * 0.35, r * 0.18, r * 0.48);
      g.fillRect(x + r * 0.15, y + r * 0.35, r * 0.18, r * 0.48);
      // Fluffy wool puffs.
      g.fillStyle(0xffffff, 1);
      for (const [dx, dy, rr] of [
        [-0.36, 0.08, 0.38],
        [0.14, 0.08, 0.38],
        [-0.12, -0.18, 0.42],
        [-0.1, 0.2, 0.4],
      ] as const) {
        g.fillCircle(x + dx * r, y + dy * r, rr * r);
        g.strokeCircle(x + dx * r, y + dy * r, rr * r);
      }
      g.fillCircle(x - r * 0.12, y + r * 0.04, r * 0.44);
      // Cute dark face on the right.
      g.fillStyle(0x4b4e63, 1);
      g.fillEllipse(x + r * 0.56, y - r * 0.1, r * 0.54, r * 0.46);
      g.strokeEllipse(x + r * 0.56, y - r * 0.1, r * 0.54, r * 0.46);
      g.fillEllipse(x + r * 0.3, y - r * 0.24, r * 0.32, r * 0.16);
      g.fillStyle(0xffffff, 1);
      g.fillCircle(x + r * 0.62, y - r * 0.16, Math.max(1.2, r * 0.07));
      g.fillStyle(OL, 1);
      g.fillCircle(x + r * 0.64, y - r * 0.16, Math.max(0.8, r * 0.035));
      return;
    }
    case 'angel': {
      // Soft golden wings, white robe, halo ring & joyful smile!
      ol(2.2);
      g.fillStyle(0xfff5d1, 1);
      g.fillEllipse(x - r * 0.54, y - r * 0.05, r * 0.72, r * 0.92);
      g.strokeEllipse(x - r * 0.54, y - r * 0.05, r * 0.72, r * 0.92);
      g.fillEllipse(x + r * 0.54, y - r * 0.05, r * 0.72, r * 0.92);
      g.strokeEllipse(x + r * 0.54, y - r * 0.05, r * 0.72, r * 0.92);
      // White robe.
      g.fillStyle(0xffffff, 1);
      g.fillTriangle(x, y - r * 0.18, x - r * 0.48, y + r * 0.85, x + r * 0.48, y + r * 0.85);
      g.strokeTriangle(x, y - r * 0.18, x - r * 0.48, y + r * 0.85, x + r * 0.48, y + r * 0.85);
      // Golden sash.
      g.fillStyle(XMAS.gold, 1);
      g.fillRect(x - r * 0.24, y + r * 0.25, r * 0.48, r * 0.12);
      // Halo.
      g.lineStyle(Math.max(2, 3.2 * s), XMAS.gold, 1);
      g.strokeEllipse(x, y - r * 0.76, r * 0.64, r * 0.22);
      // Head.
      ol(2.4);
      g.fillStyle(PALETTE.skin, 1);
      g.fillCircle(x, y - r * 0.34, r * 0.34);
      g.strokeCircle(x, y - r * 0.34, r * 0.34);
      g.fillStyle(OL, 1);
      g.fillCircle(x - r * 0.11, y - r * 0.37, Math.max(1, r * 0.06));
      g.fillCircle(x + r * 0.11, y - r * 0.37, Math.max(1, r * 0.06));
      g.lineStyle(Math.max(1, 1.8 * s), OL, 1);
      g.beginPath();
      g.arc(x, y - r * 0.27, r * 0.11, 0.2, Math.PI - 0.2, false);
      g.strokePath();
      return;
    }
    case 'bethlehemStar': {
      // Radiant 8-point golden Star of Bethlehem with warm halo!
      g.fillStyle(XMAS.goldWarm, 0.42);
      g.fillCircle(x, y, r * 1.05);
      // Long vertical & horizontal rays.
      ol(2.4);
      const pts: { x: number; y: number }[] = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 - Math.PI / 2;
        const len = i === 4 ? r * 1.12 : i % 2 === 0 ? r * 0.92 : r * 0.34;
        pts.push({ x: x + Math.cos(a) * len, y: y + Math.sin(a) * len });
        const a2 = a + Math.PI / 8;
        pts.push({ x: x + Math.cos(a2) * r * 0.24, y: y + Math.sin(a2) * r * 0.24 });
      }
      g.fillStyle(XMAS.gold, 1);
      g.fillPoints(pts, true);
      g.strokePoints(pts, true);
      g.fillStyle(0xfffbe0, 1);
      g.fillCircle(x, y, r * 0.26);
      return;
    }
  }
}

function custom(
  bounds: [number, number, number, number],
  draw: (g: G, ox: number, oy: number, s: number) => void,
): Part {
  return {
    type: 'custom',
    bounds: [
      { x: bounds[0], y: bounds[1] },
      { x: bounds[2], y: bounds[3] },
    ],
    draw,
  };
}

/** Bake a single Nativity world pickup (golden glowing ground ring + bobbing figure). */
function bakePickup(scene: Phaser.Scene, id: NativityPieceId): BakedMeta {
  return bakeParts(scene, nativityPickupKey(id), [
    custom([-30, -56, 30, 18], (g, ox, oy, s) => {
      g.fillStyle(XMAS.goldWarm, 0.35);
      g.fillEllipse(ox, oy, 50 * s, 24 * s);
      g.lineStyle(2.5 * s, XMAS.gold, 0.95);
      g.strokeEllipse(ox, oy, 42 * s, 19 * s);
      // Little white circular sparkle badge behind piece so it pops against snow too!
      g.fillStyle(0xffffff, 0.92);
      g.lineStyle(2.5 * s, OL, 1);
      g.fillCircle(ox, oy - 26 * s, 20 * s);
      g.strokeCircle(ox, oy - 26 * s, 20 * s);
      drawNativityIcon(g, id, ox, oy - 26 * s, 15 * s, s * 0.9);
    }),
  ]);
}

/** Cute wise man figure helper (three distinct kings for the completed Nativity display!). */
function drawKing(
  g: G,
  x: number,
  y: number,
  r: number,
  s: number,
  robe: number,
  skin: number,
): void {
  g.lineStyle(Math.max(1.2, 2.2 * s), OL, 1);
  g.fillStyle(robe, 1);
  g.fillRoundedRect(x - r * 0.5, y - r * 0.1, r * 1.0, r * 0.92, r * 0.22);
  g.strokeRoundedRect(x - r * 0.5, y - r * 0.1, r * 1.0, r * 0.92, r * 0.22);
  g.fillStyle(XMAS.gold, 1);
  g.fillRect(x - r * 0.12, y - r * 0.1, r * 0.24, r * 0.92);
  g.fillStyle(skin, 1);
  g.fillCircle(x, y - r * 0.32, r * 0.3);
  g.strokeCircle(x, y - r * 0.32, r * 0.3);
  g.fillStyle(XMAS.gold, 1);
  const cr = [
    { x: x - r * 0.3, y: y - r * 0.5 },
    { x: x - r * 0.24, y: y - r * 0.84 },
    { x: x, y: y - r * 0.65 },
    { x: x + r * 0.24, y: y - r * 0.84 },
    { x: x + r * 0.3, y: y - r * 0.5 },
  ];
  g.fillPoints(cr, true);
  g.strokePoints(cr, true);
  g.fillStyle(OL, 1);
  g.fillCircle(x - r * 0.1, y - r * 0.34, Math.max(0.9, r * 0.055));
  g.fillCircle(x + r * 0.1, y - r * 0.34, Math.max(0.9, r * 0.055));
}

/** Bake all Nativity world textures (pickups, courtyard outline, and full scene props). */
export function bakeNativityArt(scene: Phaser.Scene): void {
  for (const id of NATIVITY_PIECES) bakePickup(scene, id);

  // Subtle dashed golden outline mat on the courtyard before the Nativity is built.
  bakeParts(scene, NATIVITY_OUTLINE_KEY, [
    custom([-120, -60, 120, 60], (g, ox, oy, s) => {
      const P = (x: number, y: number) => {
        const pt = project(x, y, 0.02, s);
        return { x: pt.x + ox, y: pt.y + oy };
      };
      const quad = [P(-1.55, -0.72), P(1.55, -0.72), P(1.55, 0.72), P(-1.55, 0.72)];
      g.fillStyle(XMAS.goldWarm, 0.18);
      g.fillPoints(quad, true);
      g.lineStyle(3 * s, XMAS.gold, 0.85);
      g.strokePoints(quad, true);
      // Small golden star in the middle of the mat.
      drawStar(g, ox, oy, 18 * s, XMAS.goldWarm, 2 * s);
    }),
  ]);

  // Stable back + straw floor + corner posts (renders behind the Nativity figures).
  bakeParts(scene, nativityPropKey('stableBack'), [
    custom([-130, -140, 130, 72], (g, ox, oy, s) => {
      const P = (x: number, y: number, z: number) => {
        const pt = project(x, y, z, s);
        return { x: pt.x + ox, y: pt.y + oy };
      };
      // Hay-covered floor mat.
      const floor = [P(-1.55, -0.68, 0), P(1.55, -0.68, 0), P(1.55, 0.68, 0), P(-1.55, 0.68, 0)];
      g.fillStyle(XMAS.hay, 1);
      g.fillPoints(floor, true);
      g.lineStyle(2.5 * s, OL, 1);
      g.strokePoints(floor, true);
      // Hay texture lines.
      g.lineStyle(1.6 * s, XMAS.hayDark, 0.85);
      for (let i = -2; i <= 2; i++) {
        const a = P(i * 0.55 - 0.15, -0.35, 0);
        const b = P(i * 0.55 + 0.15, 0.42, 0);
        g.lineBetween(a.x, a.y, b.x, b.y);
      }
      // Wooden back wall (along gy = -0.62) with plank lines.
      const back = [P(-1.5, -0.62, 0), P(1.5, -0.62, 0), P(1.5, -0.62, 1.5), P(-1.5, -0.62, 1.5)];
      g.fillStyle(XMAS.woodDark, 1);
      g.fillPoints(back, true);
      g.lineStyle(2 * s, OL, 1);
      g.strokePoints(back, true);
      g.lineStyle(1.5 * s, darken(XMAS.woodDark, 0.25), 0.7);
      for (let i = 1; i < 6; i++) {
        const gx = -1.5 + i * 0.5;
        const a = P(gx, -0.62, 0);
        const b = P(gx, -0.62, 1.5);
        g.lineBetween(a.x, a.y, b.x, b.y);
      }
      // Right-back side wall (x = -1.5).
      const side = [P(-1.5, -0.62, 0), P(-1.5, 0.52, 0), P(-1.5, 0.52, 1.5), P(-1.5, -0.62, 1.5)];
      g.fillStyle(XMAS.wood, 1);
      g.fillPoints(side, true);
      g.lineStyle(2 * s, OL, 1);
      g.strokePoints(side, true);
      // Warm glowing lantern aura inside the stable.
      const glow = P(0, -0.1, 0.75);
      g.fillStyle(XMAS.goldWarm, 0.24);
      g.fillEllipse(glow.x, glow.y, 120 * s, 72 * s);
    }),
  ]);

  // Stable roof + front timber posts + snow trim + golden fairy lights (frames the figures from above!).
  bakeParts(scene, nativityPropKey('stableRoof'), [
    custom([-135, -165, 135, 70], (g, ox, oy, s) => {
      const P = (x: number, y: number, z: number) => {
        const pt = project(x, y, z, s);
        return { x: pt.x + ox, y: pt.y + oy };
      };
      // Two front wooden corner posts.
      g.lineStyle(2 * s, OL, 1);
      for (const px of [-1.45, 1.45]) {
        const p0 = P(px, 0.55, 0);
        const p1 = P(px, 0.55, 1.5);
        g.fillStyle(XMAS.wood, 1);
        g.fillRect(p0.x - 4 * s, p1.y, 8 * s, p0.y - p1.y);
        g.strokeRect(p0.x - 4 * s, p1.y, 8 * s, p0.y - p1.y);
      }
      // Pitched wooden + straw roof with snowy ridge cap!
      const wF = P(-1.68, 0.72, 1.48);
      const eF = P(1.68, 0.72, 1.48);
      const wB = P(-1.68, -0.78, 1.48);
      const eB = P(1.68, -0.78, 1.48);
      const ridgeW = P(-1.68, -0.04, 2.28);
      const ridgeE = P(1.68, -0.04, 2.28);
      // Back slope (warm straw edge).
      g.fillStyle(XMAS.hayDark, 1);
      g.fillPoints([wB, eB, ridgeE, ridgeW], true);
      g.fillStyle(XMAS.snowShade, 0.9);
      g.fillPoints([wB, eB, ridgeE, ridgeW], true);
      g.lineStyle(2.2 * s, OL, 1);
      g.strokePoints([wB, eB, ridgeE, ridgeW], true);
      // Front slope (straw + cozy snow cap!).
      g.fillStyle(XMAS.hay, 1);
      g.fillPoints([wF, eF, ridgeE, ridgeW], true);
      // Thick snow strip on the upper half of the roof slope.
      const snowMidW = { x: wF.x + (ridgeW.x - wF.x) * 0.42, y: wF.y + (ridgeW.y - wF.y) * 0.42 };
      const snowMidE = { x: eF.x + (ridgeE.x - eF.x) * 0.42, y: eF.y + (ridgeE.y - eF.y) * 0.42 };
      g.fillStyle(XMAS.snow, 1);
      g.fillPoints([snowMidW, snowMidE, ridgeE, ridgeW], true);
      g.lineStyle(2.4 * s, OL, 1);
      g.strokePoints([wF, eF, ridgeE, ridgeW], true);
      // Front timber beam.
      g.fillStyle(XMAS.wood, 1);
      g.fillPoints(
        [P(-1.55, 0.62, 1.42), P(1.55, 0.62, 1.42), P(1.55, 0.62, 1.56), P(-1.55, 0.62, 1.56)],
        true,
      );
      g.strokePoints(
        [P(-1.55, 0.62, 1.42), P(1.55, 0.62, 1.42), P(1.55, 0.62, 1.56), P(-1.55, 0.62, 1.56)],
        true,
      );
      // Warm fairy lights along the stable beam!
      for (let i = 0; i < 7; i++) {
        const t = (i + 0.5) / 7;
        const lp = P(-1.4 + t * 2.8, 0.64, 1.38);
        g.fillStyle(XMAS.goldWarm, 0.4);
        g.fillCircle(lp.x, lp.y, 5.5 * s);
        g.fillStyle(i % 2 === 0 ? XMAS.gold : 0xfff8cf, 1);
        g.lineStyle(1 * s, OL, 0.7);
        g.fillCircle(lp.x, lp.y, 2.7 * s);
      }
      // East roof gable triangle.
      g.fillStyle(darken(XMAS.wood, 0.15), 1);
      g.fillPoints([P(1.5, 0.62, 1.48), P(1.5, -0.62, 1.48), P(1.5, -0.04, 2.18)], true);
      g.strokePoints([P(1.5, 0.62, 1.48), P(1.5, -0.62, 1.48), P(1.5, -0.04, 2.18)], true);
    }),
  ]);

  // Individual display figures inside the stable!
  for (const [id, radius, dy] of [
    ['manger', 16, -10],
    ['mary', 20, -18],
    ['joseph', 21, -20],
    ['shepherd', 19, -18],
    ['lamb', 15, -10],
    ['angel', 18, -16],
    ['bethlehemStar', 22, -20],
  ] as const) {
    bakeParts(scene, nativityPropKey(id), [
      custom([-36, -64, 36, 12], (g, ox, oy, s) => {
        if (id !== 'angel' && id !== 'bethlehemStar') {
          g.fillStyle(0x000000, 0.18);
          g.fillEllipse(ox, oy, 26 * s, 9 * s);
        }
        drawNativityIcon(g, id, ox, oy + dy * s, radius * s, s);
      }),
    ]);
  }

  // Cute brown donkey standing beside the stable!
  bakeParts(scene, nativityPropKey('donkey'), [
    custom([-26, -44, 26, 10], (g, ox, oy, s) => {
      g.fillStyle(0x000000, 0.18);
      g.fillEllipse(ox, oy, 28 * s, 9 * s);
      g.lineStyle(2 * s, OL, 1);
      g.fillStyle(0x7c747a, 1);
      g.fillRect(ox - 9 * s, oy - 10 * s, 4 * s, 10 * s);
      g.fillRect(ox + 4 * s, oy - 10 * s, 4 * s, 10 * s);
      g.fillEllipse(ox, oy - 15 * s, 24 * s, 14 * s);
      g.strokeEllipse(ox, oy - 15 * s, 24 * s, 14 * s);
      g.fillEllipse(ox + 12 * s, oy - 24 * s, 14 * s, 11 * s);
      g.strokeEllipse(ox + 12 * s, oy - 24 * s, 14 * s, 11 * s);
      g.fillEllipse(ox + 8 * s, oy - 34 * s, 4 * s, 11 * s);
      g.fillEllipse(ox + 14 * s, oy - 34 * s, 4 * s, 11 * s);
      g.fillStyle(OL, 1);
      g.fillCircle(ox + 14 * s, oy - 25 * s, 1.5 * s);
    }),
  ]);

  // All Three Wise Men standing proudly together!
  bakeParts(scene, nativityPropKey('wisemen'), [
    custom([-48, -56, 48, 12], (g, ox, oy, s) => {
      g.fillStyle(0x000000, 0.18);
      g.fillEllipse(ox, oy, 64 * s, 14 * s);
      drawKing(g, ox - 20 * s, oy - 14 * s, 15 * s, s, XMAS.hollyRed, PALETTE.skin);
      drawKing(g, ox + 20 * s, oy - 14 * s, 15 * s, s, PALETTE.harborTeal, 0xc68a5e);
      drawKing(g, ox, oy - 17 * s, 16 * s, s, 0x7c43bd, 0x8d5a3b);
    }),
  ]);
}
