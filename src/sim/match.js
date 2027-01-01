/**
 * Núcleo da simulação de partida. Funciona no navegador e no Node.
 * Servidor autoritativo, bots headless e testes usam a mesma simulação.
 */
import { EventBus } from '../core/events.js';
import { RNG } from '../core/rng.js';
import { angleTo, distance, distanceSq, normalize } from '../core/math.js';
import { MAP, resolveMovement, lanePath } from '../map/map.js';
import { makeEntity, isHostile, basePosition, serializeEntity } from './entity.js';
import { applyEffects } from './effects.js';
import { dealDamage } from './combat.js';
import { getChampion, statsAtLevel, xpForLevel } from '../characters/champions.js';
import { castAbility } from './abilities.js';
import { getItem } from '../data/items.js';

export class Match {
  constructor(options = {}) {
    this.id = options.id ?? `match-${Date.now()}`;
    this.seed = options.seed ?? 1337;
    this.rng = new RNG(this.seed);
    this.events = new EventBus();
    this.time = 0;
    this.phase = 'playing';
    this.winner = null;
    this.mode = options.mode ?? 'training';
    this.entities = new Map();
    this.players = new Map();
    this.intents = new Map();
    this.projectiles = [];
    this.effects = [];
    this.texts = [];
    this.counters = { minionsSpawned: 0, attacks: 0, abilitiesCast: 0 };
    this.waveTimer = 0;
    this.nextWaveAt = 15;
    this.passiveGoldTimer = 0;
    this.structuresEnabled = options.structures ?? (this.mode === 'match');
    this.minionsEnabled = options.minions ?? (this.mode === 'match');
    this.events.on('death', ({ source, target }) => {
      const src = this.get(source);
      const tgt = this.get(target);
      if (src && tgt) this.awardKillRewards(src, tgt);
    });
    this.setup(options);
  }

  setup(options) {
    const player = this.spawnChampion({
      championId: options.championId ?? 'kael', team: 'azure', x: 520, y: 1880,
      ownerId: options.playerId ?? 'local-player', isPlayer: true,
    });
    this.players.set(player.ownerId, player.id);

    if (options.opponent !== false) {
      const enemy = this.spawnChampion({
        championId: options.opponentChampionId ?? 'nyra', team: 'ember', x: 1880, y: 520,
        ownerId: 'opponent', brainType: options.opponentBrain ?? 'training',
      });
      this.players.set(enemy.ownerId, enemy.id);
    }

    if (this.structuresEnabled) this.spawnStructures();
  }

  add(entity) {
    this.entities.set(entity.id, entity);
    this.events.emit('entity-spawn', entity);
    return entity;
  }

  get(id) {
    return this.entities.get(id ?? null);
  }

  spawnChampion({ championId, team, x, y, ownerId = null, isPlayer = false, brainType = null, level = 1 }) {
    const champion = getChampion(championId);
    const stats = statsAtLevel(champion, level);
    const entity = makeEntity({
      kind: 'champion', championId, team, ownerId, isPlayer, brainType,
      name: champion.name, x, y, level,
      health: stats.maxHealth, maxHealth: stats.maxHealth, healthRegen: stats.healthRegen,
      mana: stats.maxMana, maxMana: stats.maxMana, manaRegen: stats.manaRegen,
      attackDamage: stats.attackDamage, armor: stats.armor, magicResist: stats.magicResist,
      attackSpeed: stats.attackSpeed, attackRange: stats.attackRange, moveSpeed: stats.moveSpeed,
      bounty: 300, respawnTime: 8 + level * 2, visionRange: 720, radius: 26, gold: 500,
    });
    entity.championData = champion;
    entity.abilityRanks = { Q: 1, W: 0, E: 0, R: 0 };
    entity.skillPoints = 0;
    entity.baseStats = { ...stats };
    return this.add(entity);
  }

