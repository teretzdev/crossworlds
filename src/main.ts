import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import './style.css';
import { GATES, type GateDef, type Zone } from './data/town';
import { PALETTES } from './data/palettes';
import {
  EXCHANGE_AMOUNT,
  EXCHANGE_FEE,
  HINT_PRICE,
  ITEM_BY_ID,
  KEY_COPY_FOR_GATE,
  KEY_KINDS,
  KEY_RECHARGE_PRICE,
  KIND_LABEL,
  SELL_RESOURCE_PRICE,
  SHOPS,
  TONIC_BATCH,
  TONIC_BATCH_COST,
  TONIC_HUM_AT,
  TONIC_PRICE,
  WARD_KINDS,
  ZONE_ORDER,
  isSmallItem,
  moneyLabel,
} from './data/shops';
import { KEY_HINTS, RANK_TITLES, getJobs, rankForJobs, type JobDef } from './data/jobs';
import { GATE_POS, HINGE_FRONT, HINGE_STAND, KEY_PICKUPS, LANDMARK_POS, SPAWN, canStand, groundHeight } from './data/world';
import {
  CHANNEL_SECONDS,
  DOWNED_SECONDS,
  FALL_CURRENCY_LOSS,
  HAZARD_DPS,
  HAZARD_RADIUS,
  KEY_RECHARGE_MINUTES,
  MAX_HEALTH,
  DAY_MINUTES,
  dayNumber,
  formatDayClock,
  formatMMSS,
  gateStatus,
  isDark,
  nextDusk,
  nextStormWindow,
  timeOfDay,
} from './game/clock';
import { buildGateMarkers, buildKeyPickup, type GateMarkerSet, type KeyPickupVisual } from './scene/markers';
import { buildZone, type ZoneWorld } from './scene/world';
import { PlayerRig } from './scene/player';
import { HALL_DIAL, HALL_DOORS, HALL_ORIGIN, HALL_START, INNER_DOOR, buildHingeHall, hallWalkable, hallWorld, type HallDoor } from './scene/hinge';
import {
  ALL_ROOMS,
  APPLAUSE_MAX,
  BACK_DOORS,
  BRIDE_PROPS,
  CAPERS,
  CHARITY_COST,
  DIAL_MARKS,
  JAR_CAP,
  LOCK_COOLDOWN_MINUTES,
  LOCK_PLAQUE,
  LOCK_SOCKETS,
  LOCK_WINDOW_SECONDS,
  MAP_ORIGIN,
  MONSTERS,
  RAID_CLOSE_DAYS,
  RAID_ORDERS,
  RAID_ROUNDS,
  RAID_SURGE_POINTS,
  RAID_SURGES,
  RAID_WIN_SUSPICION,
  RAISE_BOOSTS,
  ROOM_BLURB,
  ROOM_DOOR,
  ROOM_DOOR_INSIDE,
  ROOM_NAMES,
  ROOM_ORIGIN,
  ROOM_REACH,
  ROOM_START,
  ROOM_STATION,
  SUSPICION_MAX,
  THEATRE_ORIGIN,
  applauseTitle,
  backDoorById,
  isLabRoom,
  mapRoomWalkable,
  monsterById,
  roomWalkable,
  roomWorld,
  suspicionTitle,
  type BackDoorDef,
  type CaperJobDef,
  type CaperStage,
  type DialMark,
  type LabRoom,
  type MonsterDef,
  theatreWalkable,
  type RaidOrderId,
  type SideRoom,
} from './data/lab';
import { buildJobMarker, buildMapRoom, buildSideRooms, buildTheatre, type JobMarker, type MapRoomView } from './scene/lab';
import { renderShop, type ShopJobVM, type ShopViewModel } from './ui/shop';
import { renderHandoff, type HandoffViewModel } from './ui/handoff';
import { drawMinimap } from './ui/minimap';
import { isMuted, playSfx, toggleMute, unlockAudio } from './audio';
import { openRelay, relayUrlFromPage, type RelayLink } from './net/relay';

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
const gatesTitle = el<HTMLHeadingElement>('#gatesTitle');
const logEl = el<HTMLDivElement>('#log');
const promptEl = el<HTMLDivElement>('#prompt');
const promptText = el<HTMLSpanElement>('#promptText');
const promptExtra = el<HTMLSpanElement>('#promptExtra');
const promptBar = el<HTMLDivElement>('#promptBar');
const promptFill = el<HTMLElement>('#promptFill');
const shopOverlay = el<HTMLDivElement>('#shopOverlay');
const shopCard = el<HTMLDivElement>('#shopCard');
const handoffOverlay = el<HTMLDivElement>('#handoffOverlay');
const handoffCard = el<HTMLDivElement>('#handoffCard');
const partyEl = el<HTMLDivElement>('#party');
const partyCount = el<HTMLSpanElement>('#partyCount');
const labHud = el<HTMLDivElement>('#labHud');
const applauseHint = el<HTMLSpanElement>('#applauseHint');
const labOverlay = el<HTMLDivElement>('#labOverlay');
const labCard = el<HTMLDivElement>('#labCard');
const minimapEl = el<HTMLCanvasElement>('#minimap');
const muteBtn = el<HTMLButtonElement>('#muteBtn');
const loadingEl = document.querySelector<HTMLDivElement>('#loading');

interface Stack {
  id: string;
  qty: number;
}

const state = {
  zone: 'modern' as Zone,
  inHinge: true, // true = Hinge Hall interior; false = town
  dialZone: 'modern' as Zone, // Room Dial setting (H4)
  elapsed: 30, // game minutes since start of day 1 (Day 1 starts at 30:00)
  speed: 1,
  paused: false,
  currencies: { modern: 150, scifi: 150, fantasy: 150 } as Record<Zone, number>,
  bag: [] as Stack[],
  shopOpen: false,
  handoffOpen: false,
  handoffGateId: null as string | null,
  handoffPending: null as { id: string; itemId: string; gateId: string; to: string } | null,
  channel: null as { gateId: string; left: number } | null,
  health: MAX_HEALTH,
  downed: null as { left: number } | null,
  hazardHit: null as string | null, // unstable gate id whose hazard is hurting the player now
  keyReadyAt: {} as Record<string, number>, // key item id -> game minute when it is charged again
  day: 1,
  jobsDone: { modern: 0, scifi: 0, fantasy: 0 } as Record<Zone, number>,
  activeJob: { modern: null, scifi: null, fantasy: null } as Record<Zone, string | null>,
  completedJobIds: [] as string[],
  keyHintLevel: { modern: 0, scifi: 0, fantasy: 0 } as Record<Zone, number>,
  gateHint: { modern: '', scifi: '', fantasy: '' } as Record<Zone, string>,
  // The Hinge lab: active room, Room Dial mark, and evil-plan state (planning/13-evil-lab.md).
  room: 'hall' as 'hall' | LabRoom,
  dialMark: 'modern' as DialMark,
  applause: 0,
  jars: 0,
  suspicion: { modern: 0, scifi: 0, fantasy: 0 } as Record<Zone, number>,
  askedThisCaper: { modern: false, scifi: false, fantasy: false } as Record<Zone, boolean>,
  caper: 'idle' as CaperStage,
  caperIndex: 0,
  caperJobs: { modern: false, scifi: false, fantasy: false } as Record<Zone, boolean>,
  // Caper loot and Marrow Tonic (Caper 2, The Family Recipe).
  voucher: false, // Kestrel static voucher from Caper 1 (jammer part)
  jammer: false, // Null Choir jammer built from copper wire + voucher
  nightJar: false, // Night Jar filled with 1 storm charge
  tonicRecipe: false,
  tonicBottles: 0,
  tonicDoses: 0, // bottles sold or given, in any layer
  tonicHummed: false, // true when the 10th bottle hums
  patentParts: 0, // three-part Kestrel patent (0-3)
  backDoors: [] as string[], // earned back-door tags
  backDoorTag: '', // tag selected at the Hall back door
  // Room Dial Lock (prompt 12): sockets loaded, phase keys turned, timer and cooldown.
  lockSockets: { modern: false, scifi: false, fantasy: false } as Record<Zone, boolean>,
  lockKeys: { modern: false, scifi: false, fantasy: false } as Record<Zone, boolean>,
  lockTimer: 0, // real seconds left after the first phase key
  lockCooldownUntil: 0, // game minute when the cooldown ends
  lockLastZone: null as Zone | null,
  lockSolved: false,
  vatReadyAt: null as number | null,
  vatMonster: 'stitched-colossus' as string, // monster recipe in Mother's vat
  colossus: false,
  monsters: [] as string[], // storm-born monsters woken from the vat
  // The eight side rooms (Nursery, Cloakroom, Bench, Reliquary, Root, Quiet Ward, Gallery, Stormworks).
  squads: 2, // clone squads (max 3)
  cover: '', // public face picked in the Cloakroom
  bridePrep: { 'wedding-dress': false, 'church-bell': false, 'jail-door': false } as Record<string, boolean>,
  laughCaper: -1, // caper index where the Gallery laugh was rehearsed
  stormCaughtKey: '', // storm window already caught in the Stormworks
  restedDay: 0, // day of the last rest in the Quiet Ward
  // Caper loot flags (Capers 3-6).
  dockhandImprint: false,
  contract: false,
  sableImprint: false,
  brideProven: false,
  anchors: 0,
  civicSaint: false,
  deepKeys: false,
  civicToken: false,
  frontClosedUntil: { modern: 0, scifi: 0, fantasy: 0 } as Record<Zone, number>,
  // Lab panels (room directory, vat menu, Marrow Purse, Raid) and the Raid state.
  labPanel: null as null | 'rooms' | 'vat' | 'raid' | 'purse',
  raid: null as RaidState | null,
  log: [] as string[],
};

