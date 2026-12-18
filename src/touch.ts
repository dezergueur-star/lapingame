import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT } from './config';

export interface TouchState { left: boolean; right: boolean; jump: boolean; jumpPressed: boolean; action: boolean }

// Commandes tactiles :
// - moitié gauche de l'écran : joystick qui apparaît là où on pose le pouce
// - moitié droite : toute la zone sert à sauter, sauf le bouton d'action (X)
export class TouchControls {
  readonly state: TouchState = { left: false, right: false, jump: false, jumpPressed: false, action: false };
  private stickId = -1;
  private jumpIds = new Set<number>();
  private base: Phaser.GameObjects.Arc;
  private knob: Phaser.GameObjects.Arc;
  private jumpBtn: Phaser.GameObjects.Arc;
  private actionBtn: Phaser.GameObjects.Arc;
  private readonly restX = 70;
  private readonly restY = GAME_HEIGHT - 62;
  private readonly actionX = GAME_WIDTH - 130;
  private readonly actionY = GAME_HEIGHT - 44;
  private readonly radius = 40;

  constructor(scene: Phaser.Scene, showAction: boolean) {
    scene.input.addPointer(3);
    const fixed = <T extends Phaser.GameObjects.Components.ScrollFactor & Phaser.GameObjects.Components.Depth>(o: T, d: number) => o.setScrollFactor(0).setDepth(d);

    this.base = fixed(scene.add.circle(this.restX, this.restY, this.radius, 0xffffff, 0.12).setStrokeStyle(2, 0xffffff, 0.35), 20);
    this.knob = fixed(scene.add.circle(this.restX, this.restY, 18, 0xffffff, 0.4), 21);

    const jx = GAME_WIDTH - 56, jy = GAME_HEIGHT - 62;
    this.jumpBtn = fixed(scene.add.circle(jx, jy, 38, 0xffd23f, 0.28).setStrokeStyle(2, 0xffd23f, 0.6), 20);
    fixed(scene.add.text(jx, jy, 'SAUT', { fontFamily: 'monospace', fontSize: '12px', color: '#ffffff' }).setOrigin(0.5).setAlpha(0.85), 21);

    this.actionBtn = fixed(scene.add.circle(this.actionX, this.actionY, 24, 0x7ff0d8, 0.25).setStrokeStyle(2, 0x7ff0d8, 0.6), 20);
    const at = fixed(scene.add.text(this.actionX, this.actionY, 'X', { fontFamily: 'monospace', fontSize: '14px', color: '#ffffff' }).setOrigin(0.5).setAlpha(0.85), 21);
    this.actionBtn.setVisible(showAction); at.setVisible(showAction);

    scene.input.on('pointerdown', this.down, this);
    scene.input.on('pointermove', this.move, this);
    scene.input.on('pointerup', this.up, this);
    scene.input.on('pointerupoutside', this.up, this);
    scene.events.once('shutdown', () => {
      scene.input.off('pointerdown', this.down, this);
      scene.input.off('pointermove', this.move, this);
      scene.input.off('pointerup', this.up, this);
      scene.input.off('pointerupoutside', this.up, this);
    });
  }

  private down(p: Phaser.Input.Pointer) {
    if (p.x < GAME_WIDTH / 2) {
      if (this.stickId !== -1) return;
      this.stickId = p.id;
      this.base.setPosition(p.x, p.y);
      this.knob.setPosition(p.x, p.y);
      return;
    }
    if (this.actionBtn.visible && Phaser.Math.Distance.Between(p.x, p.y, this.actionX, this.actionY) < 32) {
      this.state.action = true;
      this.actionBtn.setFillStyle(0x7ff0d8, 0.55);
      return;
    }
    this.jumpIds.add(p.id);
    this.state.jump = true;
    this.state.jumpPressed = true;
    this.jumpBtn.setFillStyle(0xffd23f, 0.55);
  }

  private move(p: Phaser.Input.Pointer) {
    if (p.id !== this.stickId) return;
    const dx = p.x - this.base.x, dy = p.y - this.base.y;
    const len = Math.min(Math.hypot(dx, dy), this.radius);
    const a = Math.atan2(dy, dx);
    this.knob.setPosition(this.base.x + Math.cos(a) * len, this.base.y + Math.sin(a) * len);
    this.state.left = dx < -10;
    this.state.right = dx > 10;
  }

  private up(p: Phaser.Input.Pointer) {
    if (p.id === this.stickId) {
      this.stickId = -1;
      this.state.left = this.state.right = false;
      this.base.setPosition(this.restX, this.restY);
      this.knob.setPosition(this.restX, this.restY);
    }
    if (this.jumpIds.delete(p.id) && this.jumpIds.size === 0) {
      this.state.jump = false;
      this.jumpBtn.setFillStyle(0xffd23f, 0.28);
    }
    this.actionBtn.setFillStyle(0x7ff0d8, 0.25);
  }
}
