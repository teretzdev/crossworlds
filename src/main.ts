import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import './style.css';
import { GATES, type GateDef, type Zone } from './data/town';
import { PALETTES } from './data/palettes';
import {
  EXCHANGE_AMOUNT,
  EXCHANGE_FEE,
  ITEM_BY_ID,
  KEY_KINDS,
  KIND_LABEL,
  SELL_RESOURCE_PRICE,
  SHOPS,
  WARD_KINDS,
  ZONE_ORDER,
  moneyLabel,
} from './data/shops';
import { GATE_POS, KEY_PICKUPS, LANDMARK_POS, SPAWN } from './data/world';
import {
  CHANNEL_SECONDS,
  DOWNED_SECONDS,
  FALL_CURRENCY_LOSS,
  HAZARD_DPS,
  HAZARD_RADIUS,
  KEY_RECHARGE_MINUTES,
  MAX_HEALTH,
  dayNumber,
  formatDayClock,
  formatMMSS,
  gateStatus,
  isDark,
  nextDawnOrDusk,
} from './game/clock';
import { buildGateMarkers, buildKeyPickup, type GateMarkerSet, type KeyPickupVisual } from './scene/markers';
import { buildZone, type ZoneWorld } from './scene/world';
import { PlayerRig } from './scene/player';
import { renderShop, type ShopViewModel } from './ui/shop';

function el<T extends HTMLElement>(sel: string): T {
  const node = document.querySelector<T>(sel);
  if (!node) throw new Error(`Missing element: ${sel}`);
  return node;
}

const sceneEl = el<HTMLDivElement>('#scene');
const zoneName = el<HTMLDivElement>('#zoneName');
const zoneSub = el<HTMLDivElement>('#zoneSub');
const bannerTitle = el<HTMLDivElement>('#bannerTitle');
const bannerSub = el<HTMLDivElement>('#bannerSub');
const clockTime = el<HTMLDivElement>('#clockTime');
const clockPhase = el<HTMLDivElement>('#clockPhase');
const healthRow = el<HTMLDivElement>('#healthRow');
const healthFill = el<HTMLElement>('#healthFill');
const healthNum = el<HTMLSpanElement>('#healthNum');
const downedBanner = el<HTMLDivElement>('#downedBanner');
const downedSub = el<HTMLDivElement>('#downedSub');
const pauseBtn = el<HTMLButtonElement>('#pauseBtn');
const moneyEl = el<HTMLDivElement>('#money');
const bagEl = el<HTMLDivElement>('#bag');
const bagCount = el<HTMLSpanElement>('#bagCount');
const gatesEl = el<HTMLDivElement>('#gates');
const logEl = el<HTMLDivElement>('#log');
const promptEl = el<HTMLDivElement>('#prompt');
const promptText = el<HTMLSpanElement>('#promptText');
const promptBar = el<HTMLDivElement>('#promptBar');
const promptFill = el<HTMLElement>('#promptFill');
const shopOverlay = el<HTMLDivElement>('#shopOverlay');
const shopCard = el<HTMLDivElement>('#shopCard');
const loadingEl = document.querySelector<HTMLDivElement>('#loading');

interface Stack {
  id: string;
  qty: number;
}

const state = {
  zone: 'modern' as Zone,
  elapsed: 0, // game minutes since start of day 1
  speed: 1,
  paused: false,
  currencies: { modern: 150, scifi: 150, fantasy: 150 } as Record<Zone, number>,
  bag: [] as Stack[],
  shopOpen: false,
  channel: null as { gateId: string; left: number } | null,
  health: MAX_HEALTH,
  downed: null as { left: number } | null,
  hazardHit: null as string | null, // unstable gate id whose hazard is hurting the player now
  keyReadyAt: {} as Record<string, number>, // key item id -> game minute when it is charged again
  log: [] as string[],
};

let uiDirty = true;

// ----- Renderer and scene -----
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
const gl = renderer.getContext();
const dbgInfo = gl.getExtension('WEBGL_debug_renderer_info');
const gpuName = dbgInfo ? String(gl.getParameter(dbgInfo.UNMASKED_RENDERER_WEBGL)) : '';
// Software WebGL (no GPU) gets a cheaper path so the test browser stays usable.
const softwareGL = /swiftshader|llvmpipe|software/i.test(gpuName);
renderer.setPixelRatio(softwareGL ? 1 : Math.min(window.devicePixelRatio, 2));
renderer.setSize(sceneEl.clientWidth || 1280, sceneEl.clientHeight || 720);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
sceneEl.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x000000, 0.004);

