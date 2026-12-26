import type { Zone } from './town';

// ----- The Hinge lab (planning/13-evil-lab.md, H1-H4 and Caper 1 in 14-capers.md) -----
// Rooms sit in their own spaces, far from the town and the Hall, so the town map stays as it is.
export type LabRoom =
  | 'map'
  | 'theatre'
  | 'gallery'
  | 'stormworks'
  | 'nursery'
  | 'cloakroom'
  | 'bench'
  | 'reliquary'
  | 'root'
  | 'quiet';
export type SideRoom = Exclude<LabRoom, 'map' | 'theatre'>;
export type DialMark = Zone | LabRoom;

// The Room Dial turns through the three layer marks (outer ring) and the two original room marks (inner ring).
// The other eight rooms open from the room directory board at the inner door.
export const DIAL_MARKS: DialMark[] = ['modern', 'scifi', 'fantasy', 'map', 'theatre'];

export const ALL_ROOMS: LabRoom[] = [
  'map',
  'theatre',
  'gallery',
  'stormworks',
  'nursery',
  'cloakroom',
  'bench',
  'reliquary',
  'root',
  'quiet',
];

export const ROOM_NAMES: Record<LabRoom, string> = {
  map: 'Map Room',
  theatre: 'Theatre',
  gallery: 'Gallery',
  stormworks: 'Stormworks',
  nursery: 'Nursery',
  cloakroom: 'Cloakroom',
  bench: 'Bench',
  reliquary: 'Reliquary',
  root: 'The Root',
  quiet: 'Quiet Ward',
};

export const ROOM_BLURB: Record<LabRoom, string> = {
  map: 'Map Room: the town model turns under the lamp. Stand at the table and press E to plan the caper.',
  theatre: "Theatre: Mother's vat hums on the dais. Stand at the vat and press E to choose a monster.",
  gallery: 'Gallery: red velvet seats above the Theatre. Press E at the gramophone to rehearse the laugh.',
  stormworks: 'Stormworks: brass rods and tuning forks on the roof. Press E at the rods to catch a storm charge.',
  nursery: 'Nursery: clone pods and iron bunks. Press E at the Ditto desk to grow a new clone squad.',
  cloakroom: 'Cloakroom: three wardrobes for the three public faces. Press E to change cover.',
  bench: 'Bench: slate benches and glassware. Press E to prep a prop for the Iron Bride.',
  reliquary: 'Reliquary: glass cases of relics and the cracked First Bell. Press E at the strongbox for the Marrow Purse.',
  root: 'The Root: the cellar under the furnace. With the Dial Lock open, press E at the boat to reach the Undercroft.',
  quiet: 'Quiet Ward: six white iron beds. Press E at the bed to rest and heal.',
};

export function isLabRoom(mark: DialMark): mark is LabRoom {
  return Object.prototype.hasOwnProperty.call(ROOM_NAMES, mark);
}

export const MAP_ORIGIN = { x: 60, z: -230 };
export const THEATRE_ORIGIN = { x: -60, z: -230 };
// Local room layout: the door to the Hall is on the south wall (local +z), the player starts just inside it.
export const ROOM_START = { x: 0, z: 5.8 };
export const ROOM_DOOR = { lx: 0, lz: 8.36 };
export const ROOM_DOOR_INSIDE = { lx: 0, lz: 6.4 };
export const ROOM_ORIGIN: Record<LabRoom, { x: number; z: number }> = {
  map: MAP_ORIGIN,
  theatre: THEATRE_ORIGIN,
  gallery: { x: -160, z: -230 },
  stormworks: { x: -260, z: -230 },
  nursery: { x: -160, z: -130 },
  cloakroom: { x: -60, z: -130 },
  bench: { x: 40, z: -130 },
  reliquary: { x: 140, z: -130 },
  root: { x: 140, z: -230 },
  quiet: { x: 140, z: -330 },
};

// Where the working station of each room stands (local coordinates); E works within ROOM_REACH of it.
export const ROOM_REACH = 3.4;
export const ROOM_STATION: Record<LabRoom, { lx: number; lz: number }> = {
  map: { lx: 0, lz: 0 },
  theatre: { lx: 0, lz: -6.3 },
  gallery: { lx: 0, lz: -3.4 },
  stormworks: { lx: 0, lz: -3.6 },
  nursery: { lx: 0, lz: -3.2 },
  cloakroom: { lx: 0, lz: -3.6 },
  bench: { lx: 0, lz: -3.4 },
  reliquary: { lx: 0, lz: -3.6 },
  root: { lx: 0, lz: 1.2 },
  quiet: { lx: 0, lz: -2.8 },
};

