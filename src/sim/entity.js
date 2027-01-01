/** Modelo de entidade da simulação. Plain objects para facilitar snapshot de rede. */
import { MAP } from '../map/map.js';

let nextId = 1;

export function resetEntityIds() {
  nextId = 1;
}

export function makeEntity(config) {
  return {
    id: config.id ?? `e${nextId++}`,
    kind: config.kind ?? 'unit',          // champion | minion | monster | tower | structure | ward
    team: config.team ?? 'neutral',
    name: config.name ?? 'Entidade',
    championId: config.championId ?? null,
    ownerId: config.ownerId ?? null,
    lane: config.lane ?? null,
    x: config.x ?? 0,
    y: config.y ?? 0,
    facing: config.facing ?? 0,
    radius: config.radius ?? 24,
    alive: true,
    health: config.health ?? 100,
    maxHealth: config.maxHealth ?? 100,
    healthRegen: config.healthRegen ?? 5,
    mana: config.mana ?? 0,
    maxMana: config.maxMana ?? 0,
    manaRegen: config.manaRegen ?? 0,
    attackDamage: config.attackDamage ?? 20,
    abilityPower: config.abilityPower ?? 0,
    armor: config.armor ?? 10,
    magicResist: config.magicResist ?? 10,
    moveSpeed: config.moveSpeed ?? 0,
    attackRange: config.attackRange ?? 150,
    attackSpeed: config.attackSpeed ?? 1,
    attackCooldown: 0,
    visionRange: config.visionRange ?? 500,
    level: config.level ?? 1,
    experience: 0,
    gold: config.gold ?? 0,
    bounty: config.bounty ?? 0,
    respawnAt: 0,
    respawnTime: config.respawnTime ?? 20,
    targetId: null,
    buffs: [],
    shield: 0,
    shieldExpiresAt: 0,
    invulnerableUntil: 0,
    lastHitBy: null,
    lastDamageAt: 0,
    stunnedUntil: 0,
    rootedUntil: 0,
    silencedUntil: 0,
    invisibleUntil: 0,
    path: config.path ?? null,
    pathIndex: config.pathIndex ?? 0,
    campId: config.campId ?? null,
    spawnAt: config.spawnAt ?? 0,
    inventory: Array(6).fill(null),
    wardSlot: null,
    runes: config.runes ?? null,
    statsBonus: { attackDamage: 0, abilityPower: 0, armor: 0, magicResist: 0, moveSpeed: 0, attackSpeed: 0, maxHealth: 0 },
    skillCooldowns: { Q: 0, W: 0, E: 0, R: 0 },
    abilityRanks: { Q: 1, W: 0, E: 0, R: 0 },
    skillPoints: 0,
    resource: config.resource ?? null,
    resourceMax: config.resourceMax ?? 0,
    transformation: null,
    structureTier: config.structureTier ?? null,
    score: { kills: 0, deaths: 0, assists: 0, minions: 0, jungle: 0 },
  };
}

export function serializeEntity(entity) {
  return {
    id: entity.id, kind: entity.kind, team: entity.team, name: entity.name,
    championId: entity.championId, ownerId: entity.ownerId, lane: entity.lane,
    x: Math.round(entity.x * 10) / 10, y: Math.round(entity.y * 10) / 10,
    facing: Math.round(entity.facing * 100) / 100,
    radius: entity.radius, alive: entity.alive,
    health: Math.round(entity.health), maxHealth: entity.maxHealth,
    mana: Math.round(entity.mana), maxMana: entity.maxMana,
    level: entity.level, shield: Math.round(entity.shield),
    stunned: entity.stunnedUntil > 0,
    invisible: entity.invisibleUntil > 0,
    transformation: entity.transformation,
    resource: entity.resource, resourceMax: entity.resourceMax,
    inventory: entity.inventory, wardSlot: entity.wardSlot,
    skillCooldowns: entity.skillCooldowns,
    score: entity.score,
  };
}

export function isHostile(a, b) {
  if (!b || !b.alive) return false;
  if (a.team === 'neutral' || b.team === 'neutral') return true;
  return a.team !== b.team;
}

export function basePosition(team) {
  return MAP.bases[team] ?? MAP.center;
}