interface RaidState {
  zone: Zone;
  surge: number; // 0-based surge number
  round: number; // 0-based round in the surge
  surgePoints: number;
  held: number; // surges held so far
  usedColossus: boolean;
  usedEncore: boolean;
  usedApplause: boolean;
  over: boolean;
  won: boolean;
  lastLine: string;
}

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
// Color grade and vignette in linear space, before tone mapping.
const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTint: { value: new THREE.Color(1, 1, 1) },
    uSaturation: { value: 1.08 },
    uContrast: { value: 1.05 },
    uVignette: { value: 0.3 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec3 uTint;
    uniform float uSaturation;
    uniform float uContrast;
    uniform float uVignette;
    varying vec2 vUv;
    void main() {
      vec4 src = texture2D(tDiffuse, vUv);
      vec3 col = src.rgb;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, uSaturation);
      col = max(vec3(0.0), (col - 0.18) * uContrast + 0.18);
      col *= uTint;
      vec2 q = vUv - 0.5;
      float v = smoothstep(0.32, 0.86, length(q * vec2(1.05, 1.15)));
      col *= 1.0 - uVignette * v;
      gl_FragColor = vec4(col, src.a);
    }
  `,
};
const gradePass = new ShaderPass(GradeShader);
composer.addPass(gradePass);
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
const hinge = buildHingeHall();
scene.add(hinge.group);

// The Hinge lab rooms sit in their own spaces, far from the Hall and the town.
const mapRoom = buildMapRoom();
mapRoom.group.visible = false;
scene.add(mapRoom.group);
const theatre = buildTheatre();
theatre.group.visible = false;
scene.add(theatre.group);
const sideRooms = buildSideRooms();
for (const key of Object.keys(sideRooms) as SideRoom[]) {
  sideRooms[key].group.visible = false;
  scene.add(sideRooms[key].group);
}

// Caper job markers in the town (one per caper job, in its layer skin).
const jobMarkers: Array<{ caperIndex: number; marker: JobMarker; job: CaperJobDef }> = CAPERS.flatMap((caper, ci) =>
  caper.jobs.map((job) => {
    const marker = buildJobMarker(job, caper.markerTag);
    marker.group.position.set(job.x, groundHeight(job.x, job.z), job.z);
    zoneWorlds[job.zone].group.add(marker.group);
    return { caperIndex: ci, marker, job };
  }),
);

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

// ----- Shop ranks and jobs -----
const ZONE_KEY_GATE: Record<Zone, string> = { modern: 'B02', scifi: 'B05', fantasy: 'B06' };

function shopRank(zone: Zone): 1 | 2 | 3 {
  return rankForJobs(state.jobsDone[zone]);
}

function zoneKeyGate(zone: Zone): GateDef | undefined {
  return GATES.find((g) => g.id === ZONE_KEY_GATE[zone]);
}

function jobFor(zone: Zone, id: string): JobDef | undefined {
  return getJobs(zone, state.day).find((j) => j.id === id);
}

// ----- Party link for the two-tab hand-off test (R12) -----
const PARTY_CHANNEL = 'breachline-party-v1';
const PEER_TTL_MS = 4000;
const PRESENCE_MS = 200;
const clientId = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const joinedAt = (() => {
  try {
    const saved = Number(sessionStorage.getItem('breachline.joinedAt'));
    if (saved > 0) return saved;
    const now = Date.now();
    sessionStorage.setItem('breachline.joinedAt', String(now));
    return now;
  } catch {
    return Date.now();
  }
})();

interface PeerInfo {
  id: string;
  joinedAt: number;
  hidden: boolean;
  zone: Zone;
  gateId: string | null;
  elapsed: number;
  speed: number;
  paused: boolean;
  seen: number;
}

const peers = new Map<string, PeerInfo>();
let partyChannel: BroadcastChannel | null = null;
let relay: RelayLink | null = null;
let lastPartySig = '';
let lastOwnGateId: string | null = null;

function postParty(msg: unknown): void {
  try {
    partyChannel?.postMessage(msg);
  } catch {
    /* channel closed */
  }
  relay?.send(msg);
}

function gateOther(g: GateDef): Zone {
  return g.link[0] === state.zone ? g.link[1] : g.link[0];
}

function isAtGate(g: GateDef): boolean {
  const p = GATE_POS[g.id];
  return Math.hypot(player.x - p.x, player.z - p.z) <= 4.4;
}

function timedGateAtPlayer(): GateDef | null {
  for (const g of GATES) {
    if (g.kind !== 'timed' || !g.link.includes(state.zone)) continue;
    if (isAtGate(g)) return g;
  }
  return null;
}

function sendPresence(reply = false): void {
  if (!partyChannel && !relay) return;
  postParty({
    type: 'presence',
    from: clientId,
    reply,
    joinedAt,
    hidden: document.hidden,
    zone: state.zone,
    gateId: timedGateAtPlayer()?.id ?? null,
    elapsed: state.elapsed,
    speed: state.speed,
    paused: state.paused,
    ts: Date.now(),
  });
}

// R29: one shared clock. The active (visible) tab leads; if several are visible, the oldest tab leads.
function leaderId(): string {
  const all = [
    { id: clientId, joinedAt, hidden: document.hidden },
    ...[...peers.values()].map((p) => ({ id: p.id, joinedAt: p.joinedAt, hidden: p.hidden })),
  ];
  all.sort((a, b) => Number(a.hidden) - Number(b.hidden) || a.joinedAt - b.joinedAt || a.id.localeCompare(b.id));
  return all[0].id;
}

function partySignature(): string {
  return [...peers.values()]
    .sort((a, b) => a.id.localeCompare(b.id))
    .map((p) => `${p.id}:${p.zone}:${p.gateId ?? '-'}`)
    .join('|');
}

function prunePeers(): boolean {
  const now = Date.now();
  let changed = false;
  for (const [id, p] of peers) {
    if (now - p.seen <= PEER_TTL_MS) continue;
    peers.delete(id);
    changed = true;
    addLog(`Partner tab left (${PALETTES[p.zone].title}).`);
  }
  return changed;
}

function onPartyMessage(ev: MessageEvent): void {
  const m = ev.data as Record<string, unknown> | null;
  if (!m || typeof m !== 'object') return;
  const from = typeof m.from === 'string' ? m.from : '';
  if (!from || from === clientId) return;
  if (m.type === 'presence') {
    if (typeof m.zone !== 'string' || !ZONE_ORDER.includes(m.zone as Zone)) return;
    const prev = peers.get(from);
    const p: PeerInfo = {
      id: from,
      joinedAt: Number(m.joinedAt) || 0,
      hidden: !!m.hidden,
      zone: m.zone as Zone,
      gateId: typeof m.gateId === 'string' ? m.gateId : null,
      elapsed: Number(m.elapsed) || 0,
      speed: Number(m.speed) || 1,
      paused: !!m.paused,
      seen: Date.now(),
    };
    peers.set(from, p);
    if (!prev) {
      addLog(`Partner tab connected: ${PALETTES[p.zone].title} (R12 test).`);
      sendPresence(true);
    }
    // Reply to each fresh presence with a marked reply. This keeps both tabs paired
    // even when a hidden tab's timers are paused or throttled by the browser.
    if (!m.reply) sendPresence(true);
    const lead = leaderId();
    if (lead !== clientId && from === lead) {
      // Follow the lead tab's shared clock so gate windows match in both zones (R14, R29).
      state.elapsed = p.elapsed;
      state.speed = p.speed;
      state.paused = p.paused;
    }
    const sig = partySignature();
    if (sig !== lastPartySig) {
      lastPartySig = sig;
      uiDirty = true;
    }
    if (state.handoffOpen && (!prev || prev.zone !== p.zone || prev.gateId !== p.gateId)) refreshHud();
  } else if (m.type === 'bye') {
    const prev = peers.get(from);
    if (!prev) return;
    peers.delete(from);
    lastPartySig = '';
    addLog(`Partner tab left (${PALETTES[prev.zone].title}).`);
    uiDirty = true;
    if (state.handoffOpen) refreshHud();
  } else if (m.type === 'handoff-offer') {
    if (m.to !== clientId) return;
    handleHandoffOffer({
      id: String(m.id ?? ''),
      from,
      gateId: String(m.gateId ?? ''),
      itemId: String(m.itemId ?? ''),
    });
  } else if (m.type === 'handoff-result') {
    if (m.to !== clientId) return;
    handleHandoffResult({ id: String(m.id ?? ''), ok: !!m.ok, reason: String(m.reason ?? '') });
  }
}

function initParty(): void {
  // Real network play (step 8): if a relay URL is set, use the WebSocket relay instead of the local channel.
  const relayUrl = relayUrlFromPage();
  if (relayUrl) {
    const link = openRelay(relayUrl, (data) => onPartyMessage({ data } as MessageEvent));
    if (link) {
      relay = link;
      addLog(`Party link: WebSocket relay at ${relayUrl}. Open the same relay URL in another browser to join.`);
    } else {
      addLog('Party link: the relay URL is not valid. Falling back to the two-tab channel.');
    }
  }
  if (relay) {
    window.addEventListener('beforeunload', () => postParty({ type: 'bye', from: clientId }));
    document.addEventListener('visibilitychange', () => sendPresence());
    window.setInterval(() => {
      if (prunePeers()) {
        lastPartySig = '';
        uiDirty = true;
        if (state.handoffOpen) refreshHud();
      }
      sendPresence();
    }, PRESENCE_MS);
    return;
  }
  if (typeof BroadcastChannel === 'undefined') {
    addLog('This browser has no BroadcastChannel. Two-tab hand-off is off.');
    return;
  }
  partyChannel = new BroadcastChannel(PARTY_CHANNEL);
  partyChannel.onmessage = onPartyMessage;
  window.addEventListener('beforeunload', () => postParty({ type: 'bye', from: clientId }));
  document.addEventListener('visibilitychange', () => sendPresence());
  sendPresence();
  window.setInterval(() => {
    if (prunePeers()) {
      lastPartySig = '';
      uiDirty = true;
      if (state.handoffOpen) refreshHud();
    }
    sendPresence();
  }, PRESENCE_MS);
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

// A key copy works as a spare key for the same gate (rank 2 stock).
function gateKeyInBag(g: GateDef): string | null {
  if (!g.keyItem) return null;
  if (hasItemId(g.keyItem)) return g.keyItem;
  const copyId = KEY_COPY_FOR_GATE[g.id];
  return copyId && hasItemId(copyId) ? copyId : null;
}

function hasGateKey(g: GateDef): boolean {
  return !!gateKeyInBag(g);
}

function gateKeyName(g: GateDef): string {
  const id = gateKeyInBag(g);
  if (id) return ITEM_BY_ID[id].name;
  return KEY_KINDS[g.keyItem ?? ''] ?? 'key';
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
  if (state.downed || state.shopOpen || state.inHinge) return null;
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
  if (state.handoffOpen) closeHandoff();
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
    if (!hasGateKey(g)) return { open: false, ready: false, status: `sealed · needs ${keyName}` };
    const left = keyCooldownLeft(g);
    if (left > 0) return { open: false, ready: false, status: `key recharging · ${formatMMSS(left)}` };
    return { open: true, ready: true, status: `READY · key: ${gateKeyName(g)}` };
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
  const zone = state.zone;
  const jobs: ShopJobVM[] = getJobs(zone, state.day).map((job) => ({
    id: job.id,
    kind: job.kind,
    gateId: job.gateId,
    gateName: job.gateName,
    title: job.title,
    desc: job.desc,
    reward: job.reward,
    status: state.activeJob[zone] === job.id ? 'active' : state.completedJobIds.includes(job.id) ? 'done' : 'open',
  }));
  const keyGate = zoneKeyGate(zone);
  return {
    zone,
    currencies: state.currencies,
    bag: state.bag,
    day: state.day,
    jobsDone: state.jobsDone[zone],
    activeJobId: state.activeJob[zone],
    jobs,
    keyHintLevel: state.keyHintLevel[zone],
    gateHint: state.gateHint[zone],
    keyRecharge: { left: keyGate ? keyCooldownLeft(keyGate) : 0 },
    zoneKeyName: keyGate?.keyItem ? (KEY_KINDS[keyGate.keyItem] ?? 'zone key') : 'zone key',
    tonic: {
      recipe: state.tonicRecipe,
      bottles: state.tonicBottles,
      doses: state.tonicDoses,
      hummed: state.tonicHummed,
    },
    suspicion: state.suspicion[zone],
    suspicionLabel: suspicionTitle(state.suspicion[zone]),
  };
}

function partyHtml(): string {
  const ownGate = timedGateAtPlayer();
  const rows: string[] = [
    `<div class="party-row"><div><strong>You</strong> · ${
      state.inHinge ? (state.room === 'hall' ? 'The Hinge' : `The Hinge · ${ROOM_NAMES[state.room]}`) : PALETTES[state.zone].title
    }</div><div class="party-state">${
      state.inHinge
        ? state.room === 'hall'
          ? 'in the Hinge Hall'
          : `in the ${ROOM_NAMES[state.room]}`
        : ownGate
          ? `at ${ownGate.id} ${ownGate.name}`
          : 'not at a timed gate'
    }</div></div>`,
  ];
  const list = [...peers.values()].sort((a, b) => b.seen - a.seen);
  for (const p of list) {
    const g = p.gateId ? GATES.find((x) => x.id === p.gateId) : undefined;
    const ready =
      !!g && g.kind === 'timed' && g.link.includes(state.zone) && gateOther(g) === p.zone && gateStatus(g, state.elapsed).open;
    rows.push(
      `<div class="party-row${ready ? ' ready' : ''}"><div><strong>Partner</strong> · ${PALETTES[p.zone].title}</div><div class="party-state">${
        g ? `at ${g.id} ${g.name}${ready ? ' · hand-off ready' : ''}` : 'not at a timed gate'
      }</div></div>`,
    );
  }
  if (list.length === 0) {
    const hints = ZONE_ORDER.filter((z) => z !== state.zone)
      .map((z) => `?zone=${z}`)
      .join(' or ');
    rows.push(`<p class="party-note">No partner tab. Open this page in a second tab with ${hints} for the R12 hand-off test.</p>`);
  }
  return rows.join('');
}

function refreshHud(): void {
  const pal = PALETTES[state.zone];
  if (state.inHinge) {
    const roomTitle = state.room === 'hall' ? 'THE HINGE' : ROOM_NAMES[state.room].toUpperCase();
    zoneName.textContent = roomTitle;
    zoneSub.textContent =
      state.room === 'hall'
        ? 'Hinge Hall · old Marrow Ironworks'
        : state.room === 'map'
          ? 'The Hinge lab · plot the next caper'
          : state.room === 'theatre'
            ? "The Hinge lab · Mother's vat"
            : `The Hinge lab · ${ROOM_NAMES[state.room]}`;
    bannerTitle.textContent = roomTitle;
    bannerSub.textContent = state.room === 'hall' ? 'Hinge Hall · Doctor Marrow' : `The Hinge · ${ROOM_NAMES[state.room]}`;
  } else {
    zoneName.textContent = pal.title;
    zoneSub.textContent = pal.subtitle;
    bannerTitle.textContent = pal.title;
    bannerSub.textContent = pal.subtitle;
  }
  const purseZone = state.inHinge ? state.dialZone : state.zone;
  moneyEl.innerHTML = ZONE_ORDER.map(
    (z) =>
      `<div class="money-row${z === purseZone ? ' current' : ''}"><span class="money-zone">${PALETTES[z].title}</span><span>${moneyLabel(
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
  const live = [...peers.values()];
  partyCount.textContent = `${live.length + 1} tab${live.length === 0 ? '' : 's'}`;
  partyEl.innerHTML = partyHtml();
  if (state.shopOpen) renderShop(shopCard, shopVm());
  if (state.handoffOpen) refreshHandoffUi();
  const selBack = selectedBackDoor();
  hinge.setBackDoor(selBack?.tag ?? '', PALETTES[state.dialZone].title, !!selBack);
  hinge.setLock(state.lockSockets, state.lockKeys, state.lockSolved);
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
  scene.environment = night ? a.envNight : a.envDay;
  scene.environmentIntensity = night ? a.nightEnvIntensity : a.envIntensity;
  (gradePass.uniforms.uTint.value as THREE.Color).setHex(night ? a.nightGradeTint : a.gradeTint);
  gradePass.uniforms.uVignette.value = a.vignette;
  lastSkyKey = `${zone}:${night ? 'dark' : 'light'}`;
}

// The Hinge Hall has its own warm interior light, separate from the town sky.
function applyHingeSky(): void {
  if (!(scene.background instanceof THREE.Color)) scene.background = new THREE.Color();
  (scene.background as THREE.Color).setHex(0x120b08);
  const fog = scene.fog as THREE.FogExp2;
  fog.color.setHex(0x1b110c);
  fog.density = 0.014;
  scene.environment = zoneWorlds.modern.atmosphere.envDay;
  scene.environmentIntensity = 0.32;
  (gradePass.uniforms.uTint.value as THREE.Color).setRGB(1.05, 0.99, 0.92);
  gradePass.uniforms.uVignette.value = 0.42;
  renderer.toneMappingExposure = 1.08;
  bloomPass.strength = 0.36;
  bloomPass.radius = 0.55;
  bloomPass.threshold = 0.78;
  lastSkyKey = 'hinge';
}

function showHingeSpace(): void {
  hinge.group.visible = state.room === 'hall';
  mapRoom.group.visible = state.room === 'map';
  theatre.group.visible = state.room === 'theatre';
  for (const key of Object.keys(sideRooms) as SideRoom[]) sideRooms[key].group.visible = state.room === key;
  for (const z of ZONE_ORDER) zoneWorlds[z].group.visible = false;
}

function applyZone(zone: Zone): void {
  state.zone = zone;
  state.inHinge = false;
  state.room = 'hall';
  state.hazardHit = null;
  whisperBeat(zone);
  hinge.group.visible = false;
  mapRoom.group.visible = false;
  theatre.group.visible = false;
  for (const key of Object.keys(sideRooms) as SideRoom[]) sideRooms[key].group.visible = false;
  for (const z of ZONE_ORDER) zoneWorlds[z].group.visible = z === zone;
  const a = zoneWorlds[zone].atmosphere;
  applySky(zone, isDark(state.elapsed));
  renderer.toneMappingExposure = a.exposure;
  bloomPass.strength = a.bloomStrength;
  bloomPass.radius = a.bloomRadius;
  bloomPass.threshold = a.bloomThreshold;
  player.setCollision(canStand, groundHeight);
  player.setCameraClamp(null);
  player.setZone(zone);
  document.body.dataset.zone = zone;
  uiDirty = true;
  refreshHud();
  sendPresence();
}

// ----- The Hinge: Hall start, three front doors, staff door in town -----
const HALL_DOOR_WORLD = HALL_DOORS.map((door) => ({
  door,
  center: hallWorld(door.lx, door.lz),
  inside: hallWorld(door.insideLx, door.insideLz),
}));
const HALL_DIAL_WORLD = hallWorld(HALL_DIAL.x, HALL_DIAL.z);
const INNER_DOOR_WORLD = hallWorld(INNER_DOOR.lx, INNER_DOOR.lz);
const INNER_DOOR_INSIDE = hallWorld(INNER_DOOR.insideLx, INNER_DOOR.insideLz);
const BACK_DOOR_LOCAL = { lx: -5.91, lz: -5.91, insideLx: -4.2, insideLz: -4.2 };
const BACK_DOOR_WORLD = hallWorld(BACK_DOOR_LOCAL.lx, BACK_DOOR_LOCAL.lz);
const BACK_DOOR_INSIDE = hallWorld(BACK_DOOR_LOCAL.insideLx, BACK_DOOR_LOCAL.insideLz);
const ROOM_DOOR_WORLD = Object.fromEntries(
  ALL_ROOMS.map((room) => [
    room,
    { door: roomWorld(room, ROOM_DOOR.lx, ROOM_DOOR.lz), inside: roomWorld(room, ROOM_DOOR_INSIDE.lx, ROOM_DOOR_INSIDE.lz) },
  ]),
) as Record<LabRoom, { door: { x: number; z: number }; inside: { x: number; z: number } }>;
// Where the working station of each lab room stands in world units.
const STATION_WORLD = Object.fromEntries(
  ALL_ROOMS.map((room) => [room, roomWorld(room, ROOM_STATION[room].lx, ROOM_STATION[room].lz)]),
) as Record<LabRoom, { x: number; z: number }>;

function nearHallDoor(maxDist = 3.2): HallDoor | null {
  let best: HallDoor | null = null;
  let bestD = maxDist;
  for (const d of HALL_DOOR_WORLD) {
    const dist = Math.hypot(player.x - d.inside.x, player.z - d.inside.z);
    if (dist < bestD) {
      bestD = dist;
      best = d.door;
    }
  }
  return best;
}

// Walking into a doorway takes you out of the Hall.
function atHallDoor(): HallDoor | null {
  for (const d of HALL_DOOR_WORLD) {
    if (Math.hypot(player.x - d.center.x, player.z - d.center.z) <= 1.05) return d.door;
  }
  return null;
}

function nearDial(): boolean {
  return Math.hypot(player.x - HALL_DIAL_WORLD.x, player.z - HALL_DIAL_WORLD.z) <= 2.6;
}

function nearInnerDoor(): boolean {
  return state.room === 'hall' && Math.hypot(player.x - INNER_DOOR_INSIDE.x, player.z - INNER_DOOR_INSIDE.z) <= 2.8;
}
function atInnerDoor(): boolean {
  return state.room === 'hall' && Math.hypot(player.x - INNER_DOOR_WORLD.x, player.z - INNER_DOOR_WORLD.z) <= 1.05;
}
function nearBackDoor(): boolean {
  return state.room === 'hall' && Math.hypot(player.x - BACK_DOOR_INSIDE.x, player.z - BACK_DOOR_INSIDE.z) <= 2.6;
}
function atBackDoor(): boolean {
  return state.room === 'hall' && Math.hypot(player.x - BACK_DOOR_WORLD.x, player.z - BACK_DOOR_WORLD.z) <= 0.8;
}
function nearRoomDoor(): boolean {
  if (state.room === 'hall') return false;
  const d = ROOM_DOOR_WORLD[state.room].inside;
  return Math.hypot(player.x - d.x, player.z - d.z) <= 2.6;
}
function atRoomDoor(): boolean {
  if (state.room === 'hall') return false;
  const d = ROOM_DOOR_WORLD[state.room].door;
  return Math.hypot(player.x - d.x, player.z - d.z) <= 1.05;
}

// Keep the Hall camera inside the octagon walls, under the ceiling, and clear of the bench wall.
function clampHallCamera(p: THREE.Vector3): void {
  let lx = THREE.MathUtils.clamp(p.x - HALL_ORIGIN.x, -8.2, 8.2);
  let lz = THREE.MathUtils.clamp(p.z - HALL_ORIGIN.z, -8.2, 8.2);
  const sum = Math.abs(lx) + Math.abs(lz);
  if (sum > 11.6) {
    const k = 11.6 / sum;
    lx *= k;
    lz *= k;
  }
  p.x = HALL_ORIGIN.x + lx;
  p.z = HALL_ORIGIN.z + lz;
  p.y = Math.min(p.y, 5.35);
}

function dialLabel(mark: DialMark): string {
  return isLabRoom(mark) ? ROOM_NAMES[mark] : PALETTES[mark].title;
}

// Set the Room Dial mark (H4): layer marks set the purse highlight, room marks open the inner door.
function setDialMark(mark: DialMark): void {
  state.dialMark = mark;
  if (!isLabRoom(mark)) state.dialZone = mark;
  hinge.setDial(mark);
}

function cycleDial(): void {
  const i = (DIAL_MARKS.indexOf(state.dialMark) + 1) % DIAL_MARKS.length;
  const mark = DIAL_MARKS[i];
  setDialMark(mark);
  if (isLabRoom(mark)) {
    addLog(`Room Dial set to ${ROOM_NAMES[mark]}. The inner door is open — walk through it on the north-east wall.`);
  } else {
    addLog(`Room Dial set to ${PALETTES[mark].title}. Your purse highlight follows the dial. The inner door is closed.`);
  }
  refreshHud();
}

// Camera limits for the lab rooms.
function clampMapCamera(p: THREE.Vector3): void {
  let lx = p.x - MAP_ORIGIN.x;
  let lz = p.z - MAP_ORIGIN.z;
  const r = Math.hypot(lx, lz);
  if (r > 8.05) {
    const k = 8.05 / r;
    lx *= k;
    lz *= k;
  }
  p.x = MAP_ORIGIN.x + lx;
  p.z = MAP_ORIGIN.z + lz;
  p.y = Math.min(p.y, 4.9);
}
function clampTheatreCamera(p: THREE.Vector3): void {
  p.x = THEATRE_ORIGIN.x + THREE.MathUtils.clamp(p.x - THEATRE_ORIGIN.x, -5.2, 5.2);
  p.z = THEATRE_ORIGIN.z + THREE.MathUtils.clamp(p.z - THEATRE_ORIGIN.z, -4.0, 8.0);
  p.y = Math.min(p.y, 6.2);
}

// Put the player in the active Hinge space (Hall or a lab room): room walk rules, camera, light and HUD.
function placeInHingeRoom(lp: { x: number; z: number }, camYaw: number): void {
  const room = state.room;
  showHingeSpace();
  let wp: { x: number; z: number };
  if (room === 'hall') {
    player.setCollision(hallWalkable, () => 0);
    player.setCameraClamp(clampHallCamera);
    player.camPitch = 0.34;
    player.camDist = 6.8;
    wp = hallWorld(lp.x, lp.z);
  } else if (room === 'map') {
    player.setCollision(mapRoomWalkable, () => 0);
    player.setCameraClamp(clampMapCamera);
    player.camPitch = 0.4;
    player.camDist = 7.4;
    wp = roomWorld('map', lp.x, lp.z);
  } else if (room === 'theatre') {
    player.setCollision(theatreWalkable, () => 0);
    player.setCameraClamp(clampTheatreCamera);
    player.camPitch = 0.42;
    player.camDist = 8.4;
    wp = roomWorld('theatre', lp.x, lp.z);
  } else {
    const o = ROOM_ORIGIN[room];
    player.setCollision((x, z) => roomWalkable(room, x, z), () => 0);
    player.setCameraClamp((p) => {
      p.x = o.x + THREE.MathUtils.clamp(p.x - o.x, -5.4, 5.4);
      p.z = o.z + THREE.MathUtils.clamp(p.z - o.z, -3.6, 8.0);
      p.y = Math.min(p.y, 6.0);
    });
    player.camPitch = 0.42;
    player.camDist = 8.0;
    wp = roomWorld(room, lp.x, lp.z);
  }
  player.placeAt(wp.x, wp.z);
  player.camYaw = camYaw;
  applyHingeSky();
  document.body.dataset.zone = 'hinge';
  uiDirty = true;
}

function startInHinge(): void {
  state.zone = 'modern';
  state.inHinge = true;
  state.room = 'hall';
  setDialMark('modern');
  placeInHingeRoom(HALL_START, 0);
  refreshHud();
}

function enterHinge(fromZone?: Zone): void {
  closeShop();
  closeHandoff();
  state.channel = null;
  state.hazardHit = null;
  state.downed = null;
  player.setDowned(false);
  const zone = fromZone ?? state.zone;
  state.zone = zone;
  state.inHinge = true;
  state.room = 'hall';
  setDialMark(zone);
  const door = fromZone ? HALL_DOORS.find((d) => d.zone === zone) : null;
  // Step a little into the hall from the door so the camera has room behind the player.
  const lp = door ? { x: door.insideLx * 0.68, z: door.insideLz * 0.68 } : HALL_START;
  placeInHingeRoom(lp, door ? Math.atan2(door.insideLx, door.insideLz) : 0);
  addLog(`You step into the Hinge Hall through the ${door?.name ?? 'staff door'}. Walk out any of the three doors to the town.`);
  refreshHud();
}

function enterRoom(room: LabRoom): void {
  if (!isLabRoom(room)) return;
  if (state.dialMark !== room) setDialMark(room);
  state.inHinge = true;
  state.room = room;
  closeShop();
  closeLabPanel();
  placeInHingeRoom(ROOM_START, 0);
  addLog(ROOM_BLURB[room]);
  playSfx('door');
  refreshHud();
}

function toHall(room: LabRoom): void {
  state.room = 'hall';
  placeInHingeRoom({ x: INNER_DOOR.insideLx, z: INNER_DOOR.insideLz }, Math.atan2(INNER_DOOR.insideLx, INNER_DOOR.insideLz));
  addLog(`You walk out of the ${ROOM_NAMES[room]} into the Hinge Hall.`);
  refreshHud();
}

// ----- Back doors (H5) and the Room Dial Lock (prompt 12, planning/13) -----
function earnedBackDoors(): BackDoorDef[] {
  return state.backDoors.map((tag) => BACK_DOORS.find((b) => b.tag === tag)).filter((b): b is BackDoorDef => !!b);
}
function selectedBackDoor(): BackDoorDef | null {
  return earnedBackDoors().find((b) => b.tag === state.backDoorTag) ?? null;
}
function cycleBackDoor(): void {
  const list = earnedBackDoors();
  if (list.length === 0) {
    addLog('Back Doors: no tags yet. Capers earn brass tags (Caper 1: Docks; Caper 2: Glasshouse Shed and Market Cellar).');
    refreshHud();
    return;
  }
  const i = list.findIndex((b) => b.tag === state.backDoorTag);
  const next = list[(i + 1) % list.length];
  state.backDoorTag = next.tag;
  addLog(`Back door tag set: ${next.tag} (${next.place}). Turn the Room Dial to a layer, then walk through the back door in the Hall.`);
  refreshHud();
}
function travelBackDoor(tag: string): void {
  const list = earnedBackDoors();
  const bd = list.find((b) => b.tag === tag);
  if (!bd) return;
  const layer = state.dialZone;
  if (state.suspicion[layer] >= 4) {
    addSuspicion(layer, 1, `used the ${bd.tag} back door at Warrant talk`);
  } else if (state.suspicion[layer] === 3 && list[0]?.tag === bd.tag) {
    addSuspicion(layer, 1, `used the watched ${bd.tag} back door at Watched`);
  }
  applyZone(layer);
  player.camPitch = 0.5;
  player.camDist = 12.5;
  player.camYaw = 0;
  player.placeAt(bd.x, bd.z);
  addLog(`You step out of the ${bd.tag} back door into ${PALETTES[layer].title} — ${bd.place}.`);
  refreshHud();
}
function backDoorRowHtml(): string {
  const bd = selectedBackDoor();
  const count = earnedBackDoors().length;
  return `<div class="gate-row${bd ? ' open' : ''}"><div><strong>Back Doors</strong> → ${
    bd ? `${bd.tag} · ${PALETTES[state.dialZone].title}` : 'no tags yet'
  }</div><div class="gate-state">${bd ? `${bd.place} · walk out` : `${count} tag${count === 1 ? '' : 's'} · capers earn tags`}</div></div>`;
}

const PHASE_KEY_NAMES: Record<Zone, string> = { modern: 'amber phase key', scifi: 'cyan phase key', fantasy: 'gold phase key' };

function lockCooldownLeft(): number {
  return Math.max(0, state.lockCooldownUntil - state.elapsed);
}
function socketsFilled(): number {
  return LOCK_SOCKETS.filter((s) => state.lockSockets[s.zone]).length;
}
function socketsLoaded(): boolean {
  return socketsFilled() === LOCK_SOCKETS.length;
}
function keysTurned(): number {
  return ZONE_ORDER.filter((z) => state.lockKeys[z]).length;
}
function lockPrompt(): string {
  if (state.lockSolved) return 'Dial Lock open';
  const cd = lockCooldownLeft();
  if (cd > 0) return `Dial Lock cooling ${formatMMSS(cd)}`;
  if (!socketsLoaded()) return `load sockets (${socketsFilled()} / 3)`;
  return `phase keys ${keysTurned()} / 3`;
}
function hingeFrontLockHint(): string | undefined {
  if (state.lockSolved) return undefined;
  const cd = lockCooldownLeft();
  if (cd > 0) return `Room Dial Lock cooling down · ${formatMMSS(cd)} left`;
  if (!socketsLoaded()) return undefined;
  if (state.lockKeys[state.zone]) return `Room Dial Lock — ${PHASE_KEY_NAMES[state.zone]} already turned`;
  return `R — Turn the ${PHASE_KEY_NAMES[state.zone]} (Room Dial Lock${
    state.lockTimer > 0 ? ` · ${Math.ceil(state.lockTimer)} s left` : ''
  })`;
}
function loadSockets(): void {
  if (state.lockSolved) {
    addLog('The Room Dial Lock is already open. The deep passage waits below the Hall.');
    refreshHud();
    return;
  }
  for (const s of LOCK_SOCKETS) {
    if (state.lockSockets[s.zone]) continue;
    if (!state.bag.some((b) => b.id === s.item && b.qty > 0)) continue;
    removeItem(s.item);
    state.lockSockets[s.zone] = true;
    addLog(`Loaded the ${s.label} with 1 ${ITEM_BY_ID[s.item].name} (${socketsFilled()} / 3 sockets).`);
    if (socketsLoaded()) {
      addLog(
        `All three sockets are loaded. Walk out a layer door and turn the three phase keys at the Hinge front in each layer within ${LOCK_WINDOW_SECONDS} s. The first turn starts the clock.`,
      );
    }
    refreshHud();
    return;
  }
  const missing = LOCK_SOCKETS.filter((s) => !state.lockSockets[s.zone]).map((s) => ITEM_BY_ID[s.item].name);
  addLog(`Room Dial Lock: sockets ${socketsFilled()} / 3. Still missing: ${missing.join(', ')} (10 local money each in its own layer's shop).`);
  refreshHud();
}
function lockAction(): void {
  if (state.shopOpen || state.handoffOpen || state.channel || state.downed) return;
  if (state.inHinge) {
    if (state.room === 'hall' && nearDial()) {
      loadSockets();
    } else {
      addLog('Room Dial Lock: stand at the Room Dial in the Hinge Hall and press R to load a socket.');
      refreshHud();
    }
    return;
  }
  turnPhaseKey();
}
function turnPhaseKey(): void {
  if (state.inHinge || !nearHingeFront()) {
    addLog(`Phase keys turn only at the Hinge front in their own layer: stand at the staff door in ${PALETTES[state.zone].title}.`);
    refreshHud();
    return;
  }
  if (state.lockSolved) {
    addLog('The Room Dial Lock is already open.');
    refreshHud();
    return;
  }
  const cd = lockCooldownLeft();
  if (cd > 0) {
    addLog(`The Room Dial Lock is cooling down. ${formatMMSS(cd)} left.`);
    refreshHud();
    return;
  }
  if (!socketsLoaded()) {
    addLog(`The Room Dial Lock needs all three sockets loaded first (${socketsFilled()} / 3). Load them at the Room Dial in the Hinge Hall (R).`);
    refreshHud();
    return;
  }
  const z = state.zone;
  if (state.lockKeys[z]) {
    addLog(`The ${PHASE_KEY_NAMES[z]} is already turned.`);
    refreshHud();
    return;
  }
  if (keysTurned() === 0) state.lockTimer = LOCK_WINDOW_SECONDS;
  state.lockKeys[z] = true;
  state.lockLastZone = z;
  if (keysTurned() === 3) {
    solveDialLock();
    return;
  }
  addLog(`You turn the ${PHASE_KEY_NAMES[z]} at the Hinge front. Phase keys ${keysTurned()} / 3 — ${Math.ceil(state.lockTimer)} s left.`);
  refreshHud();
}
function solveDialLock(): void {
  state.lockSolved = true;
  state.lockTimer = 0;
  const lit = ['vault-tunnel', 'harbor-lamp']
    .map((id) => backDoorById(id)?.tag ?? '')
    .filter((tag) => tag !== '' && state.backDoors.includes(tag));
  const litText = lit.length
    ? `Lit tags: ${lit.join(', ')}.`
    : 'Vault Tunnel and Harbor Lamp Room tags light up when you earn them (Capers 3 and 5).';
  addLog(`The Room Dial Lock opens! "${LOCK_PLAQUE}" The deep passage below the Hinge Hall is open. ${litText}`);
  refreshHud();
}
function tickDialLock(dt: number): void {
  if (state.lockSolved || state.lockTimer <= 0) return;
  state.lockTimer -= dt;
  if (state.lockTimer > 0) return;
  state.lockTimer = 0;
  state.lockKeys = { modern: false, scifi: false, fantasy: false };
  state.lockCooldownUntil = state.elapsed + LOCK_COOLDOWN_MINUTES;
  addLog(`A phase key was late. The Room Dial Lock resets and cools down for ${LOCK_COOLDOWN_MINUTES} game minutes.`);
  if (state.lockLastZone) addSuspicion(state.lockLastZone, 1, 'late phase key at the Hinge front');
}

// ----- Capers: The Borrowed Thunder and The Family Recipe (planning/14-capers.md) -----
function currentCaper(): (typeof CAPERS)[number] {
  return CAPERS[state.caperIndex] ?? CAPERS[0];
}
function nextCaper(): (typeof CAPERS)[number] | null {
  return CAPERS[state.caperIndex + 1] ?? null;
}
function jobsDoneCount(): number {
  return currentCaper().jobs.filter((j) => state.caperJobs[j.zone]).length;
}
function caperAllDone(): boolean {
  return currentCaper().jobs.every((j) => state.caperJobs[j.zone]);
}
// What the next caper still needs before it can start (gates set by the earlier capers).
function nextCaperBlockReason(): string | null {
  const next = nextCaper();
  if (!next) return null;
  if (next.id === 'family-recipe') {
    if (!state.voucher) return 'needs the Kestrel static voucher from Caper 1 (jammer part)';
    if (!state.bag.some((s) => s.id === 'copper-wire' && s.qty > 0)) return 'needs copper wire (Modern shop, $10) for the jammer';
    if (state.jars < 1) return 'needs 1 storm charge in a jar to fill the Night Jar';
  }
  if (next.id === 'iron-bride') {
    if (!state.monsters.includes('iron-bride')) {
      return 'needs the Iron Bride awake (Theatre vat): wedding dress, church bell, jail door (prep each on the Bench) + 2 storm charges';
    }
  }
  if (next.id === 'ghost-ward-nine') {
    if (!state.jammer) return 'needs the Null Choir jammer from Caper 2';
    if (!state.brideProven) return 'needs the Iron Bride proven in Caper 3';
  }
  if (next.id === 'patron-saint') {
    if (!state.lockSolved) return 'needs the Room Dial Lock open';
    if (state.jars < 2 && state.monsters.length === 0) return 'needs 2 storm charges or a monster ready';
  }
  if (next.id === 'three-faced-trial') {
    if (state.anchors < 3) return 'needs the three Anchors from Caper 5';
    if (!state.contract) return 'needs the Reclamation contract and data core from Caper 4';
  }
  return null;
}

const MAP_TABLE = { x: MAP_ORIGIN.x, z: MAP_ORIGIN.z };
const VAT_WORLD = roomWorld('theatre', 0, -6.3);

function nearStation(): boolean {
  if (state.room === 'hall') return false;
  const p = STATION_WORLD[state.room];
  return Math.hypot(player.x - p.x, player.z - p.z) <= ROOM_REACH;
}
function nearMapTable(): boolean {
  return state.room === 'map' && Math.hypot(player.x - MAP_TABLE.x, player.z - MAP_TABLE.z) <= 4.2;
}
function nearVat(): boolean {
  return state.room === 'theatre' && Math.hypot(player.x - VAT_WORLD.x, player.z - VAT_WORLD.z) <= 3.6;
}

// Suspicion (planning/13-evil-lab.md): one track per layer, 0-6. Civic Saint (Caper 6) caps it at 2.
function suspicionCap(): number {
  return state.civicSaint ? 2 : SUSPICION_MAX;
}
function addSuspicion(zone: Zone, delta: number, reason: string): void {
  const before = state.suspicion[zone];
  const after = Math.max(0, Math.min(suspicionCap(), before + delta));
  if (after === before) return;
  state.suspicion[zone] = after;
  addLog(`Suspicion ${PALETTES[zone].title} ${before} → ${after} (${suspicionTitle(after)}): ${reason}.`);
  if (after >= SUSPICION_MAX && before < SUSPICION_MAX && !state.raid) {
    addLog(`RAID! Suspicion in ${PALETTES[zone].title} reached ${SUSPICION_MAX}. The Raid on Marrow House starts (prompt 14).`);
    playSfx('raid');
    startRaid(zone);
  }
}

// At Whispers (2+), a local asks a question when the Doctor enters that layer during a caper.
function whisperBeat(zone: Zone): void {
  if (state.caper !== 'active' || state.askedThisCaper[zone]) return;
  if (state.suspicion[zone] < 2) return;
  state.askedThisCaper[zone] = true;
  const who = zone === 'modern' ? 'a clinic clerk' : zone === 'scifi' ? 'a ward keeper' : 'a town patrol';
  addLog(
    `Whispers in ${PALETTES[zone].title}: ${who} asks Doctor Marrow a question. He answers in his public face with a warm story. No Suspicion gained.`,
  );
}

function startCaperAloud(): void {
  const c = currentCaper();
  state.caper = 'active';
  state.askedThisCaper = { modern: false, scifi: false, fantasy: false };
  state.applause = Math.min(APPLAUSE_MAX, state.applause + c.planApplause);
  addLog(
    `You plan ${c.title} aloud at the town model: ${c.story} (+${c.planApplause} Applause). Three jobs are marked in the town.`,
  );
}

function planCaper(): void {
  const c = currentCaper();
  if (state.caper === 'idle') {
    startCaperAloud();
  } else if (state.caper === 'active') {
    addLog(`${c.title} is in progress: ${jobsDoneCount()} / ${c.jobs.length} jobs done. The glowing marks in the town show the job spots.`);
  } else {
    const next = nextCaper();
    if (!next) {
      addLog(`${c.title} is done. All planned capers are complete.`);
    } else {
      const block = nextCaperBlockReason();
      if (block) {
        addLog(`Caper ${state.caperIndex + 2} (${next.title}) cannot start yet: ${block}.`);
      } else {
        if (next.id === 'family-recipe') {
          // Bench prep: build the Null Choir jammer, and a clone fills the Night Jar.
          removeItem('copper-wire');
          state.voucher = false;
          state.jammer = true;
          state.jars -= 1;
          state.nightJar = true;
          addLog(
            'Prep on the Bench: copper wire + Kestrel voucher make the Null Choir jammer. A Hinge clone fills the Night Jar with 1 storm charge (empty jar now).',
          );
        }
        state.caperIndex++;
        state.caperJobs = { modern: false, scifi: false, fantasy: false };
        startCaperAloud();
      }
    }
  }
  refreshHud();
}

function mapRoomView(): MapRoomView {
  const showNext = state.caper === 'done' && state.caperIndex + 1 < CAPERS.length;
  return {
    caperIndex: showNext ? state.caperIndex + 1 : state.caperIndex,
    stage: showNext ? 'idle' : state.caper,
    jobs: showNext ? { modern: false, scifi: false, fantasy: false } : state.caperJobs,
    suspicion: state.suspicion,
  };
}

function jobHere(): CaperJobDef | null {
  if (state.inHinge || state.caper !== 'active') return null;
  for (const job of currentCaper().jobs) {
    if (job.zone === state.zone && !state.caperJobs[job.zone] && Math.hypot(player.x - job.x, player.z - job.z) <= 2.4) return job;
  }
  return null;
}

function finishCaper(): void {
  const c = currentCaper();
  state.caper = 'done';
  state.applause = Math.min(APPLAUSE_MAX, state.applause + c.finishApplause);
  if (c.id === 'borrowed-thunder') {
    state.jars = Math.min(JAR_CAP, state.jars + c.charges);
    state.voucher = true;
    state.dockhandImprint = true;
    if (!state.backDoors.includes('Docks')) state.backDoors.push('Docks');
    if (!state.backDoorTag) state.backDoorTag = 'Docks';
    setDialMark('scifi');
    addLog(
      `${c.title} is done! The storm jars catch ${c.charges} charges (${state.jars} / ${JAR_CAP}). +${c.finishApplause} Applause. Kestrel static voucher and a drowned dockhand's imprint kept. The Room Dial spins to ${PALETTES.scifi.title}. Take storm charges to the Theatre.`,
    );
  } else if (c.id === 'family-recipe') {
    state.tonicRecipe = true;
    state.tonicBottles += TONIC_BATCH;
    state.patentParts = 3;
    if (!state.backDoors.includes('Glasshouse Shed')) state.backDoors.push('Glasshouse Shed');
    if (!state.backDoors.includes('Market Cellar')) state.backDoors.push('Market Cellar');
    addLog(
      `${c.title} is done! Loot: the Marrow Tonic recipe, ${TONIC_BATCH} tonic bottles (sell for ${TONIC_PRICE} local money each in any shop), the three-part Kestrel patent, and the Glasshouse Shed and Market Cellar back doors.${c.finishApplause ? ` +${c.finishApplause} Applause.` : ''}`,
    );
  } else if (c.id === 'iron-bride') {
    state.brideProven = true;
    state.currencies.modern += 100;
    state.currencies.scifi += 100;
    state.currencies.fantasy += 100;
    if (!state.backDoors.includes('Vault Tunnel')) state.backDoors.push('Vault Tunnel');
    if (!state.bag.some((s) => s.id === 'keycard')) addItem('keycard');
    addLog(
      `${c.title} is done! The three vaults are empty: +100 in each currency, the Vault Tunnel back door, a Modern key card, and the imprints of the Kestrel heir and the guild clerk. The Kestrel heir hires Marrow House for the reception. The Iron Bride is a proven star.`,
    );
  } else if (c.id === 'ghost-ward-nine') {
    state.contract = true;
    state.sableImprint = true;
    if (!state.backDoors.includes('Tower Lift')) state.backDoors.push('Tower Lift');
    addLog(
      `${c.title} is done! Loot: the Tower Lift back door, Director Sable's imprint, and the Reclamation contract (Ward Nine and the clone supply are yours). The Null Choir jammer is now reliable.`,
    );
  } else if (c.id === 'patron-saint') {
    state.anchors = 3;
    state.jars = Math.min(JAR_CAP, state.jars + c.charges);
    if (!state.backDoors.includes('Harbor Lamp Room')) state.backDoors.push('Harbor Lamp Room');
    if (!state.backDoors.includes('Undercroft Chapel')) state.backDoors.push('Undercroft Chapel');
    for (const z of ZONE_ORDER) addSuspicion(z, -1, 'the three-colour miracle at Harbor Light');
    addLog(
      `${c.title} is done! Loot: the three Anchors (Modern prism, Sci-fi crystal, Fantasy rune glass), the Harbor Lamp Room and Undercroft Chapel back doors, a storm charge (+${c.charges}), and -1 Suspicion in all three layers. The chapel bell hums the First Bell note.`,
    );
  } else if (c.id === 'three-faced-trial') {
    state.civicSaint = true;
    state.deepKeys = true;
    for (const z of ZONE_ORDER) {
      const before = state.suspicion[z];
      state.suspicion[z] = 0;
      if (before > 0) addLog(`The verdicts read "Not guilty. A saint indeed." Suspicion in ${PALETTES[z].title} falls ${before} → 0.`);
    }
    state.applause = APPLAUSE_MAX;
    addLog(
      `${c.title} is done! The Doctor is the Civic Saint in all three layers: Suspicion 0 (it can rise again only to 2), the keys to the Crossing through B12, and Applause permanent at ${APPLAUSE_MAX}. Ring the First Bell with the three Anchors to start the second Overlap.`,
    );
  }
  playSfx('caperDone');
  playSfx('laugh');
}

function doCaperJob(job: CaperJobDef): void {
  if (state.caper !== 'active' || state.caperJobs[job.zone]) return;
  state.caperJobs[job.zone] = true;
  let msg = `Caper job done: ${job.action} — ${job.where}.`;
  if (job.applause > 0) {
    state.applause = Math.min(APPLAUSE_MAX, state.applause + job.applause);
    msg += ` +${job.applause} Applause.`;
  }
  addLog(`${msg} (${jobsDoneCount()} / ${currentCaper().jobs.length})`);
  if (currentCaper().id === 'family-recipe' && job.zone === 'modern') {
    addLog(
      'A gardener\'s child says the bloom smells like the Doctor\'s laugh. The Doctor answers sweetly; the crowd reads it as a joke. No Suspicion, no Applause.',
    );
  }
  // Loud caper at Warrant talk (4+): a public scene in that layer adds +1 Suspicion.
  if (job.applause > 0 && state.suspicion[job.zone] >= 4) {
    addSuspicion(job.zone, 1, 'loud caper (public scene) in a layer at Warrant talk');
  }
  playSfx('job');
  if (currentCaper().id === 'iron-bride') playSfx('bride');
  if (currentCaper().id === 'ghost-ward-nine') playSfx('ghost');
  if (currentCaper().id === 'patron-saint') playSfx('bell');
  if (caperAllDone()) finishCaper();
  refreshHud();
}

// Mother's vat: pick a storm-born monster recipe, pour its charges, and wait 12 game minutes.
type VatState = 'idle' | 'busy' | 'ready';
function vatState(): VatState {
  if (state.vatReadyAt === null) return 'idle';
  return state.vatReadyAt > state.elapsed ? 'busy' : 'ready';
}
function monsterMissing(m: MonsterDef): string[] {
  const miss: string[] = [];
  for (const id of m.items) if (!state.bag.some((s) => s.id === id && s.qty > 0)) miss.push(ITEM_BY_ID[id]?.name ?? id);
  for (const id of m.prepped ?? []) if (!state.bridePrep[id]) miss.push(`${ITEM_BY_ID[id]?.name ?? id} (prep it on the Bench)`);
  if (m.needFlag === 'nightJar' && !state.nightJar) miss.push(m.needLine ?? 'a filled Night Jar');
  if (m.needFlag === 'dockhandImprint' && !state.dockhandImprint) miss.push(m.needLine ?? "a drowned dockhand's imprint");
  if (m.needFlag === 'muscleClone' && state.squads < 1) miss.push(m.needLine ?? 'a Muscle clone');
  if (m.needFlag === 'contract' && !state.contract) miss.push(m.needLine ?? 'a Kestrel data core');
  if (state.jars < m.charges) miss.push(`${m.charges} storm charges (you have ${state.jars})`);
  return miss;
}
function brewMonster(id: string): void {
  const m = monsterById(id);
  if (vatState() !== 'idle') {
    addLog(`Mother's vat is busy with ${monsterById(state.vatMonster).name}. Wait for it to finish or wake it first.`);
    playSfx('wrong');
    refreshHud();
    return;
  }
  if (state.monsters.includes(m.id)) {
    addLog(`${m.name} is already awake. Each monster is one of a kind.`);
    refreshHud();
    return;
  }
  const miss = monsterMissing(m);
  if (miss.length > 0) {
    addLog(`Cannot brew ${m.name}: needs ${miss.join(', ')}.`);
    playSfx('wrong');
    closeLabPanel();
    refreshHud();
    return;
  }
  for (const it of m.items) removeItem(it);
  if (m.needFlag === 'nightJar') state.nightJar = false;
  state.jars -= m.charges;
  state.vatMonster = m.id;
  state.vatReadyAt = state.elapsed + m.minutes;
  closeLabPanel();
  addLog(
    `You pour ${m.charges} storm charges into Mother's vat. ${m.name} will be ready in ${m.minutes} game minutes (at ${formatDayClock(state.vatReadyAt)}).`,
  );
  playSfx('vat');
  refreshHud();
}
function useVat(): void {
  const st = vatState();
  if (st === 'busy') {
    addLog(`Mother's vat is still brewing ${monsterById(state.vatMonster).name}. Ready in ${formatMMSS(state.vatReadyAt! - state.elapsed)}.`);
  } else if (st === 'ready') {
    const m = monsterById(state.vatMonster);
    if (!state.monsters.includes(m.id)) state.monsters.push(m.id);
    if (m.id === 'stitched-colossus') state.colossus = true;
    state.vatReadyAt = null; // the vat is free for the next recipe; the woken monster stays on stage
    state.applause = Math.min(APPLAUSE_MAX, state.applause + 1);
    addLog(`You wake ${m.name}! ${m.epithet} Steps out of Mother's vat. Talent: ${m.talent} Flaw: ${m.flaw} (+1 Applause)`);
    playSfx('wake');
    playSfx('laugh');
  } else {
    openLabPanel('vat');
    return;
  }
  refreshHud();
}

function tablePrompt(): string {
  const c = currentCaper();
  if (state.caper === 'idle') return `E — Plan ${c.title} aloud (+${c.planApplause} Applause)`;
  if (state.caper === 'active') return `${c.title}: ${jobsDoneCount()} / ${c.jobs.length} jobs done — the board lists them`;
  const next = nextCaper();
  if (next) {
    const block = nextCaperBlockReason();
    if (block) return `Next: ${next.title} — ${block}`;
    return `E — Plan Caper ${state.caperIndex + 2}: ${next.title}`;
  }
  return `${c.title} is done — all planned capers are complete`;
}

function vatPrompt(): string {
  const st = vatState();
  const m = monsterById(state.vatMonster);
  if (st === 'busy') return `Mother's vat is brewing — ${m.name} ready in ${formatMMSS(state.vatReadyAt! - state.elapsed)}`;
  if (st === 'ready') return `E — Wake ${m.name}`;
  if (state.monsters.includes(m.id)) return `${m.name} is awake — E — Choose another recipe`;
  return `E — Choose a monster for Mother's vat (${state.jars} / ${JAR_CAP} charges)`;
}

// ----- The eight side rooms: their prompts and E actions -----
const COVER_ORDER = ['', 'orderly', 'tech', 'brother'];
function coverName(id: string): string {
  return id === 'orderly'
    ? 'Modern orderly coat'
    : id === 'tech'
      ? 'Sci-fi coverall'
      : id === 'brother'
        ? 'Fantasy white hood'
        : 'no cover';
}
// The storm windows are Fantasy 34:00-40:00, Sci-fi 40:00-46:00, Modern 46:00-52:00 (planning/13).
function currentStormOpen(): Zone | null {
  const t = timeOfDay(state.elapsed);
  if (t >= 34 && t < 40) return 'fantasy';
  if (t >= 40 && t < 46) return 'scifi';
  if (t >= 46 && t < 52) return 'modern';
  return null;
}
function sideRoomPrompt(): string {
  switch (state.room) {
    case 'gallery':
      if (state.applause >= APPLAUSE_MAX) return 'Gallery: the Applause meter is full — The Marrow Laugh';
      if (state.laughCaper === state.caperIndex) return 'Gallery: the laugh is already rehearsed for this caper';
      return 'E — Rehearse the laugh at the gramophone (+1 Applause, once per caper)';
    case 'stormworks': {
      const open = currentStormOpen();
      if (!open) return `Stormworks: no storm window — next one at ${formatDayClock(nextStormWindow(state.elapsed))}`;
      if (state.jars >= JAR_CAP) return `Stormworks: jars full (${JAR_CAP} / ${JAR_CAP})`;
      if (state.stormCaughtKey === `d${dayNumber(state.elapsed)}`) return 'Stormworks: the rods already caught this storm';
      return `E — Catch a storm charge (${PALETTES[open].title} storm window is open)`;
    }
    case 'nursery':
      return state.squads >= 3
        ? `Nursery: roster full (${state.squads} squads, 9 clones)`
        : `E — Grow a clone squad (1 storm charge · ${state.squads} / 3 squads)`;
    case 'cloakroom':
      return `Cloakroom: cover is ${coverName(state.cover)} — E — Change cover`;
    case 'bench': {
      const ready = BRIDE_PROPS.filter((id) => state.bridePrep[id]).length;
      return `Bench: Iron Bride props prepped ${ready} / 3 — E — Prep a prop (dress, bell, jail door)`;
    }
    case 'reliquary':
      return `E — Marrow Purse (change $ / chips / crowns 1:1, no fee) · First Bell: ${state.civicSaint ? 'ready for the endgame' : 'cracked, quiet'}`;
    case 'root':
      return state.lockSolved
        ? 'E — Take the sewer boat to the Undercroft (deep passage open)'
        : 'The Root: the stair to the Undercroft is sealed until the Dial Lock opens';
    case 'quiet':
      return state.restedDay === dayNumber(state.elapsed)
        ? 'Quiet Ward: the Doctor already rested today'
        : 'E — Rest in the Quiet Ward (heal to 100)';
    default:
      return 'Press E at the station.';
  }
}
function useStation(): void {
  switch (state.room) {
    case 'gallery': {
      if (state.applause >= APPLAUSE_MAX) {
        addLog('The Applause meter is full: The Marrow Laugh.');
        break;
      }
      if (state.laughCaper === state.caperIndex) {
        addLog('The Gallery chorus already rehearsed this laugh for this caper. Save it for the stage.');
        break;
      }
      state.laughCaper = state.caperIndex;
      state.applause = Math.min(APPLAUSE_MAX, state.applause + 1);
      addLog(`You rehearse the laugh at the gramophone. The Gallery clones clap on cue. +1 Applause (${state.applause} / ${APPLAUSE_MAX}: ${applauseTitle(state.applause)}).`);
      playSfx('laugh');
      break;
    }
    case 'stormworks': {
      const open = currentStormOpen();
      if (!open) {
        addLog(`Stormworks: no storm window is open. The next one starts at ${formatDayClock(nextStormWindow(state.elapsed))}.`);
        playSfx('wrong');
        break;
      }
      if (state.jars >= JAR_CAP) {
        addLog(`Stormworks: storm jars are full (${JAR_CAP} / ${JAR_CAP}).`);
        break;
      }
      const key = `d${dayNumber(state.elapsed)}`;
      if (state.stormCaughtKey === key) {
        addLog('Stormworks: the rods already caught the charge from this storm.');
        break;
      }
      state.stormCaughtKey = key;
      state.jars += 1;
      addLog(`You stand at the brass rods in the ${PALETTES[open].title} storm window. A storm charge fills a jar (${state.jars} / ${JAR_CAP}).`);
      playSfx('key');
      break;
    }
    case 'nursery': {
      if (state.squads >= 3) {
        addLog('Nursery: the roster is full, 3 squads (9 clones).');
        break;
      }
      if (state.jars < 1) {
        addLog('Nursery: a new squad needs 1 storm charge for the batch vat.');
        playSfx('wrong');
        break;
      }
      state.jars -= 1;
      state.squads += 1;
      addLog(`The Nursery vat wakes a new squad of 3 clones. Roster: ${state.squads} squads (${state.squads * 3} clones).`);
      playSfx('vat');
      break;
    }
    case 'cloakroom': {
      state.cover = COVER_ORDER[(COVER_ORDER.indexOf(state.cover) + 1) % COVER_ORDER.length];
      addLog(state.cover ? `Cloakroom: cover set to the ${coverName(state.cover)}.` : 'Cloakroom: cover cleared.');
      playSfx('ui');
      break;
    }
    case 'bench': {
      let did = '';
      for (const id of BRIDE_PROPS) {
        if (state.bridePrep[id]) continue;
        if (!state.bag.some((s) => s.id === id && s.qty > 0)) continue;
        removeItem(id);
        state.bridePrep[id] = true;
        did = ITEM_BY_ID[id]?.name ?? id;
        break;
      }
      if (did) {
        const ready = BRIDE_PROPS.filter((id) => state.bridePrep[id]).length;
        addLog(`Bench: 1 game minute of prep on the ${did}. Iron Bride props ready: ${ready} / 3.`);
        playSfx('key');
      } else {
        addLog('Bench: no Iron Bride prop in the bag. Buy the wedding dress ($20, Modern), church bell (20 crowns, Fantasy), and jail door (20 chips, Sci-fi).');
        playSfx('wrong');
      }
      break;
    }
    case 'reliquary':
      openLabPanel('purse');
      return;
    case 'root': {
      if (!state.lockSolved) {
        addLog('The Root: the hidden stair to the Undercroft is sealed until the Room Dial Lock opens.');
        playSfx('wrong');
        break;
      }
      const bd = backDoorById('undercroft-chapel')!;
      const layer = state.dialZone;
      applyZone(layer);
      player.camPitch = 0.5;
      player.camDist = 12.5;
      player.camYaw = 0;
      player.placeAt(bd.x, bd.z);
      addLog(`You take the sewer boat and the hidden stair through the deep passage to the Undercroft in ${PALETTES[layer].title}.`);
      playSfx('door');
      break;
    }
    case 'quiet': {
      const day = dayNumber(state.elapsed);
      if (state.restedDay === day) {
        addLog('Quiet Ward: the Doctor already rested today.');
        break;
      }
      state.restedDay = day;
      state.health = MAX_HEALTH;
      state.downed = null;
      addLog('Quiet Ward: the Doctor rests on a white iron bed. Health restored to 100.');
      playSfx('bell');
      break;
    }
    default:
      break;
  }
  refreshHud();
}

// ----- Lab panels (room directory, vat menu, Marrow Purse) and the Raid on Marrow House -----
function esc(text: string): string {
  return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c);
}
const PURSE_AMOUNT = 50;
function purseChange(from: Zone, to: Zone): void {
  if (from === to || state.currencies[from] < PURSE_AMOUNT) {
    addLog(`Marrow Purse: ${PALETTES[from].title} needs ${PURSE_AMOUNT} ${SHOPS[from].unit} to change.`);
    playSfx('wrong');
    return;
  }
  state.currencies[from] -= PURSE_AMOUNT;
  state.currencies[to] += PURSE_AMOUNT;
  addLog(`Marrow Purse: changed ${PURSE_AMOUNT} ${SHOPS[from].unit} → ${PURSE_AMOUNT} ${SHOPS[to].unit} with no fee.`);
  refreshHud();
}
function openLabPanel(kind: 'rooms' | 'vat' | 'raid' | 'purse'): void {
  state.labPanel = kind;
  labOverlay.classList.remove('hidden');
  renderLabPanel();
}
function closeLabPanel(force = false): void {
  if (state.labPanel === 'raid' && state.raid && !state.raid.over && !force) return;
  state.labPanel = null;
  labOverlay.classList.add('hidden');
}
function raidOrderPoints(id: RaidOrderId): number {
  if (id === 'hold') return 1 + (state.monsters.includes('stitched-colossus') ? 1 : 0);
  if (id === 'alarm') return 1 + (state.cover ? 1 : 0);
  return 1 + (state.squads >= 3 ? 1 : 0);
}
function startRaid(zone: Zone): void {
  state.raid = {
    zone,
    surge: 0,
    round: 0,
    surgePoints: 0,
    held: 0,
    usedColossus: false,
    usedEncore: false,
    usedApplause: false,
    over: false,
    won: false,
    lastLine: `The Raid on Marrow House begins in ${PALETTES[zone].title}. Hold ${RAID_SURGES} storm surges, ${RAID_ROUNDS} rounds each. Each round give a clone crew one order.`,
  };
  openLabPanel('raid');
}
function raidResolveSurge(): void {
  const r = state.raid!;
  const held = r.surgePoints >= RAID_SURGE_POINTS;
  if (held) r.held += 1;
  r.lastLine += held ? ` Surge ${r.surge + 1} held!` : ` Surge ${r.surge + 1} broke.`;
  r.surge += 1;
  r.round = 0;
  r.surgePoints = 0;
  r.usedApplause = false;
  addLog(`Raid: surge ${r.surge} ${held ? 'held' : 'broke'} (${r.held} of ${r.surge} held so far).`);
  if (r.surge >= RAID_SURGES) finishRaid();
}
function finishRaid(): void {
  const r = state.raid!;
  r.over = true;
  r.won = r.held >= 2;
  const zone = r.zone;
  if (r.won) {
    const before = state.suspicion[zone];
    state.suspicion[zone] = Math.min(before, RAID_WIN_SUSPICION);
    addLog(`The Raid on Marrow House is repelled (${r.held} of ${RAID_SURGES} surges held)! Suspicion in ${PALETTES[zone].title} drops ${before} → ${state.suspicion[zone]}.`);
    if (state.applause >= APPLAUSE_MAX) {
      state.civicToken = true;
      addLog('The Doctor takes a bow at maximum Applause. The Civic Saint token is yours: it lowers Suspicion by 2 in one layer, or makes a civic ally overlook one outrage.');
    }
    playSfx('raidWin');
    playSfx('laugh');
    r.lastLine = `Raid repelled! ${r.held} of ${RAID_SURGES} surges held. Suspicion in ${PALETTES[zone].title} drops to ${state.suspicion[zone]}.`;
  } else {
    state.frontClosedUntil[zone] = state.elapsed + RAID_CLOSE_DAYS * DAY_MINUTES;
    state.suspicion[zone] = 4;
    addLog(
      `The Raid wins (${r.held} of ${RAID_SURGES} surges held). The ${PALETTES[zone].title} front is closed for ${RAID_CLOSE_DAYS} game days (reopens on day ${dayNumber(state.frontClosedUntil[zone])} at ${formatDayClock(state.frontClosedUntil[zone])}). Suspicion is 4.`,
    );
    playSfx('raidLose');
    r.lastLine = `Raid lost. ${r.held} of ${RAID_SURGES} surges held. The ${PALETTES[zone].title} front is closed for ${RAID_CLOSE_DAYS} game days.`;
  }
}
function raidOrder(id: RaidOrderId): void {
  const r = state.raid;
  if (!r || r.over) return;
  const o = RAID_ORDERS.find((x) => x.id === id);
  if (!o) return;
  const pts = raidOrderPoints(id);
  r.surgePoints += pts;
  r.lastLine = `${o.name}: +${pts} point${pts === 1 ? '' : 's'} (surge ${r.surge + 1}, ${r.surgePoints} / ${RAID_SURGE_POINTS}).`;
  addLog(`Raid surge ${r.surge + 1}, round ${r.round + 1}: ${r.lastLine}`);
  playSfx('ui');
  r.round += 1;
  if (r.round >= RAID_ROUNDS) raidResolveSurge();
  renderLabPanel();
  refreshHud();
}
function raidBoost(id: 'colossus' | 'encore' | 'applause'): void {
  const r = state.raid;
  if (!r || r.over) return;
  if (id === 'colossus') {
    if (r.usedColossus || !state.monsters.includes('stitched-colossus')) {
      addLog('The Colossus cannot be sent: he is not awake or was already sent.');
      playSfx('wrong');
      return;
    }
    r.usedColossus = true;
    r.surgePoints += 1;
    r.lastLine = `The Stitched Colossus blocks the door. +1 point (${r.surgePoints} / ${RAID_SURGE_POINTS}).`;
    playSfx('wake');
  } else if (id === 'encore') {
    if (r.usedEncore) {
      addLog('The Encore trap already fired in this raid.');
      playSfx('wrong');
      return;
    }
    r.usedEncore = true;
    r.surgePoints += 2;
    r.lastLine = `The Encore trap claps and stuns the intruders. +2 points (${r.surgePoints} / ${RAID_SURGE_POINTS}).`;
    playSfx('laugh');
  } else {
    if (r.usedApplause) {
      addLog('Applause already spent in this surge.');
      playSfx('wrong');
      return;
    }
    if (state.applause < 1) {
      addLog('No Applause to spend.');
      playSfx('wrong');
      return;
    }
    state.applause -= 1;
    r.usedApplause = true;
    r.surgePoints += 1;
    r.lastLine = `The Doctor spends 1 Applause. +1 point (${r.surgePoints} / ${RAID_SURGE_POINTS}).`;
    playSfx('laugh');
  }
  addLog(`Raid surge ${r.surge + 1}: ${r.lastLine}`);
  renderLabPanel();
  refreshHud();
}
function raidHtml(): string {
  const r = state.raid;
  if (!r) return '';
  const z = r.zone;
  const pips = Array.from({ length: RAID_SURGE_POINTS }, (_, i) => `<i class="pip${i < r.surgePoints ? ' on' : ''}"></i>`).join('');
  const orders = RAID_ORDERS.map(
    (o) =>
      `<button class="lab-choice" data-act="raid-order" data-id="${o.id}" ${r.over ? 'disabled' : ''}><strong>${esc(o.name)}</strong><span>${esc(o.desc)} (now +${raidOrderPoints(o.id)})</span></button>`,
  ).join('');
  const boosts = RAISE_BOOSTS.map((b) => {
    const used = b.id === 'colossus' ? r.usedColossus : b.id === 'encore' ? r.usedEncore : r.usedApplause;
    return `<button class="lab-choice small" data-act="raid-boost" data-id="${b.id}" ${r.over || used ? 'disabled' : ''}><strong>${esc(b.name)}</strong><span>${esc(b.desc)}</span></button>`;
  }).join('');
  return `<div class="lab-head"><h2>The Raid on Marrow House</h2><button class="btn ghost" data-act="panel-close" ${r.over ? '' : 'disabled'}>${r.over ? 'Close' : 'Hold the Hinge…'}</button></div>
    <div class="raid-status">Front: <strong>${PALETTES[z].title}</strong> · Surge ${Math.min(r.surge + 1, RAID_SURGES)} / ${RAID_SURGES} · Round ${Math.min(r.round + 1, RAID_ROUNDS)} / ${RAID_ROUNDS} · Surges held ${r.held} · Points this surge <span class="pips">${pips}</span> (need ${RAID_SURGE_POINTS})</div>
    <div class="raid-line">${esc(r.lastLine)}</div>
    ${r.over ? '' : `<h3>Clone crew order (one per round)</h3><div class="lab-choices">${orders}</div><h3>Showpiece</h3><div class="lab-choices">${boosts}</div>`}
    <div class="shop-desc">Win 2 of ${RAID_SURGES} surges: Suspicion drops to ${RAID_WIN_SUSPICION}. At maximum Applause, the Civic Saint token. Lose: the front closes for ${RAID_CLOSE_DAYS} game days.</div>`;
}
function renderLabPanel(): void {
  if (!state.labPanel) return;
  let html = '';
  if (state.labPanel === 'rooms') {
    const cards = ALL_ROOMS.map(
      (room) =>
        `<button class="lab-choice" data-act="room" data-room="${room}"><strong>${esc(ROOM_NAMES[room])}</strong><span>${esc(ROOM_BLURB[room].split(': ').slice(1).join(': '))}</span></button>`,
    ).join('');
    html = `<div class="lab-head"><h2>Lab rooms</h2><button class="btn ghost" data-act="panel-close">Close</button></div><div class="lab-choices grid">${cards}</div>`;
  } else if (state.labPanel === 'vat') {
    const st = vatState();
    const cards = MONSTERS.map((m) => {
      const awake = state.monsters.includes(m.id);
      const miss = monsterMissing(m);
      const brewing = state.vatMonster === m.id && st !== 'idle' && !awake;
      const can = st === 'idle' && !awake && miss.length === 0;
      const status = awake
        ? 'Awake — one of a kind'
        : brewing
          ? st === 'ready'
            ? 'Ready — wake in the Theatre'
            : `Brewing — ${formatMMSS(state.vatReadyAt! - state.elapsed)} left`
          : miss.length === 0
            ? `Ready to brew · ${m.charges} charges · ${m.minutes} min`
            : `Missing: ${miss.join(', ')}`;
      return `<div class="lab-choice static"><strong>${esc(m.name)} <em>${esc(m.epithet)}</em></strong><span>${esc(m.recipe)}</span><span>${esc(m.talent)} Flaw: ${esc(m.flaw)}</span><span class="lab-status">${esc(status)}</span><button class="btn" data-act="brew" data-id="${m.id}" ${can ? '' : 'disabled'}>Brew in Mother's vat</button></div>`;
    }).join('');
    html = `<div class="lab-head"><h2>Mother's vat — storm-born monsters</h2><button class="btn ghost" data-act="panel-close">Close</button></div><div class="lab-choices">${cards}</div>`;
  } else if (state.labPanel === 'purse') {
    const pairs: Array<[Zone, Zone]> = [
      ['modern', 'scifi'],
      ['modern', 'fantasy'],
      ['scifi', 'modern'],
      ['scifi', 'fantasy'],
      ['fantasy', 'modern'],
      ['fantasy', 'scifi'],
    ];
    const rows = pairs
      .map(
        ([from, to]) =>
          `<button class="lab-choice small" data-act="purse" data-from="${from}" data-to="${to}" ${state.currencies[from] < PURSE_AMOUNT ? 'disabled' : ''}><strong>${PURSE_AMOUNT} ${SHOPS[from].unit} → ${PURSE_AMOUNT} ${SHOPS[to].unit}</strong><span>${PALETTES[from].title} → ${PALETTES[to].title} · no fee</span></button>`,
      )
      .join('');
    const wallet = ZONE_ORDER.map((z) => `${PALETTES[z].title}: ${moneyLabel(z, state.currencies[z])}`).join(' · ');
    html = `<div class="lab-head"><h2>Marrow Purse</h2><button class="btn ghost" data-act="panel-close">Close</button></div><div class="raid-status">${wallet}</div><div class="lab-choices grid">${rows}</div><div class="shop-desc">The Marrow Purse in the Reliquary changes dollars, chips and crowns 1:1 with no fee.</div>`;
  } else if (state.labPanel === 'raid') {
    html = raidHtml();
  }
  labCard.innerHTML = html;
}

