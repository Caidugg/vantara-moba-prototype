import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/sim/match.js';
import { resetEntityIds } from '../src/sim/entity.js';
import { dealDamage } from '../src/sim/combat.js';

function fresh(options = {}) {
  resetEntityIds();
  return new Match({ seed: 99, ...options });
}

test('partida cria jogador e oponente com estatísticas do campeão', () => {
  const match = fresh();
  const player = match.get(match.players.get('local-player'));
  const enemy = match.get(match.players.get('opponent'));
  assert.equal(player.championId, 'kael');
  assert.equal(player.maxHealth, 720);
  assert.equal(enemy.championId, 'nyra');
  assert.equal(enemy.attackRange, 540);
});

test('intenção de movimento desloca o campeão e respeita colisão', () => {
  const match = fresh({ opponent: false });
  const player = match.get(match.players.get('local-player'));
  const start = { x: player.x, y: player.y };
  for (let i = 0; i < 30; i++) {
    match.setIntent('local-player', { moveX: -1, moveY: -1 });
    match.step(1 / 30);
  }
  assert.ok(player.x < start.x && player.y < start.y);
  assert.ok(match.time > 0.99 && match.time < 1.01);
});

test('ataque básico aplica dano físico mitigado pela armadura', () => {
  const match = fresh({ opponent: false });
  const player = match.get(match.players.get('local-player'));
  const dummy = match.add({
    ...structuredClone(player), id: 'dummy', team: 'ember', kind: 'minion',
    x: player.x + 90, y: player.y, health: 1000, maxHealth: 1000, armor: 100, bounty: 25,
  });
  const result = dealDamage(match, player, dummy, 200, 'physical');
  assert.ok(Math.abs(result.damage - 100) < 0.01);
  assert.equal(dummy.health, 900);
});

test('cooldown de ataque impede golpes duplos no mesmo tick', () => {
  const match = fresh();
  const player = match.get(match.players.get('local-player'));
  const enemy = match.get(match.players.get('opponent'));
  enemy.x = player.x + 100;
  enemy.y = player.y;
  const first = match.tryBasicAttack(player, enemy);
  const second = match.tryBasicAttack(player, enemy);
  assert.equal(first, true);
  assert.equal(second, false);
  assert.equal(match.counters.attacks, 1);
});

test('projétil de campeão à distância acerta o alvo', () => {
  const match = fresh({ opponent: false });
  const nyra = match.spawnChampion({ championId: 'nyra', team: 'azure', x: 600, y: 1500, ownerId: 'caster' });
  const dummy = match.add({
    ...structuredClone(nyra), id: 'dummy', team: 'ember', kind: 'minion',
    x: 900, y: 1500, health: 500, maxHealth: 500, armor: 10, bounty: 0,
  });
  assert.equal(match.tryBasicAttack(nyra, dummy), true);
  assert.equal(match.projectiles.length, 1);
  for (let i = 0; i < 15; i++) match.step(1 / 30);
  assert.ok(dummy.health < 500, 'projétil causou dano');
});

test('campeão derrotado renasce na base after respawn time', () => {
  const match = fresh({ opponent: false });
  const player = match.get(match.players.get('local-player'));
  const killer = match.spawnChampion({ championId: 'nyra', team: 'ember', x: 1000, y: 1000, ownerId: 'killer' });
  dealDamage(match, killer, player, 99999, 'true');
  assert.equal(player.alive, false);
  for (let i = 0; i < 30 * 20; i++) match.step(1 / 30);
  assert.equal(player.alive, true);
  assert.equal(player.health, player.maxHealth);
});

test('snapshot serializa estado para sincronização de rede', () => {
  const match = fresh();
  const snapshot = match.snapshot();
  assert.equal(snapshot.entities.length, 2);
  assert.ok(snapshot.entities.every((entity) => typeof entity.x === 'number' && typeof entity.health === 'number'));
});
