import type Phaser from 'phaser';
import { iconKey } from '../art/menu';
import { burstStars } from '../art/minigameFx';
import { RS } from '../art/renderScale';

export { burstStars };

/** Float little happy hearts up when the kitten is saved! */
export function burstHearts(scene: Phaser.Scene, x: number, y: number, count = 4): void {
  for (let i = 0; i < count; i++) {
    const h = scene.add
      .image(x + (i - (count - 1) / 2) * 26, y, iconKey('heart'))
      .setScale(0)
      .setDepth(17);
    scene.tweens.add({
      targets: h,
      y: y - 54 - Math.random() * 28,
      x: h.x + (Math.random() - 0.5) * 34,
      scale: 0.24 / RS,
      alpha: 0,
      delay: i * 90,
      duration: 640,
      ease: 'Quad.easeOut',
      onComplete: () => h.destroy(),
    });
  }
}
