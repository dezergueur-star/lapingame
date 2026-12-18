import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';

export class TitleScene extends Phaser.Scene {
  constructor() { super('Title'); }

  create() {
    const cx = GAME_WIDTH / 2;
    this.add.text(cx, 80, 'LAPINGAME', { fontFamily: 'monospace', fontSize: '40px', color: '#ffd23f' })
      .setOrigin(0.5).setStroke('#7a3e00', 6);
    this.add.text(cx, 125, 'Une aventure rétro', { fontFamily: 'monospace', fontSize: '12px', color: '#cfe8c0' }).setOrigin(0.5);
    const start = this.add.text(cx, 190, 'Appuie sur ENTRÉE', { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff' }).setOrigin(0.5);
    this.tweens.add({ targets: start, alpha: 0.2, duration: 600, yoyo: true, repeat: -1 });
    this.add.text(cx, GAME_HEIGHT - 16, 'Version prototype : étape 1', { fontFamily: 'monospace', fontSize: '9px', color: '#7f8f86' }).setOrigin(0.5);

    const go = () => this.scene.start('Select');
    this.input.keyboard?.once('keydown-ENTER', go);
    this.input.keyboard?.once('keydown-SPACE', go);
    this.input.once('pointerdown', go);
  }
}
