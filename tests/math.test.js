import test from 'node:test';
import assert from 'node:assert/strict';
import { clamp, distance, normalize, pointSegmentDistance, segmentCircleHit, resolveCircleRect } from '../src/core/math.js';
import { RNG } from '../src/core/rng.js';

test('clamp limites valores', () => {
  assert.equal(clamp(5, 0, 3), 3);
  assert.equal(clamp(-2, 0, 3), 0);
  assert.equal(clamp(1.5, 0, 3), 1.5);
});

test('normalize produz vetor unitário', () => {
  const vector = normalize(3, 4);
  assert.ok(Math.abs(Math.hypot(vector.x, vector.y) - 1) < 1e-9);
  assert.deepEqual(normalize(0, 0), { x: 0, y: 0 });
});

test('distância ponto-segmento detecta acerto de skillshot', () => {
  assert.equal(pointSegmentDistance(5, 2, 0, 0, 10, 0), 2);
  assert.ok(segmentCircleHit(0, 0, 100, 0, 50, 8, 10) !== null);
  assert.equal(segmentCircleHit(0, 0, 100, 0, 50, 30, 10), null);
});

test('colisão círculo-retângulo empurra para fora', () => {
  const result = resolveCircleRect(15, 15, 10, { x: 0, y: 0, w: 20, h: 20 });
  assert.equal(result.collided, true);
  assert.ok(Math.abs(result.y - 30) < 1e-6 || Math.abs(result.x - 30) < 1e-6 || Math.abs(result.x + 10) < 1e-6 || Math.abs(result.y + 10) < 1e-6);
  assert.equal(resolveCircleRect(50, 50, 5, { x: 0, y: 0, w: 20, h: 20 }).collided, false);
});

test('RNG determinístico reproduz a mesma sequência', () => {
  const a = new RNG(42);
  const b = new RNG(42);
  for (let i = 0; i < 10; i++) assert.equal(a.next(), b.next());
  assert.equal(distance(1, 1, 4, 5), 5);
});
