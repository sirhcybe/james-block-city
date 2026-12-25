import type Phaser from 'phaser';
import { PALETTE } from '../config';
import type { BuildingDef } from '../content/schema';
import { darken, lighten } from './color';
import type { Part } from './blocks';
import { facePoint, project, type BlockGeom } from './isoShapes';
import { drawStar } from './shapes2d';

/** Shared Christmas theme palette (stud-free isometric style; thick #2B2D42 outlines). */
export const XMAS = {
  snow: 0xf4f8fc,
  snowShade: 0xd9e6f4,
  snowSparkle: 0xffffff,
  snowTuft: 0xc3d5ea,
  winterRoad: 0x4c5362,
  winterSidewalk: 0xe2e8f0,
  winterPlaza: 0xede8df,
  winterPath: 0xe3dcd0,
  winterSand: 0xf1ece1,
  winterWater: 0x4eb8e5,
  winterPondDeep: 0x3b9ec9,
  frostEarth: 0xa48064,
  pine: 0x26734d,
  pineMid: 0x2e8558,
  pineLight: 0x3b9e6b,
  hollyRed: 0xd62839,
  hollyGreen: 0x1f6f43,
  gold: 0xffd23f,
  goldWarm: 0xffe484,
  warmWindow: 0xffdf7e,
  wood: 0x8f5b34,
  woodDark: 0x693e20,
  hay: 0xeec967,
  hayDark: 0xd2a840,
  roofCrimson: 0xb8293d,
  skyTop: 0x6eb8f0,
  skyBottom: 0xdcf0ff,
  lights: [0xff4d5a, 0xffd23f, 0x3ad16d, 0x5cc3ff],
} as const;

type G = Phaser.GameObjects.Graphics;
const OL = PALETTE.outline;

/** Draw a festive green Christmas wreath with red bow and berry dots. */
export function drawWreath(g: G, x: number, y: number, r: number, s: number): void {
  g.lineStyle(Math.max(2, 5.5 * s), OL, 1);
  g.strokeCircle(x, y, r);
  g.lineStyle(Math.max(1.5, 4 * s), XMAS.hollyGreen, 1);
  g.strokeCircle(x, y, r);
  // Tiny bright holly berries around the ring.
  g.fillStyle(XMAS.hollyRed, 1);
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    g.fillCircle(x + Math.cos(a) * r, y + Math.sin(a) * r, Math.max(1.2, 2.2 * s));
  }
  // Red bow at the top (reads classic on doors).
  const bx = x;
  const by = y - r * 0.9;
  g.fillStyle(XMAS.hollyRed, 1);
  g.lineStyle(Math.max(1, 1.4 * s), OL, 1);
  g.fillEllipse(bx - r * 0.45, by, r * 0.65, r * 0.4);
  g.fillEllipse(bx + r * 0.45, by, r * 0.65, r * 0.4);
  g.fillCircle(bx, by, r * 0.24);
  g.strokeCircle(bx, by, r * 0.24);
}

/** Draw colorful glowing Christmas string lights between two projected points. */
export function drawStringLights(
  g: G,
  a: { x: number; y: number },
  b: { x: number; y: number },
  s: number,
  count: number,
  phase = 0,
  sag = 4,
): void {
  const pts: { x: number; y: number }[] = [];
  const steps = Math.max(2, count);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const dip = Math.sin(t * Math.PI) * sag * s;
    pts.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t + dip });
  }
  g.lineStyle(Math.max(1, 1.6 * s), OL, 0.85);
  for (let i = 0; i < pts.length - 1; i++) {
    g.lineBetween(pts[i]!.x, pts[i]!.y, pts[i + 1]!.x, pts[i + 1]!.y);
  }
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i]!;
    const col = XMAS.lights[(i + phase) % XMAS.lights.length]!;
    // Soft halo.
    g.fillStyle(col, 0.35);
    g.fillCircle(p.x, p.y + 2 * s, 5 * s);
    // Crisp glowing bulb.
    g.fillStyle(col, 1);
    g.lineStyle(Math.max(1, 1.2 * s), OL, 0.9);
    g.fillCircle(p.x, p.y + 2 * s, 3.1 * s);
    g.strokeCircle(p.x, p.y + 2 * s, 3.1 * s);
  }
}