export function roomWorld(room: LabRoom, lx: number, lz: number): { x: number; z: number } {
  const o = ROOM_ORIGIN[room];
  return { x: o.x + lx, z: o.z + lz };
}

// Walk rules for the eight side rooms: one box room, with a small keepout in the middle for the main prop.
export function sideRoomWalkable(room: SideRoom, x: number, z: number): boolean {
  const o = ROOM_ORIGIN[room];
  const lx = x - o.x;
  const lz = z - o.z;
  if (Math.abs(lx) > 7.3 || lz < -4.8 || lz > 7.7) return false;
  const st = ROOM_STATION[room];
  if (room !== 'root' && Math.hypot(lx - st.lx, lz - st.lz) < 1.1) return false;
  return true;
}

export function roomWalkable(room: LabRoom, x: number, z: number): boolean {
  if (room === 'map') return mapRoomWalkable(x, z);
  if (room === 'theatre') return theatreWalkable(x, z);
  return sideRoomWalkable(room, x, z);
}

// Map Room walk rules: round wall, and the town model table in the center.
export function mapRoomWalkable(x: number, z: number): boolean {
  const lx = x - MAP_ORIGIN.x;
  const lz = z - MAP_ORIGIN.z;
  const r = Math.hypot(lx, lz);
  if (r > 8.15) return false;
  if (r < 2.95) return false;
  return true;
}

// Theatre walk rules: walls, the dais edge, the Chorus vat row, and the lectern.
export function theatreWalkable(x: number, z: number): boolean {
  const lx = x - THEATRE_ORIGIN.x;
  const lz = z - THEATRE_ORIGIN.z;
  if (Math.abs(lx) > 7.3 || lz < -4.8 || lz > 7.7) return false;
  if (lx > 4.85 && lz > -3.9 && lz < 5.9) return false;
  if (Math.hypot(lx - 2.7, lz + 2.7) < 0.9) return false;
  return true;
}

// ----- Applause, storm jars, and capers (The Borrowed Thunder, The Family Recipe) -----
export const APPLAUSE_MAX = 5;
export const APPLAUSE_TITLES = ['', 'Chuckle', 'Cackle', 'Peal', 'Ovation', 'The Marrow Laugh'];
export const JAR_CAP = 3;
export const VAT_CHARGES = 2;
export const VAT_MINUTES = 12; // game minutes in Mother's vat for the Stitched Colossus

// Suspicion (the cover meter): one track per layer, 0-6. planning/13-evil-lab.md.
export const SUSPICION_MAX = 6;
export const CHARITY_COST = 60; // local money or 3 tonic bottles, lowers this layer by 1
const SUSPICION_TITLES = ['Saint', 'Saint', 'Whispers', 'Watched', 'Warrant talk', 'One step from a raid', 'Raid!'];

export function suspicionTitle(n: number): string {
  const i = Math.max(0, Math.min(SUSPICION_MAX, Math.round(n)));
  return SUSPICION_TITLES[i];
}

export function applauseTitle(n: number): string {
  const i = Math.max(0, Math.min(APPLAUSE_MAX, Math.round(n)));
  return APPLAUSE_TITLES[i];
}

export interface CaperJobDef {
  zone: Zone;
  place: string; // layer and district line for the caper board
  action: string; // what the Doctor does, and the E prompt in town
  where: string; // the spot in town
  x: number; // town world position of the job spot (same spot in all three skins)
  z: number;
  color: string;
  applause: number;
}

export interface CaperDef {
  id: string;
  title: string;
  story: string;
  tagline: string; // subtitle line on the Map Room caper board
  markerTag: string; // footer line on the town job markers
  doneLine: string; // board line when all three jobs are done
  rewardLine: string; // board footer with the rewards
  planApplause: number; // planning aloud in the Map Room
  finishApplause: number; // clean scapegoat beat when all three jobs are done
  charges: number; // storm charges that fill the jars
  jobs: CaperJobDef[];
}

