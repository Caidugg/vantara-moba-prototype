/** Ponto de entrada do cliente local. Protótipo jogável - Fase 1-4 fundação. */
import { GameLoop } from './core/loop.js';
import { Match } from './sim/match.js';
import { Camera } from './render/camera.js';
import { Renderer } from './render/renderer.js';
import { InputController } from './input/input.js';
import { MAP } from './map/map.js';
import { listShopItems } from './data/items.js';
import { getChampion } from './characters/champions.js';

const canvas = document.getElementById('game');
const match = new Match({
  seed: 20261126, mode: 'match', championId: 'kael', opponentChampionId: 'nyra',
  opponentBrain: 'bot', structures: true, minions: true,
});
const camera = new Camera(window.innerWidth, window.innerHeight);
const renderer = new Renderer(canvas, camera);
const input = new InputController(canvas, camera, match, 'local-player');
const playerId = match.players.get('local-player');

camera.follow(match.get(playerId).x, match.get(playerId).y, 1, true);

function log(message) {
  const logElement = document.getElementById('combat-log');
  const line = document.createElement('div');
  const m = Math.floor(match.time / 60);
  const s = String(Math.floor(match.time % 60)).padStart(2, '0');
  line.textContent = `[${m}:${s}] ${message}`;
  logElement.prepend(line);
  while (logElement.children.length > 8) logElement.lastChild.remove();
}

match.events.on('damage', ({ target, amount }) => {
  const entity = match.get(target);
  if (!entity) return;
  match.texts.push({ value: `-${Math.round(amount)}`, x: entity.x, y: entity.y - 30, color: '#ffdd8a', duration: 0.8, expiresAt: match.time + 0.8 });
  match.effects.push({ shape: 'burst', x: entity.x, y: entity.y, color: '#ffe1a8', duration: 0.25, expiresAt: match.time + 0.25 });
});
match.events.on('death', ({ target, source }) => {
  const victim = match.get(target);
  const killer = match.get(source);
  log(`${victim?.name ?? target} foi derrotado${killer ? ` por ${killer.name}` : ''}.`);
});
match.events.on('level-up', ({ entity, level }) => {
  if (entity === playerId) log(`Você subiu para o nível ${level}!`);
});
match.events.on('match-end', ({ winner }) => {
  document.getElementById('result-overlay').classList.remove('hidden');
  document.getElementById('result-title').textContent = winner === 'azure' ? 'Vitória da Aurora' : 'Vitória das Cinzas';
  const p = match.get(playerId);
  document.getElementById('result-stats').innerHTML = p ? `<p>K/D/A: ${p.score.kills}/${p.score.deaths}/${p.score.assists}</p><p>Lacaios: ${p.score.minions} • Ouro: ${p.gold}</p>` : '';
});
match.events.on('item-buy', ({ entity, item }) => { if (entity === playerId) log(`Comprou ${item}.`); });

window.addEventListener('resize', () => renderer.resize());
window.addEventListener('keydown', (event) => {
  if (event.code === 'F3') { event.preventDefault(); renderer.showDebug = !renderer.showDebug; }
  if (event.code === 'KeyG') renderer.showGrid = !renderer.showGrid;
  if (event.code === 'KeyB') toggleShop();
  if (event.code === 'Escape') closeOverlays();
  if (event.code.startsWith('Digit')) {
    const slotMap = { Digit1: 'Q', Digit2: 'W', Digit3: 'E', Digit4: 'R' };
    const slot = slotMap[event.code];
    if (slot && event.shiftKey) match.setIntent('local-player', { levelUp: slot });
  }
});

function closeOverlays() {
  document.getElementById('shop').classList.add('hidden');
}
function toggleShop() {
  const shop = document.getElementById('shop');
  shop.classList.toggle('hidden');
  if (!shop.classList.contains('hidden')) renderShop();
}
document.getElementById('btn-shop').addEventListener('click', toggleShop);
document.querySelectorAll('[data-close="shop"]').forEach(b => b.addEventListener('click', closeOverlays));
document.getElementById('result-restart').addEventListener('click', () => window.location.reload());

function renderShop() {
  const grid = document.getElementById('shop-grid');
  const p = match.get(playerId);
  grid.innerHTML = '';
  for (const item of listShopItems()) {
    const el = document.createElement('button');
    el.className = 'shop-item';
    el.type = 'button';
    const stats = Object.entries(item.stats || {}).map(([k,v]) => `${k}: ${v}`).join(', ');
    el.innerHTML = `<h3>${item.name}</h3><div class="price">${item.price} ouro</div><p>${item.desc}</p><p class="item-stats">${stats}</p>`;
    el.disabled = !p || p.gold < item.price;
    el.addEventListener('click', () => {
      match.buyItem(p, item.id);
      renderShop();
      updateHUD();
    });
    grid.appendChild(el);
  }
}