labCard.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLElement>('[data-act]');
  if (!target || (target as HTMLButtonElement).disabled) return;
  const act = target.dataset.act;
  if (act === 'panel-close') closeLabPanel();
  else if (act === 'room') {
    const room = target.dataset.room as LabRoom;
    closeLabPanel();
    enterRoom(room);
  } else if (act === 'brew') brewMonster(target.dataset.id ?? '');
  else if (act === 'purse') {
    purseChange(target.dataset.from as Zone, target.dataset.to as Zone);
    renderLabPanel();
  } else if (act === 'raid-order') raidOrder(target.dataset.id as RaidOrderId);
  else if (act === 'raid-boost') raidBoost(target.dataset.id as 'colossus' | 'encore' | 'applause');
});
labOverlay.addEventListener('click', (e) => {
  if (e.target === labOverlay) closeLabPanel();
});

function exitThroughDoor(zone: Zone): void {
  if (!state.inHinge || state.room !== 'hall') return;
  const door = HALL_DOORS.find((d) => d.zone === zone);
  const closed = state.frontClosedUntil[zone];
  if (closed > state.elapsed) {
    addLog(`The ${door?.name ?? 'front'} is closed after the Raid loss. It reopens on day ${dayNumber(closed)} at ${formatDayClock(closed)}.`);
    playSfx('wrong');
    return;
  }
  applyZone(zone);
  playSfx('door');
  player.camPitch = 0.5;
  player.camDist = 12.5;
  player.camYaw = 0;
  player.placeAt(HINGE_STAND.x, HINGE_STAND.z);
  addLog(`You walk out the ${door?.name ?? 'door'} into ${PALETTES[zone].title}. Foundry Row, at the Hinge front.`);
  refreshHud();
  uiDirty = true;
}