  spawnStructures() {
    for (const team of ['azure', 'ember']) {
      const dir = team === 'azure' ? 1 : -1;
      const base = MAP.bases[team];
      this.add(makeEntity({
        id: `${team}-nexus`, kind: 'structure', structureTier: 'nexus', team,
        name: team === 'azure' ? 'Nexus Aurora' : 'Nexus Cinzento', x: base.x, y: base.y,
        radius: 58, health: 3500, maxHealth: 3500, attackDamage: 0, armor: 60, magicResist: 60,
        attackRange: 0, moveSpeed: 0, bounty: 0, visionRange: 900,
      }));
      const towerDefs = [
        { id: 'top-outer', lane: 'top', x: base.x + dir * 0, y: base.y - dir * 520, hp: 1800, dmg: 120, range: 420 },
        { id: 'mid-outer', lane: 'mid', x: base.x + dir * 320, y: base.y - dir * 320, hp: 1800, dmg: 120, range: 420 },
        { id: 'bot-outer', lane: 'bottom', x: base.x + dir * 520, y: base.y - dir * 0, hp: 1800, dmg: 120, range: 420 },
        { id: 'base-1', lane: 'mid', x: base.x + dir * 140, y: base.y - dir * 140, hp: 2200, dmg: 140, range: 440 },
        { id: 'base-2', lane: 'mid', x: base.x + dir * 70, y: base.y - dir * 220, hp: 2200, dmg: 140, range: 440 },
      ];
      for (const t of towerDefs) {
        this.add(makeEntity({
          id: `${team}-${t.id}`, kind: 'tower', structureTier: t.id, team, lane: t.lane,
          name: `Torre ${t.lane}`, x: t.x, y: t.y, radius: 34,
          health: t.hp, maxHealth: t.hp, attackDamage: t.dmg, armor: 50, magicResist: 50,
          attackRange: t.range, attackSpeed: 0.8, moveSpeed: 0, bounty: 150, visionRange: 700,
        }));
      }
    }
  }

  spawnMinionWave() {
    for (const team of ['azure', 'ember']) {
      for (const lane of ['top', 'mid', 'bottom']) {
        const path = lanePath(lane, team);
        for (let i = 0; i < 3; i++) {
          const pos = path[0];
          this.add(makeEntity({
            kind: 'minion', team, lane, name: 'Lacaio', x: pos.x + (i - 1) * 28, y: pos.y + (team === 'azure' ? -i * 18 : i * 18),
            radius: 14, health: 420, maxHealth: 420, attackDamage: 22, armor: 10, magicResist: 10,
            attackRange: 120, attackSpeed: 0.8, moveSpeed: 140, bounty: 21, visionRange: 420,
            path, pathIndex: 0,
          }));
          this.counters.minionsSpawned++;
        }
      }
    }
  }

  setIntent(playerId, intent) {
    this.intents.set(playerId, { ...(this.intents.get(playerId) ?? {}), ...intent });
  }

  step(dt) {
    if (this.phase !== 'playing') return;
    this.time += dt;
    this.updateTimers(dt);
    this.processPlayerIntents(dt);
    this.processBrains(dt);
    this.processMinions(dt);
    this.processTowers(dt);
    this.updateProjectiles(dt);
    this.updateRespawns();
    this.updateEffects(dt);
    this.updateEconomy(dt);
    this.updateWaves(dt);
    this.checkVictory();
  }

  updateTimers(dt) {
    for (const entity of this.entities.values()) {
      if (entity.attackCooldown > 0) entity.attackCooldown = Math.max(0, entity.attackCooldown - dt);
      for (const slot of Object.keys(entity.skillCooldowns)) {
        if (entity.skillCooldowns[slot] > 0) entity.skillCooldowns[slot] = Math.max(0, entity.skillCooldowns[slot] - dt);
      }
      // Expire buffs
      if (entity.buffs?.length) {
        for (let i = entity.buffs.length - 1; i >= 0; i--) {
          const b = entity.buffs[i];
          if (b.expiresAt > this.time) continue;
          if (b.armor) entity.armor -= b.armor;
          if (b.moveSpeed) entity.moveSpeed -= b.moveSpeed;
          entity.buffs.splice(i, 1);
        }
      }
      if (!entity.alive) continue;
      if (entity.maxMana > 0 && entity.mana < entity.maxMana) entity.mana = Math.min(entity.maxMana, entity.mana + entity.manaRegen * dt);
      if (entity.health < entity.maxHealth) {
        const wasHitRecently = this.time - entity.lastDamageAt < 8;
        if (!wasHitRecently) entity.health = Math.min(entity.maxHealth, entity.health + entity.healthRegen * dt);
      }
      if (entity.shieldExpiresAt <= this.time) entity.shield = 0;
    }
  }

