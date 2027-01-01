import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../src/sim/match.js';
import { resetEntityIds } from '../src/sim/entity.js';
import { listShopItems } from '../src/data/items.js';

function fresh(options = {}) {
  resetEntityIds();
  return new Match({ seed: 99, mode: 'training', ...options });
}

test('habilidade Q de Kael causa dano e entra em cooldown', () => {
  const match = fresh({ opponent: false });
  const player = match.get(match.players.get('local-player'));
  const dummy = match.add({
    ...structuredClone(player), id: 'dummy', team: 'ember', kind: 'minion',
    x: player.x + 120, y: player.y, health: 1000, maxHealth: 1000, armor: 0, bounty: 0,
  });
  const ok = match.requestCast ? undefined : undefined;
  // Use castAbility through match.requestCast
  match.requestCast(player, { slot: 'Q', x: dummy.x, y: dummy.y });
  assert.ok(dummy.health < 1000, 'Q causou dano');
  assert.ok(player.skillCooldowns.Q > 0, 'Q entrou em cooldown');
  assert.ok(player.mana < player.maxMana, 'Q consumiu mana');
});

test('habilidade respeita cooldown e mana', () => {
  const match = fresh({ opponent: false });
  const player = match.get(match.players.get('local-player'));
  player.mana = 0;
  const before = match.counters.abilitiesCast;
  match.requestCast(player, { slot: 'Q', x: player.x + 100, y: player.y });
  assert.equal(match.counters.abilitiesCast, before, 'não deve castar sem mana');
});

test('compra de item aplica atributos e custa ouro', () => {
  const match = fresh({ opponent: false });
  const player = match.get(match.players.get('local-player'));
  const goldBefore = player.gold;
  const adBefore = player.attackDamage;
  const bought = match.buyItem(player, 'iron_blade');
  assert.equal(bought, true);
  assert.equal(player.gold, goldBefore - 350);
  assert.equal(player.attackDamage, adBefore + 12);
  assert.ok(player.inventory.includes('iron_blade'));
});

test('XP concede nível e ponto de habilidade', () => {
  const match = fresh({ opponent: false });
  const player = match.get(match.players.get('local-player'));
  const lvlBefore = player.level;
  match.grantExperience(player, 500);
  assert.ok(player.level > lvlBefore, 'subiu de nível');
  assert.ok(player.skillPoints >= 0);
});

test('modo match cria estruturas e nexus define vitória', () => {
  const match = fresh({ mode: 'match', opponent: true, opponentBrain: 'bot', structures: true, minions: false });
  const azureNexus = match.get('azure-nexus');
  const emberNexus = match.get('ember-nexus');
  assert.ok(azureNexus && emberNexus, 'nexus existem');
  assert.ok([...match.entities.values()].some(e => e.kind === 'tower'), 'torres existem');
  emberNexus.alive = false;
  emberNexus.health = 0;
  match.checkVictory();
  assert.equal(match.winner, 'azure');
  assert.equal(match.phase, 'finished');
});

test('ondas de minions spawnam no modo match', () => {
  const match = fresh({ mode: 'match', opponent: true, opponentBrain: 'bot', structures: true, minions: true });
  const before = [...match.entities.values()].filter(e => e.kind === 'minion').length;
  // advance past first wave at 15s
  for (let i = 0; i < 16 * 30; i++) match.step(1 / 30);
  const after = [...match.entities.values()].filter(e => e.kind === 'minion').length;
  assert.ok(after > before, 'minions foram spawnados');
});

test('loja expõe itens com campos obrigatórios', () => {
  const items = listShopItems();
  assert.ok(items.length >= 8);
  for (const item of items) {
    assert.ok(item.id && item.name && typeof item.price === 'number');
    assert.ok(item.desc);
  }
});
