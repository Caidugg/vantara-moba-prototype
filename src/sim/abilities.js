/** Execução de habilidades. Dados vêm dos campeões; execução é centralizada aqui. */
import { distance, angleTo, normalize, pointSegmentDistance } from '../core/math.js';
import { dealDamage, healEntity, grantShield, applyStatus, manaSpend } from './combat.js';
import { isHostile } from './entity.js';

export function castAbility(match, entity, cast) {
  if (!entity?.alive || entity.stunnedUntil > match.time || entity.silencedUntil > match.time) return false;
  const slot = cast.slot;
  const champ = entity.championData;
  const ability = champ?.abilities?.[slot];
  if (!ability) return false;
  const rank = entity.abilityRanks?.[slot] ?? 1;
  if ((entity.skillCooldowns[slot] ?? 0) > 0) return false;
  const cost = ability.cost?.[rank - 1] ?? ability.cost ?? 0;
  if (entity.mana < cost) return false;

  const ctx = { match, entity, cast, rank, ability };
  const handlers = ABILITY_HANDLERS[`${entity.championId}:${slot}`];
  if (!handlers) return false;

  const ok = handlers(ctx);
  if (!ok) return false;
  manaSpend(entity, cost);
  entity.skillCooldowns[slot] = ability.cooldown?.[rank - 1] ?? ability.cooldown ?? 5;
  match.counters.abilitiesCast++;
  match.events.emit('ability-cast', { entity: entity.id, slot, x: cast.x, y: cast.y });
  return true;
}

function enemiesInCircle(match, source, x, y, radius) {
  const out = [];
  for (const e of match.entities.values()) {
    if (!isHostile(source, e)) continue;
    if (distance(x, y, e.x, e.y) <= radius + e.radius) out.push(e);
  }
  return out;
}

function enemiesInLine(match, source, x, y, dirX, dirY, length, width) {
  const endX = x + dirX * length;
  const endY = y + dirY * length;
  const out = [];
  for (const e of match.entities.values()) {
    if (!isHostile(source, e)) continue;
    if (pointSegmentDistance(e.x, e.y, x, y, endX, endY) <= width + e.radius) out.push(e);
  }
  return out;
}

const ABILITY_HANDLERS = {
  'kael:Q': ({ match, entity, cast, rank }) => {
    const dir = normalize(cast.x - entity.x, cast.y - entity.y);
    if (dir.x === 0 && dir.y === 0) return false;
    const dmg = 70 + rank * 35 + entity.attackDamage * 0.8;
    for (const target of enemiesInLine(match, entity, entity.x, entity.y, dir.x, dir.y, 420, 70)) {
      dealDamage(match, entity, target, dmg, 'physical');
    }
    match.effects.push({ shape: 'line', x: entity.x, y: entity.y, x2: entity.x + dir.x * 420, y2: entity.y + dir.y * 420, color: '#8fdcff', width: 18, duration: 0.2, expiresAt: match.time + 0.2 });
    return true;
  },
  'kael:W': ({ match, entity, rank }) => {
    const amount = 60 + rank * 30 + entity.maxHealth * 0.08;
    grantShield(match, entity, entity, amount, 3);
    entity.buffs.push({ kind: 'fortify', expiresAt: match.time + 3, armor: 10 + rank * 8 });
    entity.armor += 10 + rank * 8;
    match.effects.push({ shape: 'circle', x: entity.x, y: entity.y, radius: 70, color: '#9ad6ff', duration: 0.4, expiresAt: match.time + 0.4 });
    return true;
  },
  'kael:E': ({ match, entity, cast, rank }) => {
    const dir = normalize(cast.x - entity.x, cast.y - entity.y);
    if (dir.x === 0 && dir.y === 0) return false;
    const dist = Math.min(320, distance(entity.x, entity.y, cast.x, cast.y));
    const nx = entity.x + dir.x * Math.max(140, dist);
    const ny = entity.y + dir.y * Math.max(140, dist);
    entity.x = nx; entity.y = ny;
    const dmg = 50 + rank * 25 + entity.attackDamage * 0.5;
    for (const target of enemiesInCircle(match, entity, nx, ny, 120)) {
      dealDamage(match, entity, target, dmg, 'physical');
    }
    match.effects.push({ shape: 'circle', x: nx, y: ny, radius: 120, color: '#dff6ff', duration: 0.25, expiresAt: match.time + 0.25 });
    return true;
  },
  'kael:R': ({ match, entity, rank }) => {
    const dmg = 140 + rank * 90 + entity.attackDamage * 1.1;
    for (const target of enemiesInCircle(match, entity, entity.x, entity.y, 260)) {
      dealDamage(match, entity, target, dmg, 'physical');
      applyStatus(match, target, 'stun', 0.8 + rank * 0.2);
    }
    match.effects.push({ shape: 'circle', x: entity.x, y: entity.y, radius: 260, color: '#fff0a8', duration: 0.5, expiresAt: match.time + 0.5 });
    return true;
  },

  'nyra:Q': ({ match, entity, cast, rank }) => {
    const dir = normalize(cast.x - entity.x, cast.y - entity.y);
    if (dir.x === 0 && dir.y === 0) return false;
    const dmg = 75 + rank * 40 + entity.abilityPower * 0.7;
    match.spawnProjectile({
      source: entity, angle: Math.atan2(dir.y, dir.x), speed: 980, radius: 18, life: 1.2, maxDistance: 760,
      kind: 'nyra-q', effects: [{ kind: 'damage', value: dmg, damageType: 'magic' }],
    });
    return true;
  },
  'nyra:W': ({ match, entity, cast, rank }) => {
    const x = cast.x, y = cast.y;
    const dmg = 60 + rank * 35 + entity.abilityPower * 0.6;
    for (const target of enemiesInCircle(match, entity, x, y, 170)) {
      dealDamage(match, entity, target, dmg, 'magic');
      applyStatus(match, target, 'root', 1.0 + rank * 0.15);
    }
    match.effects.push({ shape: 'circle', x, y, radius: 170, color: '#ff99c8', duration: 0.45, expiresAt: match.time + 0.45 });
    return true;
  },
  'nyra:E': ({ match, entity, rank }) => {
    const amount = 55 + rank * 30 + entity.abilityPower * 0.45;
    grantShield(match, entity, entity, amount, 2.5);
    entity.moveSpeed += 40;
    entity.buffs.push({ kind: 'haste', expiresAt: match.time + 2, moveSpeed: 40 });
    match.effects.push({ shape: 'circle', x: entity.x, y: entity.y, radius: 80, color: '#ffd0e6', duration: 0.3, expiresAt: match.time + 0.3 });
    return true;
  },
  'nyra:R': ({ match, entity, cast, rank }) => {
    const dir = normalize(cast.x - entity.x, cast.y - entity.y);
    if (dir.x === 0 && dir.y === 0) return false;
    const dmg = 160 + rank * 100 + entity.abilityPower * 0.9;
    for (const target of enemiesInLine(match, entity, entity.x, entity.y, dir.x, dir.y, 820, 95)) {
      dealDamage(match, entity, target, dmg, 'magic');
      applyStatus(match, target, 'stun', 0.6);
    }
    match.effects.push({ shape: 'line', x: entity.x, y: entity.y, x2: entity.x + dir.x * 820, y2: entity.y + dir.y * 820, color: '#ff7eb8', width: 28, duration: 0.35, expiresAt: match.time + 0.35 });
    return true;
  },
};