const camera = new THREE.PerspectiveCamera(52, (sceneEl.clientWidth || 1280) / (sceneEl.clientHeight || 720), 0.2, 900);

const composer = new EffectComposer(
  renderer,
  new THREE.WebGLRenderTarget(sceneEl.clientWidth || 1280, sceneEl.clientHeight || 720, {
    type: THREE.HalfFloatType,
    samples: softwareGL ? 0 : 4,
  }),
);
composer.setSize(sceneEl.clientWidth || 1280, sceneEl.clientHeight || 720);
composer.addPass(new RenderPass(scene, camera));
const bloomPass = new UnrealBloomPass(new THREE.Vector2(sceneEl.clientWidth || 1280, sceneEl.clientHeight || 720), 0.4, 0.5, 0.7);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

// Build the three zone skins on the same town shape (R1, W5).
const shadowSize = softwareGL ? 1024 : 2048;
const zoneWorlds: Record<Zone, ZoneWorld> = {
  modern: buildZone('modern', shadowSize),
  scifi: buildZone('scifi', shadowSize),
  fantasy: buildZone('fantasy', shadowSize),
};
for (const z of ZONE_ORDER) {
  zoneWorlds[z].group.visible = z === 'modern';
  scene.add(zoneWorlds[z].group);
}

// 3D markers for keyed and unstable gates, and the three key pickups.
const gateMarkers: Record<Zone, GateMarkerSet> = {
  modern: buildGateMarkers('modern'),
  scifi: buildGateMarkers('scifi'),
  fantasy: buildGateMarkers('fantasy'),
};
for (const z of ZONE_ORDER) zoneWorlds[z].group.add(gateMarkers[z].group);

const pickupVisuals: KeyPickupVisual[] = KEY_PICKUPS.map((p) => {
  const visual = buildKeyPickup(p);
  zoneWorlds[p.zone].group.add(visual.group);
  return visual;
});

const player = new PlayerRig(scene, SPAWN.x, SPAWN.z);

function resize(): void {
  const w = sceneEl.clientWidth;
  const h = sceneEl.clientHeight;
  if (w === 0 || h === 0) return;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h);
  composer.setSize(w, h);
}
window.addEventListener('resize', resize);

// ----- Game helpers -----
function addLog(msg: string): void {
  state.log.push(msg);
  if (state.log.length > 30) state.log.shift();
  uiDirty = true;
}

function playerHas(kind: string): boolean {
  return state.bag.some((s) => ITEM_BY_ID[s.id]?.kind === kind && s.qty > 0);
}

function addItem(id: string): boolean {
  const stack = state.bag.find((s) => s.id === id);
  if (stack) {
    stack.qty++;
    return true;
  }
  if (state.bag.length >= 8) return false;
  state.bag.push({ id, qty: 1 });
  return true;
}

function removeItem(id: string): void {
  const i = state.bag.findIndex((s) => s.id === id);
  if (i < 0) return;
  state.bag[i].qty--;
  if (state.bag[i].qty <= 0) state.bag.splice(i, 1);
}

// ----- Gate readiness (R11, R15, R16) -----
interface GateReadiness {
  open: boolean;
  ready: boolean; // open and the key/ward requirement is met
  status: string;
}

function hasItemId(id: string | undefined): boolean {
  return !!id && state.bag.some((s) => s.id === id && s.qty > 0);
}

function keyCooldownLeft(g: GateDef): number {
  if (!g.keyItem) return 0;
  return Math.max(0, (state.keyReadyAt[g.keyItem] ?? 0) - state.elapsed);
}

function hasWard(g: GateDef): boolean {
  if (!g.ward) return true;
  return state.bag.some((s) => s.qty > 0 && s.id === g.ward);
}

function wardShopWhere(g: GateDef): string {
  const item = g.ward ? ITEM_BY_ID[g.ward] : undefined;
  return item ? `sold at the Market shop in ${PALETTES[item.zone].title}` : 'sold at the Market shop';
}

function keyWhere(g: GateDef): string {
  return KEY_PICKUPS.find((p) => p.id === g.keyItem)?.source ?? 'its landmark';
}

