import type Phaser from 'phaser';
import { GAME_H, GAME_W, PALETTE } from '../config';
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
import { darken, lighten, mix } from './color';
import { drawBush, drawTree } from './minigameFx';
import { RS } from './renderScale';

/** Traffic Helper art (spec 013): detailed side-on street, houses, ducks, cars & hooded light. */
export const MG = {
  bg: 'mg-bg',
  duck: 'mg-duck',
  duckSad: 'mg-duck-sad',
  light: 'mg-light',
  lightRed: 'mg-light-red',
  flag: 'mg-flag',
  car: (i: number) => `mg-car-${i}`,
} as const;

export const MG_CAR_COLORS = [
  PALETTE.fireRed,
  PALETTE.harborTeal,
  PALETTE.builderYellow,
  PALETTE.getawayPurple,
];
export const ROAD = { top: 300, bottom: 470, laneY: 410 } as const;

const OL = PALETTE.outline;

function drawDuck(ctx: Ctx, sad: boolean): void {
  const yellow = 0xffd23f;
  // Ground contact shadow.
  ellipsePath(ctx, 41, 75, 26, 5);
  paint(ctx, 0x000000, null, 0, 0.16);
  // Webbed orange feet behind the body.
  for (const fx of [31, 45]) {
    roundRectPath(ctx, fx, 66, 10, 9, 3);
    paint(ctx, PALETTE.coneOrange, OL, 3);
  }
  // Cute upturned tail.
  polyPath(ctx, [
    [16, 48],
    [6, 33],
    [26, 38],
  ]);
  paint(ctx, yellow, OL, 3);
  // Beak.
  polyPath(ctx, [
    [62, 22],
    [79, 28],
    [62, 34],
  ]);
  paint(ctx, PALETTE.coneOrange, null);
  clipped(ctx, () => {
    ctx.fillStyle = css(darken(PALETTE.coneOrange, 0.18));
    ctx.fillRect(62, 28.5, 20, 8);
  });
  polyPath(ctx, [
    [62, 22],
    [79, 28],
    [62, 34],
  ]);
  paint(ctx, null, OL, 3);
  // Round plump body with upper-left highlight and shaded belly.
  ellipsePath(ctx, 40, 52, 28, 19);
  paint(ctx, yellow, null);
  clipped(ctx, () => {
    ctx.fillStyle = css(darken(yellow, 0.12));
    ctx.fillRect(10, 57, 62, 20);
    ellipsePath(ctx, 33, 41, 14, 7);
    paint(ctx, lighten(yellow, 0.35), null);
  });
  ellipsePath(ctx, 40, 52, 28, 19);
  paint(ctx, null, OL, 3.2);
  // Tuft feathers on top of the head.
  polyPath(ctx, [
    [45, 13],
    [49, 4],
    [54, 12],
  ]);
  paint(ctx, yellow, OL, 2.8);
  // Head.
  circlePath(ctx, 52, 26, 16);
  paint(ctx, yellow, null);
  clipped(ctx, () => {
    ctx.fillStyle = css(darken(yellow, 0.1));
    circlePath(ctx, 62, 34, 14);
    ctx.fill();
    ellipsePath(ctx, 46, 18, 8, 5);
    paint(ctx, lighten(yellow, 0.36), null);
  });
  circlePath(ctx, 52, 26, 16);
  paint(ctx, null, OL, 3.2);
  // Layered wing with curved shade.
  ctx.beginPath();
  ctx.moveTo(22, 46);
  ctx.quadraticCurveTo(36, 62, 50, 46);
  ctx.quadraticCurveTo(38, 50, 22, 46);
  ctx.closePath();
  paint(ctx, darken(yellow, 0.14), OL, 2.6);
  // Rosy cheek blush.
  ellipsePath(ctx, 57, 31, 4.2, 2.6);
  paint(ctx, 0xff8fa3, null, 0, 0.7);
  // Eye + bright glint.
  circlePath(ctx, 57, 22, 3.5);
  paint(ctx, OL, null);
  circlePath(ctx, 55.8, 20.8, 1.3);
  paint(ctx, 0xffffff, null);
  if (sad) {
    // Worried brow + little blue sweat drop.
    ctx.strokeStyle = css(OL);
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(50, 14);
    ctx.lineTo(61, 17);
    ctx.stroke();
    polyPath(ctx, [
      [41, 12],
      [44, 19],
      [38, 19],
    ]);
    paint(ctx, 0x7ec8f2, OL, 1.8);
  }
}

