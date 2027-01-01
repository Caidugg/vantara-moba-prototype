/** Pipeline de dano, cura, escudos e status. Toda mudança de vida passa por aqui. */
import { clamp } from '../core/math.js';

export function computeMitigatedDamage(amount, type, target, options = {}) {
  const flatPenetration = options.flatPenetration ?? 0;
  const percentPenetration = options.percentPenetration ?? 0;
  if (type === 'true') return Math.max(0, amount);
  if (type === 'magic') {
    const resistance = Math.max(0, target.magicResist * (1 - percentPenetration) - flatPenetration);
    return amount * (100 / (100 + Math.max(-100, resistance)));
  }
  if (type === 'physical') {
    const resistance = Math.max(0, target.armor * (1 - percentPenetration) - flatPenetration);
    return amount * (100 / (100 + Math.max(-100, resistance)));
  }
  return Math.max(0, amount);
}

/**
 * Aplica dano. Retorna { damage, absorbed, killed }.
 * Emite eventos 'damage' e 'death' pelo barramento da partida.
 */
export function dealDamage(match, source, target, rawAmount, type = 'physical', options = {}) {
  if (!target?.alive || !source) return { damage: 0, absorbed: 0, killed: false };
  if (target.invulnerableUntil > match.time) {
    match.events.emit('damage-blocked', { target: target.id, source: source.id });
    return { damage: 0, absorbed: 0, killed: false };
  }
  let amount = computeMitigatedDamage(rawAmount, type, target, options);
  if (options.crit) amount *= 1.75;
  let absorbed = 0;
  if (target.shield > 0 && target.shieldExpiresAt > match.time && !options.pierceShield) {
    absorbed = Math.min(target.shield, amount);
    target.shield -= absorbed;
    amount -= absorbed;
  }
  const applied = Math.min(target.health, amount);
  target.health -= applied;
  target.lastHitBy = source.id;
  target.lastDamageAt = match.time;
  match.events.emit('damage', {
    source: source.id, target: target.id, amount: applied, absorbed, type,
    x: target.x, y: target.y, critical: Boolean(options.crit),
  });
  const killed = target.health <= 0.0001;
  if (killed) killEntity(match, source, target);
  return { damage: applied, absorbed, killed };
}

export function healEntity(match, source, target, amount) {
  if (!target?.alive) return 0;
  const healed = Math.min(amount, target.maxHealth - target.health);
  target.health += healed;
  if (healed > 0) match.events.emit('heal', { source: source?.id, target: target.id, amount: healed, x: target.x, y: target.y });
  return healed;
}

export function grantShield(match, source, target, amount, duration = 4) {
  if (!target?.alive) return 0;
  if (target.shieldExpiresAt <= match.time) target.shield = 0;
  target.shield += amount;
  target.shieldExpiresAt = match.time + duration;
  match.events.emit('shield', { target: target.id, amount, x: target.x, y: target.y });
  return amount;
}

export function applyStatus(match, target, status, duration) {
  if (!target?.alive) return false;
  const until = match.time + duration;
  switch (status) {
    case 'stun':
      target.stunnedUntil = Math.max(target.stunnedUntil, until);
      target.rootedUntil = Math.max(target.rootedUntil, until);
      break;
    case 'root': target.rootedUntil = Math.max(target.rootedUntil, until); break;
    case 'silence': target.silencedUntil = Math.max(target.silencedUntil, until); break;
    case 'invisible': target.invisibleUntil = Math.max(target.invisibleUntil, until); break;
    default: break;
  }
  match.events.emit('status', { target: target.id, status, duration });
  return true;
}

export function killEntity(match, source, target) {
  if (!target.alive) return;
  target.alive = false;
  target.health = 0;
  target.targetId = null;
  target.respawnAt = match.time + target.respawnTime;
  if (source && source.id !== target.id && source.score) {
    source.score.kills = (source.score.kills ?? 0) + 1;
  }
  if (target.score) target.score.deaths = (target.score.deaths ?? 0) + 1;
  match.events.emit('death', { source: source?.id ?? null, target: target.id, x: target.x, y: target.y, team: target.team, kind: target.kind });
}

export function isStunned(entity, now) {
  return entity.stunnedUntil > now;
}

export function isRooted(entity, now) {
  return entity.rootedUntil > now;
}

export function manaSpend(entity, amount) {
  if (entity.mana < amount) return false;
  entity.mana -= amount;
  return true;
}

export function clampHealth(entity) {
  entity.health = clamp(entity.health, 0, entity.maxHealth);
}