// R16: an unstable gate's hazard hurts in its own zone near the gate, unless the ward is in the bag.
function hazardExposure(): GateDef | null {
  if (state.downed || state.shopOpen) return null;
  for (const g of GATES) {
    if (g.kind !== 'unstable' || !g.hazard || !g.hazardZone) continue;
    if (g.hazardZone !== state.zone || hasWard(g)) continue;
    const p = GATE_POS[g.id];
    if (Math.hypot(player.x - p.x, player.z - p.z) <= HAZARD_RADIUS) return g;
  }
  return null;
}

function goDown(g: GateDef): void {
  if (state.downed) return;
  state.health = 0;
  state.channel = null;
  state.downed = { left: DOWNED_SECONDS };
  player.setDowned(true);
  addLog(`You are downed by ${g.hazard}. No teammate nearby: you wake at the shop in ${DOWNED_SECONDS} s (R19–R20).`);
  refreshHud();
}

// R20: wake at the breacher shop of the zone where you fell. Keep the bag, lose 10% of that zone's money.
function wakeAtShop(): void {
  const zone = state.zone;
  const loss = Math.floor(state.currencies[zone] * FALL_CURRENCY_LOSS);
  state.currencies[zone] -= loss;
  state.downed = null;
  state.hazardHit = null;
  state.channel = null;
  state.health = MAX_HEALTH;
  player.setDowned(false);
  player.placeAt(LANDMARK_POS.shop.x, LANDMARK_POS.shop.z + 2.2);
  addLog(
    `You wake at ${SHOPS[zone].name} in ${PALETTES[zone].title}. Lost ${moneyLabel(zone, loss)} (10%) and kept your bag (R20).`,
  );
  refreshHud();
}

function gateReadiness(g: GateDef): GateReadiness {
  if (g.kind === 'timed') {
    const st = gateStatus(g, state.elapsed);
    return st.open
      ? { open: true, ready: true, status: `OPEN · ${formatMMSS(st.remaining)} left` }
      : { open: false, ready: false, status: `opens in ${formatMMSS(st.nextIn)}` };
  }
  if (g.kind === 'keyed') {
    const keyName = KEY_KINDS[g.keyItem ?? ''] ?? 'key';
    if (!hasItemId(g.keyItem)) return { open: false, ready: false, status: `sealed · needs ${keyName}` };
    const left = keyCooldownLeft(g);
    if (left > 0) return { open: false, ready: false, status: `key recharging · ${formatMMSS(left)}` };
    return { open: true, ready: true, status: `READY · key: ${keyName}` };
  }
  if (g.kind === 'unstable') {
    const wardName = WARD_KINDS[g.ward ?? ''] ?? 'ward';
    if (!hasWard(g)) {
      return { open: true, ready: false, status: `ALWAYS OPEN · hazard: ${g.hazard} · needs ${wardName} (${HAZARD_DPS} health/s)` };
    }
    return { open: true, ready: true, status: `ALWAYS OPEN · ward ready (${g.hazard})` };
  }
  return { open: false, ready: false, status: 'crew gate · not in this build' };
}

function shopVm(): ShopViewModel {
  return {
    zone: state.zone,
    currencies: state.currencies,
    bag: state.bag,
    nextWaitLabel: isDark(state.elapsed) ? 'dawn' : 'dusk',
  };
}

function refreshHud(): void {
  const pal = PALETTES[state.zone];
  zoneName.textContent = pal.title;
  zoneSub.textContent = pal.subtitle;
  bannerTitle.textContent = pal.title;
  bannerSub.textContent = pal.subtitle;
  moneyEl.innerHTML = ZONE_ORDER.map(
    (z) =>
      `<div class="money-row${z === state.zone ? ' current' : ''}"><span class="money-zone">${PALETTES[z].title}</span><span>${moneyLabel(
        z,
        state.currencies[z],
      )}</span></div>`,
  ).join('');
  bagCount.textContent = `${state.bag.length} / 8`;
  const slots: string[] = [];
  for (let i = 0; i < 8; i++) {
    const s = state.bag[i];
    if (s) {
      const it = ITEM_BY_ID[s.id];
      slots.push(
        `<div class="slot" title="${it.desc.replace(/"/g, '&quot;')}"><span class="slot-name">${it.name}${
          s.qty > 1 ? ` ×${s.qty}` : ''
        }</span><span class="slot-kind">${KIND_LABEL[it.kind]}</span></div>`,
      );
    } else {
      slots.push('<div class="slot empty">—</div>');
    }
  }
  bagEl.innerHTML = slots.join('');
  logEl.innerHTML = state.log
    .slice(-7)
    .reverse()
    .map((l) => `<div class="log-line">${l.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</div>`)
    .join('');
  if (state.shopOpen) renderShop(shopCard, shopVm());
}