function nearHingeFront(): boolean {
  return !state.inHinge && Math.hypot(player.x - HINGE_STAND.x, player.z - HINGE_STAND.z) <= 2.4;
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
  extra?: string;
}

function computePrompt(): Prompt | null {
  if (state.shopOpen || state.handoffOpen || state.labPanel) return null;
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
  if (state.inHinge) {
    if (state.room === 'hall') {
      const d = nearHallDoor();
      if (d) return { text: `Walk through the ${d.name} to ${d.where}`, tone: 'ok' };
      if (nearInnerDoor()) {
        const mark = state.dialMark;
        if (isLabRoom(mark)) return { text: `Walk through the inner door into the ${ROOM_NAMES[mark]} · E — Pick a lab room`, tone: 'ok' };
        return { text: 'Inner door is closed — turn the Room Dial to Map Room or Theatre, or press E to pick a lab room', tone: 'warn' };
      }
      if (nearBackDoor()) {
        const bd = selectedBackDoor();
        if (!bd) return { text: 'Back Doors — no tags yet. Capers earn back-door tags.', tone: 'warn' };
        return { text: `E — Pick back door tag (${bd.tag}) · walk through to ${PALETTES[state.dialZone].title}`, tone: 'ok' };
      }
      if (nearDial()) {
        return { text: `E — Turn the Room Dial (${dialLabel(state.dialMark)}) · R — ${lockPrompt()}`, tone: 'ok' };
      }
      return { text: 'Hinge Hall — walk out the Brass, Glass, or Rune Door, or use the Back Doors', tone: 'ok' };
    }
    if (nearRoomDoor()) return { text: 'Walk through the door to the Hinge Hall', tone: 'ok' };
    if (state.room === 'map' && nearMapTable()) return { text: tablePrompt(), tone: 'ok' };
    if (state.room === 'theatre' && nearVat()) return { text: vatPrompt(), tone: 'ok' };
    if (state.room !== 'map' && state.room !== 'theatre' && nearStation()) return { text: sideRoomPrompt(), tone: 'ok' };
    if (state.room === 'map') return { text: 'Map Room — stand at the town model to plot the caper', tone: 'ok' };
    if (state.room === 'theatre') return { text: "Theatre — stand before Mother's vat on the dais", tone: 'ok' };
    return { text: `${ROOM_NAMES[state.room]} — walk to the station in the middle of the room`, tone: 'ok' };
  }
  const job = jobHere();
  if (job) return { text: `E — ${job.action} (${job.where})`, tone: 'ok' };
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
    if (g.kind === 'keyed' && !hasGateKey(g)) {
      return { text: `${g.id} ${g.name} is sealed — needs the ${keyName} (${keyWhere(g)})`, tone: 'warn' };
    }
    if (g.kind === 'keyed' && keyCooldownLeft(g) > 0) {
      return { text: `${g.id} ${g.name} — ${gateKeyName(g)} recharging (${formatMMSS(keyCooldownLeft(g))} left)`, tone: 'warn' };
    }
    if (!playerHas('stabilizer')) {
      return {
        text: `${g.id} ${g.name} is OPEN — you need a stabilizer (sold at the Market shop)`,
        tone: 'warn',
        extra: g.kind === 'timed' ? handoffHint(g) : undefined,
      };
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
    return {
      text: `E — Cross ${g.id} ${g.name} → ${PALETTES[other].title} (${suffix})`,
      tone: 'ok',
      extra: g.kind === 'timed' ? handoffHint(g) : undefined,
    };
  }
  if (isNearShop()) return { text: `E — Enter ${SHOPS[state.zone].name} (safe spot)`, tone: 'ok' };
  if (nearHingeFront()) {
    const closed = state.frontClosedUntil[state.zone];
    if (closed > state.elapsed) {
      return { text: `The ${PALETTES[state.zone].title} front is closed after the Raid loss — reopens on day ${dayNumber(closed)} at ${formatDayClock(closed)}`, tone: 'warn' };
    }
    return { text: 'E — Enter the staff door (The Hinge)', tone: 'ok', extra: hingeFrontLockHint() };
  }
  return null;
}

