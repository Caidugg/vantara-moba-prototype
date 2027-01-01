import test from 'node:test';
import assert from 'node:assert/strict';
import { MAP, mirrorPoint, mirrorRect, isBlocked, resolveMovement, lanePath, pathLength } from '../src/map/map.js';

test('mapa tem três rotas conectando as bases', () => {
  for (const [lane, points] of Object.entries(MAP.lanes)) {
    assert.ok(points.length >= 5, `rota ${lane} curta demais`);
    assert.deepEqual(points[0], { x: MAP.bases.azure.x, y: MAP.bases.azure.y });
    assert.deepEqual(points[points.length - 1], { x: MAP.bases.ember.x, y: MAP.bases.ember.y });
    assert.ok(pathLength(points) > 2000);
  }
});

test('geometria espelhada por rotação de 180 graus', () => {
  const point = mirrorPoint(300, 700);
  assert.deepEqual(point, { x: 2100, y: 1700 });
  const rect = mirrorRect({ x: 100, y: 200, w: 50, h: 60 });
  assert.deepEqual(rect, { x: 2250, y: 2140, w: 50, h: 60 });
  for (const wall of MAP.walls) {
    const mirrored = mirrorRect(wall);
    assert.ok(MAP.walls.some((candidate) => JSON.stringify(candidate) === JSON.stringify(mirrored)), 'todo muro tem seu espelho');
  }
});

test('movimentação respeita limites e muros', () => {
  const inside = resolveMovement(1200, 1200, 25);
  assert.deepEqual(inside, { x: 1200, y: 1200, collided: false });
  const outside = resolveMovement(-100, 3000, 25);
  assert.ok(outside.x >= 65 && outside.y <= MAP.height - 65);
  const wall = MAP.walls[0];
  assert.equal(isBlocked(wall.x + wall.w / 2, wall.y + wall.h / 2, 10), true);
});

test('lanePath inverte a rota para a equipe Cinzenta', () => {
  const azure = lanePath('mid', 'azure');
  const ember = lanePath('mid', 'ember');
  assert.deepEqual(azure[0], ember[ember.length - 1]);
});