let lastSkyKey = '';

// Background, fog, and sky follow the day half. The Sci-fi layer is always dark blue.
function applySky(zone: Zone, dark: boolean): void {
  const a = zoneWorlds[zone].atmosphere;
  const night = dark && zone !== 'scifi';
  if (!(scene.background instanceof THREE.Color)) scene.background = new THREE.Color();
  (scene.background as THREE.Color).setHex(night ? a.nightBackground : a.background);
  const fog = scene.fog as THREE.FogExp2;
  fog.color.setHex(night ? a.nightFogColor : a.fogColor);
  fog.density = night ? a.fogDensity * 1.15 : a.fogDensity;
  lastSkyKey = `${zone}:${night ? 'dark' : 'light'}`;
}

function applyZone(zone: Zone): void {
  state.zone = zone;
  state.hazardHit = null;
  for (const z of ZONE_ORDER) zoneWorlds[z].group.visible = z === zone;
  const a = zoneWorlds[zone].atmosphere;
  applySky(zone, isDark(state.elapsed));
  renderer.toneMappingExposure = a.exposure;
  bloomPass.strength = a.bloomStrength;
  bloomPass.radius = a.bloomRadius;
  bloomPass.threshold = a.bloomThreshold;
  player.setZone(zone);
  document.body.dataset.zone = zone;
  uiDirty = true;
  refreshHud();
}

// ----- Gates and shop proximity -----
function nearestGate(maxDist = 4.4): GateDef | null {
  let best: GateDef | null = null;
  let bestD = maxDist;
  for (const g of GATES) {
    if (!g.link.includes(state.zone)) continue;
    const p = GATE_POS[g.id];
    const d = Math.hypot(player.x - p.x, player.z - p.z);
    if (d < bestD) {
      bestD = d;
      best = g;
    }
  }
  return best;
}

function nearestPickup(maxDist = 2.7): KeyPickupVisual | null {
  let best: KeyPickupVisual | null = null;
  let bestD = maxDist;
  for (const pv of pickupVisuals) {
    if (pv.taken || pv.pickup.zone !== state.zone) continue;
    const d = Math.hypot(player.x - pv.pickup.x, player.z - pv.pickup.z);
    if (d < bestD) {
      bestD = d;
      best = pv;
    }
  }
  return best;
}

function isNearShop(): boolean {
  return Math.hypot(player.x - LANDMARK_POS.shop.x, player.z - LANDMARK_POS.shop.z) < 3.1;
}

interface Prompt {
  text: string;
  progress?: number;
  tone?: 'ok' | 'warn';
}