export const CAPERS: CaperDef[] = [
  {
    id: 'borrowed-thunder',
    title: 'The Borrowed Thunder',
    story: 'Borrow Sci-fi static on a clear Modern night and fire it into the Hinge storm-crown.',
    tagline: 'Caper 1 · three layer jobs, one borrowed storm',
    markerTag: 'THE BORROWED THUNDER · THE HINGE',
    doneLine: 'DONE — the storm is caught. Wake the Colossus in the Theatre.',
    rewardLine: 'Plan aloud +1 Applause · Bolt +2 storm charges · All 3 jobs +1 Applause',
    planApplause: 1,
    finishApplause: 1,
    charges: 2,
    jobs: [
      {
        zone: 'modern',
        place: 'Modern · Foundry Row',
        action: 'Throw the substation feed',
        where: 'City substation behind the clinic',
        x: 18.5,
        z: -13.6,
        color: '#4fb3e8',
        applause: 0,
      },
      {
        zone: 'scifi',
        place: 'Sci-fi · Docklands',
        action: 'Sign for the static draw',
        where: 'Docklands static yard',
        x: 38.6,
        z: 25.2,
        color: '#3fe6ff',
        applause: 0,
      },
      {
        zone: 'fantasy',
        place: 'Fantasy · Foundry Row',
        action: 'Bless the copper rod',
        where: 'Old forge on Foundry Row',
        x: 13.8,
        z: -9.4,
        color: '#f0c96a',
        applause: 1,
      },
    ],
  },
  {
    id: 'family-recipe',
    title: 'The Family Recipe',
    story:
      'Price gap: each layer buys its cheap resource at 10. Steal Kestrel\'s three-part patent at Glasshouse Green and sell one Marrow Tonic in all three layers for 20.',
    tagline: 'Caper 2 · three layer jobs, one recipe sold in all three',
    markerTag: 'THE FAMILY RECIPE · THE HINGE',
    doneLine: 'DONE — the tonic recipe and patent are yours. Sell Marrow Tonic at any shop.',
    rewardLine: 'Plan aloud +1 Applause · Garden speech +1 Applause · All 3 jobs: tonic, patent, 2 back doors',
    planApplause: 1,
    finishApplause: 0,
    charges: 0,
    jobs: [
      {
        zone: 'modern',
        place: 'Modern · Glasshouse Green',
        action: 'Pour the Night Jar and cut Marrow Bloom',
        where: 'City greenhouse and garden pavilion',
        x: -53.5,
        z: 31.4,
        color: '#4fb3e8',
        applause: 1,
      },
      {
        zone: 'scifi',
        place: 'Sci-fi · Glasshouse Green',
        action: 'Start the jammer and turn the bio-core crank',
        where: 'The bio dome',
        x: -49.2,
        z: 25.7,
        color: '#3fe6ff',
        applause: 0,
      },
      {
        zone: 'fantasy',
        place: 'Fantasy · Glasshouse Green',
        action: 'Swap the relic vial and collect alms',
        where: 'The enchanted grove',
        x: -57.2,
        z: 24.7,
        color: '#f0c96a',
        applause: 0,
      },
    ],
  },
  {
    id: 'iron-bride',
    title: 'The Iron Bride',
    story:
      'Three weddings at the Vault Quarter. The Iron Bride rings the "all clear" chime in all three layers, and three crews empty three vaults.',
    tagline: 'Caper 3 · three vaults, one bell, one truth-telling bride',
    markerTag: 'THE IRON BRIDE · THE HINGE',
    doneLine: 'DONE — the vaults are empty. The Iron Bride is a proven star.',
    rewardLine: 'Plan aloud +1 Applause · +100 in each currency · Vault Tunnel back door · Modern key card',
    planApplause: 1,
    finishApplause: 0,
    charges: 0,
    jobs: [
      {
        zone: 'modern',
        place: 'Modern · Vault Quarter',
        action: 'Bless the bank wedding and ring the all-clear chime',
        where: 'The bank wedding at the Vault Quarter',
        x: -52.0,
        z: -19.5,
        color: '#4fb3e8',
        applause: 1,
      },
      {
        zone: 'scifi',
        place: 'Sci-fi · Vault Quarter',
        action: 'Swap the data core in the false drill',
        where: 'The Data Vault',
        x: -49.5,
        z: -18.0,
        color: '#3fe6ff',
        applause: 0,
      },
      {
        zone: 'fantasy',
        place: 'Fantasy · Vault Quarter',
        action: 'Bless the guild wedding and carry out the alms boxes',
        where: 'The guild treasury wedding',
        x: -47.0,
        z: -16.5,
        color: '#f0c96a',
        applause: 0,
      },
    ],
  },
  {
    id: 'ghost-ward-nine',
    title: 'The Ghost in Ward Nine',
    story:
      'One breaker in the Modern Tower blackens three layers. Sign the Reclamation contract in the dark and light a miracle candle.',
    tagline: 'Caper 4 · one breaker, three dark layers',
    markerTag: 'THE GHOST IN WARD NINE · THE HINGE',
    doneLine: 'DONE — the Reclamation contract is signed. Ward Nine is yours.',
    rewardLine: 'Plan aloud +1 Applause · Tower Lift back door · Reclamation contract · Sable imprint',
    planApplause: 1,
    finishApplause: 0,
    charges: 0,
    jobs: [
      {
        zone: 'modern',
        place: 'Modern · Spire Heights',
        action: 'Pull the main breaker in the Tower',
        where: 'The Tower breaker room',
        x: -10.5,
        z: -22.5,
        color: '#4fb3e8',
        applause: 0,
      },
      {
        zone: 'scifi',
        place: 'Sci-fi · Spire Heights',
        action: 'Sign the Reclamation contract at the board call',
        where: 'The Kestrel Board Room at the top of the Tower',
        x: -12.5,
        z: -21.0,
        color: '#3fe6ff',
        applause: 0,
      },
      {
        zone: 'fantasy',
        place: 'Fantasy · Spire Heights',
        action: 'Light the miracle candle and walk the dark procession',
        where: 'The Hospice lamp niche',
        x: -8.5,
        z: -24.0,
        color: '#f0c96a',
        applause: 1,
      },
    ],
  },
  {
    id: 'patron-saint',
    title: 'The Patron Saint of Lost Things',
    story:
      'At dusk the B10 flare lights the harbor prism in three colours. Take the three Anchors and let the deep chapel greet a polite guest.',
    tagline: 'Caper 5 · one flare, three beams, three Anchors',
    markerTag: 'THE PATRON SAINT OF LOST THINGS · THE HINGE',
    doneLine: 'DONE — the three Anchors are in the Reliquary. The chapel bell hums the First Bell note.',
    rewardLine: 'Plan aloud +1 Applause · Harbor Lamp Room + Undercroft Chapel back doors · Anchors · -1 Suspicion in all layers',
    planApplause: 1,
    finishApplause: 0,
    charges: 1,
    jobs: [
      {
        zone: 'modern',
        place: 'Modern · Harbor Light Point',
        action: 'Swap the lighthouse lens for the Modern Anchor',
        where: 'The lighthouse lamp room',
        x: 50.0,
        z: 30.0,
        color: '#4fb3e8',
        applause: 1,
      },
      {
        zone: 'scifi',
        place: 'Sci-fi · Harbor Light Point',
        action: 'Lift the Sci-fi Anchor and turn the beacon to the bay',
        where: 'The signal beacon deck',
        x: 52.5,
        z: 28.5,
        color: '#3fe6ff',
        applause: 0,
      },
      {
        zone: 'fantasy',
        place: 'Fantasy · Harbor Light Point',
        action: 'Take the Fantasy Anchor and preach from the watchfire tower',
        where: 'The watchfire tower',
        x: 54.5,
        z: 26.5,
        color: '#f0c96a',
        applause: 0,
      },
    ],
  },
  {
    id: 'three-faced-trial',
    title: 'The Trial of the Three-Faced Saint',
    story:
      'Three courts, one 30-second window. Swap the evidence in all three layers and let the verdict read: Not guilty. A saint indeed.',
    tagline: 'Caper 6 · three courts, one verdict, one Civic Saint',
    markerTag: 'THE TRIAL OF THE THREE-FACED SAINT · THE HINGE',
    doneLine: 'DONE — the verdicts are sealed. The Doctor is the Civic Saint in all three layers.',
    rewardLine: 'Suspicion 0 in all layers (cap 2) · Civic Saint title · keys to the Crossing through B12',
    planApplause: 1,
    finishApplause: 1,
    charges: 0,
    jobs: [
      {
        zone: 'modern',
        place: 'Modern · Vault Quarter court',
        action: 'Swap the evidence box in the court blackout',
        where: 'The criminal court record room',
        x: -49.5,
        z: -18.0,
        color: '#4fb3e8',
        applause: 1,
      },
      {
        zone: 'scifi',
        place: 'Sci-fi · Kestrel tribunal',
        action: 'Play the Null Choir ghost signal for 30 seconds',
        where: 'The Kestrel tribunal record room',
        x: -51.5,
        z: -16.5,
        color: '#3fe6ff',
        applause: 0,
      },
      {
        zone: 'fantasy',
        place: 'Fantasy · Guild court and shrine',
        action: 'Put the Iron Bride on the witness stand',
        where: 'The guild court shrine',
        x: -47.5,
        z: -19.5,
        color: '#f0c96a',
        applause: 0,
      },
    ],
  },
];