function renderLabHud(): void {
  const pips = Array.from({ length: APPLAUSE_MAX }, (_, i) => `<i class="pip${i < state.applause ? ' on' : ''}"></i>`).join('');
  const jars = Array.from({ length: JAR_CAP }, (_, i) => `<i class="pip jar${i < state.jars ? ' on' : ''}"></i>`).join('');
  const c = currentCaper();
  const jobs = c.jobs
    .map(
      (j) =>
        `<span class="lab-job${state.caperJobs[j.zone] ? ' done' : ''}" style="--c:${j.color}" title="${j.place}">${
          j.zone === 'modern' ? 'M' : j.zone === 'scifi' ? 'S' : 'F'
        }</span>`,
    )
    .join('');
  const st = vatState();
  const vatMonster = monsterById(state.vatMonster);
  const vatText =
    st === 'busy'
      ? `${vatMonster.name} brewing · ${formatMMSS(state.vatReadyAt! - state.elapsed)}`
      : st === 'ready'
        ? `${vatMonster.name} ready · E at the vat`
        : state.monsters.includes(vatMonster.id)
          ? `${vatMonster.name} awake · vat free`
          : `${vatMonster.name} — choose at the vat`;
  const next = state.caper === 'done' ? nextCaper() : null;
  const stageText =
    state.caper === 'idle'
      ? 'not planned · Map Room'
      : state.caper === 'active'
        ? `in progress · ${jobsDoneCount()} / ${c.jobs.length} jobs`
        : next
          ? `done · next: ${next.title}`
          : 'done · all capers complete';
  const tonicText = state.tonicRecipe
    ? ` · Marrow Tonic ${state.tonicBottles} bottles, ${state.tonicDoses} sold${state.tonicHummed ? ' · hum heard' : ''}`
    : '';
  const cd = lockCooldownLeft();
  const lockText = state.lockSolved
    ? 'open · deep passage'
    : `sockets ${socketsFilled()} / 3 · keys ${keysTurned()} / 3${cd > 0 ? ` · cool ${formatMMSS(cd)}` : state.lockTimer > 0 ? ` · ${Math.ceil(state.lockTimer)} s` : ''}`;
  const backText = state.backDoorTag ? ` · back door: ${state.backDoorTag} → ${PALETTES[state.dialZone].title}` : '';
  labHud.innerHTML =
    `<div class="lab-row"><span class="lab-k">Applause</span><span class="pips">${pips}</span><span class="lab-v">${
      state.applause > 0 ? applauseTitle(state.applause) : '—'
    }</span></div>` +
    `<div class="lab-row"><span class="lab-k">Storm jars</span><span class="pips">${jars}</span><span class="lab-v">${state.jars} / ${JAR_CAP}</span></div>` +
    `<div class="lab-row"><span class="lab-k">Suspicion</span><span class="lab-v">M ${state.suspicion.modern} · S ${state.suspicion.scifi} · F ${
      state.suspicion.fantasy
    } — ${suspicionTitle(Math.max(state.suspicion.modern, state.suspicion.scifi, state.suspicion.fantasy))}</span></div>` +
    `<div class="lab-row"><span class="lab-k">Caper ${state.caperIndex + 1}</span><span class="lab-jobs">${jobs}</span><span class="lab-v">${stageText}</span></div>` +
    `<div class="lab-row"><span class="lab-k">Mother's vat</span><span class="lab-v">${vatText}${tonicText}</span></div>` +
    `<div class="lab-row"><span class="lab-k">Monsters</span><span class="lab-v">${state.monsters.length ? state.monsters.map((id) => monsterById(id).name).join(', ') : 'none yet'} · squads ${state.squads} / 3 · ${coverName(state.cover)}</span></div>` +
    `<div class="lab-row"><span class="lab-k">Dial Lock</span><span class="lab-v">${lockText}${backText}</span></div>`;
  applauseHint.textContent = `${state.applause} / ${APPLAUSE_MAX}`;
}