function computePrompt(): Prompt | null {
  if (state.shopOpen) return null;
  if (state.downed) {
    const left = Math.max(0, state.downed.left);
    return {
      text: `DOWNED — no teammate nearby. You wake at the shop in ${left.toFixed(1)} s (R19–R20)`,
      progress: 1 - left / DOWNED_SECONDS,
      tone: 'warn',
    };
  }
  if (state.channel) {
    const g = GATES.find((x) => x.id === state.channel!.gateId)!;
    return {
      text: `Crossing ${g.id} ${g.name} — hold still (${Math.max(0, state.channel.left).toFixed(1)} s)`,
      progress: 1 - state.channel.left / CHANNEL_SECONDS,
      tone: 'ok',
    };
  }
  const pk = nearestPickup();
  if (pk) return { text: `E — Take ${pk.pickup.name} from the ${pk.pickup.source}`, tone: 'ok' };
  const g = nearestGate();
  if (g) {
    const r = gateReadiness(g);
    const other = g.link[0] === state.zone ? g.link[1] : g.link[0];
    const keyName = KEY_KINDS[g.keyItem ?? ''] ?? 'key';
    const wardName = WARD_KINDS[g.ward ?? ''] ?? 'ward';
    if (g.kind === 'timed' && !r.open) {
      return { text: `${g.id} ${g.name} is closed — next window in ${formatMMSS(gateStatus(g, state.elapsed).nextIn)}`, tone: 'warn' };
    }
    if (g.kind === 'keyed' && !hasItemId(g.keyItem)) {
      return { text: `${g.id} ${g.name} is sealed — needs the ${keyName} (${keyWhere(g)})`, tone: 'warn' };
    }
    if (g.kind === 'keyed' && keyCooldownLeft(g) > 0) {
      return { text: `${g.id} ${g.name} — ${keyName} recharging (${formatMMSS(keyCooldownLeft(g))} left)`, tone: 'warn' };
    }
    if (!playerHas('stabilizer')) {
      return { text: `${g.id} ${g.name} is OPEN — you need a stabilizer (sold at the Market shop)`, tone: 'warn' };
    }
    if (g.kind === 'unstable' && !hasWard(g)) {
      if (g.hazardZone === state.zone) {
        return {
          text: `${g.id} ${g.name} — ${g.hazard} is hurting you! You need the ${wardName} (${wardShopWhere(g)}) to cross.`,
          tone: 'warn',
        };
      }
      return {
        text: `E — Cross ${g.id} ${g.name} → ${PALETTES[other].title} (no ${wardName}: ${g.hazard} hurts on the far side)`,
        tone: 'warn',
      };
    }
    const suffix =
      g.kind === 'timed'
        ? `${formatMMSS(gateStatus(g, state.elapsed).remaining)} left`
        : g.kind === 'keyed'
          ? `key: ${keyName} · recharges ${KEY_RECHARGE_MINUTES} min`
          : `${g.hazard} blocked by ${wardName}`;
    return { text: `E — Cross ${g.id} ${g.name} → ${PALETTES[other].title} (${suffix})`, tone: 'ok' };
  }
  if (isNearShop()) return { text: `E — Enter ${SHOPS[state.zone].name} (safe spot)`, tone: 'ok' };
  return null;
}

function tickHud(prompt: Prompt | null): void {
  clockTime.textContent = `Day ${dayNumber(state.elapsed)} · ${formatDayClock(state.elapsed)}`;
  const dark = isDark(state.elapsed);
  clockPhase.textContent = dark ? 'DARK' : 'LIGHT';
  clockPhase.classList.toggle('dark', dark);
  const hp = Math.ceil(state.health);
  healthNum.textContent = `${hp} / ${MAX_HEALTH}`;
  healthFill.style.width = `${Math.max(0, Math.min(100, (state.health / MAX_HEALTH) * 100))}%`;
  healthRow.classList.toggle('low', state.health <= 30 && !state.downed);
  healthRow.classList.toggle('down', !!state.downed);
  if (state.downed) {
    downedBanner.classList.remove('hidden');
    downedSub.textContent = `No teammate nearby. You wake at the shop in ${Math.max(0, state.downed.left).toFixed(1)} s.`;
  } else {
    downedBanner.classList.add('hidden');
  }
  pauseBtn.textContent = state.paused ? 'Resume' : 'Pause';
  document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((b) => {
    b.classList.toggle('active', Number(b.dataset.speed) === state.speed);
  });
  gatesEl.innerHTML = GATES.filter((g) => g.link.includes(state.zone))
    .map((g) => {
      const r = gateReadiness(g);
      const other = g.link[0] === state.zone ? g.link[1] : g.link[0];
      return `<div class="gate-row${r.ready ? ' open' : ''}"><div><strong>${g.id}</strong> ${g.name} → ${
        PALETTES[other].title
      }</div><div class="gate-state">${r.status}</div></div>`;
    })
    .join('');

  if (!prompt) {
    promptEl.classList.add('hidden');
    return;
  }
  promptEl.classList.remove('hidden');
  promptEl.classList.toggle('ok', prompt.tone === 'ok');
  promptEl.classList.toggle('warn', prompt.tone === 'warn');
  promptText.textContent = prompt.text;
  if (prompt.progress !== undefined) {
    promptBar.classList.remove('hidden');
    promptFill.style.width = `${Math.min(100, Math.max(0, prompt.progress * 100))}%`;
  } else {
    promptBar.classList.add('hidden');
  }
}

