/** Utilitários matemáticos puros, compartilhados por simulação, IA e renderização. */

export const TAU = Math.PI * 2;

export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

export function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function inverseLerp(a, b, value) {
  return a === b ? 0 : clamp((value - a) / (b - a), 0, 1);
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function distanceSq(ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  return dx * dx + dy * dy;
}

export function normalize(x, y) {
  const length = Math.hypot(x, y);
  return length > 0.00001 ? { x: x / length, y: y / length } : { x: 0, y: 0 };
}

export function angleTo(ax, ay, bx, by) {
  return Math.atan2(by - ay, bx - ax);
}

/** Move um ângulo em direção a outro, respeitando a velocidade máxima em radianos. */
export function rotateTowards(current, target, maxStep) {
  let delta = ((target - current + Math.PI) % TAU + TAU) % TAU - Math.PI;
  return current + clamp(delta, -maxStep, maxStep);
}

/** Distância mínima entre um ponto e um segmento. Usado para colisão de skillshots. */
export function pointSegmentDistance(px, py, ax, ay, bx, by) {
  const abx = bx - ax;
  const aby = by - ay;
  const lengthSq = abx * abx + aby * aby;
  if (lengthSq === 0) return distance(px, py, ax, ay);
  const t = clamp(((px - ax) * abx + (py - ay) * aby) / lengthSq, 0, 1);
  return distance(px, py, ax + abx * t, ay + aby * t);
}

/** Interseção de segmento com círculo; retorna a distância ao longo do segmento ou null. */
export function segmentCircleHit(ax, ay, bx, by, cx, cy, radius) {
  const dx = bx - ax;
  const dy = by - ay;
  const fx = ax - cx;
  const fy = ay - cy;
  const a = dx * dx + dy * dy;
  if (a < 0.000001) return distanceSq(ax, ay, cx, cy) <= radius * radius ? 0 : null;
  const b = 2 * (fx * dx + fy * dy);
  const c = fx * fx + fy * fy - radius * radius;
  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return null;
  const root = Math.sqrt(discriminant);
  const t1 = (-b - root) / (2 * a);
  const t2 = (-b + root) / (2 * a);
  if (t1 >= 0 && t1 <= 1) return t1;
  if (t2 >= 0 && t2 <= 1) return t2;
  return null;
}

export function circleRectCollide(cx, cy, radius, rect) {
  const nearestX = clamp(cx, rect.x, rect.x + rect.w);
  const nearestY = clamp(cy, rect.y, rect.y + rect.h);
  const dx = cx - nearestX;
  const dy = cy - nearestY;
  return dx * dx + dy * dy < radius * radius;
}

/** Empurra um círculo para fora de um retângulo. Retorna a posição corrigida. */
export function resolveCircleRect(cx, cy, radius, rect) {
  const nearestX = clamp(cx, rect.x, rect.x + rect.w);
  const nearestY = clamp(cy, rect.y, rect.y + rect.h);
  let dx = cx - nearestX;
  let dy = cy - nearestY;
  const sq = dx * dx + dy * dy;
  if (sq >= radius * radius) return { x: cx, y: cy, collided: false };
  if (sq > 0.000001) {
    const d = Math.sqrt(sq);
    const push = radius - d;
    return { x: cx + (dx / d) * push, y: cy + (dy / d) * push, collided: true };
  }
  // Centro dentro do retângulo: escolhe a saída mais curta.
  const left = cx - rect.x;
  const right = rect.x + rect.w - cx;
  const top = cy - rect.y;
  const bottom = rect.y + rect.h - cy;
  const min = Math.min(left, right, top, bottom);
  if (min === left) return { x: rect.x - radius, y: cy, collided: true };
  if (min === right) return { x: rect.x + rect.w + radius, y: cy, collided: true };
  if (min === top) return { x: cx, y: rect.y - radius, collided: true };
  return { x: cx, y: rect.y + rect.h + radius, collided: true };
}

export function inCircle(x, y, cx, cy, radius) {
  return distanceSq(x, y, cx, cy) <= radius * radius;
}

export function formatNumber(value) {
  return Math.round(value).toString();
}