function tickHud(prompt: Prompt | null): void {
  clockTime.textContent = `Day ${dayNumber(state.elapsed)} · ${formatDayClock(state.elapsed)}`;
  renderLabHud();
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
  gatesTitle.textContent = state.inHinge ? (state.room === 'hall' ? 'Hinge doors' : `${ROOM_NAMES[state.room]} doors`) : 'Gates in this zone';
  if (state.inHinge) {
    if (state.room === 'hall') {
      const mark = state.dialMark;
      gatesEl.innerHTML =
        HALL_DOORS.map(
          (d) =>
            `<div class="gate-row open"><div><strong>${d.name}</strong> → ${PALETTES[d.zone].title}</div><div class="gate-state">${d.where} · walk out</div></div>`,
        ).join('') +
        backDoorRowHtml() +
        `<div class="gate-row${isLabRoom(mark) ? ' open' : ''}"><div><strong>Inner door</strong> → ${
          isLabRoom(mark) ? ROOM_NAMES[mark] : 'Map Room / Theatre'
        }</div><div class="gate-state">${
          isLabRoom(mark) ? 'open · walk through' : `closed · dial is on ${PALETTES[state.dialZone].title}`
        }</div></div>`;
    } else {
      gatesEl.innerHTML = `<div class="gate-row open"><div><strong>Door to Hall</strong> → Hinge Hall</div><div class="gate-state">south wall · walk out</div></div>`;
    }
  } else {
    gatesEl.innerHTML = GATES.filter((g) => g.link.includes(state.zone))
      .map((g) => {
        const r = gateReadiness(g);
        const other = g.link[0] === state.zone ? g.link[1] : g.link[0];
        return `<div class="gate-row${r.ready ? ' open' : ''}"><div><strong>${g.id}</strong> ${g.name} → ${
          PALETTES[other].title
        }</div><div class="gate-state">${r.status}</div></div>`;
      })
      .join('');
  }

  if (!prompt) {
    promptEl.classList.add('hidden');
    return;
  }
  promptEl.classList.remove('hidden');
  promptEl.classList.toggle('ok', prompt.tone === 'ok');
  promptEl.classList.toggle('warn', prompt.tone === 'warn');
  promptText.textContent = prompt.text;
  if (prompt.extra) {
    promptExtra.textContent = prompt.extra;
    promptExtra.classList.remove('hidden');
  } else {
    promptExtra.classList.add('hidden');
  }
  if (prompt.progress !== undefined) {
    promptBar.classList.remove('hidden');
    promptFill.style.width = `${Math.min(100, Math.max(0, prompt.progress * 100))}%`;
  } else {
    promptBar.classList.add('hidden');
  }
  if (state.handoffOpen && state.handoffGateId) {
    const hg = GATES.find((x) => x.id === state.handoffGateId);
    const lineEl = document.querySelector<HTMLElement>('#handoffWindow');
    if (hg && lineEl) {
      const st = gateStatus(hg, state.elapsed);
      lineEl.textContent = st.open ? `Window open · ${formatMMSS(st.remaining)} left` : 'Window closed';
      lineEl.className = `handoff-line ${st.open ? 'ok' : 'warn'}`;
    }
  }
}