// ----- Crossing (R11, R13, R14, R15, R16) -----
function crossBlockReason(g: GateDef): string | null {
  const readiness = gateReadiness(g);
  const keyName = KEY_KINDS[g.keyItem ?? ''] ?? 'key';
  if (g.kind === 'timed' && !readiness.open) {
    return `${g.id} ${g.name} is closed. Next window in ${formatMMSS(gateStatus(g, state.elapsed).nextIn)}.`;
  }
  if (g.kind === 'keyed' && !hasItemId(g.keyItem)) {
    return `${g.id} ${g.name} is sealed. You need the ${keyName} (${keyWhere(g)}).`;
  }
  if (g.kind === 'keyed' && keyCooldownLeft(g) > 0) {
    return `${g.id} ${g.name}: the ${keyName} is recharging (${formatMMSS(keyCooldownLeft(g))} left).`;
  }
  if (!playerHas('stabilizer')) {
    return `You need a stabilizer to cross. Buy one at the Market shop (L5).`;
  }
  return null;
}

function tryStartCross(g: GateDef): void {
  const reason = crossBlockReason(g);
  if (reason) {
    addLog(reason);
    refreshHud();
    return;
  }
  state.channel = { gateId: g.id, left: CHANNEL_SECONDS };
  addLog(`Channeling ${g.id} ${g.name}. Stand still for ${CHANNEL_SECONDS} seconds.`);
  refreshHud();
}

function completeCrossing(): void {
  const ch = state.channel;
  state.channel = null;
  if (!ch) return;
  const g = GATES.find((x) => x.id === ch.gateId);
  if (!g) return;
  const reason = crossBlockReason(g);
  if (reason) {
    addLog(reason);
    refreshHud();
    return;
  }
  if (g.kind === 'keyed' && g.keyItem) {
    state.keyReadyAt[g.keyItem] = state.elapsed + KEY_RECHARGE_MINUTES;
    addLog(`${KEY_KINDS[g.keyItem] ?? 'Key'} used. It recharges in ${KEY_RECHARGE_MINUTES} min (R15).`);
  }
  const other = g.link[0] === state.zone ? g.link[1] : g.link[0];
  const from = state.zone;
  const p = GATE_POS[g.id];
  player.placeAt(p.x, p.z);
  addLog(`You cross ${g.id} ${g.name}: ${PALETTES[from].title} → ${PALETTES[other].title}.`);
  applyZone(other);
}

function interact(): void {
  if (state.shopOpen || state.channel || state.downed) return;
  const pk = nearestPickup();
  if (pk) {
    if (!addItem(pk.pickup.id)) {
      addLog('Bag is full (8 slots).');
    } else {
      pk.taken = true;
      pk.group.visible = false;
      addLog(`Took the ${pk.pickup.name} from the ${pk.pickup.source} (opens ${pk.pickup.id === 'keycard' ? 'B02' : pk.pickup.id === 'cipher' ? 'B05' : 'B06'}).`);
    }
    refreshHud();
    return;
  }
  const g = nearestGate();
  if (g) {
    tryStartCross(g);
    return;
  }
  if (isNearShop()) {
    openShop();
    return;
  }
  addLog('Nothing here. Timed: B01, B03, B10. Keyed: B02, B05, B06 (take the key first). Unstable: B07–B09 (always open; the hazard hurts without its ward).');
  refreshHud();
}

// ----- Shop actions -----
function openShop(): void {
  state.shopOpen = true;
  if (state.health < MAX_HEALTH && !state.downed) {
    state.health = MAX_HEALTH;
    addLog('Safe spot: health restored.');
  }
  shopOverlay.classList.remove('hidden');
  renderShop(shopCard, shopVm());
}

function closeShop(): void {
  state.shopOpen = false;
  shopOverlay.classList.add('hidden');
}

function buyItem(id: string): void {
  const item = ITEM_BY_ID[id];
  if (!item || item.zone !== state.zone || item.rank > 1) return;
  if (state.currencies[state.zone] < item.price) return;
  if (!addItem(id)) {
    addLog('Bag is full (8 slots).');
    refreshHud();
    return;
  }
  state.currencies[state.zone] -= item.price;
  addLog(`Bought ${item.name} for ${moneyLabel(state.zone, item.price)}.`);
  refreshHud();
}