  updateEconomy(dt) {
    this.passiveGoldTimer += dt;
    if (this.passiveGoldTimer < 1) return;
    this.passiveGoldTimer -= 1;
    for (const entity of this.entities.values()) {
      if (entity.kind === 'champion' && entity.alive) entity.gold += 2;
    }
  }

  updateWaves(dt) {
    if (!this.minionsEnabled) return;
    if (this.time < this.nextWaveAt) return;
    this.spawnMinionWave();
    this.nextWaveAt += 30;
  }

  processPlayerIntents(dt) {
    for (const [playerId, entityId] of this.players) {
      const entity = this.get(entityId);
      if (!entity?.alive) continue;
      const intent = this.intents.get(playerId);
      if (!intent) continue;
      this.applyIntent(entity, intent, dt);
      // Consumir ações únicas
      this.intents.set(playerId, {
        moveX: intent.moveX, moveY: intent.moveY,
        attackTargetId: null, cast: null, recall: false, buy: null, levelUp: null,
      });
    }
  }

  applyIntent(entity, intent, dt) {
    if (entity.stunnedUntil > this.time) return;
    if (intent.buy) this.buyItem(entity, intent.buy);
    if (intent.levelUp) this.levelAbility(entity, intent.levelUp);
    const moveX = intent.moveX ?? 0;
    const moveY = intent.moveY ?? 0;
    if (Math.abs(moveX) + Math.abs(moveY) > 0.01) {
      this.moveEntity(entity, moveX, moveY, dt);
    }
    if (intent.attackTargetId) {
      const target = this.get(intent.attackTargetId);
      this.tryBasicAttack(entity, target, { approach: true, dt });
    }
    if (intent.cast) this.requestCast(entity, intent.cast);
  }

  buyItem(entity, itemId) {
    if (entity.kind !== 'champion') return false;
    const item = getItem(itemId);
    if (!item) return false;
    const slot = entity.inventory.indexOf(null);
    if (slot === -1) return false;
    if (entity.gold < item.price) return false;
    entity.gold -= item.price;
    entity.inventory[slot] = item.id;
    this.applyItemStats(entity, item, 1);
    this.events.emit('item-buy', { entity: entity.id, item: item.id });
    return true;
  }

  applyItemStats(entity, item, sign) {
    const s = item.stats ?? {};
    if (s.attackDamage) entity.attackDamage += s.attackDamage * sign;
    if (s.abilityPower) entity.abilityPower += s.abilityPower * sign;
    if (s.armor) entity.armor += s.armor * sign;
    if (s.magicResist) entity.magicResist += s.magicResist * sign;
    if (s.moveSpeed) entity.moveSpeed += s.moveSpeed * sign;
    if (s.attackSpeed) entity.attackSpeed += s.attackSpeed * sign;
    if (s.maxHealth) { entity.maxHealth += s.maxHealth * sign; entity.health += s.maxHealth * sign; }
    if (s.maxMana) { entity.maxMana += s.maxMana * sign; entity.mana += s.maxMana * sign; }
  }

  levelAbility(entity, slot) {
    if (entity.skillPoints <= 0) return false;
    const ability = entity.championData?.abilities?.[slot];
    if (!ability) return false;
    const maxRank = ability.cooldown?.length ?? 5;
    const current = entity.abilityRanks[slot] ?? 0;
    if (current >= maxRank) return false;
    if (slot === 'R' && entity.level < (current === 0 ? 6 : current === 1 ? 11 : 16)) return false;
    entity.abilityRanks[slot] = current + 1;
    entity.skillPoints--;
    return true;
  }