// ----- Crossing (R11, R13, R14, R15, R16) -----
function crossBlockReason(g: GateDef): string | null {
  const readiness = gateReadiness(g);
  const keyName = KEY_KINDS[g.keyItem ?? ''] ?? 'key';
  if (g.kind === 'timed' && !readiness.open) {
    return `${g.id} ${g.name} is closed. Next window in ${formatMMSS(gateStatus(g, state.elapsed).nextIn)}.`;
  }
  if (g.kind === 'keyed' && !hasGateKey(g)) {
    return `${g.id} ${g.name} is sealed. You need the ${keyName} (${keyWhere(g)}).`;
  }
  if (g.kind === 'keyed' && keyCooldownLeft(g) > 0) {
    return `${g.id} ${g.name}: the ${gateKeyName(g)} is recharging (${formatMMSS(keyCooldownLeft(g))} left).`;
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
  completeJobsForGate(g.id);
  applyZone(other);
}

function interact(): void {
  if (state.shopOpen || state.handoffOpen || state.labPanel || state.channel || state.downed) return;
  if (state.inHinge) {
    if (state.room === 'hall') {
      const d = atHallDoor() ?? nearHallDoor(2.4);
      if (d) {
        exitThroughDoor(d.zone);
        return;
      }
      if (nearInnerDoor()) {
        if (isLabRoom(state.dialMark) && !nearDial()) {
          // E at the inner door opens the room directory; walking into the doorway enters the dial room.
          openLabPanel('rooms');
          return;
        }
        openLabPanel('rooms');
        return;
      }
      if (nearDial()) {
        cycleDial();
        return;
      }
      if (nearBackDoor()) {
        cycleBackDoor();
        return;
      }
      addLog('Hinge Hall: walk out the Brass Door (Modern), Glass Door (Sci-fi), or Rune Door (Fantasy). Press E at the inner door to pick one of the 10 lab rooms.');
      refreshHud();
      return;
    }
    if (nearRoomDoor()) {
      toHall(state.room);
      return;
    }
    if (state.room === 'map' && nearMapTable()) {
      planCaper();
      return;
    }
    if (state.room === 'theatre' && nearVat()) {
      useVat();
      return;
    }
    if (state.room !== 'map' && state.room !== 'theatre' && nearStation()) {
      useStation();
      return;
    }
    addLog(state.room === 'map' ? 'Map Room: stand at the town model table to plan the caper.' : state.room === 'theatre' ? "Theatre: stand before Mother's vat on the dais to choose a monster." : `${ROOM_NAMES[state.room]}: walk to the station in the middle of the room.`);
    refreshHud();
    return;
  }
  const job = jobHere();
  if (job) {
    doCaperJob(job);
    return;
  }
  const pk = nearestPickup();
  if (pk) {
    if (!addItem(pk.pickup.id)) {
      addLog('Bag is full (8 slots).');
    } else {
      pk.taken = true;
      pk.group.visible = false;
      addLog(`Took the ${pk.pickup.name} from the ${pk.pickup.source} (opens ${pk.pickup.id === 'keycard' ? 'B02' : pk.pickup.id === 'cipher' ? 'B05' : 'B06'}).`);
      playSfx('key');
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
    playSfx('ui');
    return;
  }
  if (nearHingeFront()) {
    const closed = state.frontClosedUntil[state.zone];
    if (closed > state.elapsed) {
      addLog(`The ${PALETTES[state.zone].title} front is closed after the Raid loss. It reopens on day ${dayNumber(closed)} at ${formatDayClock(closed)}.`);
      playSfx('wrong');
      refreshHud();
      return;
    }
    enterHinge(state.zone);
    return;
  }
  addLog('Nothing here. Timed: B01, B03, B10. Keyed: B02, B05, B06 (take the key first). Unstable: B07–B09 (always open; the hazard hurts without its ward).');
  refreshHud();
}

// ----- Hand-off through a timed gate (R12) -----
function partnerForGate(g: GateDef): { peer: PeerInfo; atGate: boolean; inOtherZone: boolean } | null {
  const other = gateOther(g);
  let bestOther: PeerInfo | null = null;
  let bestAny: PeerInfo | null = null;
  for (const p of peers.values()) {
    if (p.zone === other) {
      if (p.gateId === g.id) return { peer: p, atGate: true, inOtherZone: true };
      if (!bestOther || p.seen > bestOther.seen) bestOther = p;
    }
    if (!bestAny || p.seen > bestAny.seen) bestAny = p;
  }
  if (bestOther) return { peer: bestOther, atGate: false, inOtherZone: true };
  if (bestAny) return { peer: bestAny, atGate: false, inOtherZone: false };
  return null;
}

function peerAtGate(g: GateDef | null): PeerInfo | null {
  if (!g) return null;
  const other = gateOther(g);
  let best: PeerInfo | null = null;
  for (const p of peers.values()) {
    if (p.zone !== other || p.gateId !== g.id) continue;
    if (!best || p.seen > best.seen) best = p;
  }
  return best;
}

function handoffHint(g: GateDef): string {
  if (peerAtGate(g)) return `F — Hand off an item (partner ready at ${g.id})`;
  if (peers.size === 0) return `F — Hand off (needs a partner tab at ${g.id})`;
  return `F — Hand off (partner must stand at ${g.id} in ${PALETTES[gateOther(g)].title})`;
}

function handoffVm(): HandoffViewModel | null {
  const g = GATES.find((x) => x.id === state.handoffGateId);
  if (!g || !g.link.includes(state.zone)) return null;
  const other = gateOther(g);
  const st = gateStatus(g, state.elapsed);
  const partner = partnerForGate(g);
  return {
    zone: state.zone,
    gate: g,
    otherZone: other,
    windowOpen: st.open,
    windowLeft: st.remaining,
    partner: partner ? { zone: partner.peer.zone, atGate: partner.atGate, inOtherZone: partner.inOtherZone } : null,
    bag: state.bag,
    pendingItemId: state.handoffPending?.gateId === g.id ? state.handoffPending.itemId : null,
    myAtGate: isAtGate(g),
  };
}

function refreshHandoffUi(): void {
  if (!state.handoffOpen) return;
  const vm = handoffVm();
  if (vm) renderHandoff(handoffCard, vm);
}

function openHandoff(): void {
  if (state.shopOpen || state.handoffOpen || state.channel || state.downed) return;
  const g = timedGateAtPlayer();
  if (!g) {
    addLog('Hand-off: stand at a timed gate (B01, B03, or B10) to pass a small item (R12).');
    refreshHud();
    return;
  }
  const st = gateStatus(g, state.elapsed);
  if (!st.open) {
    addLog(`Hand-off needs an open timed window. ${g.id} ${g.name} opens in ${formatMMSS(st.nextIn)}.`);
    refreshHud();
    return;
  }
  state.handoffOpen = true;
  state.handoffGateId = g.id;
  handoffOverlay.classList.remove('hidden');
  refreshHandoffUi();
  uiDirty = true;
}

function closeHandoff(): void {
  if (!state.handoffOpen) return;
  state.handoffOpen = false;
  handoffOverlay.classList.add('hidden');
  uiDirty = true;
}

function passItem(itemId: string): void {
  if (!state.handoffOpen) return;
  const g = GATES.find((x) => x.id === state.handoffGateId);
  if (!g) return;
  if (state.handoffPending) {
    addLog('Hand-off already in progress. Wait for your partner.');
    refreshHud();
    return;
  }
  const item = ITEM_BY_ID[itemId];
  if (!item || !isSmallItem(itemId)) {
    addLog('Only small items (resources and consumables) can pass through a breach (R12).');
    refreshHud();
    return;
  }
  if (!state.bag.some((s) => s.id === itemId && s.qty > 0)) return;
  if (!isAtGate(g)) {
    addLog(`Stand at ${g.id} ${g.name} to hand off an item.`);
    refreshHud();
    return;
  }
  const st = gateStatus(g, state.elapsed);
  if (!st.open) {
    addLog(`Hand-off failed: ${g.id} ${g.name} is closed.`);
    refreshHud();
    return;
  }
  const target = peerAtGate(g);
  if (!target) {
    addLog(`Hand-off failed: your partner must stand at ${g.id} ${g.name} in ${PALETTES[gateOther(g)].title}.`);
    refreshHud();
    return;
  }
  const id = Math.random().toString(36).slice(2, 10);
  state.handoffPending = { id, itemId, gateId: g.id, to: target.id };
  postParty({ type: 'handoff-offer', id, from: clientId, to: target.id, gateId: g.id, itemId });
  addLog(`Offering ${item.name} through ${g.id} ${g.name}...`);
  refreshHud();
  window.setTimeout(() => {
    if (state.handoffPending?.id !== id) return;
    state.handoffPending = null;
    addLog('Hand-off failed: no answer from your partner tab.');
    refreshHud();
  }, 2500);
}

function handleHandoffOffer(msg: { id: string; from: string; gateId: string; itemId: string }): void {
  const g = GATES.find((x) => x.id === msg.gateId);
  const item = ITEM_BY_ID[msg.itemId];
  const sender = peers.get(msg.from);
  let reason: string | null = null;
  if (!g || g.kind !== 'timed') reason = 'only timed gates take hand-offs.';
  else if (!item || !isSmallItem(msg.itemId)) reason = 'that item is not a small item.';
  else if (!g.link.includes(state.zone)) reason = 'wrong zone for this gate.';
  else if (state.downed) reason = 'your partner is downed.';
  else if (state.channel) reason = 'your partner is mid-crossing.';
  else if (!isAtGate(g)) reason = `your partner is not at ${g.id} ${g.name}.`;
  else if (!gateStatus(g, state.elapsed).open) reason = `${g.id} ${g.name} is closed in ${PALETTES[state.zone].title}.`;
  else if (!sender || sender.zone === state.zone || sender.gateId !== g.id) reason = 'your partner is not at this gate in the other zone.';
  else if (!addItem(msg.itemId)) reason = 'bag is full (8 slots).';
  postParty({ type: 'handoff-result', id: msg.id, from: clientId, to: msg.from, ok: !reason, reason: reason ?? '' });
  if (!reason && g && item) {
    addLog(`Partner passed ${item.name} through ${g.id} ${g.name}. You did not cross (R12).`);
    refreshHud();
  } else {
    addLog(`Hand-off refused: ${reason}`);
    refreshHud();
  }
}

function handleHandoffResult(msg: { id: string; ok: boolean; reason: string }): void {
  const pending = state.handoffPending;
  if (!pending || pending.id !== msg.id) return;
  const item = ITEM_BY_ID[pending.itemId];
  const g = GATES.find((x) => x.id === pending.gateId);
  state.handoffPending = null;
  if (msg.ok) {
    removeItem(pending.itemId);
    const where = g ? `${g.id} ${g.name}` : 'the gate';
    addLog(`Passed ${item?.name ?? 'item'} through ${where}. Neither player crossed (R12).`);
  } else {
    addLog(`Hand-off failed: ${msg.reason || 'your partner refused.'}`);
  }
  refreshHud();
}

// ----- Jobs and ranks (planning/04-breacher-shops.md) -----
function completeJobsForGate(gateId: string): void {
  for (const z of ZONE_ORDER) {
    const id = state.activeJob[z];
    if (!id) continue;
    const job = jobFor(z, id);
    if (!job || job.gateId !== gateId) continue;
    state.activeJob[z] = null;
    if (!state.completedJobIds.includes(id)) state.completedJobIds.push(id);
    state.jobsDone[z]++;
    const before = rankForJobs(state.jobsDone[z] - 1);
    const after = rankForJobs(state.jobsDone[z]);
    state.currencies[z] += job.reward;
    addLog(
      `Job done for ${SHOPS[z].name}: ${job.title}. Paid ${moneyLabel(z, job.reward)}. (${state.jobsDone[z]} job${
        state.jobsDone[z] === 1 ? '' : 's'
      } done)`,
    );
    if (after > before) {
      addLog(`${SHOPS[z].name}: Rank ${after} — ${RANK_TITLES[after]}! New stock and services are open.`);
    }
  }
}

// Jobs turn over each game day: old jobs leave the board and active slots clear.
function syncDay(): void {
  const d = dayNumber(state.elapsed);
  if (d === state.day) return;
  state.day = d;
  const hadActive = ZONE_ORDER.some((z) => state.activeJob[z]);
  state.activeJob = { modern: null, scifi: null, fantasy: null };
  addLog(`Day ${d}: shop job boards turned over.${hadActive ? ' Your active job was dropped.' : ''}`);
  uiDirty = true;
}

function takeJob(id: string): void {
  const zone = state.zone;
  const job = getJobs(zone, state.day).find((j) => j.id === id);
  if (!job || state.completedJobIds.includes(id)) return;
  if (state.activeJob[zone]) {
    addLog(`You already have an active job from ${SHOPS[zone].name}. Finish it or drop it first.`);
    refreshHud();
    return;
  }
  state.activeJob[zone] = id;
  addLog(`Job taken (${SHOPS[zone].name}): ${job.title} — cross ${job.gateName}. Pay ${moneyLabel(zone, job.reward)}.`);
  refreshHud();
}

function dropJob(): void {
  const zone = state.zone;
  const id = state.activeJob[zone];
  if (!id) return;
  const job = jobFor(zone, id);
  state.activeJob[zone] = null;
  addLog(`Dropped job (${SHOPS[zone].name}): ${job?.title ?? 'job'}. It is still on the board today.`);
  refreshHud();
}

function rechargeKeyNow(): void {
  const zone = state.zone;
  if (shopRank(zone) < 3) return;
  const g = zoneKeyGate(zone);
  if (!g || !g.keyItem) return;
  if (keyCooldownLeft(g) <= 0) {
    addLog(`No key is recharging at ${SHOPS[zone].name}.`);
    refreshHud();
    return;
  }
  if (state.currencies[zone] < KEY_RECHARGE_PRICE) return;
  state.currencies[zone] -= KEY_RECHARGE_PRICE;
  state.keyReadyAt[g.keyItem] = 0;
  addLog(
    `Paid ${moneyLabel(zone, KEY_RECHARGE_PRICE)}: the ${KEY_KINDS[g.keyItem] ?? 'key'} is charged again (Rank 3 service).`,
  );
  refreshHud();
}

function nextTimedGateHint(zone: Zone): string {
  const rows = GATES.filter((g) => g.kind === 'timed' && g.link.includes(zone)).map((g) => ({
    g,
    st: gateStatus(g, state.elapsed),
  }));
  const open = rows.filter((r) => r.st.open).sort((a, b) => a.st.remaining - b.st.remaining)[0];
  if (open) return `${open.g.id} ${open.g.name} is open now: ${formatMMSS(open.st.remaining)} left.`;
  const next = rows.sort((a, b) => a.st.nextIn - b.st.nextIn)[0];
  if (!next) return 'No timed gate in this zone.';
  return `Next timed gate here: ${next.g.id} ${next.g.name}, opens in ${formatMMSS(next.st.nextIn)}.`;
}

function buyKeyHint(): void {
  const zone = state.zone;
  if (shopRank(zone) < 2) return;
  const steps = KEY_HINTS[zone];
  const i = state.keyHintLevel[zone];
  if (i >= steps.length) return;
  if (state.currencies[zone] < HINT_PRICE) return;
  state.currencies[zone] -= HINT_PRICE;
  state.keyHintLevel[zone] = i + 1;
  addLog(`Hint (${moneyLabel(zone, HINT_PRICE)}) step ${i + 1}/${steps.length}: ${steps[i]}`);
  refreshHud();
}

function buyGateHint(): void {
  const zone = state.zone;
  if (shopRank(zone) < 2) return;
  if (state.currencies[zone] < HINT_PRICE) return;
  state.currencies[zone] -= HINT_PRICE;
  const text = nextTimedGateHint(zone);
  state.gateHint[zone] = text;
  addLog(`Hint (${moneyLabel(zone, HINT_PRICE)}): ${text}`);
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
  if (!item || item.zone !== state.zone || item.rank > shopRank(state.zone)) return;
  if (state.currencies[state.zone] < item.price) return;
  if (!addItem(id)) {
    addLog('Bag is full (8 slots).');
    refreshHud();
    return;
  }
  state.currencies[state.zone] -= item.price;
  addLog(`Bought ${item.name} for ${moneyLabel(state.zone, item.price)}.`);
  playSfx('coin');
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
  playSfx('coin');
  refreshHud();
}

// Marrow Tonic (Caper 2): brew a batch of 3 for 30 local money, sell a bottle for 20 in any layer.
function charityDay(pay: 'money' | 'tonic'): void {
  const zone = state.zone;
  if (state.suspicion[zone] <= 0) {
    addLog(`No Suspicion to lower in ${PALETTES[zone].title}.`);
    refreshHud();
    return;
  }
  if (pay === 'money') {
    if (state.currencies[zone] < CHARITY_COST) return;
    state.currencies[zone] -= CHARITY_COST;
  } else {
    if (!state.tonicRecipe || state.tonicBottles < TONIC_BATCH) return;
    state.tonicBottles -= TONIC_BATCH;
  }
  addSuspicion(
    zone,
    -1,
    pay === 'money'
      ? `charity day (${moneyLabel(zone, CHARITY_COST)})`
      : `charity day (${TONIC_BATCH} Marrow Tonic bottles)`,
  );
  refreshHud();
}

function brewTonic(): void {
  if (!state.tonicRecipe) return;
  if (state.currencies[state.zone] < TONIC_BATCH_COST) return;
  state.currencies[state.zone] -= TONIC_BATCH_COST;
  state.tonicBottles += TONIC_BATCH;
  addLog(`You bottle a Marrow Tonic batch: ${TONIC_BATCH} bottles for ${moneyLabel(state.zone, TONIC_BATCH_COST)}.`);
  refreshHud();
}

function sellTonic(): void {
  if (!state.tonicRecipe || state.tonicBottles <= 0) return;
  state.tonicBottles -= 1;
  state.currencies[state.zone] += TONIC_PRICE;
  state.tonicDoses += 1;
  addLog(`Sold 1 Marrow Tonic for ${moneyLabel(state.zone, TONIC_PRICE)} (bottle ${state.tonicDoses} sold or given).`);
  playSfx('coin');
  if (state.tonicDoses >= TONIC_HUM_AT && !state.tonicHummed) {
    state.tonicHummed = true;
    addLog(
      "The 10th bottle hums the Doctor's laugh. Auditor Halden Vex hears it through her Kestrel monitoring contract, which covers all three layers. (Caper 4 hook.)",
    );
  }
  refreshHud();
}

function waitAtShop(kind: 'storm' | 'dusk'): void {
  if (!state.shopOpen) return;
  const before = state.elapsed;
  state.elapsed = kind === 'storm' ? nextStormWindow(state.elapsed) : nextDusk(state.elapsed);
  const waited = state.elapsed - before;
  addLog(
    `You wait ${Math.round(waited)} game minutes. Time is now ${formatDayClock(state.elapsed)} (${
      isDark(state.elapsed) ? 'dark' : 'light'
    }).`,
  );
  syncDay();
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
  else if (action === 'tonic-brew') brewTonic();
  else if (action === 'tonic-sell') sellTonic();
  else if (action === 'charity-money') charityDay('money');
  else if (action === 'charity-tonic') charityDay('tonic');
  else if (action === 'wait-storm') waitAtShop('storm');
  else if (action === 'wait-dusk') waitAtShop('dusk');
  else if (action === 'job-take') takeJob(target.dataset.id ?? '');
  else if (action === 'job-drop') dropJob();
  else if (action === 'recharge-key') rechargeKeyNow();
  else if (action === 'hint-key') buyKeyHint();
  else if (action === 'hint-gate') buyGateHint();
});

shopOverlay.addEventListener('click', (e) => {
  if (e.target === shopOverlay) closeShop();
});

handoffCard.addEventListener('click', (e) => {
  const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action]');
  if (!target || (target as HTMLButtonElement).disabled) return;
  if (target.dataset.action === 'close') closeHandoff();
  else if (target.dataset.action === 'pass') passItem(target.dataset.id ?? '');
});

