/**
 * Mapa competitivo "Fenda de Vantara".
 * Geometria simétrica por rotação de 180°: o lado Luminoso espelha o lado Cinzento.
 * Toda a navegação (jogadores, minions, bots) usa as mesmas listas de waypoints.
 */
import { clamp, circleRectCollide, resolveCircleRect, distanceSq } from '../core/math.js';

export const MAP = {
  id: 'fenda-de-vantara',
  name: 'Fenda de Vantara',
  width: 2400,
  height: 2400,
  center: { x: 1200, y: 1200 },
  bases: {
    azure: { x: 320, y: 2080, name: 'Cidadela da Aurora' },
    ember: { x: 2080, y: 320, name: 'Fortaleza das Cinzas' },
  },
  lanes: {
    top: [
      { x: 320, y: 2080 }, { x: 250, y: 1650 }, { x: 250, y: 950 },
      { x: 420, y: 420 }, { x: 950, y: 250 }, { x: 1650, y: 250 }, { x: 2080, y: 320 },
    ],
    mid: [
      { x: 320, y: 2080 }, { x: 620, y: 1780 }, { x: 950, y: 1450 },
      { x: 1200, y: 1200 }, { x: 1450, y: 950 }, { x: 1780, y: 620 }, { x: 2080, y: 320 },
    ],
    bottom: [
      { x: 320, y: 2080 }, { x: 950, y: 2150 }, { x: 1650, y: 2150 },
      { x: 2150, y: 1650 }, { x: 2150, y: 950 }, { x: 2080, y: 320 },
    ],
  },
  // Selva: pares espelhados. Cada acampamento tem nível de dificuldade e tempo de respawn.
  jungleCamps: [
    { id: 'sentinela-azul', name: 'Sentinela de Prisma', teamSide: 'azure', x: 760, y: 1500, type: 'blue', level: 1, respawn: 90, maxHealth: 620 },
    { id: 'sentinela-vermelho', name: 'Devorador de Brasas', teamSide: 'ember', x: 1640, y: 900, type: 'red', level: 1, respawn: 90, maxHealth: 680 },
    { id: 'lobos-azul', name: 'Matilha de Eco', teamSide: 'azure', x: 640, y: 1150, type: 'wolves', level: 2, respawn: 75, maxHealth: 480 },
    { id: 'lobos-vermelho', name: 'Matilha de Fagulhas', teamSide: 'ember', x: 1760, y: 1250, type: 'wolves', level: 2, respawn: 75, maxHealth: 480 },
    { id: 'golem-azul', name: 'Golem de Rocha-Viva', teamSide: 'azure', x: 1030, y: 1760, type: 'golem', level: 2, respawn: 80, maxHealth: 720 },
    { id: 'golem-vermelho', name: 'Golem de Cinza-Viva', teamSide: 'ember', x: 1370, y: 640, type: 'golem', level: 2, respawn: 80, maxHealth: 720 },
    { id: 'aracne-azul', name: 'Aracne Cristalina', teamSide: 'azure', x: 1320, y: 1830, type: 'spider', level: 3, respawn: 85, maxHealth: 850 },
    { id: 'aracne-vermelho', name: 'Aracne Vulcânica', teamSide: 'ember', x: 1080, y: 570, type: 'spider', level: 3, respawn: 85, maxHealth: 850 },
    { id: 'caçador-azul', name: 'Caçador do Vale', teamSide: 'azure', x: 1640, y: 1680, type: 'hunter', level: 3, respawn: 100, maxHealth: 940 },
    { id: 'caçador-vermelho', name: 'Caçador da Fenda', teamSide: 'ember', x: 760, y: 720, type: 'hunter', level: 3, respawn: 100, maxHealth: 940 },
  ],
  objectives: [
    {
      id: 'serpente-do-abismo', name: 'Serpente do Abismo', kind: 'dragon', x: 1760, y: 1760,
      radius: 110, spawnAt: 180, respawn: 210, maxHealth: 2600,
    },
    {
      id: 'colosso-de-cristal', name: 'Colosso de Cristal', kind: 'baron', x: 640, y: 640,
      radius: 120, spawnAt: 420, respawn: 300, maxHealth: 3900,
    },
  ],
  /* Muros em retângulos. A simulação usa esta lista para colisão e linha de visão;
     o renderizador usa a mesma lista, garantindo coerência entre visual e lógica. */
  walls: [],
  river: { x: 1200, y: 1200, width: 200, angle: Math.PI / 4 },
};