  moveEntity(entity, dx, dy, dt, speedMultiplier = 1) {
    if (!entity.alive || entity.stunnedUntil > this.time) return;
    const speed = entity.moveSpeed * speedMultiplier * (entity.rootedUntil > this.time ? 0 : 1);
    const direction = normalize(dx, dy);
    const next = resolveMovement(entity.x + direction.x * speed * dt, entity.y + direction.y * speed * dt, entity.radius);
    entity.x = next.x;
    entity.y = next.y;
    if (direction.x || direction.y) entity.facing = Math.atan2(direction.y, direction.x);
  }

  tryBasicAttack(source, target, { approach = false, dt = 0 } = {}) {
    if (!target?.alive || !isHostile(source, target)) return false;
    if (source.stunnedUntil > this.time) return false;
    const range = source.attackRange + target.radius;
    const dist = distance(source.x, source.y, target.x, target.y);
    if (dist > range) {
      if (approach) this.moveEntity(source, target.x - source.x, target.y - source.y, dt);
      return false;
    }
    if (source.attackCooldown > 0) return false;
    source.attackCooldown = 1 / Math.max(0.1, source.attackSpeed);
    source.facing = angleTo(source.x, source.y, target.x, target.y);
    this.counters.attacks++;
    const championData = source.championData;
    const effects = [{ kind: 'damage', value: { stat: 'attackDamage' }, damageType: 'physical' }];
    if (championData?.attack?.projectile || source.kind === 'tower' || source.kind === 'minion') {
      this.spawnProjectile({
        source, target, x: source.x, y: source.y,
        speed: championData?.attack?.speed ?? (source.kind === 'tower' ? 900 : 700),
        radius: source.kind === 'tower' ? 14 : 8, effects, kind: 'basic-attack',
      });
    } else {
      applyEffects(this, source, target, effects);
    }
    this.events.emit('basic-attack', { source: source.id, target: target.id, x: target.x, y: target.y });
    return true;
  }

  requestCast(entity, cast) {
    const ok = castAbility(this, entity, cast);
    if (!ok) this.events.emit('cast-request', { entity, cast, failed: true });
  }

  grantExperience(entity, amount) {
    if (entity.kind !== 'champion') return;
    entity.experience += amount;
    while (entity.level < 18 && entity.experience >= xpForLevel(entity.level + 1)) {
      entity.experience -= xpForLevel(entity.level + 1);
      entity.level++;
      entity.skillPoints++;
      const stats = statsAtLevel(entity.championData, entity.level);
      const hpGain = stats.maxHealth - entity.baseStats.maxHealth;
      const manaGain = stats.maxMana - entity.baseStats.maxMana;
      entity.baseStats = { ...stats };
      entity.maxHealth += hpGain; entity.health += hpGain;
      entity.maxMana += manaGain; entity.mana += manaGain;
      const prev = statsAtLevel(entity.championData, entity.level - 1);
      entity.attackDamage += stats.attackDamage - prev.attackDamage;
      entity.armor += stats.armor - prev.armor;
      entity.magicResist += stats.magicResist - prev.magicResist;
      entity.attackSpeed += stats.attackSpeed - prev.attackSpeed;
      entity.respawnTime = 8 + entity.level * 2;
      this.events.emit('level-up', { entity: entity.id, level: entity.level });
    }
  }

  awardKillRewards(source, target) {
    if (target.kind !== 'champion' && target.kind !== 'minion' && target.kind !== 'monster') return;
    // XP to nearby allied champions
    const xp = target.kind === 'champion' ? 120 + target.level * 30 : target.kind === 'minion' ? 60 : 80;
    const gold = target.bounty ?? 0;
    for (const e of this.entities.values()) {
      if (e.kind !== 'champion' || e.team !== source?.team || !e.alive) continue;
      if (distance(e.x, e.y, target.x, target.y) < 900) this.grantExperience(e, xp);
    }
    if (source?.kind === 'champion') {
      source.gold += gold;
      if (target.kind === 'minion') source.score.minions++;
    }
  }