export type CaperStage = 'idle' | 'active' | 'done';

// ----- Back doors (H5) and the Room Dial Lock (prompt 12, planning/13) -----
// Each back door has a brass tag and one town spot. Set the Room Dial to a layer, then walk out the back door in the Hall.
export interface BackDoorDef {
  id: string;
  tag: string;
  place: string; // district and landmark line
  x: number; // town world position (same spot in all three skins)
  z: number;
}

export const BACK_DOORS: BackDoorDef[] = [
  { id: 'docks', tag: 'Docks', place: 'Docklands (L3)', x: 38.6, z: 25.2 },
  { id: 'glasshouse-shed', tag: 'Glasshouse Shed', place: 'Glasshouse Green (L7)', x: -53.5, z: 31.4 },
  { id: 'market-cellar', tag: 'Market Cellar', place: 'Market Row (L5)', x: 4.1, z: 27.0 },
  { id: 'vault-tunnel', tag: 'Vault Tunnel', place: 'Vault Quarter (L4)', x: -49.5, z: -18.0 },
  { id: 'tower-lift', tag: 'Tower Lift', place: 'Spire Heights (L2)', x: -10.5, z: -22.5 },
  { id: 'harbor-lamp', tag: 'Harbor Lamp Room', place: 'Harbor Light Point (L8)', x: 50.0, z: 30.0 },
  { id: 'undercroft-chapel', tag: 'Undercroft Chapel', place: 'The Undercroft (L6)', x: 2.5, z: -6.5 },
  { id: 'old-bridge-alcove', tag: 'Old Bridge Alcove', place: 'Old Bridge (L1)', x: -2.5, z: 7.5 },
];