// Metade dos muros é declarada e depois espelhada, garantindo simetria perfeita.
const halfWalls = [
  { x: 560, y: 560, w: 150, h: 210 },
  { x: 830, y: 430, w: 210, h: 120 },
  { x: 430, y: 830, w: 120, h: 210 },
  { x: 600, y: 900, w: 90, h: 170 },
  { x: 900, y: 600, w: 170, h: 90 },
  { x: 800, y: 990, w: 120, h: 100 },
  { x: 990, y: 800, w: 100, h: 120 },
  { x: 560, y: 1250, w: 110, h: 160 },
  { x: 1250, y: 560, w: 160, h: 110 },
  { x: 880, y: 1300, w: 140, h: 90 },
  { x: 1300, y: 880, w: 90, h: 140 },
  { x: 1150, y: 1550, w: 100, h: 90 },
  { x: 1550, y: 1150, w: 90, h: 100 },
];

export function mirrorPoint(x, y) {
  return { x: MAP.width - x, y: MAP.height - y };
}

export function mirrorRect(rect) {
  return { x: MAP.width - rect.x - rect.w, y: MAP.height - rect.y - rect.h, w: rect.w, h: rect.h };
}

MAP.walls = [...halfWalls, ...halfWalls.map(mirrorRect)];

/** Retorna verdadeiro se o círculo colide com algum muro ou com os limites do mapa. */
export function isBlocked(x, y, radius) {
  if (x - radius < 40 || y - radius < 40 || x + radius > MAP.width - 40 || y + radius > MAP.height - 40) return true;
  return MAP.walls.some((wall) => circleRectCollide(x, y, radius, wall));
}

/** Corrige a posição do círculo contra muros e limites. */
export function resolveMovement(x, y, radius) {
  let result = { x, y, collided: false };
  result.x = clamp(result.x, 40 + radius, MAP.width - 40 - radius);
  result.y = clamp(result.y, 40 + radius, MAP.height - 40 - radius);
  for (const wall of MAP.walls) {
    const corrected = resolveCircleRect(result.x, result.y, radius, wall);
    if (corrected.collided) {
      result = { x: corrected.x, y: corrected.y, collided: true };
    }
  }
  return result;
}

/** Segmento de reta sem interceptar muros (usado por projectiles e visão). */
export function hasLineOfSight(ax, ay, bx, by) {
  const steps = Math.ceil(Math.hypot(bx - ax, by - ay) / 24);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const x = ax + (bx - ax) * t;
    const y = ay + (by - ay) * t;
    if (MAP.walls.some((wall) => x >= wall.x && x <= wall.x + wall.w && y >= wall.y && y <= wall.y + wall.h)) return false;
  }
  return true;
}

/** Comprimento total de um caminho de waypoints. */
export function pathLength(points) {
  let length = 0;
  for (let i = 1; i < points.length; i++) length += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return length;
}

/** Posição sobre o caminho a uma distância dada do início. */
export function pointOnPath(points, distanceAlong) {
  let remaining = distanceAlong;
  for (let i = 1; i < points.length; i++) {
    const from = points[i - 1];
    const to = points[i];
    const segment = Math.hypot(to.x - from.x, to.y - from.y);
    if (remaining <= segment) {
      const t = segment === 0 ? 0 : remaining / segment;
      return { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t, segmentIndex: i - 1 };
    }
    remaining -= segment;
  }
  return { ...points[points.length - 1], segmentIndex: points.length - 2 };
}

/** Waypoint mais próximo de uma posição (usado para inserir minions/bots na rota). */
export function nearestWaypoint(points, x, y) {
  let best = 0;
  let bestDistance = Infinity;
  for (let i = 0; i < points.length; i++) {
    const d = distanceSq(x, y, points[i].x, points[i].y);
    if (d < bestDistance) {
      bestDistance = d;
      best = i;
    }
  }
  return best;
}

/** Direção de um lado para o outro em uma rota. */
export function lanePath(lane, team) {
  const points = MAP.lanes[lane];
  return team === 'ember' ? points.slice().reverse() : points;
}
