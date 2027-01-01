/** Renderizador Canvas 2D. Apenas leitura do estado da simulação (separação lógica/apresentação). */
import { MAP } from '../map/map.js';
import { TAU } from '../core/math.js';

const TEAM_COLORS = {
  azure: { main: '#4bc6ff', dark: '#123c5c', light: '#d7f4ff' },
  ember: { main: '#ff705f', dark: '#5c211e', light: '#ffe0d9' },
  neutral: { main: '#c8a86b', dark: '#4a3d24', light: '#f4e6c8' },
};

export class Renderer {
  constructor(canvas, camera) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.camera = camera;
    this.dpr = 1;
    this.showGrid = false;
    this.showDebug = false;
    this.resize();
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));
    this.camera.resize(rect.width, rect.height);
  }

  render(match, alpha = 1) {
    const ctx = this.ctx;
    const { width, height } = this.canvas;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, width / this.dpr, height / this.dpr);
    ctx.fillStyle = '#080d14';
    ctx.fillRect(0, 0, width / this.dpr, height / this.dpr);

    this.camera.clampToBounds();
    ctx.save();
    ctx.translate(this.camera.width / 2, this.camera.height / 2);
    ctx.scale(this.camera.zoom, this.camera.zoom);
    ctx.translate(-this.camera.x, -this.camera.y);

    this.drawTerrain(match);
    this.drawEntities(match);
    this.drawProjectiles(match);
    this.drawEffects(match);
    ctx.restore();
    if (this.showDebug) this.drawDebug(match);
  }

  drawTerrain(match) {
    const ctx = this.ctx;
    ctx.fillStyle = '#101b1a';
    ctx.fillRect(0, 0, MAP.width, MAP.height);

    // Rio diagonal (fundo visual e regulador de posição dos objetivos).
    ctx.save();
    ctx.translate(MAP.center.x, MAP.center.y);
    ctx.rotate(-Math.PI / 4);
    const riverGradient = ctx.createLinearGradient(0, -140, 0, 140);
    riverGradient.addColorStop(0, 'rgba(34,86,104,0.25)');
    riverGradient.addColorStop(0.5, 'rgba(52,141,168,0.55)');
    riverGradient.addColorStop(1, 'rgba(34,86,104,0.25)');
    ctx.fillStyle = riverGradient;
    ctx.fillRect(-1700, -MAP.river.width / 2, 3400, MAP.river.width);
    ctx.restore();

    // Rotas: faixas largas com borda sutil.
    for (const [laneName, points] of Object.entries(MAP.lanes)) {
      this.strokePath(points, 118, 'rgba(196,178,131,0.12)');
      this.strokePath(points, 96, 'rgba(212,196,151,0.18)');
      ctx.fillStyle = 'rgba(226,210,168,0.35)';
      ctx.font = '600 22px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      const label = points[Math.floor(points.length / 2)];
      ctx.fillText(`VIA ${laneName.toUpperCase()}`, label.x, label.y - 70);
    }

    // Muros da selva.
    for (const wall of MAP.walls) {
      const gradient = ctx.createLinearGradient(wall.x, wall.y, wall.x + wall.w, wall.y + wall.h);
      gradient.addColorStop(0, '#22332f');
      gradient.addColorStop(1, '#162622');
      ctx.fillStyle = gradient;
      ctx.fillRect(wall.x, wall.y, wall.w, wall.h);
      ctx.strokeStyle = 'rgba(120,180,150,0.18)';
      ctx.lineWidth = 2;
      ctx.strokeRect(wall.x, wall.y, wall.w, wall.h);
    }

    // Bases.
    for (const [team, base] of Object.entries(MAP.bases)) {
      const colors = TEAM_COLORS[team];
      const gradient = ctx.createRadialGradient(base.x, base.y, 20, base.x, base.y, 300);
      gradient.addColorStop(0, `${colors.main}44`);
      gradient.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(base.x, base.y, 300, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `${colors.main}66`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(base.x, base.y, 110, 0, TAU);
      ctx.stroke();
    }

    // Acampamentos e objetivos com marcadores no chão.
    for (const camp of MAP.jungleCamps) {
      ctx.fillStyle = 'rgba(126,205,159,0.12)';
      ctx.beginPath();
      ctx.arc(camp.x, camp.y, 62, 0, TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(190,235,210,0.45)';
      ctx.font = '12px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(camp.name, camp.x, camp.y + 82);
    }
    for (const objective of MAP.objectives) {
      const pulse = 0.5 + Math.sin(match.time * 1.5) * 0.12;
      ctx.fillStyle = objective.kind === 'dragon' ? `rgba(255,128,72,${pulse * 0.3})` : `rgba(128,182,255,${pulse * 0.3})`;
      ctx.beginPath();
      ctx.arc(objective.x, objective.y, objective.radius, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = objective.kind === 'dragon' ? '#ff9f6b' : '#9ccdff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = '#e8f1ff';
      ctx.font = '600 14px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(objective.name, objective.x, objective.y + objective.radius + 26);
    }

    if (this.showGrid) {
      ctx.strokeStyle = 'rgba(255,255,255,0.05)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= MAP.width; x += 100) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, MAP.height); ctx.stroke();
      }
      for (let y = 0; y <= MAP.height; y += 100) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(MAP.width, y); ctx.stroke();
      }
    }
  }

  strokePath(points, width, color) {
    const ctx = this.ctx;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }

  drawEntities(match) {
    const ctx = this.ctx;
    const sorted = [...match.entities.values()].sort((a, b) => a.y - b.y);
    for (const entity of sorted) {
      if (!entity.alive || entity.invisibleUntil > match.time && entity.team === 'ember') continue;
      const colors = TEAM_COLORS[entity.team] ?? TEAM_COLORS.neutral;
      ctx.save();
      ctx.translate(entity.x, entity.y);
      ctx.globalAlpha = entity.invisibleUntil > match.time ? 0.4 : 1;

      if (entity.kind === 'champion') {
        const champion = entity.championData;
        const visual = champion?.visual ?? {};
        const gradient = ctx.createRadialGradient(-8, -10, 3, 0, 0, entity.radius + 8);
        gradient.addColorStop(0, visual.light ?? colors.light);
        gradient.addColorStop(0.5, visual.primary ?? colors.main);
        gradient.addColorStop(1, colors.dark);
        ctx.fillStyle = gradient;
        ctx.shadowColor = visual.primary ?? colors.main;
        ctx.shadowBlur = 18;
        ctx.beginPath();
        ctx.arc(0, 0, entity.radius + 6, 0, TAU);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.strokeStyle = colors.light;
        ctx.lineWidth = 2;
        ctx.stroke();
        // Indicador de direção.
        ctx.rotate(entity.facing);
        ctx.fillStyle = colors.light;
        ctx.beginPath();
        ctx.moveTo(entity.radius + 16, 0);
        ctx.lineTo(entity.radius + 2, -7);
        ctx.lineTo(entity.radius + 2, 7);
        ctx.closePath();
        ctx.fill();
        ctx.rotate(-entity.facing);
        ctx.fillStyle = '#eaf6ff';
        ctx.font = '600 13px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${entity.name} ${entity.level}`, 0, -entity.radius - 22);
      } else if (entity.kind === 'minion') {
        ctx.fillStyle = colors.main;
        ctx.rotate(Math.PI / 4);
        ctx.fillRect(-entity.radius * 0.6, -entity.radius * 0.6, entity.radius * 1.2, entity.radius * 1.2);
        ctx.rotate(-Math.PI / 4);
        ctx.strokeStyle = colors.light;
        ctx.strokeRect(-entity.radius * 0.6, -entity.radius * 0.6, entity.radius * 1.2, entity.radius * 1.2);
      } else if (entity.kind === 'tower') {
        ctx.fillStyle = colors.dark;
        ctx.fillRect(-entity.radius, -entity.radius, entity.radius * 2, entity.radius * 2);
        ctx.strokeStyle = colors.main;
        ctx.lineWidth = 4;
        ctx.strokeRect(-entity.radius, -entity.radius, entity.radius * 2, entity.radius * 2);
        ctx.fillStyle = colors.main;
        ctx.beginPath();
        ctx.arc(0, 0, entity.radius * 0.35, 0, TAU);
        ctx.fill();
      } else if (entity.kind === 'structure') {
        const g = ctx.createRadialGradient(0, -10, 8, 0, 0, entity.radius + 10);
        g.addColorStop(0, colors.light);
        g.addColorStop(0.6, colors.main);
        g.addColorStop(1, colors.dark);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.moveTo(0, -entity.radius - 10);
        for (let i = 1; i < 6; i++) { const a = -Math.PI / 2 + (i / 6) * TAU; ctx.lineTo(Math.cos(a) * (entity.radius + 8), Math.sin(a) * (entity.radius + 8)); }
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = colors.light;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#fff';
        ctx.font = '700 11px Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(entity.name, 0, -entity.radius - 18);
      } else if (entity.kind === 'monster') {
        ctx.fillStyle = colors.main;
        ctx.beginPath();
        for (let i = 0; i < 6; i++) {
          const angle = (i / 6) * TAU;
          const radius = i % 2 === 0 ? entity.radius : entity.radius * 0.75;
          const px = Math.cos(angle) * radius;
          const py = Math.sin(angle) * radius;
          if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = colors.main;
        ctx.beginPath();
        ctx.arc(0, 0, entity.radius, 0, TAU);
        ctx.fill();
      }

      this.drawBars(entity, colors);
      if (entity.shield > 0 && entity.shieldExpiresAt > match.time) {
        ctx.strokeStyle = 'rgba(160,220,255,0.9)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, entity.radius + 10, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, entity.shield / entity.maxHealth));
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  drawBars(entity, colors) {
    const ctx = this.ctx;
    const width = entity.kind === 'champion' ? 76 : 38;
    const y = -entity.radius - 14;
    const hpRatio = Math.max(0, entity.health / entity.maxHealth);
    ctx.fillStyle = 'rgba(0,0,0,0.75)';
    ctx.fillRect(-width / 2 - 1, y - 1, width + 2, 8);
    ctx.fillStyle = entity.team === 'azure' ? '#4ade80' : entity.team === 'ember' ? '#f87171' : '#a3e635';
    ctx.fillRect(-width / 2, y, width * hpRatio, 6);
    if (entity.maxMana > 0) {
      ctx.fillStyle = 'rgba(0,0,0,0.75)';
      ctx.fillRect(-width / 2 - 1, y + 8, width + 2, 5);
      ctx.fillStyle = '#60a5fa';
      ctx.fillRect(-width / 2, y + 9, width * (entity.mana / entity.maxMana), 3);
    }
  }

  drawProjectiles(match) {
    const ctx = this.ctx;
    for (const projectile of match.projectiles) {
      const color = TEAM_COLORS[projectile.team]?.main ?? '#fff';
      ctx.fillStyle = color;
      ctx.shadowColor = color;
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(projectile.x, projectile.y, projectile.radius, 0, TAU);
      ctx.fill();
      ctx.shadowBlur = 0;
    }
  }

  drawEffects(match) {
    const ctx = this.ctx;
    for (const effect of match.effects) {
      const progress = 1 - (effect.expiresAt - match.time) / effect.duration;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - progress);
      if (effect.shape === 'circle') {
        ctx.strokeStyle = effect.color ?? '#9ee8ff';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, effect.radius * (0.4 + progress * 0.6), 0, TAU);
        ctx.stroke();
      } else if (effect.shape === 'line') {
        ctx.strokeStyle = effect.color ?? '#fff';
        ctx.lineWidth = effect.width ?? 8;
        ctx.beginPath();
        ctx.moveTo(effect.x, effect.y);
        ctx.lineTo(effect.x2, effect.y2);
        ctx.stroke();
      } else {
        ctx.fillStyle = effect.color ?? '#fff';
        ctx.beginPath();
        ctx.arc(effect.x, effect.y, 8 + progress * 24, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
    for (const text of match.texts) {
      const progress = 1 - (text.expiresAt - match.time) / text.duration;
      ctx.globalAlpha = Math.max(0, 1 - progress);
      ctx.fillStyle = text.color ?? '#fff';
      ctx.font = `700 ${text.size ?? 20}px Segoe UI, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(text.value, text.x, text.y - progress * 45);
      ctx.globalAlpha = 1;
    }
  }

  drawDebug(match) {
    const ctx = this.ctx;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.72)';
    ctx.fillRect(12, 12, 260, 112);
    ctx.fillStyle = '#9fe8ff';
    ctx.font = '13px Consolas, monospace';
    ctx.textAlign = 'left';
    const lines = [
      `tempo: ${match.time.toFixed(1)}s`,
      `entidades: ${match.entities.size}`,
      `projectiles: ${match.projectiles.length}`,
      `ataques: ${match.counters.attacks}`,
      `zoom: ${this.camera.zoom.toFixed(2)}`,
      `camera: ${Math.round(this.camera.x)}, ${Math.round(this.camera.y)}`,
    ];
    lines.forEach((line, i) => ctx.fillText(line, 22, 32 + i * 17));
  }
}