function sellItem(id: string): void {
  const item = ITEM_BY_ID[id];
  if (!item || item.kind !== 'resource' || item.zone === state.zone) return;
  if (!state.bag.some((s) => s.id === id)) return;
  removeItem(id);
  state.currencies[state.zone] += SELL_RESOURCE_PRICE;
  addLog(`Sold 1 ${item.name} for ${moneyLabel(state.zone, SELL_RESOURCE_PRICE)}.`);
  refreshHud();
}

function exchange(from: Zone, to: Zone): void {
  if (from === to || state.currencies[from] < EXCHANGE_AMOUNT) return;
  const out = Math.floor(EXCHANGE_AMOUNT * (1 - EXCHANGE_FEE));
  state.currencies[from] -= EXCHANGE_AMOUNT;
  state.currencies[to] += out;
  addLog(`Exchanged ${EXCHANGE_AMOUNT} ${SHOPS[from].unit} → ${out} ${SHOPS[to].unit}. Fee 10%.`);
  refreshHud();
}

function waitAtShop(): void {
  if (!state.shopOpen) return;
  const before = state.elapsed;
  state.elapsed = nextDawnOrDusk(state.elapsed);
  const waited = state.elapsed - before;
  addLog(
    `You wait ${Math.round(waited)} game minutes. Time is now ${formatDayClock(state.elapsed)} (${
      isDark(state.elapsed) ? 'dark' : 'light'
    }).`,
  );
  refreshHud();
}

shopCard.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
  if (!target || (target as HTMLButtonElement).disabled) return;
  const action = target.dataset.action;
  if (action === 'close') closeShop();
  else if (action === 'buy') buyItem(target.dataset.id ?? '');
  else if (action === 'sell') sellItem(target.dataset.id ?? '');
  else if (action === 'exchange') exchange(target.dataset.from as Zone, target.dataset.to as Zone);
  else if (action === 'wait') waitAtShop();
});

shopOverlay.addEventListener('click', (e) => {
  if (e.target === shopOverlay) closeShop();
});

// ----- Input -----
const keys = new Set<string>();
const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