/** Soft snow blanket hugging the flat top of a building block + scalloped snow lip on front eaves. */
export function snowRoofPart(
  b: BlockGeom,
  opts: { lights?: boolean; wreath?: boolean; doorAt?: number } = {},
): Part {
  const topZ = (b.gz ?? 0) + b.h;
  return {
    type: 'custom',
    bounds: [],
    draw: (g, ox, oy, s) => {
      const x0 = b.gx ?? 0;
      const y0 = b.gy ?? 0;
      const P = (x: number, y: number, z: number) => {
        const pt = project(x, y, z, s);
        return { x: pt.x + ox, y: pt.y + oy };
      };
      // Smooth snow cap matching the flat top face (never rises above topZ!).
      const top = [
        P(x0, y0, topZ),
        P(x0 + b.w, y0, topZ),
        P(x0 + b.w, y0 + b.d, topZ),
        P(x0, y0 + b.d, topZ),
      ];
      g.fillStyle(XMAS.snow, 1);
      g.fillPoints(top, true);
      // Slight soft snow overhang lip down the two front faces (stays flat along the top edge).
      const lip = 0.08;
      const leftLip = [
        P(x0, y0 + b.d, topZ),
        P(x0 + b.w, y0 + b.d, topZ),
        P(x0 + b.w, y0 + b.d, topZ - lip),
        P(x0, y0 + b.d, topZ - lip),
      ];
      const rightLip = [
        P(x0 + b.w, y0 + b.d, topZ),
        P(x0 + b.w, y0, topZ),
        P(x0 + b.w, y0, topZ - lip),
        P(x0 + b.w, y0 + b.d, topZ - lip),
      ];
      g.fillStyle(XMAS.snowShade, 1);
      g.fillPoints(rightLip, true);
      g.fillStyle(XMAS.snow, 1);
      g.fillPoints(leftLip, true);
      g.lineStyle(Math.max(1, 1.8 * s), OL, 0.9);
      g.strokePoints(top, true);
      g.lineBetween(leftLip[3]!.x, leftLip[3]!.y, leftLip[2]!.x, leftLip[2]!.y);
      g.lineBetween(rightLip[3]!.x, rightLip[3]!.y, rightLip[2]!.x, rightLip[2]!.y);

      if (opts.lights) {
        const l0 = facePoint(b, 'left', 0.05, b.h - 0.14, s);
        const l1 = facePoint(b, 'left', b.w - 0.05, b.h - 0.14, s);
        const r0 = facePoint(b, 'right', 0.05, b.h - 0.14, s);
        const r1 = facePoint(b, 'right', b.d - 0.05, b.h - 0.14, s);
        drawStringLights(
          g,
          { x: l0.x + ox, y: l0.y + oy },
          { x: l1.x + ox, y: l1.y + oy },
          s,
          Math.max(3, b.w * 2 + 1),
          0,
          3.5,
        );
        drawStringLights(
          g,
          { x: r0.x + ox, y: r0.y + oy },
          { x: r1.x + ox, y: r1.y + oy },
          s,
          Math.max(3, b.d * 2 + 1),
          2,
          3.5,
        );
      }

      if (opts.wreath && opts.doorAt !== undefined) {
        const wc = facePoint(b, 'left', opts.doorAt + 0.5, 0.72, s);
        drawWreath(g, wc.x + ox, wc.y + oy, 6.5 * s, s);
      }
    },
  };
}