function updateHUD() {
  const p = match.get(playerId);
  if (!p) return;
  document.getElementById('hp-text').textContent = `${Math.ceil(p.health)} / ${Math.ceil(p.maxHealth)}`;
  document.getElementById('hp-fill').style.width = `${(p.health / p.maxHealth) * 100}%`;
  document.getElementById('mp-text').textContent = `${Math.ceil(p.mana)} / ${Math.ceil(p.maxMana)}`;
  document.getElementById('mp-fill').style.width = `${(p.maxMana ? p.mana / p.maxMana : 0) * 100}%`;
  document.getElementById('level').textContent = `Nv. ${p.level} • ${p.skillPoints} pts`;
  document.getElementById('gold').textContent = `${Math.floor(p.gold)} ouro`;
  document.getElementById('match-time').textContent = `${String(Math.floor(match.time / 60)).padStart(2, '0')}:${String(Math.floor(match.time % 60)).padStart(2, '0')}`;
  document.getElementById('score').textContent = `${p.score.kills} / ${p.score.deaths} / ${p.score.assists}`;
  document.getElementById('respawn-overlay').classList.toggle('hidden', p.alive);
  if (!p.alive) document.getElementById('respawn-timer').textContent = `Renascer em ${Math.ceil(Math.max(0, p.respawnAt - match.time))}s`;

  const champ = getChampion(p.championId);
  const slots = ['Q','W','E','R'];
  slots.forEach(slot => {
    const el = document.querySelector(`.ability[data-slot="${slot}"]`);
    if (!el) return;
    const ab = champ.abilities[slot];
    el.querySelector('.ability-name').textContent = ab?.name ?? slot;
    const cd = p.skillCooldowns[slot] ?? 0;
    const cdEl = el.querySelector('.cooldown');
    el.classList.toggle('cooling', cd > 0);
    cdEl.textContent = cd > 0 ? Math.ceil(cd) : '';
  });
}

const loop = new GameLoop({
  step: 1 / 30,
  update: (dt) => {
    const p = match.get(playerId);
    if (p?.alive && p.skillPoints > 0) {
      // Auto-level simples para manter protótipo jogável
      const order = ['R','Q','E','W'];
      for (const s of order) { if (match.levelAbility(p, s)) break; }
    }
    // Bot simples compra item quando tem ouro
    for (const [pid, eid] of match.players) {
      if (pid === 'local-player') continue;
      const e = match.get(eid);
      if (e?.alive && e.gold >= 350 && e.inventory.includes(null)) {
        const picks = ['iron_blade','vitality_gem','focus_crystal','steel_plate'];
        const pick = picks[Math.floor(match.time) % picks.length];
        match.buyItem(e, pick);
      }
    }
    match.setIntent('local-player', input.getIntent());
    match.step(dt);
  },
  render: (alpha, elapsed) => {
    const p = match.get(playerId);
    if (p?.alive) camera.follow(p.x, p.y, elapsed);
    renderer.render(match, alpha);
    updateHUD();
    drawMinimap();
  },
});
loop.start();

const minimap = document.getElementById('minimap');
const minimapCtx = minimap.getContext('2d');
function drawMinimap() {
  const ctx = minimapCtx;
  const size = minimap.width;
  ctx.clearRect(0, 0, size, size);
  ctx.fillStyle = '#0d1520';
  ctx.fillRect(0, 0, size, size);
  const scale = size / 2400;
  ctx.strokeStyle = 'rgba(220,205,160,0.25)';
  ctx.lineWidth = 4;
  for (const lane of ['top', 'mid', 'bottom']) {
    ctx.beginPath();
    MAP.lanes[lane].forEach((point, i) => i === 0 ? ctx.moveTo(point.x * scale, point.y * scale) : ctx.lineTo(point.x * scale, point.y * scale));
    ctx.stroke();
  }
  for (const entity of match.entities.values()) {
    if (!entity.alive) continue;
    if (entity.team === 'ember' && entity.invisibleUntil > match.time) continue;
    ctx.fillStyle = entity.team === 'azure' ? '#5cd0ff' : entity.team === 'ember' ? '#ff7466' : '#cbb97e';
    const radius = entity.kind === 'champion' ? 4 : entity.kind === 'tower' || entity.kind === 'structure' ? 3 : 1.8;
    ctx.beginPath();
    ctx.arc(entity.x * scale, entity.y * scale, radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 1;
  ctx.strokeRect((camera.x - camera.width / (2 * camera.zoom)) * scale, (camera.y - camera.height / (2 * camera.zoom)) * scale,
    (camera.width / camera.zoom) * scale, (camera.height / camera.zoom) * scale);
}

log('Vantara iniciado. WASD mover, clique direito mover, clique esquerdo atacar, Q/W/E/R habilidades, B loja, F3 debug.');