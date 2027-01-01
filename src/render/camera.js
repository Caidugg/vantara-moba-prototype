/** Câmera de jogo: segue o campeão, suaviza o movimento e converte coordenadas. */
import { clamp, lerp } from '../core/math.js';
import { MAP } from '../map/map.js';

export class Camera {
  constructor(width, height) {
    this.x = MAP.bases.azure.x;
    this.y = MAP.bases.azure.y;
    this.zoom = 0.72;
    this.width = width;
    this.height = height;
    this.targetZoom = this.zoom;
  }

  resize(width, height) {
    this.width = width;
    this.height = height;
  }

  follow(x, y, dt, snap = false) {
    const t = snap ? 1 : 1 - Math.pow(0.0001, dt);
    this.x = lerp(this.x, x, t);
    this.y = lerp(this.y, y, t);
    this.zoom = lerp(this.zoom, this.targetZoom, t);
  }

  clampToBounds() {
    const halfW = this.width / (2 * this.zoom);
    const halfH = this.height / (2 * this.zoom);
    this.x = clamp(this.x, Math.min(halfW, MAP.width / 2), Math.max(MAP.width - halfW, MAP.width / 2));
    this.y = clamp(this.y, Math.min(halfH, MAP.height / 2), Math.max(MAP.height - halfH, MAP.height / 2));
  }

  screenToWorld(screenX, screenY) {
    return {
      x: (screenX - this.width / 2) / this.zoom + this.x,
      y: (screenY - this.height / 2) / this.zoom + this.y,
    };
  }

  worldToScreen(worldX, worldY) {
    return {
      x: (worldX - this.x) * this.zoom + this.width / 2,
      y: (worldY - this.y) * this.zoom + this.height / 2,
    };
  }
}