/** A smooth, stud-free snow-capped evergreen Christmas pine tree (with baubles & optional hero star). */
export function xmasTreeParts(_b: BuildingDef, hero: boolean): Part[] {
  const tiers = hero ? 4 : 3;
  const parts: Part[] = [
    {
      type: 'block',
      gx: 0.36,
      gy: 0.36,
      w: 0.28,
      d: 0.28,
      h: hero ? 0.6 : 0.5,
      color: XMAS.wood,
      bevel: 1,
    },
  ];
  const tierDefs = hero
    ? [
        { w: 0.96, h: 0.62, gz: 0.48, color: XMAS.pine },
        { w: 0.78, h: 0.6, gz: 1.05, color: XMAS.pineMid },
        { w: 0.58, h: 0.58, gz: 1.6, color: XMAS.pineMid },
        { w: 0.36, h: 0.52, gz: 2.13, color: XMAS.pineLight },
      ]
    : [
        { w: 0.88, h: 0.58, gz: 0.42, color: XMAS.pine },
        { w: 0.66, h: 0.54, gz: 0.95, color: XMAS.pineMid },
        { w: 0.42, h: 0.46, gz: 1.44, color: XMAS.pineLight },
      ];
  for (let i = 0; i < tiers; i++) {
    const t = tierDefs[i]!;
    const off = (1 - t.w) / 2;
    parts.push({
      type: 'block',
      gx: off,
      gy: off,
      gz: t.gz,
      w: t.w,
      d: t.w,
      h: t.h,
      color: t.color,
      top: XMAS.snow,
      bevel: Math.max(2, 5 - i),
    });
  }
  const topZ = tierDefs[tiers - 1]!.gz + tierDefs[tiers - 1]!.h;
  parts.push({
    type: 'custom',
    bounds: [
      { x: -34, y: -Math.ceil((topZ + 0.9) * 32) },
      { x: 34, y: 36 },
    ],
    draw: (g, ox, oy, s) => {
      // Ornaments along the visible faces of each tier.
      tierDefs.forEach((t, i) => {
        const off = (1 - t.w) / 2;
        const blk: BlockGeom = { gx: off, gy: off, gz: t.gz, w: t.w, d: t.w, h: t.h };
        const n = i === 0 ? 3 : 2;
        for (const face of ['left', 'right'] as const) {
          for (let k = 0; k < n; k++) {
            const u = ((k + 0.5) / n) * t.w;
            const p = facePoint(blk, face, u, t.h * 0.45, s);
            const col = XMAS.lights[(i + k + (face === 'right' ? 1 : 0)) % XMAS.lights.length]!;
            g.fillStyle(col, 1);
            g.lineStyle(Math.max(1, 1.2 * s), OL, 0.9);
            g.fillCircle(p.x + ox, p.y + oy, (hero ? 3.8 : 3.0) * s);
            g.strokeCircle(p.x + ox, p.y + oy, (hero ? 3.8 : 3.0) * s);
          }
        }
      });
      // Wrapped tiny gift boxes tucked neatly under the hero tree branches.
      if (hero) {
        for (const [dx, dy, col, rib] of [
          [-16, 4, XMAS.hollyRed, XMAS.gold],
          [16, 6, PALETTE.policeBlue, XMAS.snow],
        ] as const) {
          const p = project(0.5, 0.5, 0, s);
          const x = p.x + ox + dx * s;
          const y = p.y + oy + dy * s;
          g.fillStyle(col, 1);
          g.lineStyle(1.6 * s, OL, 1);
          g.fillRoundedRect(x - 7 * s, y - 9 * s, 14 * s, 12 * s, 2 * s);
          g.strokeRoundedRect(x - 7 * s, y - 9 * s, 14 * s, 12 * s, 2 * s);
          g.fillStyle(rib, 1);
          g.fillRect(x - 1.5 * s, y - 9 * s, 3 * s, 12 * s);
          g.fillRect(x - 7 * s, y - 4.5 * s, 14 * s, 2.5 * s);
        }
      }
      // Golden star topper!
      const peak = project(0.5, 0.5, topZ + (hero ? 0.34 : 0.2), s);
      if (hero) {
        g.fillStyle(XMAS.goldWarm, 0.45);
        g.fillCircle(peak.x + ox, peak.y + oy, 16 * s);
      }
      drawStar(g, peak.x + ox, peak.y + oy, (hero ? 12 : 7.5) * s, XMAS.gold, 1.8 * s);
    },
  });
  return parts;
}

