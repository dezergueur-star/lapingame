import Phaser from 'phaser';
import { HEROES, Hero } from '../heroes';
import { GAME_WIDTH, GAME_HEIGHT } from '../config';
import { TouchControls, TouchState } from '../touch';
import { sfx, startMusic, stopMusic, toggleMute, isMuted } from '../sfx';


// Niveaux disponibles : la carte vient d'un fichier Tiled (public/assets/maps/*.tmj)
const LEVELS = {
  marais: { map: 'map-marais', tiles: 'tiles-marais', tileset: 'marais', title: 'Niveau 1 · Le Marais sacré', bg: '#0f2a2c' }
};
type LevelId = keyof typeof LEVELS;

type Enemy = Phaser.Physics.Arcade.Sprite & { carried?: boolean; thrown?: boolean };

export class LevelScene extends Phaser.Scene {
  private hero!: Hero;
  private levelId: LevelId = 'marais';
  private player!: Phaser.Physics.Arcade.Sprite;
  private terrain!: Phaser.Tilemaps.TilemapLayer;
  private platforms!: Phaser.Tilemaps.TilemapLayer;
  private water!: Phaser.Tilemaps.TilemapLayer;
  private enemies!: Phaser.Physics.Arcade.Group;
  private spells!: Phaser.Physics.Arcade.Group;
  private checkpoints!: Phaser.Physics.Arcade.StaticGroup;
  private flag!: Phaser.Physics.Arcade.Image;
  private bgFar!: Phaser.GameObjects.TileSprite;
  private bgNear!: Phaser.GameObjects.TileSprite;
  private keys!: Record<'left' | 'right' | 'up' | 'jump' | 'a' | 'd' | 'w' | 'action' | 'action2', Phaser.Input.Keyboard.Key>;
  private touch: TouchState = { left: false, right: false, jump: false, jumpPressed: false, action: false };
  private hearts: Phaser.GameObjects.Image[] = [];
  private life = 3;
  private invulnerableUntil = 0;
  private carried: Enemy | null = null;
  private lastSpell = 0;
  private spawn = new Phaser.Math.Vector2();
  private finished = false;
  private facing = 1;
  private worldH = 0;

  constructor() { super('Level'); }

  init(data: { heroId?: string; level?: LevelId }) {
    this.hero = HEROES.find((h) => h.id === data.heroId) ?? HEROES[0];
    this.levelId = data.level ?? 'marais';
    this.life = 3;
    this.carried = null;
    this.finished = false;
    this.invulnerableUntil = 0;
    this.touch = { left: false, right: false, jump: false, jumpPressed: false, action: false };
  }

