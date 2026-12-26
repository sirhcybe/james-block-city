import Phaser from 'phaser';
import { RS } from '../art/renderScale';
import { GAME_H, GAME_W } from '../config';

/** Horizontal/vertical world-unit bleed past [0..GAME_W, 0..GAME_H] (covers ultra-wide & tall screens). */
export const STAGE_BLEED = 640;

/** Logical-unit padding around the centered 1280×720 stage inside an EXPAND-scaled canvas. */
export function stageOffset(scale: { width: number; height: number }): { x: number; y: number } {
  return {
    x: (scale.width / RS - GAME_W) / 2,
    y: (scale.height / RS - GAME_H) / 2,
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
