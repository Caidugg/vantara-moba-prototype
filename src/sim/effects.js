/** Resolvedor de efeitos compartilhado por ataques básicos e habilidades. */
import { dealDamage, healEntity, grantShield, applyStatus, computeMitigatedDamage } from './combat.js';

/**
 * Aplica uma lista declarativa de efeitos.
 * Formato: { kind: 'damage'|'heal'|'shield'|'status'|'resource', ... }
 */
export function applyEffects(match, source, target, effects, context = {}) {
  const results = [];
  for (const effect of effects ?? []) {
    switch (effect.kind) {
      case 'damage': {
        const raw = resolveValue(effect.value, source, context);
        const type = effect.damageType ?? 'physical';
        const result = dealDamage(match, source, target, raw, type, {
          crit: Boolean(effect.crit),
          flatPenetration: resolveValue(effect.flatPenetration ?? 0, source, context),
          percentPenetration: effect.percentPenetration ?? 0,
        });
        results.push(result);
        break;
      }
      case 'heal':
        results.push(healEntity(match, source, target, resolveValue(effect.value, source, context)));
        break;
      case 'shield':
        results.push(grantShield(match, source, target, resolveValue(effect.value, source, context), effect.duration ?? 4));
        break;
      case 'status':
        results.push(applyStatus(match, target, effect.status, effect.duration ?? 1));
        break;
      default:
        break;
    }
  }
  return results;
}

export function resolveValue(value, source, context = {}) {
  if (typeof value === 'number') return value;
  if (typeof value === 'function') return value(source, context);
  if (value?.stat) {
    const base = source?.[value.stat] ?? 0;
    const ratio = value.ratio ?? 1;
    const flat = value.flat ?? 0;
    return base * ratio + flat;
  }
  return 0;
}

export function previewDamage(source, target, raw, type = 'physical') {
  return computeMitigatedDamage(raw, type, target);
}