function drawCar(ctx: Ctx, color: number): void {
  // Ground shadow.
  ellipsePath(ctx, 70, 93, 64, 6);
  paint(ctx, 0x000000, null, 0, 0.18);
  // Cabin behind the lower body so outlines join cleanly.
  roundRectPath(ctx, 29, 12, 72, 40, 13);
  paint(ctx, lighten(color, 0.12), null);
  clipped(ctx, () => {
    ctx.fillStyle = css(lighten(color, 0.36));
    ctx.fillRect(29, 12, 72, 9);
  });
  roundRectPath(ctx, 29, 12, 72, 40, 13);
  paint(ctx, null, OL, 4);
  // Windows + reflections + tiny side mirror.
  for (const [wx, ww] of [
    [37, 25],
    [68, 25],
  ] as const) {
    roundRectPath(ctx, wx, 19, ww, 19, 5);
    paint(ctx, PALETTE.windowBlue, null);
    clipped(ctx, () => {
      ctx.fillStyle = css(0xffffff, 0.78);
      ctx.beginPath();
      ctx.moveTo(wx + 5, 38);
      ctx.lineTo(wx + 13, 19);
      ctx.lineTo(wx + 18, 19);
      ctx.lineTo(wx + 10, 38);
      ctx.closePath();
      ctx.fill();
    });
    roundRectPath(ctx, wx, 19, ww, 19, 5);
    paint(ctx, null, OL, 2.8);
  }
  roundRectPath(ctx, 92, 34, 8, 9, 3);
  paint(ctx, 0x3a3d4a, OL, 2.2);
  // Lower body with lit top shoulder, bright trim stripe, and shaded sill.
  roundRectPath(ctx, 6, 40, 128, 40, 14);
  paint(ctx, color, null);
  clipped(ctx, () => {
    ctx.fillStyle = css(lighten(color, 0.28));
    ctx.fillRect(6, 40, 128, 8);
    ctx.fillStyle = css(0xffffff, 0.45);
    ctx.fillRect(6, 59, 128, 4);
    ctx.fillStyle = css(darken(color, 0.16));
    ctx.fillRect(6, 65, 128, 16);
  });
  roundRectPath(ctx, 6, 40, 128, 40, 14);
  paint(ctx, null, OL, 4);
  // Door seam + chrome handle.
  ctx.strokeStyle = css(OL);
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(65.5, 43);
  ctx.lineTo(65.5, 76);
  ctx.stroke();
  roundRectPath(ctx, 71, 50, 11, 4.5, 2);
  paint(ctx, 0xe8edf5, OL, 1.8);
  // Bumpers (front and rear).
  roundRectPath(ctx, 1, 65, 13, 10, 4);
  paint(ctx, 0xc9ced8, OL, 2.6);
  roundRectPath(ctx, 126, 65, 13, 10, 4);
  paint(ctx, 0xc9ced8, OL, 2.6);
  // Headlight (driving right) & tail light.
  circlePath(ctx, 126, 54, 6.5);
  paint(ctx, 0xfff1a8, OL, 2.8);
  circlePath(ctx, 124.5, 52.5, 2.2);
  paint(ctx, 0xffffff, null);
  roundRectPath(ctx, 7, 50, 7, 11, 2.5);
  paint(ctx, PALETTE.fireRed, OL, 2.5);
  // Wheel arches + wheels with spoke detail.
  for (const wx of [34, 106]) {
    ctx.fillStyle = css(0x2b2d42, 0.35);
    ctx.beginPath();
    ctx.arc(wx, 81, 18, Math.PI, 0);
    ctx.closePath();
    ctx.fill();
    circlePath(ctx, wx, 81, 15.5);
    paint(ctx, 0x3a3d4a, OL, 3.6);
    circlePath(ctx, wx, 81, 7.2);
    paint(ctx, 0xd9dce3, OL, 2.4);
    ctx.strokeStyle = css(OL, 0.55);
    ctx.lineWidth = 2;
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(wx + Math.cos(a) * 2.5, 81 + Math.sin(a) * 2.5);
      ctx.lineTo(wx + Math.cos(a) * 6, 81 + Math.sin(a) * 6);
      ctx.stroke();
    }
    circlePath(ctx, wx, 81, 2.2);
    paint(ctx, OL, null);
  }
}

