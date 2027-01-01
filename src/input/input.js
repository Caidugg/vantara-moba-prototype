/** Entrada do jogador: teclado + mouse convertidos em intenções para a simulação. */
import { distance, normalize } from '../core/math.js';
import { isHostile } from '../sim/entity.js';

export class InputController {
  constructor(canvas, camera, match, playerId) {
    this.canvas = canvas;
    this.camera = camera;
    this.match = match;
    this.playerId = playerId;
    this.keys = new Set();
    this.mouse = { x: 0, y: 0 };
    this.attackTargetId = null;
    this.moveTarget = null;
    this.enabled = true;
    this.bind();
  }

  bind() {
    window.addEventListener('keydown', (event) => {
      if (event.repeat) return;
      this.keys.add(event.code);
      if (!this.enabled) return;
      const slot = { KeyQ: 'Q', KeyW: 'W', KeyE: 'E', KeyR: 'R' }[event.code];
      if (slot) this.queueCast(slot);
    });
    window.addEventListener('keyup', (event) => this.keys.delete(event.code));
    window.addEventListener('blur', () => this.keys.clear());
    this.canvas.addEventListener('mousemove', (event) => {
      const rect = this.canvas.getBoundingClientRect();
      this.mouse.x = event.clientX - rect.left;
      this.mouse.y = event.clientY - rect.top;
    });
    this.canvas.addEventListener('mousedown', (event) => {
      if (!this.enabled) return;
      event.preventDefault();
      const world = this.camera.screenToWorld(this.mouse.x, this.mouse.y);
      const target = this.pickTarget(world);
      if (event.button === 0 && target) {
        this.attackTargetId = target.id;
        this.moveTarget = null;
      } else {
        this.attackTargetId = null;
        this.moveTarget = { x: world.x, y: world.y };
      }
    });
    this.canvas.addEventListener('contextmenu', (event) => event.preventDefault());
    this.canvas.addEventListener('wheel', (event) => {
      event.preventDefault();
      this.camera.targetZoom = Math.min(1.35, Math.max(0.45, this.camera.targetZoom - Math.sign(event.deltaY) * 0.06));
    }, { passive: false });
  }

  pickTarget(world) {
    const player = this.match.get(this.match.players.get(this.playerId));
    if (!player) return null;
    let best = null;
    let bestDistance = Infinity;
    for (const entity of this.match.entities.values()) {
      if (!entity.alive || !isHostile(player, entity)) continue;
      const d = distance(world.x, world.y, entity.x, entity.y);
      if (d < entity.radius + 26 && d < bestDistance) {
        bestDistance = d;
        best = entity;
      }
    }
    return best;
  }

  queueCast(slot) {
    const world = this.camera.screenToWorld(this.mouse.x, this.mouse.y);
    const target = this.pickTarget(world);
    this.match.setIntent(this.playerId, {
      cast: { slot, x: world.x, y: world.y, targetId: target?.id ?? null },
    });
  }

  getIntent() {
    let dx = 0;
    let dy = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) dy -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) dy += 1;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) dx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) dx += 1;
    if (dx === 0 && dy === 0 && this.moveTarget) {
      const player = this.match.get(this.match.players.get(this.playerId));
      if (player) {
        const dir = normalize(this.moveTarget.x - player.x, this.moveTarget.y - player.y);
        if (distance(player.x, player.y, this.moveTarget.x, this.moveTarget.y) < 24) {
          this.moveTarget = null;
        } else {
          dx = dir.x;
          dy = dir.y;
        }
      }
    }
    if (this.attackTargetId && !this.match.get(this.attackTargetId)?.alive) this.attackTargetId = null;
    return {
      moveX: dx, moveY: dy,
      attackTargetId: this.attackTargetId,
    };
  }
}