window.addEventListener('keydown', (e) => {
  if (MOVE_CODES.has(e.code)) {
    e.preventDefault();
    keys.add(e.code);
    return;
  }
  if (e.repeat) return;
  if (e.code === 'Escape') {
    if (state.shopOpen) closeShop();
    return;
  }
  if (e.code === 'KeyE') interact();
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
window.addEventListener('blur', () => keys.clear());

document.querySelectorAll<HTMLButtonElement>('[data-speed]').forEach((btn) => {
  btn.addEventListener('click', () => {
    state.speed = Number(btn.dataset.speed);
    state.paused = false;
  });
});
pauseBtn.addEventListener('click', () => {
  state.paused = !state.paused;
});

const dom = renderer.domElement;
let dragging = false;
let lastX = 0;
let lastY = 0;
dom.addEventListener('pointerdown', (e) => {
  dragging = true;
  lastX = e.clientX;
  lastY = e.clientY;
  dom.setPointerCapture(e.pointerId);
});
dom.addEventListener('pointermove', (e) => {
  if (!dragging) return;
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  lastX = e.clientX;
  lastY = e.clientY;
  player.camYaw -= dx * 0.006;
  player.camPitch = THREE.MathUtils.clamp(player.camPitch + dy * 0.004, 0.22, 1.15);
});
dom.addEventListener('pointerup', (e) => {
  dragging = false;
  try {
    dom.releasePointerCapture(e.pointerId);
  } catch {
    /* pointer already released */
  }
});
dom.addEventListener('pointercancel', () => {
  dragging = false;
});
dom.addEventListener(
  'wheel',
  (e) => {
    e.preventDefault();
    player.camDist = THREE.MathUtils.clamp(player.camDist + e.deltaY * 0.012, 7, 24);
  },
  { passive: false },
);

// ----- Start -----
addLog('Breachline — 3D slice 1b. You start in Marrow Bay (Modern).');
addLog('Buy a stabilizer and wards at the Market shop (L5). Take each key from its landmark.');
addLog('Timed: B01, B03, B10. Keyed: B02, B05, B06. Unstable: B07–B09 (always open; the hazard hurts without its ward).');
addLog('Health 100. Hazard: 10 health/s. Zero health: downed 30 s, then wake at the zone shop (R16, R19–R20).');
const requestedZone = new URLSearchParams(location.search).get('zone');
const startZone: Zone = requestedZone === 'scifi' || requestedZone === 'fantasy' ? requestedZone : 'modern';
applyZone(startZone);
resize();
loadingEl?.remove();

// One fixed sub-step of game logic (max 0.05 s), so slow frames do not slow the clock or movement.
function stepGame(dt: number): void {
  const input = {
    forward: (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0) - (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0),
    strafe: (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0),
  };
  const moving = input.forward !== 0 || input.strafe !== 0;
  if (state.downed) {
    player.update(dt, { forward: 0, strafe: 0 });
    state.downed.left -= dt;
    if (state.downed.left <= 0) wakeAtShop();
  } else {
    if (state.shopOpen) {
      player.update(dt, { forward: 0, strafe: 0 });
    } else if (state.channel) {
      if (moving) {
        addLog('Crossing cancelled: you moved.');
        state.channel = null;
        refreshHud();
      } else {
        state.channel.left -= dt;
        if (state.channel.left <= 0) completeCrossing();
      }
      player.update(dt, { forward: 0, strafe: 0 });
    } else {
      player.update(dt, input);
    }
    // R16 hazard damage. R13: damage cancels a crossing.
    const hz = hazardExposure();
    if (hz) {
      if (state.hazardHit !== hz.id) {
        state.hazardHit = hz.id;
        const wardName = WARD_KINDS[hz.ward ?? ''] ?? 'ward';
        addLog(`Hazard: ${hz.hazard}! You have no ${wardName}. You lose ${HAZARD_DPS} health a second.`);
      }
      if (state.channel) {
        addLog(`Crossing cancelled: ${hz.hazard} damage (R13).`);
        state.channel = null;
        refreshHud();
      }
      state.health = Math.max(0, state.health - HAZARD_DPS * dt);
      if (state.health <= 0) goDown(hz);
    } else if (state.hazardHit) {
      state.hazardHit = null;
    }
  }
  // Clock: day is 72 real minutes at 1x. One real second = 1/60 game minute at 1x.
  state.elapsed += (dt * state.speed) / 60;
}

if (import.meta.env.DEV) {
  (window as unknown as { __breachline: unknown }).__breachline = {
    state,
    player,
    applyZone,
    refreshHud,
    openShop,
    completeCrossing,
    interact,
    gateReadiness,
    hazardExposure,
    GATE_POS,
    LANDMARK_POS,
    pickupVisuals,
    tick: simulateForTest,
  };
}

// One drawn frame: camera, sky, animations, HUD and render.
function renderFrame(dtRaw: number, timeSec: number): void {
  player.updateCamera(camera, dtRaw);
  const dark = isDark(state.elapsed);
  if (`${state.zone}:${dark ? 'dark' : 'light'}` !== lastSkyKey) applySky(state.zone, dark);
  zoneWorlds[state.zone].update(timeSec, state.paused ? 0 : dtRaw, dark);
  const gateActive: Record<string, boolean> = {};
  for (const g of GATES) gateActive[g.id] = gateReadiness(g).ready;
  for (const z of ZONE_ORDER) gateMarkers[z].update(timeSec, gateActive);
  for (const pv of pickupVisuals) if (!pv.taken) pv.update(timeSec);
  tickHud(computePrompt());
  if (uiDirty) {
    refreshHud();
    uiDirty = false;
  }
  composer.render();
}

function advanceGame(dtRaw: number): void {
  if (state.paused) return;
  let remaining = dtRaw;
  while (remaining > 1e-6) {
    const step = Math.min(0.05, remaining);
    remaining -= step;
    stepGame(step);
  }
}

// DEV test hook: advance the game by `seconds` of real time and draw one frame.
// Used by browser checks while the tab is hidden and requestAnimationFrame is paused.
function simulateForTest(seconds: number): void {
  let remaining = seconds;
  while (remaining > 1e-6) {
    const step = Math.min(0.05, remaining);
    remaining -= step;
    stepGame(step);
  }
  renderFrame(0.016, performance.now() / 1000);
}

let last = performance.now();
renderer.setAnimationLoop(() => {
  const now = performance.now();
  const dtRaw = Math.min(0.5, (now - last) / 1000);
  last = now;
  advanceGame(dtRaw);
  renderFrame(dtRaw, now / 1000);
});