function drawTrafficLight(ctx: Ctx, red: boolean): void {
  // Grounded concrete pedestal base resting cleanly on the far sidewalk/curb (never floating on asphalt).
  roundRectPath(ctx, 40, 214, 50, 14, 5);
  paint(ctx, 0xc9ced8, OL, 3.8);
  roundRectPath(ctx, 56, 178, 18, 40, 3);
  paint(ctx, 0x585d6e, null);
  clipped(ctx, () => {
    ctx.fillStyle = css(0x3a3d4a);
    ctx.fillRect(66, 178, 10, 40);
  });
  roundRectPath(ctx, 56, 178, 18, 40, 3);
  paint(ctx, null, OL, 3.8);
  // Signal housing with bevel highlight and shade.
  roundRectPath(ctx, 16, 10, 98, 176, 24);
  paint(ctx, 0x3a3d4a, null);
  clipped(ctx, () => {
    ctx.fillStyle = css(0x52576b);
    ctx.fillRect(16, 10, 32, 176);
    ctx.fillStyle = css(0x2a2d3a);
    ctx.fillRect(92, 10, 24, 176);
  });
  roundRectPath(ctx, 16, 10, 98, 176, 24);
  paint(ctx, null, OL, 4.5);

  const lamp = (y: number, c: number, on: boolean) => {
    // Visor hood above each lens.
    ctx.beginPath();
    ctx.arc(65, y - 4, 33, Math.PI * 1.06, Math.PI * 1.94);
    ctx.closePath();
    paint(ctx, 0x2a2d3a, OL, 3);
    if (on) {
      circlePath(ctx, 65, y, 39);
      paint(ctx, c, null, 0, 0.34);
    }
    circlePath(ctx, 65, y, 29);
    paint(ctx, on ? lighten(c, 0.22) : darken(c, 0.65), OL, 4);
    // Glossy lens highlight arc.
    ctx.strokeStyle = css(0xffffff, on ? 0.85 : 0.22);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(65, y, 20, Math.PI * 1.15, Math.PI * 1.48);
    ctx.stroke();
  };
  lamp(56, PALETTE.fireRed, red);
  lamp(140, PALETTE.grass, !red);
}

function drawHouse(ctx: Ctx, x: number, h: number, roofColor: number): void {
  const baseY = 260;
  const w = 136;
  const topY = baseY - h;
  // Little chimney behind the roof.
  roundRectPath(ctx, x + w - 34, topY - 38, 18, 28, 3);
  paint(ctx, 0xc86452, OL, 3);
  // White house walls with shaded right edge.
  roundRectPath(ctx, x, topY, w, h, 4);
  paint(ctx, PALETTE.buildingWhite, null);
  clipped(ctx, () => {
    ctx.fillStyle = css(darken(PALETTE.buildingWhite, 0.1));
    ctx.fillRect(x + w - 22, topY, 24, h);
    ctx.fillStyle = css(darken(PALETTE.buildingWhite, 0.12));
    ctx.fillRect(x, topY, w, 9);
  });
  roundRectPath(ctx, x, topY, w, h, 4);
  paint(ctx, null, OL, 3.5);
  // Overhanging pitched roof band with highlight lip.
  polyPath(ctx, [
    [x - 12, topY + 2],
    [x + w / 2, topY - 26],
    [x + w + 12, topY + 2],
  ]);
  paint(ctx, roofColor, null);
  clipped(ctx, () => {
    ctx.fillStyle = css(lighten(roofColor, 0.22));
    ctx.fillRect(x - 14, topY - 26, w / 2 + 14, 30);
  });
  polyPath(ctx, [
    [x - 12, topY + 2],
    [x + w / 2, topY - 26],
    [x + w + 12, topY + 2],
  ]);
  paint(ctx, null, OL, 3.5);
  // Windows with mullions, reflections & sills.
  for (const wx of [18, 82]) {
    roundRectPath(ctx, x + wx, topY + 28, 36, 30, 4);
    paint(ctx, PALETTE.windowBlue, null);
    clipped(ctx, () => {
      ctx.fillStyle = css(0xffffff, 0.72);
      ctx.beginPath();
      ctx.moveTo(x + wx + 6, topY + 58);
      ctx.lineTo(x + wx + 16, topY + 28);
      ctx.lineTo(x + wx + 22, topY + 28);
      ctx.lineTo(x + wx + 12, topY + 58);
      ctx.closePath();
      ctx.fill();
    });
    ctx.strokeStyle = css(0xffffff);
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(x + wx + 18, topY + 28);
    ctx.lineTo(x + wx + 18, topY + 58);
    ctx.stroke();
    roundRectPath(ctx, x + wx, topY + 28, 36, 30, 4);
    paint(ctx, null, OL, 3);
    roundRectPath(ctx, x + wx - 4, topY + 56, 44, 6, 2);
    paint(ctx, 0xd9dce3, OL, 2.2);
  }
  // Door with small porch awning, brass knob & step.
  roundRectPath(ctx, x + 53, baseY - 52, 30, 9, 3);
  paint(ctx, darken(roofColor, 0.1), OL, 2.4);
  roundRectPath(ctx, x + 56, baseY - 43, 24, 43, 5);
  paint(ctx, darken(roofColor, 0.18), OL, 3);
  circlePath(ctx, x + 74, baseY - 21, 2.6);
  paint(ctx, PALETTE.coinGold, null);
  roundRectPath(ctx, x + 50, baseY - 4, 36, 5, 2);
  paint(ctx, 0xc9ced8, OL, 2);
}