export function backDoorById(id: string): BackDoorDef | undefined {
  return BACK_DOORS.find((b) => b.id === id);
}

// The Room Dial Lock: three sockets (one resource each) and three phase keys turned in 30 s real time.
export const LOCK_WINDOW_SECONDS = 30;
export const LOCK_COOLDOWN_MINUTES = 2; // game minutes after a late key
export const LOCK_SOCKETS: Array<{ zone: Zone; item: string; label: string; color: string }> = [
  { zone: 'modern', item: 'copper-wire', label: 'Copper wire socket', color: '#ffb347' },
  { zone: 'scifi', item: 'coolant-cell', label: 'Coolant cell socket', color: '#3fe6ff' },
  { zone: 'fantasy', item: 'mana-dust', label: 'Mana dust socket', color: '#f0c96a' },
];
export const LOCK_PLAQUE = 'No one gets downstairs until all three agree on the same moment.';

// ----- Storm-born monsters (planning/13-evil-lab.md) -----
// Each monster is brewed in Mother's vat in the Theatre: its items, its flag, its charges, and 12 game minutes.
export type MonsterId = 'stitched-colossus' | 'gloaming' | 'drowned-gentleman' | 'iron-bride' | 'uncle-cerebrum';
export type MonsterFlag = 'nightJar' | 'dockhandImprint' | 'muscleClone' | 'contract';

export interface MonsterDef {
  id: MonsterId;
  name: string;
  epithet: string;
  recipe: string;
  talent: string;
  flaw: string;
  charges: number;
  minutes: number;
  items: string[]; // bag items used up in the vat
  prepped?: string[]; // Iron Bride props: each must be prepped on the Bench first
  needFlag?: MonsterFlag;
  needLine?: string;
  color: string;
}

export const MONSTER_MINUTES = 12;

// The three Iron Bride props. Buy them, then prep each one on the Bench.
export const BRIDE_PROPS = ['wedding-dress', 'church-bell', 'jail-door'];