  create() {
    const lvl = LEVELS[this.levelId];
    this.cameras.main.setBackgroundColor(lvl.bg);

    // Fonds en parallaxe (fixés à l'écran, défilent avec la caméra)
    this.bgFar = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'bg-far').setOrigin(0).setScrollFactor(0);
    this.bgNear = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'bg-near').setOrigin(0).setScrollFactor(0);

    // Carte Tiled
    const map = this.make.tilemap({ key: lvl.map });
    const tiles = map.addTilesetImage(lvl.tileset, lvl.tiles)!;
    this.water = map.createLayer('eau', tiles)!;
    map.createLayer('decor', tiles);
    this.terrain = map.createLayer('terrain', tiles)!;
    this.platforms = map.createLayer('plateformes', tiles)!;
    this.terrain.setCollisionByExclusion([-1]);
    // Nénuphars et planches : on peut sauter au travers par dessous
    this.platforms.forEachTile((t) => { if (t.index > 0) t.setCollision(false, false, true, false); });

    const worldW = map.widthInPixels;
    this.worldH = map.heightInPixels;
    this.physics.world.setBounds(0, 0, worldW, this.worldH + 200);
    this.physics.world.setBoundsCollision(true, true, false, false);

    this.enemies = this.physics.add.group();
    this.spells = this.physics.add.group({ allowGravity: false });
    this.checkpoints = this.physics.add.staticGroup();

    for (const o of map.getObjectLayer('objets')?.objects ?? []) {
      const x = o.x ?? 0, y = o.y ?? 0; // y = bas de l'objet
      switch (o.type || o.name) {
        case 'spawn': this.spawn.set(x, y - 11); break;
        case 'frog': this.spawnFrog(x, y - 8); break;
        case 'dragonfly': this.spawnDragonfly(x, y - 6); break;
        case 'checkpoint': this.checkpoints.create(x, y - 16, 'checkpoint-off'); break;
        case 'flag': this.flag = this.physics.add.staticImage(x, y - 16, 'flag'); break;
      }
    }

    this.player = this.physics.add.sprite(this.spawn.x, this.spawn.y, 'hero-' + this.hero.id);
    this.player.setCollideWorldBounds(true).setDepth(5);
    (this.player.body as Phaser.Physics.Arcade.Body).setSize(12, 20).setOffset(2, 2);

    this.physics.add.collider(this.player, this.terrain);
    this.physics.add.collider(this.player, this.platforms);
    this.physics.add.collider(this.enemies, this.terrain);
    this.physics.add.collider(this.enemies, this.platforms);
    this.physics.add.overlap(this.player, this.enemies, (_p, e) => this.touchEnemy(e as Enemy));
    this.physics.add.overlap(this.spells, this.enemies, (s, e) => { (s as Phaser.GameObjects.GameObject).destroy(); this.killEnemy(e as Enemy); });
    this.physics.add.collider(this.spells, this.terrain, (s) => (s as Phaser.GameObjects.GameObject).destroy());
    this.physics.add.overlap(this.enemies, this.enemies, (a, b) => {
      const ea = a as Enemy, eb = b as Enemy;
      if (ea.thrown && eb !== this.carried) { this.killEnemy(eb); this.killEnemy(ea); }
      else if (eb.thrown && ea !== this.carried) { this.killEnemy(ea); this.killEnemy(eb); }
    });
    this.physics.add.overlap(this.player, this.checkpoints, (_p, c) => this.reachCheckpoint(c as Phaser.Physics.Arcade.Image));
    this.physics.add.overlap(this.player, this.flag, () => this.win());

    const cam = this.cameras.main;
    cam.setBounds(0, 0, worldW, Math.max(this.worldH, GAME_HEIGHT));
    cam.startFollow(this.player, true, 0.15, 0.15);
    cam.setDeadzone(60, 40);

    const kb = this.input.keyboard!;
    const K = Phaser.Input.Keyboard.KeyCodes;
    this.keys = {
      left: kb.addKey(K.LEFT), right: kb.addKey(K.RIGHT), up: kb.addKey(K.UP), jump: kb.addKey(K.SPACE),
      a: kb.addKey(K.A), d: kb.addKey(K.D), w: kb.addKey(K.W), action: kb.addKey(K.X), action2: kb.addKey(K.J)
    };
    kb.on('keydown-ESC', () => this.scene.start('Select'));
    const hasAction = this.hero.ability === 'grab' || this.hero.ability === 'spell';
    if (this.sys.game.device.input.touch) this.touch = new TouchControls(this, hasAction).state;

    // Bouton son (M au clavier)
    const mute = this.add.text(56, 6, isMuted() ? 'SON : NON' : 'SON : OUI', { fontFamily: 'monospace', fontSize: '10px', color: '#ffffff', backgroundColor: '#00000066', padding: { x: 6, y: 3 } })
      .setOrigin(0, 0).setScrollFactor(0).setDepth(25).setInteractive();
    const flip = () => mute.setText(toggleMute() ? 'SON : NON' : 'SON : OUI');
    mute.on('pointerdown', (_p: Phaser.Input.Pointer, _x: number, _y: number, ev: Phaser.Types.Input.EventData) => { ev.stopPropagation(); flip(); });
    kb.on('keydown-M', flip);
    startMusic();
    this.events.once('shutdown', stopMusic);

    this.hearts = [];
    for (let i = 0; i < 3; i++) this.hearts.push(this.add.image(12 + i * 14, 12, 'heart').setScrollFactor(0).setDepth(10));
    const isTouch = this.sys.game.device.input.touch;
    this.add.text(GAME_WIDTH - 6, 6, isTouch ? this.hero.name : `${this.hero.name}  ·  X/J : action  ·  M : son  ·  Échap : héros`, { fontFamily: 'monospace', fontSize: '9px', color: '#cfe8c0' })
      .setOrigin(1, 0).setScrollFactor(0).setDepth(10);

    // Titre du niveau au départ
    const title = this.add.text(GAME_WIDTH / 2, 60, lvl.title, { fontFamily: 'monospace', fontSize: '18px', color: '#ffd23f' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(10).setStroke('#000000', 4);
    this.tweens.add({ targets: title, alpha: 0, delay: 1800, duration: 600, onComplete: () => title.destroy() });
  }

  // Crapaud : marche, fait demi-tour au bord, bondit de temps en temps
  private spawnFrog(x: number, y: number) {
    const e = this.enemies.create(x, y, 'enemy') as Enemy;
    e.setCollideWorldBounds(true).setData('kind', 'frog').setData('dir', -1).setData('nextHop', Phaser.Math.Between(1500, 3500));
    (e.body as Phaser.Physics.Arcade.Body).setSize(14, 13).setOffset(1, 3);
  }

  // Libellule : vole en ondulant, aller-retour sur une courte distance
  private spawnDragonfly(x: number, y: number) {
    const e = this.enemies.create(x, y, 'dragonfly') as Enemy;
    (e.body as Phaser.Physics.Arcade.Body).setAllowGravity(false).setSize(14, 8).setOffset(1, 2);
    e.setData('kind', 'dragonfly').setData('homeX', x).setData('homeY', y).setData('phase', Math.random() * Math.PI * 2);
  }

  update(time: number, delta: number) {
    const cam = this.cameras.main;
    this.bgFar.tilePositionX = cam.scrollX * 0.15;
    this.bgNear.tilePositionX = cam.scrollX * 0.4;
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
    if (jumpPressed && onGround) { body.setVelocityY(-this.hero.jump); sfx.jump(); }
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

    this.updateEnemies(time, delta);

    // Eau du marais ou chute dans le vide : on perd un cœur et on revient au dernier totem
    const inWater = this.water.getTileAtWorldXY(this.player.x, this.player.y + 4)?.index ?? -1;
    if (inWater > 0 || this.player.y > this.worldH + 40) { if (inWater > 0) sfx.splash(); this.hurt(true); }

    // Clignotement d'invulnérabilité
    this.player.setAlpha(time < this.invulnerableUntil && Math.floor(time / 80) % 2 === 0 ? 0.3 : 1);
  }

  private solidAt(x: number, y: number) {
    return (this.terrain.getTileAtWorldXY(x, y)?.index ?? -1) > 0 || (this.platforms.getTileAtWorldXY(x, y)?.index ?? -1) > 0;
  }

  private updateEnemies(time: number, delta: number) {
    this.enemies.getChildren().forEach((obj) => {
      const e = obj as Enemy;
      if (!e.active || e.carried) return;
      const eb = e.body as Phaser.Physics.Arcade.Body;
      if (e.thrown) {
        // Un ennemi lancé s'écrase contre les murs et le sol
        if (eb.blocked.left || eb.blocked.right || eb.blocked.down) this.killEnemy(e);
        return;
      }
      if (e.getData('kind') === 'dragonfly') {
        const phase = (e.getData('phase') as number) + delta / 1000;
        e.setData('phase', phase);
        const x = (e.getData('homeX') as number) + Math.sin(phase * 0.8) * 40;
        e.setFlipX(Math.cos(phase * 0.8) < 0);
        e.setPosition(x, (e.getData('homeY') as number) + Math.sin(phase * 3) * 8);
        eb.updateFromGameObject();
        return;
      }
      // Crapaud
      let dir = e.getData('dir') as number;
      if (eb.blocked.left) dir = 1;
      if (eb.blocked.right) dir = -1;
      if (eb.blocked.down && !this.solidAt(e.x + dir * 10, e.y + 12)) dir = -dir;
      e.setData('dir', dir);
      e.setFlipX(dir > 0);
      if (eb.blocked.down) {
        eb.setVelocityX(35 * dir);
        if (time > (e.getData('nextHop') as number)) {
          eb.setVelocityY(-220);
          e.setData('nextHop', time + Phaser.Math.Between(1800, 4000));
        }
      }
      // Un crapaud tombé à l'eau disparaît
      if ((this.water.getTileAtWorldXY(e.x, e.y + 4)?.index ?? -1) > 0) this.killEnemy(e);
    });
  }

  private reachCheckpoint(c: Phaser.Physics.Arcade.Image) {
    if (c.getData('on')) return;
    c.setData('on', true).setTexture('checkpoint-on');
    sfx.checkpoint();
    this.spawn.set(c.x, c.y + 5);
    for (let i = 0; i < 8; i++) {
      const b = this.add.image(c.x + Phaser.Math.Between(-8, 8), c.y, 'bubble').setTint(0x7ff0d8);
      this.tweens.add({ targets: b, y: c.y - 30 - Math.random() * 20, alpha: 0, duration: 700, onComplete: () => b.destroy() });
    }
  }

  private touchEnemy(e: Enemy) {
    if (e.carried || e.thrown || !e.active) return;
    const pb = this.player.body as Phaser.Physics.Arcade.Body;
    // Écrasement par le dessus
    if (pb.velocity.y > 0 && this.player.y < e.y - 6) {
      this.killEnemy(e);
      sfx.stomp();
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
    if (!fell) sfx.hurt();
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
    sfx.spell();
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
      sfx.throw();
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
    sfx.grab();
  }

  private dropCarried() {
    if (!this.carried) return;
    this.killEnemy(this.carried);
  }

  private fizz() {
    const b = this.add.image(this.player.x + Phaser.Math.Between(-4, 4), this.player.y + 10, 'bubble');
    this.tweens.add({ targets: b, y: b.y + 14, alpha: 0, duration: 400, onComplete: () => b.destroy() });
  }

  private banner(text: string, color: string) {
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 10, text, { fontFamily: 'monospace', fontSize: '24px', color })
      .setOrigin(0.5).setScrollFactor(0).setDepth(30).setStroke('#000000', 4);
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 20, 'ENTRÉE ou toucher : rejouer', { fontFamily: 'monospace', fontSize: '11px', color: '#ffffff' })
      .setOrigin(0.5).setScrollFactor(0).setDepth(30);
    this.input.keyboard?.once('keydown-ENTER', () => this.scene.start('Select'));
    this.time.delayedCall(500, () => this.input.once('pointerdown', () => this.scene.start('Select')));
  }

  private win() {
    if (this.finished) return;
    this.finished = true;
    this.physics.pause();
    stopMusic();
    sfx.win();
    this.banner('MARAIS TRAVERSÉ !', '#ffd23f');
  }

  private gameOver() {
    this.finished = true;
    this.physics.pause();
    stopMusic();
    sfx.lose();
    this.banner('PERDU...', '#ff5566');
  }
}