handoffOverlay.addEventListener('click', (e) => {
  if (e.target === handoffOverlay) closeHandoff();
});

// ----- Input -----
const keys = new Set<string>();
const MOVE_CODES = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

window.addEventListener('keydown', (e) => {
  unlockAudio();
  if (MOVE_CODES.has(e.code)) {
    e.preventDefault();
    keys.add(e.code);
    return;
  }
  if (e.repeat) return;
  if (e.code === 'Escape') {
    if (state.labPanel) closeLabPanel();
    else if (state.shopOpen) closeShop();
    else if (state.handoffOpen) closeHandoff();
    return;
  }
  if (state.labPanel) return;
  if (e.code === 'KeyE') interact();
  if (e.code === 'KeyF') openHandoff();
  if (e.code === 'KeyR') lockAction();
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
muteBtn.textContent = isMuted() ? 'Sound off' : 'Sound on';
muteBtn.addEventListener('click', () => {
  const m = toggleMute();
  muteBtn.textContent = m ? 'Sound off' : 'Sound on';
  if (!m) playSfx('ui');
});

const dom = renderer.domElement;
let dragging = false;
let lastX = 0;
let lastY = 0;
dom.addEventListener('pointerdown', (e) => {
  unlockAudio();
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
    player.camDist = THREE.MathUtils.clamp(player.camDist + e.deltaY * 0.012, 6.5, 24);
  },
  { passive: false },
);

// ----- Start -----
addLog('Breachline — Hinge start. You are Doctor Lazarus Marrow in the Hinge Hall.');
addLog('Walk through the Brass Door (Modern), Glass Door (Sci-fi), or Rune Door (Fantasy) to step out into the town.');
addLog('Lab: set the Room Dial to Map Room or Theatre to open the inner door on the north-east wall. Plan The Borrowed Thunder in the Map Room, then do the three glowing jobs in the town.');
addLog('In town: buy gear at the Market shop (L5), take the keys from their landmarks, and use the breaches.');
addLog('Timed: B01, B03, B10. Keyed: B02, B05, B06. Unstable: B07–B09 (always open; the hazard hurts without its ward).');
addLog('Health 100. Hazard: 10 health/s. Zero health: downed 30 s, then wake at the zone shop (R16, R19–R20).');
addLog('Shop jobs: take a job at the Market shop. Finish 3 jobs for Rank 2, 8 for Rank 3. Wards, anchors and key recharge need Rank 3.');
addLog('R12 hand-off: open a second tab with ?zone=scifi (or ?zone=fantasy). Stand at an open timed gate and press F.');
addLog('Real network play: start `node server/relay.mjs`, then open the game with ?relay=ws://127.0.0.1:8787/room/main in two browsers.');
addLog('Lab rooms: press E at the inner door in the Hall for the directory (Theatre, Gallery, Stormworks, Nursery, Cloakroom, Bench, Reliquary, Root, Quiet Ward, Map Room).');
addLog('Raid: Suspicion 6 in a layer starts the Raid on Marrow House. Win 2 of 3 surges to lower it to 2.');
const requestedZone = new URLSearchParams(location.search).get('zone');
const startZone: Zone | null =
  requestedZone === 'modern' || requestedZone === 'scifi' || requestedZone === 'fantasy' ? requestedZone : null;
if (startZone) {
  applyZone(startZone);
  player.placeAt(SPAWN.x, SPAWN.z);
  addLog(`Test start: ${PALETTES[startZone].title}. You skipped the Hinge start with ?zone=${startZone}.`);
  refreshHud();
} else {
  startInHinge();
}
initParty();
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
    if (state.shopOpen || state.handoffOpen || state.labPanel) {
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
    if (state.inHinge) {
      // Stepping into a doorway walks you out: layer doors and the inner door in the Hall, the south door in a lab room.
      if (state.room === 'hall') {
        const mark = state.dialMark;
        if (atInnerDoor() && isLabRoom(mark)) enterRoom(mark);
        else if (atBackDoor() && selectedBackDoor()) travelBackDoor(selectedBackDoor()!.tag);
        else {
          const out = atHallDoor();
          if (out) exitThroughDoor(out.zone);
        }
      } else if (atRoomDoor()) {
        toHall(state.room);
      }
    } else {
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
  }
  // Clock: day is 72 real minutes at 1x. One real second = 1/60 game minute at 1x.
  state.elapsed += (dt * state.speed) / 60;
  syncDay();
  tickDialLock(dt);
  if (state.handoffOpen && state.handoffGateId) {
    const hg = GATES.find((x) => x.id === state.handoffGateId);
    if (hg && !gateStatus(hg, state.elapsed).open) {
      addLog(`Hand-off window closed for ${hg.id} ${hg.name}.`);
      closeHandoff();
      refreshHud();
    }
  }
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
    handoff: { open: openHandoff, close: closeHandoff, pass: passItem, vm: handoffVm },
    jobs: { take: takeJob, drop: dropJob, vm: shopVm },
    hints: { key: buyKeyHint, gate: buyGateHint },
    rechargeKey: rechargeKeyNow,
    party: {
      clientId,
      joinedAt,
      leader: leaderId,
      list: () => [...peers.values()].map((p) => ({ ...p })),
      sendPresence,
      relay: () => relay?.connected() ?? false,
    },
    audio: { muted: isMuted, toggle: toggleMute },
    tick: simulateForTest,
    hinge: {
      enter: enterHinge,
      exitTo: exitThroughDoor,
      dial: cycleDial,
      setDial: setDialMark,
      doors: HALL_DOOR_WORLD,
      dialWorld: HALL_DIAL_WORLD,
      innerDoor: { world: INNER_DOOR_WORLD, inside: INNER_DOOR_INSIDE },
      start: hallWorld(HALL_START.x, HALL_START.z),
    },
    lab: {
      enter: enterRoom,
      hall: toHall,
      plan: planCaper,
      job: (zone: Zone) => {
        const j = currentCaper().jobs.find((x) => x.zone === zone);
        if (j) doCaperJob(j);
      },
      vat: useVat,
      mapTable: MAP_TABLE,
      vatStand: VAT_WORLD,
      roomStart: (room: LabRoom) => roomWorld(room, ROOM_START.x, ROOM_START.z),
      jobSpots: currentCaper().jobs.map((j) => ({ zone: j.zone, x: j.x, z: j.z })),
      brewTonic,
      sellTonic,
      backDoor: { cycle: cycleBackDoor, travel: travelBackDoor, list: () => earnedBackDoors().map((b) => b.tag) },
      lock: { load: loadSockets, turn: turnPhaseKey, action: lockAction, prompt: lockPrompt, sockets: () => socketsFilled(), keys: () => keysTurned() },
      rooms: ALL_ROOMS,
      roomName: (room: LabRoom) => ROOM_NAMES[room],
      station: (room: LabRoom) => STATION_WORLD[room],
      useStation,
      sideRoomPrompt: () => sideRoomPrompt(),
      brew: brewMonster,
      vatState,
      awake: () => [...state.monsters],
      monsterMissing: (id: string) => monsterMissing(monsterById(id)),
      panels: { open: openLabPanel, close: closeLabPanel, kind: () => state.labPanel },
      suspicion: addSuspicion,
      raid: { start: startRaid, order: raidOrder, boost: raidBoost },
      purse: purseChange,
      backDoorWorld: BACK_DOOR_WORLD,
      backDoorInside: BACK_DOOR_INSIDE,
    },
    HINGE_STAND,
    canStand,
  };
}

// One drawn frame: camera, sky, animations, HUD and render.
function renderFrame(dtRaw: number, timeSec: number): void {
  player.updateCamera(camera, dtRaw);
  const ownGateId = timedGateAtPlayer()?.id ?? null;
  if (ownGateId !== lastOwnGateId) {
    lastOwnGateId = ownGateId;
    uiDirty = true;
    sendPresence();
  }
  const dark = isDark(state.elapsed);
  const dtGame = state.paused ? 0 : dtRaw;
  if (state.inHinge) {
    if (lastSkyKey !== 'hinge') applyHingeSky();
    hinge.update(timeSec, dtGame);
    if (state.room === 'map') {
      mapRoom.update(timeSec, dtGame, state.elapsed, mapRoomView());
    } else if (state.room === 'theatre') {
      const st = vatState();
      const m = monsterById(state.vatMonster);
      theatre.update(timeSec, dtGame, {
        busy: st === 'busy' || st === 'ready',
        ready: st === 'ready',
        monster: m.id,
        awake: state.monsters.includes(m.id),
      });
    } else if (state.room !== 'hall') {
      sideRooms[state.room].update(timeSec, {
        applause: state.applause,
        jars: state.jars,
        squads: state.squads,
        cover: state.cover,
        bridePrep: state.bridePrep,
        solved: state.lockSolved,
        monsters: state.monsters,
      });
    }
  } else {
    if (`${state.zone}:${dark ? 'dark' : 'light'}` !== lastSkyKey) applySky(state.zone, dark);
    zoneWorlds[state.zone].update(timeSec, dtGame, dark);
    const gateActive: Record<string, boolean> = {};
    for (const g of GATES) gateActive[g.id] = gateReadiness(g).ready;
    for (const z of ZONE_ORDER) gateMarkers[z].update(timeSec, gateActive);
    for (const pv of pickupVisuals) if (!pv.taken) pv.update(timeSec);
    for (const jm of jobMarkers)
      jm.marker.update(
        timeSec,
        state.caper === 'active' && jm.caperIndex === state.caperIndex && !state.caperJobs[jm.job.zone],
      );
  }
  tickHud(computePrompt());
  drawMinimap(minimapEl, minimapView());
  if (uiDirty) {
    refreshHud();
    uiDirty = false;
  }
  composer.render();
}

// Minimap view: gates, caper jobs, key places, the Hinge front, and the Doctor.
function minimapView() {
  const gates = state.inHinge
    ? []
    : GATES.filter((g) => g.link.includes(state.zone)).map((g) => {
        const p = GATE_POS[g.id];
        const r = gateReadiness(g);
        const color = g.kind === 'timed' ? '#7fd4ff' : g.kind === 'keyed' ? '#ffd27f' : '#ff7a8a';
        return { x: p.x, z: p.z, color, open: r.ready, label: g.id };
      });
  const jobs =
    state.inHinge || state.caper !== 'active'
      ? []
      : currentCaper()
          .jobs.filter((j) => j.zone === state.zone)
          .map((j) => ({ x: j.x, z: j.z, color: j.color, open: state.caperJobs[j.zone] }));
  const places = state.inHinge
    ? []
    : [
        { x: LANDMARK_POS.shop.x, z: LANDMARK_POS.shop.z, color: '#9fe0b0' },
        { x: LANDMARK_POS.vault.x, z: LANDMARK_POS.vault.z, color: '#9aa7b4' },
        { x: LANDMARK_POS.tower.x, z: LANDMARK_POS.tower.z, color: '#9aa7b4' },
        { x: LANDMARK_POS.glasshouse.x, z: LANDMARK_POS.glasshouse.z, color: '#9aa7b4' },
        { x: LANDMARK_POS.docks.x, z: LANDMARK_POS.docks.z, color: '#9aa7b4' },
        { x: LANDMARK_POS.harbor.x, z: LANDMARK_POS.harbor.z, color: '#9aa7b4' },
        { x: LANDMARK_POS.bridge.x, z: LANDMARK_POS.bridge.z, color: '#9aa7b4' },
      ];
  return {
    inHinge: state.inHinge,
    roomName: state.inHinge ? (state.room === 'hall' ? 'Hinge Hall' : ROOM_NAMES[state.room]) : '',
    playerX: player.x,
    playerZ: player.z,
    gates,
    jobs,
    places,
    hinge: HINGE_FRONT,
  };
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