export const MONSTERS: MonsterDef[] = [
  {
    id: 'stitched-colossus',
    name: 'The Stitched Colossus',
    epithet: '"Prometheus Unbound"',
    recipe: 'Dockworker imprint + iron scrap + Kestrel cabling + 2 charges',
    talent: 'Lifts a tram, tears a vault door, carries the crew. Chest lightning stuns a room.',
    flaw: 'A bell makes him stop and count to twelve. He forgets the plan.',
    charges: 2,
    minutes: MONSTER_MINUTES,
    items: [],
    color: '#9fdf80',
  },
  {
    id: 'gloaming',
    name: 'The Gloaming',
    epithet: 'The coat that walks at night',
    recipe: 'A filled Night Jar + chimney soot + a shadow under a door + 2 charges',
    talent: 'Walks between lamps and shadows. Silent. Puts out lights and cameras.',
    flaw: 'In full daylight he becomes a coat rack until dusk. Someone must carry him.',
    charges: 2,
    minutes: MONSTER_MINUTES,
    items: ['chimney-soot', 'door-shadow'],
    needFlag: 'nightJar',
    needLine: 'a filled Night Jar (Caper 2 prep)',
    color: '#6c7bd9',
  },
  {
    id: 'drowned-gentleman',
    name: 'The Drowned Gentleman',
    epithet: 'Polite as the tide',
    recipe: "A drowned dockhand's imprint + a tailcoat + river water + 1 charge",
    talent: 'Slips through pipes, drains, and flooded tunnels. Carries one passenger. Scares crowds by being very polite.',
    flaw: 'Must go back into water every 10 minutes or he dries out.',
    charges: 1,
    minutes: MONSTER_MINUTES,
    items: ['tailcoat', 'river-water'],
    needFlag: 'dockhandImprint',
    needLine: "a drowned dockhand's imprint (Caper 1 loot)",
    color: '#5fb7b0',
  },
  {
    id: 'iron-bride',
    name: 'The Iron Bride',
    epithet: 'Her heart is a church bell',
    recipe: 'A wedding dress + a church bell + a jail door (each prepped on the Bench) + 2 charges',
    talent: 'Her bell-heart stuns law in a ring. Liars must tell the truth near her.',
    flaw: 'She must answer any direct question truthfully. She cannot resist catching a bouquet.',
    charges: 2,
    minutes: MONSTER_MINUTES,
    items: [],
    prepped: ['wedding-dress', 'church-bell', 'jail-door'],
    color: '#e6d7ee',
  },
  {
    id: 'uncle-cerebrum',
    name: 'Uncle Cerebrum',
    epithet: 'The head of the family',
    recipe: 'A Kestrel data core (the Reclamation contract) + a glass jar + one strong nephew + 2 charges',
    talent: 'Jams bots and cameras. Reads the hum of a building. Gives perfect advice. His nephew carries him and lifts.',
    flaw: 'He cannot move alone. Every plan of his ends in a speech.',
    charges: 2,
    minutes: MONSTER_MINUTES,
    items: ['glass-jar'],
    needFlag: 'contract',
    needLine: 'the Reclamation contract / Kestrel data core (Caper 4 loot)',
    color: '#ff9ad5',
  },
];

export function monsterById(id: string): MonsterDef {
  return MONSTERS.find((m) => m.id === id) ?? MONSTERS[0];
}

// ----- The Raid on Marrow House (prompt 14, planning/13) -----
// Three surges, two rounds each. Each round the Doctor gives a clone crew one order.
export const RAID_SURGES = 3;
export const RAID_ROUNDS = 2;
export const RAID_SURGE_POINTS = 3; // points to hold one surge (two rounds, 1-2 points each)
export const RAID_WIN_SUSPICION = 2; // Suspicion after a win
export const RAID_CLOSE_DAYS = 2; // game days a front stays closed after a loss

export type RaidOrderId = 'hold' | 'alarm' | 'retreat';
export const RAID_ORDERS: Array<{ id: RaidOrderId; name: string; desc: string }> = [
  { id: 'hold', name: 'Hold the Door', desc: '+1 point. +1 more if the Stitched Colossus is awake.' },
  { id: 'alarm', name: 'Fake the Alarm', desc: '+1 point. +1 more if a cover is picked in the Cloakroom.' },
  { id: 'retreat', name: 'Stage the Retreat', desc: '+1 point. +1 more if the Charity has 2 or more squads on stage.' },
];

export const RAISE_BOOSTS: Array<{ id: 'colossus' | 'encore' | 'applause'; name: string; desc: string }> = [
  { id: 'colossus', name: 'Send the Colossus', desc: '+1 point this surge. Once per raid. Needs the Colossus awake.' },
  { id: 'encore', name: 'The Encore', desc: '+2 points this surge. Once per raid.' },
  { id: 'applause', name: 'Spend 1 Applause', desc: '+1 point this surge. Once per surge.' },
];
