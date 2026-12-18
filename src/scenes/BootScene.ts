import Phaser from 'phaser';
import { HEROES, Hero } from '../heroes';

// Génère des textures provisoires (formes simples) en attendant le pixel art de l'étape 3.
export class BootScene extends Phaser.Scene {
  constructor() { super('Boot'); }

  preload() {
    this.load.image('tiles-marais', 'assets/tiles/marais.png');
    this.load.tilemapTiledJSON('map-marais', 'assets/maps/marais.tmj');
  }

  create() {
    HEROES.forEach((h) => this.makeHero(h));

    const g = this.add.graphics();
    // Bloc de sol du marais
    g.fillStyle(0x3e5c2e).fillRect(0, 0, 16, 16);
    g.fillStyle(0x6c9a3c).fillRect(0, 0, 16, 4);
    g.fillStyle(0x2c4220).fillRect(2, 8, 3, 3).fillRect(10, 11, 3, 3);
    g.generateTexture('ground', 16, 16).clear();

    // Libellule
    g.fillStyle(0xbfefff, 0.7).fillEllipse(5, 3, 9, 4).fillEllipse(11, 3, 9, 4);
    g.fillStyle(0x2fb5a8).fillRect(2, 6, 14, 3);
    g.fillStyle(0x16786f).fillRect(12, 5, 4, 5);
    g.fillStyle(0xff4466).fillRect(14, 6, 2, 2);
    g.generateTexture('dragonfly', 16, 12).clear();

    // Totem de passage (éteint / allumé)
    for (const [key, eye] of [['checkpoint-off', 0x555555], ['checkpoint-on', 0x7ff0d8]] as const) {
      g.fillStyle(0x7a5a3c).fillRect(3, 4, 10, 28);
      g.fillStyle(0x94704a).fillRect(1, 2, 14, 3).fillTriangle(8, 0, 4, 2, 12, 2);
      g.fillStyle(eye).fillRect(5, 8, 2, 2).fillRect(9, 8, 2, 2).fillRect(6, 18, 4, 4);
      g.generateTexture(key, 16, 32).clear();
    }

    // Arrière-plan du marais : brume lointaine et silhouettes d'arbres
    const sky = [0x10292b, 0x14312f, 0x183a35, 0x1d433b, 0x224c41, 0x285647];
    sky.forEach((c, i) => g.fillStyle(c).fillRect(0, i * 45, 768, 45));
    g.fillStyle(0xd8f5e0, 0.9).fillCircle(560, 50, 14);
    g.fillStyle(0x24483e);
    for (let x = 0; x < 768; x += 32) g.fillEllipse(x + 16, 200 + ((x * 13) % 30), 70, 90);
    g.generateTexture('bg-far', 768, 270).clear();
    g.fillStyle(0x15302b);
    for (const [x, w, h] of [[10, 10, 160], [60, 14, 190], [120, 8, 140], [170, 12, 175], [225, 9, 150]]) {
      g.fillRect(x, 270 - h, w, h);
      g.fillEllipse(x + w / 2, 270 - h, 60, 40);
    }
    g.fillStyle(0x1f3f37);
    for (let x = 0; x < 256; x += 8) g.fillTriangle(x, 270, x + 4, 240 - ((x * 7) % 20), x + 8, 270);
    g.generateTexture('bg-near', 256, 270).clear();

    // Ennemi provisoire : crapaud du marais
    g.fillStyle(0x4f8a3a).fillRoundedRect(0, 2, 16, 14, 4);
    g.fillStyle(0xffffff).fillRect(3, 4, 4, 4).fillRect(9, 4, 4, 4);
    g.fillStyle(0x000000).fillRect(4, 5, 2, 2).fillRect(10, 5, 2, 2);
    g.generateTexture('enemy', 16, 16).clear();

    // Boule magique
    g.fillStyle(0xb8a6ff).fillCircle(4, 4, 4);
    g.fillStyle(0xffffff).fillCircle(3, 3, 1.5);
    g.generateTexture('spell', 8, 8).clear();

    // Bulle de pétillement
    g.fillStyle(0xfff27a).fillCircle(2, 2, 2);
    g.generateTexture('bubble', 4, 4).clear();

    // Cœur
    g.fillStyle(0xff3355).fillCircle(3, 3, 3).fillCircle(8, 3, 3).fillTriangle(0, 4, 11, 4, 5.5, 10);
    g.generateTexture('heart', 11, 11).clear();

    // Drapeau de fin
    g.fillStyle(0xdddddd).fillRect(0, 0, 2, 32);
    g.fillStyle(0xffd23f).fillTriangle(2, 1, 14, 6, 2, 11);
    g.generateTexture('flag', 14, 32).destroy();

    this.scene.start('Title');
  }

  private makeHero(h: Hero) {
    const g = this.add.graphics();
    switch (h.ability) {
      case 'grab': // catcheur : large, moustache
        g.fillStyle(h.color).fillRect(0, 4, 16, 18);
        g.fillStyle(0xf1c27d).fillRect(3, 0, 10, 9);
        g.fillStyle(h.accent).fillRect(3, 6, 10, 2);
        g.fillStyle(0x000000).fillRect(5, 2, 2, 2).fillRect(9, 2, 2, 2);
        g.fillStyle(0x1e3a8a).fillRect(1, 16, 14, 6);
        break;
      case 'highJump': // lapin : grandes oreilles
        g.fillStyle(h.color).fillRect(3, 0, 3, 8).fillRect(10, 0, 3, 8);
        g.fillStyle(h.accent).fillRect(4, 1, 1, 6).fillRect(11, 1, 1, 6);
        g.fillStyle(h.color).fillRoundedRect(1, 7, 14, 15, 4);
        g.fillStyle(0x000000).fillRect(4, 11, 2, 2).fillRect(10, 11, 2, 2);
        g.fillStyle(h.accent).fillRect(7, 14, 2, 2);
        break;
      case 'glide': // bouteille : col étroit, corps rond
        g.fillStyle(0x2f7d32).fillRect(6, 0, 4, 3);
        g.fillStyle(h.color).fillRect(5, 3, 6, 5).fillRoundedRect(1, 7, 14, 15, 5);
        g.fillStyle(h.accent).fillRect(2, 12, 12, 4);
        g.fillStyle(0x000000).fillRect(4, 9, 2, 2).fillRect(10, 9, 2, 2);
        break;
      case 'spell': // magicien : chapeau pointu, barbe
        g.fillStyle(h.color).fillTriangle(8, 0, 2, 8, 14, 8);
        g.fillStyle(0xf1c27d).fillRect(4, 8, 8, 5);
        g.fillStyle(h.accent).fillTriangle(3, 12, 13, 12, 8, 20);
        g.fillStyle(h.color).fillRect(2, 13, 12, 9);
        g.fillStyle(h.accent).fillTriangle(4, 12, 12, 12, 8, 19);
        g.fillStyle(0x000000).fillRect(5, 9, 2, 2).fillRect(9, 9, 2, 2);
        break;
    }
    g.generateTexture('hero-' + h.id, 16, 22).destroy();
  }
}
