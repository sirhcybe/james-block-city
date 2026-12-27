import Phaser from 'phaser';
import { RS } from '../art/renderScale';
import { GAME_H, GAME_W } from '../config';

/** Horizontal/vertical world-unit bleed past [0..GAME_W, 0..GAME_H] (covers ultra-wide & tall screens). */
export const STAGE_BLEED = 640;

export interface StageBounds {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

/** Logical-unit padding around the centered 1280×720 stage inside an EXPAND-scaled canvas. */
export function stageOffset(scale: { width: number; height: number }): { x: number; y: number } {
  return {
    x: (scale.width / RS - GAME_W) / 2,
    y: (scale.height / RS - GAME_H) / 2,
  };
}

let insetProbe: HTMLDivElement | null = null;

/** Browser `env(safe-area-inset-*)` converted into centered-stage logical units. */
export function readSafeInsets(scale: {
  width: number;
  height: number;
  canvas?: HTMLCanvasElement;
}): StageBounds {
  if (typeof document === 'undefined' || !scale.canvas) {
    return { left: 0, right: 0, top: 0, bottom: 0 };
  }
  if (!insetProbe) {
    insetProbe = document.createElement('div');
    insetProbe.setAttribute('aria-hidden', 'true');
    Object.assign(insetProbe.style, {
      position: 'fixed',
      inset: '0',
      visibility: 'hidden',
      pointerEvents: 'none',
      padding:
        'env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px) env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px)',
    });
    document.body.appendChild(insetProbe);
  }
  const rect = scale.canvas.getBoundingClientRect();
  const cssToLogical = rect.width > 0 ? scale.width / RS / rect.width : 1;
  const cs = getComputedStyle(insetProbe);
  return {
    top: (parseFloat(cs.paddingTop) || 0) * cssToLogical,
    right: (parseFloat(cs.paddingRight) || 0) * cssToLogical,
    bottom: (parseFloat(cs.paddingBottom) || 0) * cssToLogical,
    left: (parseFloat(cs.paddingLeft) || 0) * cssToLogical,
  };
}

/** Visible viewport edges in centered-stage logical space, inset past notches/cutouts. */
export function safeViewportBounds(scale: {
  width: number;
  height: number;
  canvas?: HTMLCanvasElement;
}): StageBounds {
  const off = stageOffset(scale);
  const inset = readSafeInsets(scale);
  return {
    left: -off.x + inset.left,
    right: GAME_W + off.x - inset.right,
    top: -off.y + inset.top,
    bottom: GAME_H + off.y - inset.bottom,
  };
}

/**
 * Center the fixed 1280×720 logical stage inside the expanded viewport so gameplay coordinates
 * stay unchanged and clear of phone camera cutouts, while extended backgrounds fill edge-to-edge.
 */
export function centerStageCamera(scene: Phaser.Scene): Phaser.Cameras.Scene2D.Camera {
  const cam = scene.cameras.main;
  const apply = () => {
    const off = stageOffset(scene.scale);
    cam.setZoom(RS).setOrigin(0, 0).setScroll(-off.x, -off.y);
  };
  apply();
  const onResize = () => apply();
  scene.scale.on(Phaser.Scale.Events.RESIZE, onResize);
  scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
    scene.scale.off(Phaser.Scale.Events.RESIZE, onResize);
  });
  return cam;
}

/** Full-bleed translucent/solid backdrop rectangle covering the entire expanded viewport. */
export function addBleedRect(
  scene: Phaser.Scene,
  color: number,
  alpha = 1,
): Phaser.GameObjects.Rectangle {
  return scene.add
    .rectangle(
      -STAGE_BLEED,
      -STAGE_BLEED,
      GAME_W + STAGE_BLEED * 2,
      GAME_H + STAGE_BLEED * 2,
      color,
      alpha,
    )
    .setOrigin(0, 0);
}
