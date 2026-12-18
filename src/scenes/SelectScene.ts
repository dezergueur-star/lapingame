import Phaser from 'phaser';
import { HEROES } from '../heroes';
import { GAME_WIDTH } from '../config';
import { sfx } from '../sfx';

// Écran de sélection : choisir un des 4 héros avec Gauche/Droite, valider avec Entrée.
export class SelectScene extends Phaser.Scene {
  private index = 0;
  private cursor!: Phaser.GameObjects.Rectangle;
  private nameText!: Phaser.GameObjects.Text;
  private infoText!: Phaser.GameObjects.Text;
  private statText!: Phaser.GameObjects.Text;
  private sprites: Phaser.GameObjects.Image[] = [];

  constructor() { super('Select'); }

  create() {
    this.sprites = [];
    this.add.text(GAME_WIDTH / 2, 28, 'CHOISIS TON HÉROS', { fontFamily: 'monospace', fontSize: '18px', color: '#ffd23f' }).setOrigin(0.5);

    const spacing = 100;
    const startX = GAME_WIDTH / 2 - spacing * 1.5;
    this.cursor = this.add.rectangle(0, 100, 60, 70).setStrokeStyle(2, 0xffd23f);
    HEROES.forEach((h, i) => {
      const img = this.add.image(startX + i * spacing, 100, 'hero-' + h.id).setScale(2.5);
      img.setInteractive(new Phaser.Geom.Rectangle(-6, -6, 28, 34), Phaser.Geom.Rectangle.Contains);
      img.on('pointerdown', () => {
        if (this.index === i) this.confirm(); else { this.index = i; sfx.select(); this.refresh(); }
      });
      this.sprites.push(img);
    });

    this.nameText = this.add.text(GAME_WIDTH / 2, 160, '', { fontFamily: 'monospace', fontSize: '16px', color: '#ffffff' }).setOrigin(0.5);
    this.infoText = this.add.text(GAME_WIDTH / 2, 185, '', { fontFamily: 'monospace', fontSize: '11px', color: '#cfe8c0' }).setOrigin(0.5);
    this.statText = this.add.text(GAME_WIDTH / 2, 208, '', { fontFamily: 'monospace', fontSize: '10px', color: '#9fb3a8' }).setOrigin(0.5);
    if (this.sys.game.device.input.touch) {
      const play = this.add.text(GAME_WIDTH / 2, 244, '  JOUER ▶  ', { fontFamily: 'monospace', fontSize: '16px', color: '#10292b', backgroundColor: '#ffd23f', padding: { x: 10, y: 6 } })
        .setOrigin(0.5).setInteractive();
      play.on('pointerdown', () => this.confirm());
    } else {
      this.add.text(GAME_WIDTH / 2, 245, '← → choisir    ENTRÉE valider', { fontFamily: 'monospace', fontSize: '10px', color: '#7f8f86' }).setOrigin(0.5);
    }

    const kb = this.input.keyboard!;
    kb.on('keydown-LEFT', () => this.move(-1));
    kb.on('keydown-A', () => this.move(-1));
    kb.on('keydown-RIGHT', () => this.move(1));
    kb.on('keydown-D', () => this.move(1));
    kb.once('keydown-ENTER', () => this.confirm());
    this.refresh();
  }

  private move(d: number) {
    this.index = (this.index + d + HEROES.length) % HEROES.length;
    sfx.select();
    this.refresh();
  }

  private refresh() {
    const h = HEROES[this.index];
    const s = this.sprites[this.index];
    this.cursor.setPosition(s.x, s.y);
    this.sprites.forEach((sp, i) => sp.setAlpha(i === this.index ? 1 : 0.5));
    this.nameText.setText(`${h.name}, ${h.title}`);
    this.infoText.setText(h.abilityText);
    const bar = (v: number, max: number) => '■'.repeat(Math.round((v / max) * 5)).padEnd(5, '□');
    this.statText.setText(`Vitesse ${bar(h.speed, 210)}   Saut ${bar(h.jump, 600)}`);
  }

  private confirm() {
    sfx.confirm();
    this.input.keyboard?.removeAllListeners();
    this.scene.start('Level', { heroId: HEROES[this.index].id });
  }
}
