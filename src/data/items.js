/** Definições de itens. Dados separados da lógica para balanceamento. */
export const ITEMS = {
  iron_blade: {
    id: 'iron_blade', name: 'Lâmina de Ferro', tier: 'basic', category: 'offensive',
    price: 350, stats: { attackDamage: 12 }, recipe: [], passive: null, active: null,
    desc: 'Aumenta dano de ataque.',
  },
  vitality_gem: {
    id: 'vitality_gem', name: 'Gema Vital', tier: 'basic', category: 'defensive',
    price: 300, stats: { maxHealth: 180 }, recipe: [], passive: null, active: null,
    desc: 'Aumenta vida máxima.',
  },
  focus_crystal: {
    id: 'focus_crystal', name: 'Cristal de Foco', tier: 'basic', category: 'magic',
    price: 350, stats: { abilityPower: 20 }, recipe: [], passive: null, active: null,
    desc: 'Aumenta poder de habilidade.',
  },
  swift_boots: {
    id: 'swift_boots', name: 'Botas Ligeiras', tier: 'basic', category: 'mobility',
    price: 300, stats: { moveSpeed: 35 }, recipe: [], passive: null, active: null, unique: 'boots',
    desc: 'Aumenta velocidade de movimento.',
  },
  warding_charm: {
    id: 'warding_charm', name: 'Amuleto de Vigia', tier: 'basic', category: 'utility',
    price: 150, stats: {}, recipe: [], passive: { kind: 'vision', value: 120 }, active: null,
    desc: 'Aumenta alcance de visão.',
  },
  steel_plate: {
    id: 'steel_plate', name: 'Placa de Aço', tier: 'basic', category: 'defensive',
    price: 300, stats: { armor: 20 }, recipe: [], passive: null, active: null,
    desc: 'Aumenta armadura.',
  },
  rune_cloak: {
    id: 'rune_cloak', name: 'Manto Rúnico', tier: 'basic', category: 'defensive',
    price: 300, stats: { magicResist: 20 }, recipe: [], passive: null, active: null,
    desc: 'Aumenta resistência mágica.',
  },
  storm_edge: {
    id: 'storm_edge', name: 'Gume da Tempestade', tier: 'legendary', category: 'offensive',
    price: 1100, stats: { attackDamage: 35, attackSpeed: 0.2 }, recipe: ['iron_blade', 'iron_blade'],
    passive: { kind: 'onHit', value: 15, damageType: 'magic', desc: 'Ataques causam +15 dano mágico.' },
    active: null, desc: 'Ataques rápidos com dano adicional mágico.',
  },
  bulwark_heart: {
    id: 'bulwark_heart', name: 'Coração de Baluarte', tier: 'legendary', category: 'defensive',
    price: 1100, stats: { maxHealth: 350, armor: 30 }, recipe: ['vitality_gem', 'steel_plate'],
    passive: { kind: 'regen', value: 8, desc: 'Regenera 8 de vida/s.' },
    active: null, desc: 'Grande resistência física e sustentação.',
  },
  arcanum_scepter: {
    id: 'arcanum_scepter', name: 'Cetro Arcano', tier: 'legendary', category: 'magic',
    price: 1150, stats: { abilityPower: 65, maxMana: 200 }, recipe: ['focus_crystal', 'focus_crystal'],
    passive: { kind: 'spellBurst', value: 0.08, desc: 'Habilidades causam +8% da vida atual do alvo como dano mágico (máx. 60 vs monstros).' },
    active: null, desc: 'Amplifica dano mágico de habilidades.',
  },
  vanguard_aegis: {
    id: 'vanguard_aegis', name: 'Égide da Vanguarda', tier: 'legendary', category: 'defensive',
    price: 1050, stats: { maxHealth: 250, magicResist: 35 }, recipe: ['vitality_gem', 'rune_cloak'],
    passive: { kind: 'shieldOnLow', value: 120, cooldown: 30, desc: 'Abaixo de 35% de vida, ganha escudo de 120 (30s).' },
    active: null, desc: 'Proteção mágica com escudo de emergência.',
  },
  strider_greaves: {
    id: 'strider_greaves', name: 'Grevas do Andarilho', tier: 'legendary', category: 'mobility',
    price: 900, stats: { moveSpeed: 55, armor: 15 }, recipe: ['swift_boots', 'steel_plate'],
    passive: null, active: { kind: 'dash', value: 220, cooldown: 45, desc: 'Avança 220 unidades (45s).' },
    unique: 'boots', desc: 'Mobilidade com investida ativa.',
  },
};

export function getItem(id) {
  return ITEMS[id] ?? null;
}

export function listShopItems() {
  return Object.values(ITEMS);
}
