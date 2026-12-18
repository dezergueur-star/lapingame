import Phaser from 'phaser';
import { HEROES, Hero } from '../heroes';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';

const TILE = 16;

// Niveau de test provisoire (le vrai Marais sacré sera dessiné dans Tiled à l'étape 2).
// Légende : # sol, E ennemi, P départ joueur, F drapeau d'arrivée
const MAP = [
  '                                                                                                    ',
  '                                                                                                    ',
  '                                                                                                    ',
  '                                                                                                    ',
  '                                                                                                    ',
  '                                    ####                                                            ',
  '                                                          E                                         ',
  '                          ####                         #######               ###                    ',
  '                                          E                                                         ',
  '                 ###                 ##########                    ####                             ',
  '                                                                                           F        ',
  '  P                    E                          E                      E          E               ',
  '##########################   ###########   ###########################   #########################  ',
  '##########################   ###########   ###########################   #########################  ',
  '##########################   ###########   ###########################   #########################  ',
  '##########################   ###########   ###########################   #########################  ',
  '##########################   ###########   ###########################   #########################  '
];

type Enemy = Phaser.Physics.Arcade.Sprite & { carried?: boolean; thrown?: boolean };

export class LevelScene extends Phaser.Scene {
  private hero!: Hero;
  private player!: Phaser.Physics.Arcade.Sprite;
  private ground!: Phaser.Physics.Arcade.StaticGroup;
  private enemies!: Phaser.Physics.Arcade.Group;
  private spells!: Phaser.Physics.Arcade.Group;
  private flag!: Phaser.Physics.Arcade.Image;
  private keys!: Record<'left' | 'right' | 'up' | 'jump' | 'a' | 'd' | 'w' | 'action' | 'action2', Phaser.Input.Keyboard.Key>;
  private hearts: Phaser.GameObjects.Image[] = [];
  private life = 3;
  private invulnerableUntil = 0;
  private carried: Enemy | null = null;
  private lastSpell = 0;
  private spawn = new Phaser.Math.Vector2();
  private finished = false;
  private facing = 1;
  private touch = { left: false, right: false, jump: false, jumpPressed: false, action: false };

  constructor() { super('Level'); }

  init(data: { heroId?: string }) {
    this.hero = HEROES.find((h) => h.id === data.heroId) ?? HEROES[0];
    this.life = 3;
    this.carried = null;
    this.finished = false;
    this.invulnerableUntil = 0;
  }

