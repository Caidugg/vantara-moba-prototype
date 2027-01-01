/**
 * Definições de campeões. Dados orientam simulação, UI e balanceamento.
 * FASE 1-2: 2 campeões completos e jogáveis; estrutura pronta para expansão a 20.
 */
export const CHAMPIONS = {
  kael: {
    id: 'kael', name: 'Kael', title: 'A Lâmina da Aurora', role: 'Lutador', className: 'Lutador',
    visual: { primary: '#6fd6ff', secondary: '#1b3f66', accent: '#eafcff', shape: 'blade' },
    lore: 'Um duelista que canaliza luz cristalina em golpes precisos.',
    baseStats: {
      health: 720, healthPerLevel: 92, healthRegen: 7, mana: 340, manaPerLevel: 42, manaRegen: 8,
      attackDamage: 64, attackDamagePerLevel: 3.8, armor: 34, armorPerLevel: 4, magicResist: 32, magicResistPerLevel: 1.3,
      attackRange: 150, attackSpeed: 0.68, attackSpeedPerLevel: 0.025, moveSpeed: 345,
    },
    attack: { projectile: false },
    passive: { id: 'sun_edge', name: 'Gume Solar', desc: 'A cada 3 ataques, causa 20 (+10% AD) de dano mágico bônus.' },
    abilities: {
      Q: { id: 'kael-q', name: 'Corte Ascendente', type: 'line', cost: [45, 50, 55, 60, 65], cooldown: [7, 6.5, 6, 5.5, 5], desc: 'Corta em linha, causando dano físico.' },
      W: { id: 'kael-w', name: 'Baluarte de Luz', type: 'self', cost: [50, 50, 50, 50, 50], cooldown: [12, 11, 10, 9, 8], desc: 'Ganha escudo e armadura temporária.' },
      E: { id: 'kael-e', name: 'Investida Prismática', type: 'dash', cost: [35, 35, 35, 35, 35], cooldown: [10, 9, 8, 7, 6], desc: 'Avança e causa dano em área no destino.' },
      R: { id: 'kael-r', name: 'Aurora Final', type: 'area', cost: [100, 100, 100], cooldown: [90, 75, 60], desc: 'Explosão ao redor que causa dano e atordoa.' },
    },
  },
  nyra: {
    id: 'nyra', name: 'Nyra', title: 'A Tecelã de Cinzas', role: 'Maga', className: 'Mago',
    visual: { primary: '#ff8fb1', secondary: '#5b2349', accent: '#ffe9f4', shape: 'orb' },
    lore: 'Uma maga que tece brasas e cinzas em feitiços devastadores.',
    baseStats: {
      health: 590, healthPerLevel: 78, healthRegen: 5.5, mana: 480, manaPerLevel: 55, manaRegen: 10,
      attackDamage: 52, attackDamagePerLevel: 2.6, armor: 22, armorPerLevel: 3.2, magicResist: 34, magicResistPerLevel: 1.2,
      attackRange: 540, attackSpeed: 0.66, attackSpeedPerLevel: 0.02, moveSpeed: 335,
    },
    attack: { projectile: true, speed: 900 },
    passive: { id: 'ember_mark', name: 'Marca de Brasa', desc: 'Habilidades marcam alvo; próximo ataque causa 15 (+20% AP) dano mágico bônus.' },
    abilities: {
      Q: { id: 'nyra-q', name: 'Orbe de Cinzas', type: 'skillshot', cost: [55, 60, 65, 70, 75], cooldown: [6, 5.5, 5, 4.5, 4], desc: 'Dispara um orbe mágico.' },
      W: { id: 'nyra-w', name: 'Círculo de Brasas', type: 'area', cost: [70, 75, 80, 85, 90], cooldown: [12, 11, 10, 9, 8], desc: 'Área que causa dano e enraíza.' },
      E: { id: 'nyra-e', name: 'Manto de Fagulha', type: 'self', cost: [45, 45, 45, 45, 45], cooldown: [14, 13, 12, 11, 10], desc: 'Ganha escudo e velocidade de movimento.' },
      R: { id: 'nyra-r', name: 'Feixe de Cinzas', type: 'line', cost: [100, 100, 100], cooldown: [100, 85, 70], desc: 'Grande feixe que causa dano e atordoa.' },
    },
  },
};

export function getChampion(id) {
  return CHAMPIONS[id] ?? CHAMPIONS.kael;
}

export function listChampions() {
  return Object.values(CHAMPIONS);
}

export function statsAtLevel(champion, level) {
  const base = champion.baseStats;
  const n = Math.max(0, level - 1);
  return {
    maxHealth: base.health + base.healthPerLevel * n,
    healthRegen: base.healthRegen + n * 0.6,
    maxMana: base.mana + base.manaPerLevel * n,
    manaRegen: base.manaRegen + n * 0.7,
    attackDamage: base.attackDamage + base.attackDamagePerLevel * n,
    armor: base.armor + base.armorPerLevel * n,
    magicResist: base.magicResist + (base.magicResistPerLevel ?? 1.2) * n,
    attackSpeed: base.attackSpeed * (1 + base.attackSpeedPerLevel * n),
    moveSpeed: base.moveSpeed,
    attackRange: base.attackRange,
  };
}

export const XP_TO_LEVEL = [0, 280, 380, 480, 580, 680, 780, 880, 980, 1080, 1180, 1280, 1380, 1480, 1580, 1680, 1780, 1880];
export function xpForLevel(level) {
  return XP_TO_LEVEL[level - 1] ?? 99999;
}