function drawLampPost(ctx: Ctx, x: number, baseY: number): void {
  roundRectPath(ctx, x - 3, baseY - 86, 6, 86, 2);
  paint(ctx, 0x4a4e5c, OL, 2.5);
  circlePath(ctx, x, baseY - 90, 9);
  paint(ctx, 0xfff5b0, OL, 2.5);
  circlePath(ctx, x, baseY - 90, 14);
  paint(ctx, 0xfff5b0, null, 0, 0.25);
}

export function bakeMinigameArt(scene: Phaser.Scene): void {
  if (!scene.textures.exists(MG.bg)) {
    bakeCanvas(scene, MG.bg, GAME_W * RS, GAME_H * RS, (ctx) => {
      ctx.scale(RS, RS);
      // Multi-band sky.
      for (let i = 0; i < 4; i++) {
        ctx.fillStyle = css(mix(0x8fd3ff, 0xcceeff, i / 3));
        ctx.fillRect(0, i * 54, GAME_W, 56);
      }
      // Sun tucked cleanly into open blue sky between the houses and the traffic light.
      circlePath(ctx, 660, 120, 42);
      paint(ctx, 0xfff5b0, null, 0, 0.45);
      circlePath(ctx, 660, 120, 28);
      paint(ctx, 0xffe066, null);
      // Distant soft hill behind the street.
      ellipsePath(ctx, 640, 232, 760, 74);
      paint(ctx, 0x9ce280, null);
      // Far & near lawn grass.
      ctx.fillStyle = css(PALETTE.grass);
      ctx.fillRect(0, 204, GAME_W, 60);
      ctx.fillRect(0, ROAD.bottom + 60, GAME_W, GAME_H - ROAD.bottom - 60);
      // White picket fence strip behind the sidewalks.
      for (let fx = 12; fx < GAME_W; fx += 24) {
        roundRectPath(ctx, fx, 232, 10, 30, 3);
        paint(ctx, 0xffffff, OL, 2);
      }
      ctx.fillStyle = css(0xffffff);
      ctx.fillRect(0, 240, GAME_W, 5);
      ctx.fillRect(0, 252, GAME_W, 5);
      // Charming trees & bushes framing the street and crosswalk gap.
      drawTree(ctx, 40, 260, 0.72, 0x52b74a, 3);
      drawTree(ctx, 456, 260, 0.66, 0x62c459, 3);
      drawTree(ctx, 780, 260, 0.7, 0xff9ec2, 3);
      drawTree(ctx, 1234, 260, 0.72, 0x52b74a, 3);
      // Houses spaced cleanly so none collide with the traffic light pedestal!
      drawHouse(ctx, 82, 118, PALETTE.fireRed);
      drawHouse(ctx, 274, 102, PALETTE.policeBlue);
      drawHouse(ctx, 824, 112, PALETTE.harborTeal);
      // Little street lamps on far sidewalk.
      drawLampPost(ctx, 514, 272);
      drawLampPost(ctx, 740, 272);
      // Sidewalks with paving seams and bevelled kerb edges.
      ctx.fillStyle = css(PALETTE.sidewalk);
      ctx.fillRect(0, 260, GAME_W, ROAD.top - 260);
      ctx.fillRect(0, ROAD.bottom, GAME_W, 60);
      ctx.fillStyle = css(0xc6cbd6);
      ctx.fillRect(0, ROAD.top - 8, GAME_W, 8);
      ctx.fillRect(0, ROAD.bottom, GAME_W, 8);
      ctx.strokeStyle = css(0xb8bec9);
      ctx.lineWidth = 2.5;
      for (let sx = 64; sx < GAME_W; sx += 96) {
        ctx.beginPath();
        ctx.moveTo(sx, 260);
        ctx.lineTo(sx - 12, ROAD.top);
        ctx.moveTo(sx, ROAD.bottom);
        ctx.lineTo(sx - 12, ROAD.bottom + 60);
        ctx.stroke();
      }
      // Asphalt road with slight lane tint variation & dashed center line.
      ctx.fillStyle = css(PALETTE.road);
      ctx.fillRect(0, ROAD.top, GAME_W, ROAD.bottom - ROAD.top);
      ctx.fillStyle = css(darken(PALETTE.road, 0.1));
      ctx.fillRect(0, ROAD.top, GAME_W, 12);
      ctx.fillStyle = css(0xffe066, 0.82);
      for (let lx = 20; lx < GAME_W; lx += 78) {
        if (lx > 480 && lx < 740) continue;
        roundRectPath(ctx, lx, (ROAD.top + ROAD.bottom) / 2 - 4, 42, 8, 4);
        ctx.fill();
      }
      // Road edge outlines.
      ctx.strokeStyle = css(OL);
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, ROAD.top);
      ctx.lineTo(GAME_W, ROAD.top);
      ctx.moveTo(0, ROAD.bottom);
      ctx.lineTo(GAME_W, ROAD.bottom);
      ctx.stroke();
      // Crosswalk zebra stripes with soft drop shadow.
      for (let y = ROAD.top + 10; y < ROAD.bottom - 10; y += 30) {
        roundRectPath(ctx, 565, y + 2, 150, 16, 4);
        paint(ctx, 0x2b2d42, null, 0, 0.18);
        roundRectPath(ctx, 565, y, 150, 16, 4);
        paint(ctx, 0xffffff, null);
      }
      // Stop line.
      roundRectPath(ctx, 528, ROAD.top + 88, 12, ROAD.bottom - ROAD.top - 96, 4);
      paint(ctx, 0xffffff, null);
      // Foreground bushes & tiny flowers along the near lawn.
      drawBush(ctx, 180, 620, 118, 54, 0x52b74a, 3.5);
      drawBush(ctx, 1080, 626, 130, 58, 0x5ec252, 3.5);
      drawBush(ctx, 410, 652, 92, 42, 0x4ca946, 3);
      drawBush(ctx, 850, 660, 102, 46, 0x52b74a, 3);
      for (const [fx, fy, fc] of [
        [285, 594, 0xffd23f],
        [312, 608, 0xff8fa3],
        [930, 598, 0xffffff],
        [960, 616, 0xffd23f],
        [700, 626, 0xff8fa3],
      ] as const) {
        circlePath(ctx, fx, fy, 7);
        paint(ctx, fc, OL, 2);
        circlePath(ctx, fx, fy, 2.5);
        paint(ctx, 0xffe066, null);
      }
    });
  }
  if (!scene.textures.exists(MG.duck)) {
    bakeCanvas(scene, MG.duck, 82 * RS, 80 * RS, (ctx) => {
      ctx.scale(RS, RS);
      drawDuck(ctx, false);
    });
  }
  if (!scene.textures.exists(MG.duckSad)) {
    bakeCanvas(scene, MG.duckSad, 82 * RS, 80 * RS, (ctx) => {
      ctx.scale(RS, RS);
      drawDuck(ctx, true);
    });
  }
  MG_CAR_COLORS.forEach((c, i) => {
    const key = MG.car(i);
    if (!scene.textures.exists(key)) {
      bakeCanvas(scene, key, 140 * RS, 100 * RS, (ctx) => {
        ctx.scale(RS, RS);
        drawCar(ctx, c);
      });
    }
  });
  if (!scene.textures.exists(MG.light)) {
    bakeCanvas(scene, MG.light, 130 * RS, 236 * RS, (ctx) => {
      ctx.scale(RS, RS);
      drawTrafficLight(ctx, false);
    });
  }
  if (!scene.textures.exists(MG.lightRed)) {
    bakeCanvas(scene, MG.lightRed, 130 * RS, 236 * RS, (ctx) => {
      ctx.scale(RS, RS);
      drawTrafficLight(ctx, true);
    });
  }
  if (!scene.textures.exists(MG.flag)) {
    bakeCanvas(scene, MG.flag, 40 * RS, 60 * RS, (ctx) => {
      ctx.scale(RS, RS);
      polyPath(ctx, [
        [6, 6],
        [37, 17],
        [6, 28],
      ]);
      paint(ctx, PALETTE.grass, OL, 3);
      ctx.strokeStyle = css(OL);
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(6, 5);
      ctx.lineTo(6, 56);
      ctx.stroke();
    });
  }
}