  create() {
    this.cameras.main.setBackgroundColor('#1d2b2a');
    this.ground = this.physics.add.staticGroup();
    this.enemies = this.physics.add.group();
    this.spells = this.physics.add.group({ allowGravity: false });

    MAP.forEach((row, y) => {
      [...row].forEach((c, x) => {
        const px = x * TILE + TILE / 2;
        const py = y * TILE + TILE / 2;
        if (c === '#') this.ground.create(px, py, 'ground');
        else if (c === 'P') this.spawn.set(px, py);
        else if (c === 'E') this.spawnEnemy(px, py);
        else if (c === 'F') this.flag = this.physics.add.staticImage(px, py - 8, 'flag');
      });
    });

    const worldW = MAP[0].length * TILE;
    const worldH = MAP.length * TILE;
    this.physics.world.setBounds(0, 0, worldW, worldH + 200);
    this.physics.world.setBoundsCollision(true, true, false, false);

    this.player = this.physics.add.sprite(this.spawn.x, this.spawn.y, 'hero-' + this.hero.id);
    this.player.setCollideWorldBounds(true);
    (this.player.body as Phaser.Physics.Arcade.Body).setSize(12, 20).setOffset(2, 2);

    this.physics.add.collider(this.player, this.ground);
    this.physics.add.collider(this.enemies, this.ground);
    this.physics.add.overlap(this.player, this.enemies, (_p, e) => this.touchEnemy(e as Enemy));
    this.physics.add.overlap(this.spells, this.enemies, (s, e) => { (s as Phaser.GameObjects.GameObject).destroy(); this.killEnemy(e as Enemy); });
    this.physics.add.collider(this.spells, this.ground, (s) => (s as Phaser.GameObjects.GameObject).destroy());
    this.physics.add.overlap(this.enemies, this.enemies, (a, b) => {
      const ea = a as Enemy, eb = b as Enemy;
      if (ea.thrown && eb !== this.carried) { this.killEnemy(eb); this.killEnemy(ea); }
      else if (eb.thrown && ea !== this.carried) { this.killEnemy(ea); this.killEnemy(eb); }
    });
    this.physics.add.overlap(this.player, this.flag, () => this.win());

    const cam = this.cameras.main;
    cam.setBounds(0, 0, worldW, Math.max(worldH, GAME_HEIGHT));
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.setDeadzone(60, 40);

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT), up: kb.addKey(K.UP), jump: kb.addKey(K.SPACE),
      a: kb.addKey(K.A), d: kb.addKey(K.D), w: kb.addKey(K.W), action: kb.addKey(K.X), action2: kb.addKey(K.J)
    };
    kb.on('keydown-ESC', () => this.scene.start('Select'));

    this.touch = { left: false, right: false, jump: false, jumpPressed: false, action: false };
    if (this.sys.game.device.input.touch) this.addTouchControls();

    this.hearts = [];
    for (let i = 0; i < 3; i++) this.hearts.push(this.add.image(12 + i * 14, 12, 'heart').setScrollFactor(0));
    this.add.text(GAME_WIDTH - 6, 6, `${this.hero.name}  ·  X/J : action  ·  Échap : héros`, { fontFamily: 'monospace', fontSize: '9px', color: '#cfe8c0' })
      .setOrigin(1, 0).setScrollFactor(0);
  }

  // Boutons tactiles pour jouer sur téléphone
  private addTouchControls() {
    this.input.addPointer(3);
    const y = GAME_HEIGHT - 30;
    const btn = (x: number, label: string, down: () => void, up: () => void) => {
      const c = this.add.circle(x, y, 22, 0xffffff, 0.18).setScrollFactor(0).setDepth(10).setInteractive();
      this.add.text(x, y, label, { fontFamily: 'monospace', fontSize: '16px', color: '#ffffff' }).setOrigin(0.5).setScrollFactor(0).setDepth(11).setAlpha(0.8);
      c.on('pointerdown', down);
      c.on('pointerup', up);
      c.on('pointerout', up);
    };
    const t = this.touch;
    btn(34, '◀', () => (t.left = true), () => (t.left = false));
    btn(88, '▶', () => (t.right = true), () => (t.right = false));
    btn(GAME_WIDTH - 88, 'X', () => (t.action = true), () => {});
    btn(GAME_WIDTH - 34, '▲', () => { t.jump = true; t.jumpPressed = true; }, () => (t.jump = false));
  }

  private spawnEnemy(x: number, y: number) {
    const e = this.enemies.create(x, y, 'enemy') as Enemy;
    e.setVelocityX(-40);
    e.setBounceX(1);
    e.setCollideWorldBounds(true);
    e.setData('dir', -1);
  }

  update(time: number) {
    if (this.finished) return;
    const body = this.player.body as Phaser.Physics.Arcade.Body;
    const t = this.touch;
    const left = this.keys.left.isDown || this.keys.a.isDown || t.left;
    const right = this.keys.right.isDown || this.keys.d.isDown || t.right;
    const jumpHeld = this.keys.jump.isDown || this.keys.up.isDown || this.keys.w.isDown || t.jump;
    const jumpPressed = Phaser.Input.Keyboard.JustDown(this.keys.jump) || Phaser.Input.Keyboard.JustDown(this.keys.up) || Phaser.Input.Keyboard.JustDown(this.keys.w) || t.jumpPressed;
    const actionPressed = Phaser.Input.Keyboard.JustDown(this.keys.action) || Phaser.Input.Keyboard.JustDown(this.keys.action2) || t.action;
    t.jumpPressed = false;
    t.action = false;
    const onGround = body.blocked.down;

    // Course
    const speed = this.hero.speed * (this.carried ? 0.8 : 1);
    if (left) { body.setVelocityX(-speed); this.facing = -1; }
    else if (right) { body.setVelocityX(speed); this.facing = 1; }
    else body.setVelocityX(body.velocity.x * 0.7);
    this.player.setFlipX(this.facing < 0);

    // Saut (relâcher tôt = saut plus court)
    if (jumpPressed && onGround) body.setVelocityY(-this.hero.jump);
    if (!jumpHeld && body.velocity.y < -150) body.setVelocityY(-150);

    // Capacités
    if (this.hero.ability === 'glide' && jumpHeld && !onGround && body.velocity.y > 60) {
      body.setVelocityY(60);
      if (Math.random() < 0.3) this.fizz();
    }
    if (actionPressed) {
      if (this.hero.ability === 'spell') this.castSpell(time);
      if (this.hero.ability === 'grab') this.grabOrThrow();
    }
    if (this.carried) {
      this.carried.setPosition(this.player.x, this.player.y - 18);
      (this.carried.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    }

    // Ennemis : demi-tour au bord des plateformes et contre les murs
    this.enemies.getChildren().forEach((obj) => {
      const e = obj as Enemy;
      if (!e.active || e.carried) return;
      const eb = e.body as Phaser.Physics.Arcade.Body;
      if (e.thrown) {
        // Un ennemi lancé s'écrase contre les murs et le sol
        if (eb.blocked.left || eb.blocked.right || eb.blocked.down) this.killEnemy(e);
        return;
      }
      let dir = e.getData('dir') as number;
      if (eb.blocked.left) dir = 1;
      if (eb.blocked.right) dir = -1;
      if (eb.blocked.down) {
        const aheadX = e.x + dir * 10;
        const below = this.ground.getChildren().some((g) => {
          const gi = g as Phaser.Physics.Arcade.Image;
          return Math.abs(gi.x - aheadX) < TILE / 2 && Math.abs(gi.y - (e.y + TILE)) < TILE / 2;
        });
        if (!below) dir = -dir;
      }
      e.setData('dir', dir);
      eb.setVelocityX(40 * dir);
      e.setFlipX(dir > 0);
    });

    // Chute dans le vide
    if (this.player.y > MAP.length * TILE + 40) { this.hurt(true); }

    // Clignotement d'invulnérabilité
    this.player.setAlpha(time < this.invulnerableUntil && Math.floor(time / 80) % 2 === 0 ? 0.3 : 1);
  }

  private touchEnemy(e: Enemy) {
    if (e.carried || e.thrown || !e.active) return;
    const pb = this.player.body as Phaser.Physics.Arcade.Body;
    // Écrasement par le dessus
    if (pb.velocity.y > 0 && this.player.y < e.y - 8) {
      this.killEnemy(e);
      pb.setVelocityY(-280);
      return;
    }
    this.hurt(false);
  }

  private hurt(fell: boolean) {
    const now = this.time.now;
    if (!fell && now < this.invulnerableUntil) return;
    this.life--;
    this.hearts.forEach((h, i) => h.setVisible(i < this.life));
    this.cameras.main.shake(120, 0.01);
    if (this.life <= 0) { this.gameOver(); return; }
    this.invulnerableUntil = now + 1200;
    if (fell) {
      this.dropCarried();
      this.player.setPosition(this.spawn.x, this.spawn.y);
      (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(0, 0);
    } else {
      (this.player.body as Phaser.Physics.Arcade.Body).setVelocity(-this.facing * 150, -200);
    }
  }

  private killEnemy(e: Enemy) {
    if (!e.active) return;
    if (this.carried === e) this.carried = null;
    e.disableBody(true, false);
    this.tweens.add({ targets: e, alpha: 0, angle: 180, y: e.y - 20, duration: 300, onComplete: () => e.destroy() });
  }

  private castSpell(time: number) {
    if (time - this.lastSpell < 350) return;
    this.lastSpell = time;
    const s = this.spells.create(this.player.x + this.facing * 10, this.player.y - 2, 'spell') as Phaser.Physics.Arcade.Image;
    s.setVelocityX(320 * this.facing);
    this.time.delayedCall(900, () => s.destroy());
  }

  private grabOrThrow() {
    if (this.carried) {
      const e = this.carried;
      this.carried = null;
      e.carried = false;
      e.thrown = true;
      const b = e.body as Phaser.Physics.Arcade.Body;
      b.setAllowGravity(true);
      b.checkCollision.none = false;
      e.setVelocity(320 * this.facing, -120);
      this.time.delayedCall(1500, () => this.killEnemy(e));
      return;
    }
    const target = this.enemies.getChildren().find((obj) => {
      const e = obj as Enemy;
      const dx = (e.x - this.player.x) * this.facing;
      return e.active && !e.thrown && dx > -6 && dx < 30 && Math.abs(e.y - this.player.y) < 20;
    }) as Enemy | undefined;
    if (!target) return;
    target.carried = true;
    const b = target.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(false);
    b.checkCollision.none = true;
    this.carried = target;
  }

  private dropCarried() {
    if (!this.carried) return;
    const e = this.carried;
    this.carried = null;
    e.carried = false;
    const b = e.body as Phaser.Physics.Arcade.Body;
    b.setAllowGravity(true);
    b.checkCollision.none = false;
    e.setPosition(this.spawn.x + 40, this.spawn.y);
  }

  private fizz() {
    const b = this.add.image(this.player.x + Phaser.Math.Between(-4, 4), this.player.y + 10, 'bubble');
    this.tweens.add({ targets: b, y: b.y + 14, alpha: 0, duration: 400, onComplete: () => b.destroy() });
  }

  private banner(text: string, color: string) {
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 10, text, { fontFamily: 'monospace', fontSize: '24px', color })
      .setOrigin(0.5).setScrollFactor(0).setStroke('#000000', 4);
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 20, 'ENTRÉE ou toucher : rejouer', { fontFamily: 'monospace', fontSize: '11px', color: '#ffffff' })
      .setOrigin(0.5).setScrollFactor(0);
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('Select'));
    this.time.delayedCall(500, () => this.input.once('pointerdown', () => this.scene.start('Select')));
  }

  private win() {
    if (this.finished) return;
    this.finished = true;
    this.physics.pause();
    this.banner('NIVEAU RÉUSSI !', '#ffd23f');
  }

  private gameOver() {
    this.finished = true;
    this.physics.pause();
    this.banner('PERDU...', '#ff5566');
  }
}