  spawnProjectile(config) {
    const source = config.source;
    const target = config.target;
    const angle = config.angle ?? (target ? angleTo(source.x, source.y, target.x, target.y) : source.facing);
    const projectile = {
      id: `p${this.projectiles.length + 1}-${Math.floor(this.time * 1000)}`,
      sourceId: source.id, team: source.team, kind: config.kind ?? 'projectile',
      x: config.x ?? source.x, y: config.y ?? source.y,
      speed: config.speed ?? 800, radius: config.radius ?? 10,
      directionX: Math.cos(angle), directionY: Math.sin(angle),
      targetId: config.target?.id ?? config.targetId ?? null,
      effects: config.effects ?? [], life: config.life ?? 2.5,
      maxDistance: config.maxDistance ?? 1600, travelled: 0,
      pierce: config.pierce ?? 0, hitIds: [], onExpire: config.onExpire ?? null,
    };
    this.projectiles.push(projectile);
    return projectile;
  }

  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      const target = p.targetId ? this.get(p.targetId) : null;
      if (target?.alive) {
        const aim = normalize(target.x - p.x, target.y - p.y);
        p.directionX = aim.x;
        p.directionY = aim.y;
      }
      const step = p.speed * dt;
      const nx = p.x + p.directionX * step;
      const ny = p.y + p.directionY * step;
      p.travelled += step;
      p.life -= dt;
      let remove = p.life <= 0 || p.travelled >= p.maxDistance;
      if (!remove) {
        for (const entity of this.entities.values()) {
          if (!entity.alive || p.hitIds.includes(entity.id)) continue;
          if (!isHostile({ team: p.team }, entity)) continue;
          if (distanceSq(nx, ny, entity.x, entity.y) <= (p.radius + entity.radius) ** 2) {
            const src = this.get(p.sourceId) ?? { team: p.team, id: p.sourceId, kind: 'unknown' };
            applyEffects(this, src, entity, p.effects);
            this.events.emit('projectile-hit', { projectile: p, target: entity.id });
            p.hitIds.push(entity.id);
            if (p.hitIds.length > p.pierce) remove = true;
            break;
          }
        }
      }
      if (!remove && MAP.walls.some((wall) => nx >= wall.x && nx <= wall.x + wall.w && ny >= wall.y && ny <= wall.y + wall.h)) remove = true;
      if (remove) {
        p.onExpire?.(this, p, nx, ny);
        this.projectiles.splice(i, 1);
      } else {
        p.x = nx;
        p.y = ny;
      }
    }
  }

  processMinions(dt) {
    for (const entity of this.entities.values()) {
      if (entity.kind !== 'minion' || !entity.alive) continue;
      const enemy = this.findNearestHostile(entity, 450);
      if (enemy) {
        this.tryBasicAttack(entity, enemy, { approach: true, dt });
        continue;
      }
      // Follow lane path
      const path = entity.path;
      if (!path) continue;
      let idx = entity.pathIndex ?? 0;
      const wp = path[Math.min(idx, path.length - 1)];
      const d = distance(entity.x, entity.y, wp.x, wp.y);
      if (d < 30 && idx < path.length - 1) { entity.pathIndex = idx + 1; continue; }
      this.moveEntity(entity, wp.x - entity.x, wp.y - entity.y, dt);
    }
  }

  processTowers(dt) {
    for (const tower of this.entities.values()) {
      if (tower.kind !== 'tower' || !tower.alive) continue;
      if (tower.attackCooldown > 0) continue;
      // Target priority: nearest enemy champion in range, then minion
      let target = null;
      let bestD = Infinity;
      for (const e of this.entities.values()) {
        if (!isHostile(tower, e) || e.kind === 'structure') continue;
        const d = distance(tower.x, tower.y, e.x, e.y);
        if (d > tower.attackRange + e.radius) continue;
        const priority = e.kind === 'champion' ? 0 : 1;
        const score = priority * 10000 + d;
        if (score < bestD) { bestD = score; target = e; }
      }
      if (target) this.tryBasicAttack(tower, target);
    }
  }

  processBrains(dt) {
    for (const entity of this.entities.values()) {
      if (!entity.brainType || !entity.alive || entity.kind !== 'champion') continue;
      const enemy = this.findNearestHostile(entity, 1400);
      const base = basePosition(entity.team);
      const hpRatio = entity.health / entity.maxHealth;
      if (hpRatio < 0.25) {
        this.moveEntity(entity, base.x - entity.x, base.y - entity.y, dt);
        continue;
      }
      if (!enemy) {
        // Push lane mid
        const lane = lanePath('mid', entity.team);
        const targetWp = lane[Math.min(3, lane.length - 1)];
        this.moveEntity(entity, targetWp.x - entity.x, targetWp.y - entity.y, dt);
        continue;
      }
      const dist = distance(entity.x, entity.y, enemy.x, enemy.y);
      // Try ability cast
      if (entity.brainType === 'bot' && this.rng.chance(0.03)) {
        const slots = ['Q', 'W', 'E', 'R'].filter(s => (entity.skillCooldowns[s] ?? 0) <= 0 && (entity.abilityRanks[s] ?? 0) > 0);
        const slot = slots[Math.floor(this.rng.next() * slots.length)];
        if (slot) this.requestCast(entity, { slot, x: enemy.x, y: enemy.y, targetId: enemy.id });
      }
      if (dist > entity.attackRange + enemy.radius - 10) {
        this.moveEntity(entity, enemy.x - entity.x, enemy.y - entity.y, dt);
      }
      this.tryBasicAttack(entity, enemy);
      // Auto level up
      if (entity.skillPoints > 0) {
        const order = ['R', 'Q', 'E', 'W'];
        for (const s of order) { if (this.levelAbility(entity, s)) break; }
      }
    }
  }

  findNearestHostile(entity, maxDistance = Infinity) {
    let best = null;
    let bestDistance = maxDistance;
    for (const candidate of this.entities.values()) {
      if (!isHostile(entity, candidate)) continue;
      const d = distance(entity.x, entity.y, candidate.x, candidate.y);
      if (d < bestDistance) {
        bestDistance = d;
        best = candidate;
      }
    }
    return best;
  }

  updateRespawns() {
    for (const entity of this.entities.values()) {
      if (entity.alive || this.time < entity.respawnAt) continue;
      const base = basePosition(entity.team);
      entity.alive = true;
      entity.health = entity.maxHealth;
      entity.mana = entity.maxMana;
      entity.x = base.x + this.rng.range(-60, 60);
      entity.y = base.y + this.rng.range(-60, 60);
      entity.targetId = null;
      this.events.emit('respawn', { entity: entity.id });
    }
  }

  updateEffects() {
    this.effects = this.effects.filter((effect) => effect.expiresAt > this.time);
    this.texts = this.texts.filter((text) => text.expiresAt > this.time);
  }

  checkVictory() {
    if (this.structuresEnabled) {
      for (const team of ['azure', 'ember']) {
        const nexus = this.get(`${team}-nexus`);
        if (nexus && !nexus.alive) {
          this.finish(team === 'azure' ? 'ember' : 'azure');
          return;
        }
      }
      return;
    }
    if (this.mode !== 'skirmish') return;
    const teams = { azure: false, ember: false };
    for (const entity of this.entities.values()) {
      if (entity.kind === 'champion' && entity.alive) teams[entity.team] = true;
    }
    if (!teams.ember) this.finish('azure');
    else if (!teams.azure) this.finish('ember');
  }

  finish(winner) {
    if (this.phase !== 'playing') return;
    this.phase = 'finished';
    this.winner = winner;
    this.events.emit('match-end', { winner, time: this.time });
  }

  snapshot() {
    return {
      id: this.id, time: Math.round(this.time * 100) / 100, phase: this.phase, winner: this.winner,
      entities: [...this.entities.values()].map(serializeEntity),
      projectiles: this.projectiles.map((p) => ({
        id: p.id, kind: p.kind, x: Math.round(p.x), y: Math.round(p.y), team: p.team,
      })),
      effects: this.effects,
    };
  }
}