/** Smooth, stud-free village church with stained-glass windows, wreath, pitched snow roof, bell tower, and golden cross. */
export function churchParts(b: BuildingDef): Part[] {
  const accent = XMAS.roofCrimson;
  const wallH = 2.25;
  const baseH = 0.2;
  const body: BlockGeom = { gx: 0, gy: 0, gz: baseH, w: b.w, d: b.d, h: wallH };
  const topWallZ = baseH + wallH;
  const roofPeakZ = topWallZ + 1.0;
  const towerX = b.w / 2 - 0.55;
  const towerY = b.d / 2 - 0.55;
  const towerW = 1.1;
  const towerBaseZ = topWallZ + 0.45;
  const towerTopZ = towerBaseZ + 1.18;
  const spirePeakZ = towerTopZ + 1.25;

  return [
    // Stone steps platform.
    {
      type: 'block',
      gx: -0.15,
      gy: -0.15,
      w: b.w + 0.3,
      d: b.d + 0.3,
      h: baseH,
      color: XMAS.winterSidewalk,
      top: XMAS.snow,
      bevel: 2,
    },
    // Main white sanctuary body.
    { type: 'block', ...body, color: PALETTE.buildingWhite, bevel: 3 },
    // Custom details: arched stained-glass windows, wooden double front doors, wreath, pitched snowy roof, bell tower & golden cross.
    {
      type: 'custom',
      bounds: [
        project(0, 0, spirePeakZ + 1.2, 1),
        project(b.w, 0, spirePeakZ + 1.2, 1),
        project(0, b.d, 0, 1),
        project(b.w, b.d, 0, 1),
        project(b.w, 0, 0, 1),
        project(b.w / 2, b.d / 2, spirePeakZ + 1.3, 1),
        {
          x: project(b.w / 2, b.d / 2, spirePeakZ, 1).x - 36,
          y: project(b.w / 2, b.d / 2, spirePeakZ, 1).y - 46,
        },
        {
          x: project(b.w / 2, b.d / 2, spirePeakZ, 1).x + 36,
          y: project(b.w / 2, b.d / 2, spirePeakZ, 1).y + 10,
        },
      ],
      draw: (g, ox, oy, s) => {
        const P = (x: number, y: number, z: number) => {
          const p = project(x, y, z, s);
          return { x: p.x + ox, y: p.y + oy };
        };
        const stain = (
          face: 'left' | 'right',
          u0: number,
          u1: number,
          z0: number,
          z1: number,
          c1: number,
          c2: number,
        ) => {
          const mid = (u0 + u1) / 2;
          const archZ = z1 - 0.12;
          const fp = (u: number, z: number) => {
            const pt = facePoint(body, face, u, z, s);
            return { x: pt.x + ox, y: pt.y + oy };
          };
          const lower = [fp(u0, z0), fp(u1, z0), fp(u1, archZ), fp(mid, z1 + 0.12), fp(u0, archZ)];
          g.fillStyle(c1, 1);
          g.fillPoints(lower, true);
          // Second inner stained-glass pane.
          const upper = [
            fp(u0 + 0.08, z0 + 0.1),
            fp(mid, z0 + 0.1),
            fp(mid, archZ + 0.02),
            fp(u0 + 0.08, archZ - 0.04),
          ];
          g.fillStyle(c2, 1);
          g.fillPoints(upper, true);
          // Soft warm glow sheen.
          g.fillStyle(0xffffff, 0.35);
          g.fillCircle(fp(mid, (z0 + z1) * 0.55).x, fp(mid, (z0 + z1) * 0.55).y, 4 * s);
          g.lineStyle(Math.max(1, 2 * s), OL, 1);
          g.strokePoints(lower, true);
          g.lineBetween(fp(mid, z0).x, fp(mid, z0).y, fp(mid, z1 + 0.12).x, fp(mid, z1 + 0.12).y);
        };

        // Stained-glass windows along the front (+gy, left) face flanking the double doors.
        stain('left', 0.45, 1.05, 0.55, 1.75, XMAS.warmWindow, 0x5cc3ff);
        stain('left', 2.95, 3.55, 0.55, 1.75, XMAS.warmWindow, XMAS.hollyRed);
        // Stained-glass windows along the right (+gx) face.
        stain('right', 0.55, 1.15, 0.55, 1.75, XMAS.warmWindow, 0x3ad16d);
        stain('right', 1.85, 2.45, 0.55, 1.75, XMAS.warmWindow, 0x9b72f2);

        // Warm wooden double front doors (centered at u = 1.5..2.5 on left/+gy face).
        const df = (u: number, z: number) => {
          const pt = facePoint(body, 'left', u, z, s);
          return { x: pt.x + ox, y: pt.y + oy };
        };
        const doorPts = [df(1.48, 0), df(2.52, 0), df(2.52, 1.25), df(2.0, 1.55), df(1.48, 1.25)];
        g.fillStyle(XMAS.wood, 1);
        g.fillPoints(doorPts, true);
        g.lineStyle(Math.max(1, 2.2 * s), OL, 1);
        g.strokePoints(doorPts, true);
        g.lineBetween(df(2.0, 0).x, df(2.0, 0).y, df(2.0, 1.52).x, df(2.0, 1.52).y);
        // Tiny golden door handles.
        g.fillStyle(XMAS.gold, 1);
        g.fillCircle(df(1.88, 0.55).x, df(1.88, 0.55).y, 2.2 * s);
        g.fillCircle(df(2.12, 0.55).x, df(2.12, 0.55).y, 2.2 * s);

        // Big Christmas wreath over the front doors!
        const wreathPt = df(2.0, 1.92);
        drawWreath(g, wreathPt.x, wreathPt.y, 11 * s, s);

        // Pitched snowy gable roof running along gx.
        const rNL = P(-0.12, 0, topWallZ);
        const rSL = P(-0.12, b.d + 0.12, topWallZ);
        const rSR = P(b.w + 0.12, b.d + 0.12, topWallZ);
        const rNR = P(b.w + 0.12, -0.12, topWallZ);
        const peakW = P(-0.12, b.d / 2, roofPeakZ);
        const peakE = P(b.w + 0.12, b.d / 2, roofPeakZ);

        // Back roof edge peeking neatly along crimson trim.
        g.fillStyle(darken(accent, 0.12), 1);
        g.fillPoints([rNL, rNR, peakE, peakW], true);
        g.fillStyle(lighten(XMAS.snow, 0.1), 1);
        g.fillPoints([rNL, rNR, peakE, peakW], true);
        g.lineStyle(2 * s, OL, 1);
        g.strokePoints([rNL, rNR, peakE, peakW], true);

        // Front roof slope (facing +gy): crisp crimson trim + thick snow blanket!
        const frontTrim = [
          P(-0.12, b.d + 0.12, topWallZ - 0.14),
          P(b.w + 0.12, b.d + 0.12, topWallZ - 0.14),
          rSR,
          rSL,
        ];
        g.fillStyle(accent, 1);
        g.fillPoints(frontTrim, true);
        g.lineStyle(1.8 * s, OL, 1);
        g.strokePoints(frontTrim, true);

        const frontSlope = [rSL, rSR, peakE, peakW];
        g.fillStyle(XMAS.snow, 1);
        g.fillPoints(frontSlope, true);
        g.lineStyle(2.2 * s, OL, 1);
        g.strokePoints(frontSlope, true);

        // East gable wall triangle (+gx face) in warm shaded stone + rose window!
        const gable = [
          P(b.w, b.d, topWallZ),
          P(b.w, 0, topWallZ),
          P(b.w, b.d / 2, roofPeakZ - 0.08),
        ];
        g.fillStyle(darken(PALETTE.buildingWhite, 0.14), 1);
        g.fillPoints(gable, true);
        g.lineStyle(2 * s, OL, 1);
        g.strokePoints(gable, true);
        // Crimson rake trim on gable.
        g.lineStyle(4 * s, accent, 1);
        g.lineBetween(rSR.x, rSR.y, peakE.x, peakE.y);
        g.lineBetween(rNR.x, rNR.y, peakE.x, peakE.y);
        g.lineStyle(2 * s, OL, 1);
        g.lineBetween(rSR.x, rSR.y, peakE.x, peakE.y);
        g.lineBetween(rNR.x, rNR.y, peakE.x, peakE.y);
        // Cute glowing circular rose window inside the east gable.
        const rose = P(b.w, b.d / 2, topWallZ + 0.48);
        g.fillStyle(XMAS.warmWindow, 1);
        g.fillCircle(rose.x, rose.y, 10 * s);
        g.fillStyle(XMAS.hollyRed, 0.85);
        g.fillCircle(rose.x, rose.y, 5.5 * s);
        g.fillStyle(XMAS.goldWarm, 1);
        g.fillCircle(rose.x, rose.y, 2.5 * s);
        g.lineStyle(2 * s, OL, 1);
        g.strokeCircle(rose.x, rose.y, 10 * s);

        // Festive colorful string lights draped along the front eave!
        drawStringLights(
          g,
          P(0.02, b.d + 0.12, topWallZ - 0.12),
          P(b.w - 0.02, b.d + 0.12, topWallZ - 0.12),
          s,
          9,
          0,
          5,
        );

        // Centered Bell Tower (white stone belfry with golden bell!).
        const tW0 = P(towerX, towerY + towerW, towerBaseZ);
        const tS0 = P(towerX + towerW, towerY + towerW, towerBaseZ);
        const tE0 = P(towerX + towerW, towerY, towerBaseZ);
        const tW1 = P(towerX, towerY + towerW, towerTopZ);
        const tS1 = P(towerX + towerW, towerY + towerW, towerTopZ);
        const tE1 = P(towerX + towerW, towerY, towerTopZ);
        const tN1 = P(towerX, towerY, towerTopZ);

        g.fillStyle(PALETTE.buildingWhite, 1);
        g.fillPoints([tW0, tS0, tS1, tW1], true);
        g.fillStyle(darken(PALETTE.buildingWhite, 0.18), 1);
        g.fillPoints([tS0, tE0, tE1, tS1], true);
        g.lineStyle(2 * s, OL, 1);
        g.strokePoints([tW0, tS0, tS1, tW1], true);
        g.strokePoints([tS0, tE0, tE1, tS1], true);

        // Belfry arched windows + shiny golden bell!
        const belfryGeom: BlockGeom = {
          gx: towerX,
          gy: towerY,
          gz: towerBaseZ,
          w: towerW,
          d: towerW,
          h: towerTopZ - towerBaseZ,
        };
        for (const face of ['left', 'right'] as const) {
          const bp = (u: number, z: number) => {
            const pt = facePoint(belfryGeom, face, u, z, s);
            return { x: pt.x + ox, y: pt.y + oy };
          };
          const win = [
            bp(0.24, 0.45),
            bp(0.86, 0.45),
            bp(0.86, 1.15),
            bp(0.55, 1.38),
            bp(0.24, 1.15),
          ];
          g.fillStyle(0x2d334a, 1);
          g.fillPoints(win, true);
          g.lineStyle(1.8 * s, OL, 1);
          g.strokePoints(win, true);
          // Golden bell inside!
          const bellC = bp(0.55, 0.85);
          g.fillStyle(XMAS.gold, 1);
          g.fillTriangle(
            bellC.x - 5 * s,
            bellC.y + 4 * s,
            bellC.x + 5 * s,
            bellC.y + 4 * s,
            bellC.x,
            bellC.y - 6 * s,
          );
          g.fillCircle(bellC.x, bellC.y + 4.5 * s, 2.2 * s);
        }

        // Crimson cornice band with snow cap around belfry top.
        const cLeft = [
          tW1,
          tS1,
          P(towerX + towerW, towerY + towerW, towerTopZ + 0.14),
          P(towerX, towerY + towerW, towerTopZ + 0.14),
        ];
        const cRight = [
          tS1,
          tE1,
          P(towerX + towerW, towerY, towerTopZ + 0.14),
          P(towerX + towerW, towerY + towerW, towerTopZ + 0.14),
        ];
        g.fillStyle(accent, 1);
        g.fillPoints(cLeft, true);
        g.fillStyle(darken(accent, 0.18), 1);
        g.fillPoints(cRight, true);
        g.lineStyle(1.8 * s, OL, 1);
        g.strokePoints([tW1, tS1, tE1], true);

        // Tall tapered spire pyramid (crimson roof with crisp snow-capped tip!).
        const spTop = P(towerX + towerW / 2, towerY + towerW / 2, spirePeakZ);
        const sW = P(towerX - 0.08, towerY + towerW + 0.08, towerTopZ + 0.14);
        const sS = P(towerX + towerW + 0.08, towerY + towerW + 0.08, towerTopZ + 0.14);
        const sE = P(towerX + towerW + 0.08, towerY - 0.08, towerTopZ + 0.14);
        const sN = P(towerX - 0.08, towerY - 0.08, towerTopZ + 0.14);
        void tN1;
        void sN;
        g.fillStyle(accent, 1);
        g.fillPoints([sW, sS, spTop], true);
        g.fillStyle(darken(accent, 0.2), 1);
        g.fillPoints([sS, sE, spTop], true);
        // Snowy spire cap near the top 40%!
        const midL = { x: sW.x + (spTop.x - sW.x) * 0.52, y: sW.y + (spTop.y - sW.y) * 0.52 };
        const midS = { x: sS.x + (spTop.x - sS.x) * 0.52, y: sS.y + (spTop.y - sS.y) * 0.52 };
        const midE = { x: sE.x + (spTop.x - sE.x) * 0.52, y: sE.y + (spTop.y - sE.y) * 0.52 };
        g.fillStyle(XMAS.snow, 1);
        g.fillPoints([midL, midS, spTop], true);
        g.fillStyle(XMAS.snowShade, 1);
        g.fillPoints([midS, midE, spTop], true);
        g.lineStyle(2.2 * s, OL, 1);
        g.strokePoints([sW, sS, spTop], true);
        g.strokePoints([sS, sE, spTop], true);

        // Radiant golden cross at the steeple peak!
        g.fillStyle(XMAS.goldWarm, 0.35);
        g.fillCircle(spTop.x, spTop.y - 20 * s, 16 * s);
        const cw = 5.5 * s;
        g.lineStyle(cw + 3.5 * s, OL, 1);
        g.lineBetween(spTop.x, spTop.y, spTop.x, spTop.y - 34 * s);
        g.lineBetween(spTop.x - 11 * s, spTop.y - 23 * s, spTop.x + 11 * s, spTop.y - 23 * s);
        g.lineStyle(cw, XMAS.gold, 1);
        g.lineBetween(spTop.x, spTop.y + 1 * s, spTop.x, spTop.y - 33 * s);
        g.lineBetween(spTop.x - 10 * s, spTop.y - 23 * s, spTop.x + 10 * s, spTop.y - 23 * s);
      },
    },
  ];
}
