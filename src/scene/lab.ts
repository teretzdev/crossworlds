import * as THREE from 'three';
import type { Zone } from '../data/town';
import { DISTRICTS, GATES } from '../data/town';
import { GATE_POS, HINGE_FRONT, LANDMARK_POS } from '../data/world';
import { formatMMSS, gateStatus } from '../game/clock';
import {
  ALL_ROOMS,
  CAPERS,
  MAP_ORIGIN,
  ROOM_DOOR,
  ROOM_NAMES,
  ROOM_ORIGIN,
  ROOM_STATION,
  THEATRE_ORIGIN,
  suspicionTitle,
  type CaperJobDef,
  type CaperStage,
  type SideRoom,
} from '../data/lab';
import { makeGlowTexture } from './textures';
import { canvasTexture, makeLabelTexture } from './hinge';

const ZONE_LETTER: Record<Zone, string> = { modern: 'M', scifi: 'S', fantasy: 'F' };

const std = (color: string, opts: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial =>
  new THREE.MeshStandardMaterial({ color, roughness: 0.8, metalness: 0.08, ...opts });

// ----- Canvas boards (dynamic textures) -----

interface Board {
  mesh: THREE.Mesh;
  ctx: CanvasRenderingContext2D;
  tex: THREE.CanvasTexture;
}

function makeBoard(w: number, h: number, pw: number, ph: number): Board {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(pw, ph),
    new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.55, roughness: 0.8 }),
  );
  return { mesh, ctx, tex };
}

const SERIF = "Georgia, 'Times New Roman', serif";

function drawCaperBoard(ctx: CanvasRenderingContext2D, w: number, h: number, view: MapRoomView): void {
  const caper = CAPERS[view.caperIndex] ?? CAPERS[0];
  ctx.fillStyle = '#0d1b17';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#9a7a3a';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, w - 24, h - 24);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f0c96a';
  ctx.font = `bold 50px ${SERIF}`;
  ctx.fillText(caper.title.toUpperCase(), w / 2, 76);
  ctx.font = `italic 25px ${SERIF}`;
  ctx.fillStyle = '#d8cfb8';
  ctx.fillText(caper.tagline, w / 2, 114);
  let status: string;
  let statusColor: string;
  if (view.stage === 'idle') {
    status = 'Not planned yet — stand at the town model and plan aloud.';
    statusColor = '#e8dcc0';
  } else if (view.stage === 'active') {
    status = 'IN PROGRESS — finish the three jobs in the town.';
    statusColor = '#ffd27a';
  } else {
    status = caper.doneLine;
    statusColor = '#9fdf80';
  }
  ctx.font = `bold 23px ${SERIF}`;
  ctx.fillStyle = statusColor;
  ctx.fillText(status, w / 2, 162);
  caper.jobs.forEach((job, i) => {
    const y = 226 + i * 68;
    const done = !!view.jobs[job.zone];
    ctx.strokeStyle = job.color;
    ctx.lineWidth = 4;
    ctx.strokeRect(56, y - 28, 32, 32);
    if (done) {
      ctx.fillStyle = job.color;
      ctx.fillRect(64, y - 20, 16, 16);
    }
    ctx.textAlign = 'left';
    ctx.font = `bold 27px ${SERIF}`;
    ctx.fillStyle = done ? '#9fdf80' : '#f4ead2';
    ctx.fillText(`${job.place} — ${job.action}`, 108, y);
    ctx.font = `22px ${SERIF}`;
    ctx.fillStyle = '#bfb49c';
    ctx.fillText(`${job.where}${job.applause ? ` · Applause +${job.applause}` : ''}`, 108, y + 28);
    ctx.textAlign = 'right';
    ctx.font = `bold 22px ${SERIF}`;
    ctx.fillStyle = done ? '#9fdf80' : '#8fa89c';
    ctx.fillText(done ? 'DONE' : 'OPEN', w - 44, y);
  });
  ctx.textAlign = 'center';
  ctx.font = `21px ${SERIF}`;
  ctx.fillStyle = '#e8dcc0';
  ctx.fillText(caper.rewardLine, w / 2, h - 24);
}

function drawGateBoard(ctx: CanvasRenderingContext2D, w: number, h: number, elapsed: number): void {
  ctx.fillStyle = '#0c191f';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#3c6a72';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#8fd8ff';
  ctx.font = `bold 42px ${SERIF}`;
  ctx.fillText('GATE CLOCKS', w / 2, 68);
  ctx.font = `20px ${SERIF}`;
  ctx.fillStyle = '#bfd0d4';
  ctx.fillText('Public breaches · game clock (MM:SS)', w / 2, 100);
  const timed = GATES.filter((g) => g.kind === 'timed');
  timed.forEach((g, i) => {
    const st = gateStatus(g, elapsed);
    const y = 162 + i * 86;
    ctx.textAlign = 'left';
    ctx.font = `bold 28px ${SERIF}`;
    ctx.fillStyle = '#f2ead6';
    ctx.fillText(`${g.id} ${g.name}`, 36, y);
    ctx.font = `20px ${SERIF}`;
    ctx.fillStyle = '#9fb6ba';
    ctx.fillText(
      `${ZONE_LETTER[g.link[0]]} ↔ ${ZONE_LETTER[g.link[1]]} · every ${g.period} min · open ${Math.round((g.window ?? 0) * 60)} s`,
      36,
      y + 28,
    );
    ctx.textAlign = 'right';
    ctx.font = `bold 25px ${SERIF}`;
    ctx.fillStyle = st.open ? '#9fdf80' : '#e8dcc0';
    ctx.fillText(st.open ? `OPEN ${formatMMSS(st.remaining)}` : `next ${formatMMSS(st.nextIn)}`, w - 36, y + 4);
  });
}

function drawCoverBoard(ctx: CanvasRenderingContext2D, w: number, h: number, suspicion: Record<Zone, number>): void {
  ctx.fillStyle = '#12101a';
  ctx.fillRect(0, 0, w, h);
  ctx.strokeStyle = '#6a4a7a';
  ctx.lineWidth = 8;
  ctx.strokeRect(10, 10, w - 20, h - 20);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e3b8f0';
  ctx.font = `bold 40px ${SERIF}`;
  ctx.fillText('THE THREE-FACED CHARITY', w / 2, 62);
  ctx.font = `italic 20px ${SERIF}`;
  ctx.fillStyle = '#c8bcd0';
  ctx.fillText('one charity, three layers, three bogeymen', w / 2, 92);
  const rows: Array<[string, string, string, string]> = [
    ['MARROW BAY · MODERN', 'Marrow House Free Clinic', 'Bogeyman: the Foundry Ghoul', '#4fb3e8'],
    ['MARROW GRID · SCI-FI', 'Marrow Reclamation, Ward Nine', 'Bogeyman: the Null Choir', '#3fe6ff'],
    ['MARROWHOLD · FANTASY', 'Hospice of Saint Lazarus', 'Bogeyman: the Red Almoner', '#f0c96a'],
  ];
  rows.forEach(([layer, front, bogey, color], i) => {
    const y = 140 + i * 86;
    ctx.fillStyle = color;
    ctx.fillRect(34, y - 22, 8, 62);
    ctx.textAlign = 'left';
    ctx.font = `bold 24px ${SERIF}`;
    ctx.fillStyle = color;
    ctx.fillText(layer, 56, y);
    ctx.font = `23px ${SERIF}`;
    ctx.fillStyle = '#f2ead6';
    ctx.fillText(front, 56, y + 28);
    ctx.font = `italic 20px ${SERIF}`;
    ctx.fillStyle = '#c8bcd0';
    ctx.fillText(bogey, 56, y + 54);
  });
  const worst = Math.max(suspicion.modern, suspicion.scifi, suspicion.fantasy);
  ctx.textAlign = 'center';
  ctx.font = `bold 22px ${SERIF}`;
  ctx.fillStyle = worst <= 1 ? '#9fdf80' : worst >= 4 ? '#ff8a6a' : '#ffd27a';
  ctx.fillText(
    `Suspicion — M ${suspicion.modern} · S ${suspicion.scifi} · F ${suspicion.fantasy} / 6 (${suspicionTitle(worst)})`,
    w / 2,
    h - 26,
  );
}

// ----- Shared room pieces -----

function addDoorToHall(group: THREE.Group, glowTex: THREE.Texture): void {
  const door = new THREE.Group();
  door.position.set(ROOM_DOOR.lx, 0, ROOM_DOOR.lz);
  door.rotation.y = Math.PI;
  group.add(door);
  const add = (m: THREE.Mesh, parent: THREE.Object3D = door): THREE.Mesh => {
    m.receiveShadow = true;
    parent.add(m);
    return m;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return add(m);
  };
  const frame = std('#5a4020', { roughness: 0.6, metalness: 0.35 });
  box(0.32, 3.3, 0.42, frame, -1.16, 1.65, 0.06);
  box(0.32, 3.3, 0.42, frame, 1.16, 1.65, 0.06);
  box(2.64, 0.34, 0.46, frame, 0, 3.46, 0.06);
  box(1.9, 3.12, 0.12, std('#4a3322', { roughness: 0.7 }), 0, 1.56, 0.08);
  box(0.08, 0.3, 0.07, std('#c9973f', { metalness: 0.75, roughness: 0.3 }), 0.76, 1.55, 0.16);
  const plateTex = makeLabelTexture([{ text: 'HALL', size: 64, color: '#f0c96a' }], 512, 160, '#1b110c', '#b48d45');
  const label = new THREE.Mesh(
    new THREE.PlaneGeometry(1.6, 0.5),
    new THREE.MeshStandardMaterial({ map: plateTex, emissiveMap: plateTex, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.7 }),
  );
  label.position.set(0, 3.98, 0.18);
  door.add(label);
  box(
    0.9,
    0.04,
    0.7,
    new THREE.MeshStandardMaterial({ color: '#f0c96a', emissive: '#f0c96a', emissiveIntensity: 1.4, roughness: 0.4 }),
    0,
    0.02,
    0.55,
  );
  const lamp = new THREE.PointLight('#ffd9a0', 7, 7.5, 2);
  lamp.position.set(0, 3.1, 1.0);
  door.add(lamp);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: '#ffd9a0', transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  glow.position.set(0, 3.9, 0.4);
  glow.scale.set(2.2, 1.4, 1);
  door.add(glow);
}

// ----- The Map Room: plot the next caper at the town model -----

export interface MapRoomView {
  caperIndex: number;
  stage: CaperStage;
  jobs: Record<Zone, boolean>;
  suspicion: Record<Zone, number>;
}

export interface MapRoom {
  group: THREE.Group;
  update(timeSec: number, dt: number, elapsed: number, view: MapRoomView): void;
}

export function buildMapRoom(): MapRoom {
  const group = new THREE.Group();
  group.position.set(MAP_ORIGIN.x, 0, MAP_ORIGIN.z);
  const glowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.4)');
  const solid = (mesh: THREE.Mesh, parent: THREE.Object3D = group): THREE.Mesh => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return solid(m, parent);
  };
  const cyl = (
    rt: number,
    rb: number,
    h: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    seg = 20,
    parent: THREE.Object3D = group,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    return solid(m, parent);
  };

  const R = 8.64;
  const brass = std('#b48d45', { metalness: 0.75, roughness: 0.32 });

  // Lights.
  group.add(new THREE.HemisphereLight('#b8d4dc', '#1c1410', 0.45));
  const keyLight = new THREE.DirectionalLight('#ffe2bd', 0.8);
  keyLight.position.set(-4, 9, 6);
  keyLight.target.position.set(0, 0.9, 0);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -10;
  keyLight.shadow.camera.right = 10;
  keyLight.shadow.camera.top = 10;
  keyLight.shadow.camera.bottom = -10;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 26;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.04;
  group.add(keyLight, keyLight.target);
  const lamp = new THREE.PointLight('#ffd9a6', 20, 18, 2);
  lamp.position.set(0, 4.3, 0.8);
  group.add(lamp);

  // Floor, carpet ring, walls, ceiling, oculus.
  const floor = new THREE.Mesh(new THREE.CircleGeometry(R, 44), std('#2c3a38', { roughness: 0.9 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  const rug = new THREE.Mesh(new THREE.RingGeometry(3.15, 4.5, 48), std('#5a221d', { roughness: 0.96 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.y = 0.012;
  rug.receiveShadow = true;
  group.add(rug);
  const walls = new THREE.Mesh(
    new THREE.CylinderGeometry(R, R, 5.2, 44, 1, true),
    new THREE.MeshStandardMaterial({ color: '#2e403d', roughness: 0.95, side: THREE.BackSide }),
  );
  walls.position.y = 2.6;
  group.add(walls);
  const wain = new THREE.Mesh(
    new THREE.CylinderGeometry(R - 0.05, R - 0.05, 1.5, 44, 1, true),
    new THREE.MeshStandardMaterial({ color: '#211813', roughness: 0.85, side: THREE.BackSide }),
  );
  wain.position.y = 0.75;
  group.add(wain);
  const rail = new THREE.Mesh(new THREE.TorusGeometry(R - 0.07, 0.05, 8, 52), brass);
  rail.rotation.x = Math.PI / 2;
  rail.position.y = 1.52;
  group.add(rail);
  const ceiling = new THREE.Mesh(new THREE.CircleGeometry(R, 44), std('#191310', { roughness: 0.96 }));
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 5.2;
  group.add(ceiling);
  const oculusRing = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.08, 10, 36), brass);
  oculusRing.rotation.x = Math.PI / 2;
  oculusRing.position.y = 5.05;
  group.add(oculusRing);
  const oculus = new THREE.Mesh(new THREE.CircleGeometry(1.28, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.25, 1.1, 0.82) }));
  oculus.rotation.x = Math.PI / 2;
  oculus.position.y = 5.08;
  group.add(oculus);

  // The town model on a turntable.
  cyl(0.95, 1.3, 0.86, std('#3a2a1e', { roughness: 0.8 }), 0, 0.43, 0, 24);
  cyl(2.7, 2.7, 0.16, std('#4a3322', { roughness: 0.7 }), 0, 0.94, 0, 44);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.71, 0.05, 10, 56), brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 0.99;
  group.add(rim);
  const model = new THREE.Group();
  model.position.y = 1.05;
  group.add(model);
  const S = 0.02875; // world units -> model units
  const PX = 0.1 * S; // map px -> model units (10 map px = 1 world unit)
  const mx = (px: number): number => (px - 800) * PX;
  const mz = (py: number): number => (py - 560) * PX;
  const wx = (x: number): number => x * S;
  const wz = (z: number): number => z * S;
  cyl(2.32, 2.32, 0.05, std('#14262b', { roughness: 0.6 }), 0, 0.025, 0, 44, model);
  const waterMat = new THREE.MeshStandardMaterial({ color: '#1f6f86', emissive: '#1f6f86', emissiveIntensity: 0.45, roughness: 0.35 });
  const river = new THREE.Mesh(new THREE.BoxGeometry((1320 - 40) * PX, 0.03, (648 - 536) * PX), waterMat);
  river.position.set(mx(680), 0.062, mz(592));
  model.add(river);
  const bay = new THREE.Mesh(new THREE.BoxGeometry((1450 - 1316) * PX, 0.03, (1040 - 100) * PX), waterMat);
  bay.position.set(mx(1383), 0.062, mz(570));
  model.add(bay);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(2.34, 0.03, 8, 48), brass);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.05;
  model.add(ring);
  const districtCols = ['#3f5d52', '#4a5f6b', '#5b4c62', '#3d5c50', '#4d5368', '#5e5648', '#37596a', '#6a5b3f'];
  DISTRICTS.forEach((d, i) => {
    const dw = d.rect.w * PX * 0.86;
    const dd = d.rect.h * PX * 0.86;
    const hh = 0.07 + (i % 3) * 0.025;
    const plate = box(
      dw,
      hh,
      dd,
      std(districtCols[i % districtCols.length], { roughness: 0.85 }),
      mx(d.rect.x + d.rect.w / 2),
      0.05 + hh / 2,
      mz(d.rect.y + d.rect.h / 2),
      model,
    );
    plate.castShadow = false;
  });
  const pegCols: Record<string, string> = {
    bridge: '#c9a25a',
    vault: '#4fb3e8',
    tower: '#ffd27a',
    glasshouse: '#7fe08a',
    market: '#e8b1a6',
    shop: '#f0c96a',
    docks: '#3fe6ff',
    harbor: '#ffd27a',
  };
  for (const [key, p] of Object.entries(LANDMARK_POS)) {
    const c = pegCols[key] ?? '#f0c96a';
    const peg = cyl(
      0.032,
      0.045,
      0.2,
      new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.9, roughness: 0.4 }),
      wx(p.x),
      0.24,
      wz(p.z),
      8,
      model,
    );
    peg.castShadow = false;
  }
  for (const g of GATES) {
    const c = g.kind === 'timed' ? '#ffd27a' : g.kind === 'keyed' ? '#8fd8ff' : g.kind === 'unstable' ? '#ff8a5a' : '#c8c8c8';
    const dot = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 10, 8),
      new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.6, roughness: 0.4 }),
    );
    dot.position.set(wx(GATE_POS[g.id].x), 0.2, wz(GATE_POS[g.id].z));
    model.add(dot);
  }
  // The Hinge marker: the red drop in a white ring.
  const hx = wx(HINGE_FRONT.x);
  const hz = wz(HINGE_FRONT.z);
  const hMark = new THREE.Mesh(
    new THREE.SphereGeometry(0.085, 12, 10),
    new THREE.MeshStandardMaterial({ color: '#a3261f', emissive: '#ff5a3a', emissiveIntensity: 1.8, roughness: 0.4 }),
  );
  hMark.position.set(hx, 0.3, hz);
  model.add(hMark);
  const hRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.15, 0.022, 8, 20),
    std('#f2ecdc', { emissive: '#fff6de', emissiveIntensity: 0.7 }),
  );
  hRing.rotation.x = Math.PI / 2;
  hRing.position.set(hx, 0.22, hz);
  model.add(hRing);
  const hGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: '#ff8a5a', transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  hGlow.position.set(hx, 0.36, hz);
  hGlow.scale.set(0.9, 0.9, 1);
  model.add(hGlow);

  // Wall boards: caper board (north), gate clocks (east), cover board (west).
  const frameMat = std('#2a1f16', { roughness: 0.75 });
  const capBoard = makeBoard(1000, 500, 5.0, 2.5);
  box(5.26, 2.76, 0.1, frameMat, 0, 2.95, -8.16);
  capBoard.mesh.position.set(0, 2.95, -8.1);
  group.add(capBoard.mesh);
  const gateBoard = makeBoard(580, 440, 2.75, 2.09);
  box(0.1, 2.34, 3.0, frameMat, 8.16, 2.9, -1.0);
  gateBoard.mesh.position.set(8.1, 2.9, -1.0);
  gateBoard.mesh.rotation.y = -Math.PI / 2;
  group.add(gateBoard.mesh);
  box(0.1, 2.3, 3.12, frameMat, -8.16, 2.9, -1.0);
  const coverBoard = makeBoard(640, 460, 2.85, 2.05);
  coverBoard.mesh.position.set(-8.1, 2.9, -1.0);
  coverBoard.mesh.rotation.y = Math.PI / 2;
  group.add(coverBoard.mesh);

  // Entrance door to the Hall.
  addDoorToHall(group, glowTex);

  // Lamp stands by the door.
  for (const sx of [-5.87, 5.87]) {
    cyl(0.06, 0.1, 2.5, brass, sx, 1.25, 5.87, 8);
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 14, 10),
      new THREE.MeshStandardMaterial({ color: '#ffd9a0', emissive: '#ffc27a', emissiveIntensity: 2.1, roughness: 0.3 }),
    );
    orb.position.set(sx, 2.65, 5.87);
    group.add(orb);
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: '#ffc27a', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    sp.position.set(sx, 2.65, 5.87);
    sp.scale.set(1.9, 1.9, 1);
    group.add(sp);
    const l = new THREE.PointLight('#ffc27a', 8, 8, 2);
    l.position.set(sx, 2.5, 5.87);
    group.add(l);
  }

  // Ladder at the caper board, globe, and a side table with rolled maps.
  const ladder = new THREE.Group();
  ladder.position.set(5.2, 0, -6.4);
  ladder.rotation.y = Math.atan2(-5.2, 6.4);
  group.add(ladder);
  const wood = std('#6b4a2a', { roughness: 0.8 });
  box(0.07, 3.4, 0.07, wood, -0.3, 1.7, 0.12, ladder);
  box(0.07, 3.4, 0.07, wood, 0.3, 1.7, 0.12, ladder);
  for (let i = 0; i < 9; i++) box(0.62, 0.05, 0.06, wood, 0, 0.4 + i * 0.34, 0.12, ladder);
  const globe = new THREE.Group();
  globe.position.set(-5.2, 0, -6.4);
  group.add(globe);
  cyl(0.06, 0.12, 1.0, wood, 0, 0.5, 0, 10, globe);
  const globeBall = new THREE.Mesh(
    new THREE.SphereGeometry(0.3, 18, 14),
    std('#2f6f78', { roughness: 0.55, metalness: 0.2 }),
  );
  globeBall.position.y = 1.32;
  globeBall.rotation.z = 0.35;
  solid(globeBall, globe);
  const globeRing = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.02, 8, 28), brass);
  globeRing.position.y = 1.32;
  globeRing.rotation.x = 0.35;
  globe.add(globeRing);
  const side = new THREE.Group();
  side.position.set(-6.6, 0, 5.2);
  side.rotation.y = Math.atan2(6.6, -5.2);
  group.add(side);
  box(1.1, 0.08, 0.6, wood, 0, 0.86, 0, side);
  for (const [lx, lz] of [[-0.48, -0.24], [0.48, -0.24], [-0.48, 0.24], [0.48, 0.24]] as Array<[number, number]>) {
    box(0.06, 0.82, 0.06, wood, lx, 0.41, lz, side);
  }
  const paper = std('#e8dfc8', { roughness: 0.9 });
  for (let i = 0; i < 3; i++) {
    const roll = cycler(0.055, 0.5, paper, -0.3 + i * 0.3, 0.96, -0.08 + (i % 2) * 0.16, side);
    roll.rotation.z = Math.PI / 2;
  }

  let caperSig = '';
  let coverSig = '';
  let gateKey = '';
  return {
    group,
    update(timeSec: number, _dt: number, elapsed: number, view: MapRoomView): void {
      model.rotation.y = Math.sin(timeSec * 0.12) * 0.6;
      globeBall.rotation.y = timeSec * 0.35;
      const sig = `${view.caperIndex}:${view.stage}:${view.jobs.modern ? 1 : 0}${view.jobs.scifi ? 1 : 0}${view.jobs.fantasy ? 1 : 0}`;
      if (sig !== caperSig) {
        caperSig = sig;
        drawCaperBoard(capBoard.ctx, 1000, 500, view);
        capBoard.tex.needsUpdate = true;
      }
      const csig = `${view.suspicion.modern}${view.suspicion.scifi}${view.suspicion.fantasy}`;
      if (csig !== coverSig) {
        coverSig = csig;
        drawCoverBoard(coverBoard.ctx, 640, 460, view.suspicion);
        coverBoard.tex.needsUpdate = true;
      }
      const timed = GATES.filter((g) => g.kind === 'timed');
      const key = timed
        .map((g) => {
          const st = gateStatus(g, elapsed);
          return st.open ? `o${Math.ceil(st.remaining * 60)}` : `n${Math.ceil(st.nextIn * 60)}`;
        })
        .join('|');
      if (key !== gateKey) {
        gateKey = key;
        drawGateBoard(gateBoard.ctx, 580, 440, elapsed);
        gateBoard.tex.needsUpdate = true;
      }
    },
  };
}

// Small helper for the rolled maps (a horizontal cylinder on a parent group).
function cycler(r: number, len: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 10), mat);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// ----- The Theatre: Mother's vat, the Chorus vats, and the Stitched Colossus -----

export interface TheatreView {
  busy: boolean; // vat is brewing or ready
  ready: boolean; // vat is ready to wake
  monster: string; // monster id in the vat (or the last one woken)
  awake: boolean; // the monster in the vat is awake
}

export interface Theatre {
  group: THREE.Group;
  update(timeSec: number, dt: number, view: TheatreView): void;
}

export function buildTheatre(): Theatre {
  const group = new THREE.Group();
  group.position.set(THEATRE_ORIGIN.x, 0, THEATRE_ORIGIN.z);
  const glowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.4)');
  const solid = (mesh: THREE.Mesh, parent: THREE.Object3D = group): THREE.Mesh => {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    parent.add(mesh);
    return mesh;
  };
  const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return solid(m, parent);
  };
  const cyl = (
    rt: number,
    rb: number,
    h: number,
    mat: THREE.Material,
    x: number,
    y: number,
    z: number,
    seg = 20,
    parent: THREE.Object3D = group,
  ): THREE.Mesh => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    return solid(m, parent);
  };

  const W = 16;
  const D = 18;
  const H = 8.6;
  const daisY = 0.3;
  const vatZ = -6.3;
  const brass = std('#b48d45', { metalness: 0.75, roughness: 0.32 });
  const iron = std('#2a231d', { metalness: 0.5, roughness: 0.5 });

  // Lights.
  group.add(new THREE.HemisphereLight('#a9c4b6', '#150f0b', 0.42));
  const keyLight = new THREE.DirectionalLight('#ffe0b8', 0.75);
  keyLight.position.set(3, 10, 5);
  keyLight.target.position.set(0, 0.6, -2);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -11;
  keyLight.shadow.camera.right = 11;
  keyLight.shadow.camera.top = 11;
  keyLight.shadow.camera.bottom = -11;
  keyLight.shadow.camera.near = 1;
  keyLight.shadow.camera.far = 28;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.04;
  group.add(keyLight, keyLight.target);
  const chandLight = new THREE.PointLight('#ffe0b0', 20, 20, 2);
  chandLight.position.set(0, 6.3, 0.8);
  group.add(chandLight);

  // Room shell, floor, wainscot, rails, gallery ledges.
  const shell = new THREE.Mesh(
    new THREE.BoxGeometry(W, H, D),
    new THREE.MeshStandardMaterial({ color: '#3a2f26', roughness: 0.95, side: THREE.BackSide }),
  );
  shell.position.y = H / 2;
  group.add(shell);
  const floorTex = canvasTexture(128, 128, (g) => {
    g.fillStyle = '#2b2e2b';
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = '#1b1d1b';
    g.lineWidth = 4;
    for (const p of [0, 64, 128]) {
      g.beginPath();
      g.moveTo(p, 0);
      g.lineTo(p, 128);
      g.stroke();
      g.beginPath();
      g.moveTo(0, p);
      g.lineTo(128, p);
      g.stroke();
    }
    let seed = 55;
    const rnd = (): number => {
      seed = (seed * 16807) % 2147483647;
      return seed / 2147483647;
    };
    for (let i = 0; i < 40; i++) {
      g.fillStyle = rnd() > 0.5 ? 'rgba(0,0,0,0.16)' : 'rgba(255,255,255,0.04)';
      g.fillRect(rnd() * 128, rnd() * 128, 3 + rnd() * 9, 2 + rnd() * 5);
    }
  });
  floorTex.wrapS = THREE.RepeatWrapping;
  floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(8, 9);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.8, metalness: 0.1 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  const wain = std('#241b14', { roughness: 0.85 });
  box(W - 0.1, 1.5, 0.08, wain, 0, 0.75, -D / 2 + 0.06);
  box(W - 0.1, 1.5, 0.08, wain, 0, 0.75, D / 2 - 0.06);
  box(0.08, 1.5, D - 0.1, wain, -W / 2 + 0.06, 0.75, 0);
  box(0.08, 1.5, D - 0.1, wain, W / 2 - 0.06, 0.75, 0);
  box(W - 0.12, 0.08, 0.05, brass, 0, 1.55, -D / 2 + 0.1);
  box(0.05, 0.08, D - 0.12, brass, -W / 2 + 0.1, 1.55, 0);
  box(0.05, 0.08, D - 0.12, brass, W / 2 - 0.1, 1.55, 0);
  const ledgeMat = std('#2e2620', { roughness: 0.85 });
  for (const sx of [-1, 1]) {
    box(1.0, 0.16, D - 2.4, ledgeMat, sx * 7.5, 4.15, 0.3);
    box(0.07, 0.07, D - 2.4, brass, sx * 7.02, 5.02, 0.3);
    for (let i = 0; i < 7; i++) box(0.05, 0.82, 0.05, brass, sx * 7.02, 4.62, -7.4 + i * 2.55);
  }
  // Chandelier.
  cyl(0.04, 0.04, 1.6, iron, 0, 7.8, 0.6, 8);
  const chand = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.07, 10, 40), brass);
  chand.rotation.x = Math.PI / 2;
  chand.position.set(0, 6.9, 0.6);
  group.add(chand);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.1, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#ffe2b0', emissive: '#ffc27a', emissiveIntensity: 2.2, roughness: 0.3 }),
    );
    bulb.position.set(Math.cos(a) * 1.9, 6.98, 0.6 + Math.sin(a) * 1.9);
    group.add(bulb);
  }

  // Dais, steps, drain slab.
  box(9, 0.3, 3.5, std('#39342e', { roughness: 0.85 }), 0, 0.15, -6.7);
  box(4.4, 0.1, 0.5, std('#443e37', { roughness: 0.85 }), 0, 0.05, -4.75);
  box(4.4, 0.2, 0.45, std('#3d3731', { roughness: 0.85 }), 0, 0.1, -4.92);
  box(3.4, 0.04, 2.1, std('#1f2529', { metalness: 0.5, roughness: 0.55 }), 0, 0.022, 1.8);
  for (let i = 0; i < 5; i++) box(2.9, 0.03, 0.12, std('#0e1215', { roughness: 0.6 }), 0, 0.05, 1.2 + i * 0.3);
  const grateRim = std('#7a5a2a', { metalness: 0.6, roughness: 0.45 });
  box(3.6, 0.03, 0.08, grateRim, 0, 0.022, 0.72);
  box(3.6, 0.03, 0.08, grateRim, 0, 0.022, 2.88);

  // Mother, the First Vat.
  cyl(1.22, 1.36, 0.78, std('#2b2521', { metalness: 0.45, roughness: 0.55 }), 0, daisY + 0.39, vatZ, 28);
  const collar = new THREE.Mesh(new THREE.TorusGeometry(1.23, 0.07, 10, 36), brass);
  collar.rotation.x = Math.PI / 2;
  collar.position.set(0, daisY + 0.8, vatZ);
  group.add(collar);
  const glass = new THREE.Mesh(
    new THREE.CylinderGeometry(1.02, 1.02, 2.72, 32, 1, true),
    new THREE.MeshStandardMaterial({
      color: '#a8ecd0',
      transparent: true,
      opacity: 0.22,
      roughness: 0.12,
      metalness: 0.1,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glass.position.set(0, daisY + 0.78 + 1.36, vatZ);
  group.add(glass);
  const fluidMat = new THREE.MeshStandardMaterial({
    color: '#1d6444',
    emissive: '#4fe08a',
    emissiveIntensity: 1.0,
    roughness: 0.35,
    transparent: true,
    opacity: 0.82,
  });
  const fluid = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 0.95, 2.5, 28), fluidMat);
  fluid.position.set(0, daisY + 0.78 + 1.31, vatZ);
  group.add(fluid);
  cyl(1.1, 1.1, 0.18, std('#2b2521', { metalness: 0.45, roughness: 0.5 }), 0, daisY + 0.78 + 2.72 + 0.09, vatZ, 28);
  const lidRing = new THREE.Mesh(new THREE.TorusGeometry(0.72, 0.05, 8, 28), brass);
  lidRing.rotation.x = Math.PI / 2;
  lidRing.position.set(0, daisY + 0.78 + 2.72 + 0.19, vatZ);
  group.add(lidRing);
  const silMat = new THREE.MeshStandardMaterial({ color: '#0c1f16', roughness: 0.9 });
  const sil = new THREE.Group();
  sil.position.set(0, daisY + 1.05, vatZ);
  const silBody = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.6, 6, 12), silMat);
  silBody.position.y = 0.95;
  silBody.scale.set(1.1, 1, 0.8);
  sil.add(silBody);
  const silHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), silMat);
  silHead.position.y = 1.85;
  sil.add(silHead);
  for (const sx of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 0.5, 4, 8), silMat);
    arm.position.set(sx * 0.48, 0.95, 0);
    arm.rotation.z = sx * 0.25;
    sil.add(arm);
  }
  sil.visible = false;
  group.add(sil);
  const vatLight = new THREE.PointLight('#6cf0a0', 14, 13, 2);
  vatLight.position.set(0, 2.7, vatZ + 0.6);
  group.add(vatLight);
  const vatGlow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: '#6cf0a0', transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  vatGlow.position.set(0, 2.5, vatZ + 0.4);
  vatGlow.scale.set(4.2, 4.2, 1);
  group.add(vatGlow);
  const plateTex = makeLabelTexture([{ text: 'MOTHER · THE FIRST VAT', size: 44, color: '#f0c96a' }], 640, 110, '#1a110c', '#8a6a32');
  const vatPlate = new THREE.Mesh(
    new THREE.PlaneGeometry(1.7, 0.3),
    new THREE.MeshStandardMaterial({ map: plateTex, emissiveMap: plateTex, emissive: '#ffffff', emissiveIntensity: 0.45, roughness: 0.7 }),
  );
  vatPlate.position.set(0, daisY + 0.42, vatZ + 1.37);
  group.add(vatPlate);

  // Bronze lightning frame: two Tesla posts and an arch over the vat.
  const copper = std('#c98a3f', { metalness: 0.8, roughness: 0.35 });
  for (const sx of [-2.75, 2.75]) {
    cyl(0.12, 0.16, 4.6, iron, sx, daisY + 2.3, vatZ, 12);
    for (let k = 0; k < 5; k++) {
      const winding = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.035, 8, 20), copper);
      winding.rotation.x = Math.PI / 2;
      winding.position.set(sx, 3.3 + k * 0.26, vatZ);
      group.add(winding);
    }
    const orb = new THREE.Mesh(
      new THREE.SphereGeometry(0.26, 16, 12),
      new THREE.MeshStandardMaterial({ color: '#d8f2ff', emissive: '#9fdcff', emissiveIntensity: 2.0, roughness: 0.3 }),
    );
    orb.position.set(sx, daisY + 4.72, vatZ);
    group.add(orb);
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: '#9fdcff', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    sp.position.copy(orb.position);
    sp.scale.set(1.7, 1.7, 1);
    group.add(sp);
    const l = new THREE.PointLight('#9fdcff', 7, 9, 2);
    l.position.set(sx, daisY + 4.7, vatZ + 0.3);
    group.add(l);
  }
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(2.75, 0.11, 10, 36, Math.PI),
    std('#3a3027', { metalness: 0.6, roughness: 0.45 }),
  );
  arch.position.set(0, daisY + 4.6, vatZ);
  group.add(arch);
  const sparkMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(0.82, 0.95, 1),
    transparent: true,
    opacity: 0.15,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparks = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const seg = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.26, 0.05), sparkMat);
    seg.position.set((i % 2 === 0 ? -1 : 1) * 0.09, 7.28 - i * 0.28, vatZ);
    seg.rotation.z = (i % 2 === 0 ? -1 : 1) * 0.45;
    sparks.add(seg);
  }
  group.add(sparks);

  // The Chorus vats: six small vats for the starter roster (2 squads).
  const chorusGlass = new THREE.MeshStandardMaterial({
    color: '#bfe8ff',
    transparent: true,
    opacity: 0.26,
    roughness: 0.15,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const chorusFluid = new THREE.MeshStandardMaterial({
    color: '#143a4a',
    emissive: '#3fa8d8',
    emissiveIntensity: 1.2,
    roughness: 0.35,
    transparent: true,
    opacity: 0.82,
  });
  for (let i = 0; i < 6; i++) {
    const vz = -3.2 + i * 1.6;
    const vx = 6.25;
    cyl(0.46, 0.52, 0.55, std('#2a2420', { metalness: 0.3, roughness: 0.6 }), vx, 0.275, vz, 14);
    cyl(0.44, 0.44, 0.08, brass, vx, 1.83, vz, 14);
    const g = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.24, 16, 1, true), chorusGlass);
    g.position.set(vx, 1.2, vz);
    group.add(g);
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.06, 14), chorusFluid);
    f.position.set(vx, 1.15, vz);
    group.add(f);
    const baby = new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.34, 4, 8), silMat);
    baby.position.set(vx, 1.3, vz);
    group.add(baby);
    const sp = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: '#6fd8ff', transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    sp.position.set(vx, 1.3, vz + 0.35);
    sp.scale.set(1.5, 1.5, 1);
    group.add(sp);
  }
  const rowLight = new THREE.PointLight('#5fc8ff', 8, 10, 2);
  rowLight.position.set(5.6, 2.3, 0.8);
  group.add(rowLight);

  // Chalkboard on the west wall.
  const chalkTex = makeLabelTexture(
    [
      { text: "MOTHER'S VAT", size: 52, color: '#f0c96a' },
      { text: 'Stitched Colossus · 2 storm charges · 12 min', size: 27, color: '#e6f2e2', bold: false },
      { text: 'Prometheus Unbound · he counts to twelve', size: 22, color: '#a8c8b0', bold: false, italic: true },
      { text: 'Chorus batch · 6 clones · 6 min', size: 27, color: '#e6f2e2', bold: false },
      { text: 'Next: finish a caper to catch storm charges.', size: 22, color: '#a8c8b0', bold: false },
    ],
    900,
    500,
    '#14211b',
    '#4a5a3e',
  );
  box(0.1, 2.72, 4.76, std('#2a1f16', { roughness: 0.75 }), -7.94, 2.95, 0.4);
  const chalk = new THREE.Mesh(
    new THREE.PlaneGeometry(4.6, 2.56),
    new THREE.MeshStandardMaterial({ map: chalkTex, emissiveMap: chalkTex, emissive: '#ffffff', emissiveIntensity: 0.5, roughness: 0.85 }),
  );
  chalk.position.set(-7.88, 2.95, 0.4);
  chalk.rotation.y = Math.PI / 2;
  group.add(chalk);

  // Lectern near the dais steps.
  box(0.55, 1.0, 0.42, std('#4a3524', { roughness: 0.8 }), 2.7, 0.5, -2.7);
  const desk = box(0.78, 0.07, 0.56, std('#5a4028', { roughness: 0.75 }), 2.7, 1.12, -2.7);
  desk.rotation.x = -0.38;
  const book = box(0.56, 0.04, 0.4, std('#e8dfc8', { roughness: 0.9 }), 2.7, 1.18, -2.65);
  book.rotation.x = -0.38;

  // Entrance door to the Hall.
  addDoorToHall(group, glowTex);

  // The Stitched Colossus (shown once the vat is woken).
  const skin = std('#5d6b5c', { roughness: 0.92 });
  const skinDark = std('#3f4a41', { roughness: 0.92 });
  const ironDark = std('#33383d', { metalness: 0.55, roughness: 0.5 });
  const stitch = std('#191a17', { roughness: 0.85 });
  const colossus = new THREE.Group();
  colossus.position.set(0, 0, -4.2);
  colossus.visible = false;
  group.add(colossus);
  for (const sx of [-1, 1]) {
    cyl(0.26, 0.32, 1.05, skinDark, sx * 0.42, 0.52, 0, 12, colossus);
    box(0.46, 0.24, 0.78, ironDark, sx * 0.42, 0.12, 0.14, colossus);
  }
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.62, 0.95, 8, 18), skin);
  torso.position.set(0, 2.05, 0);
  torso.scale.set(1.12, 1, 0.82);
  solid(torso, colossus);
  box(1.05, 0.17, 0.72, ironDark, 0, 1.48, 0, colossus);
  for (const sx of [-1, 1]) {
    const sh = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 10), skinDark);
    sh.position.set(sx * 0.8, 2.62, 0);
    sh.scale.set(1.05, 0.85, 0.95);
    solid(sh, colossus);
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.2, 0.8, 6, 10), skin);
    arm.position.set(sx * 0.98, 2.0, 0.06);
    arm.rotation.z = sx * 0.12;
    solid(arm, colossus);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), std('#7a6a55', { roughness: 0.85 }));
    hand.position.set(sx * 1.05, 1.38, 0.1);
    solid(hand, colossus);
  }
  box(0.5, 0.1, 0.6, ironDark, -0.78, 2.92, 0, colossus);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 18, 14), skin);
  head.position.set(0, 3.36, 0.04);
  head.scale.set(1, 1.02, 0.95);
  solid(head, colossus);
  for (const ex of [-0.15, 0.15]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#ffe7a8', emissive: '#ffc24a', emissiveIntensity: 2.6, roughness: 0.3 }),
    );
    eye.position.set(ex, 3.42, 0.38);
    colossus.add(eye);
  }
  box(0.5, 0.05, 0.06, stitch, 0, 3.62, 0.34, colossus);
  for (let i = 0; i < 5; i++) {
    const y = 2.9 - i * 0.24;
    const s1 = box(0.26, 0.05, 0.05, stitch, 0, y, 0.52, colossus);
    s1.rotation.z = 0.5;
    const s2 = box(0.26, 0.05, 0.05, stitch, 0, y, 0.52, colossus);
    s2.rotation.z = -0.5;
  }
  const heartMat = new THREE.MeshStandardMaterial({ color: '#c8f4ff', emissive: '#6fd8ff', emissiveIntensity: 2.6, roughness: 0.3 });
  const heart = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), heartMat);
  heart.position.set(0, 2.28, 0.64);
  colossus.add(heart);
  const heartRing = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.045, 8, 24), brass);
  heartRing.position.set(0, 2.28, 0.62);
  colossus.add(heartRing);

  // ----- The other storm-born monsters (shown when their vat is woken) -----
  const monsters: Record<string, THREE.Group> = { 'stitched-colossus': colossus };
  const figure = (id: string): THREE.Group => {
    const g = new THREE.Group();
    g.position.set(0, 0, -4.2);
    g.visible = false;
    group.add(g);
    monsters[id] = g;
    return g;
  };
  // The Gloaming: a long dark coat and hat with pale eyes.
  {
    const g = figure('gloaming');
    cyl(0.55, 0.78, 2.2, std('#1b1d2e', { roughness: 0.95 }), 0, 1.1, 0, 14, g);
    cyl(0.28, 0.34, 0.4, std('#12131f', { roughness: 0.95 }), 0, 2.35, 0, 14, g);
    cyl(0.44, 0.44, 0.06, std('#12131f', { roughness: 0.95 }), 0, 2.6, 0, 16, g);
    cyl(0.22, 0.3, 0.42, std('#12131f', { roughness: 0.95 }), 0, 2.86, 0, 14, g);
    for (const ex of [-0.11, 0.11]) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#dfe6ff', emissive: '#8fa4ff', emissiveIntensity: 3, roughness: 0.3 }),
      );
      eye.position.set(ex, 2.36, 0.3);
      g.add(eye);
    }
  }
  // The Drowned Gentleman: pale face, tailcoat, a shimmer of water at his feet.
  {
    const g = figure('drowned-gentleman');
    cyl(0.34, 0.46, 1.0, std('#232a3a', { roughness: 0.85 }), 0, 0.5, 0, 14, g);
    const coat = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.85, 8, 14), std('#1d2433', { roughness: 0.85 }));
    coat.position.set(0, 1.5, 0);
    solid(coat, g);
    box(0.16, 0.7, 0.05, std('#d9d2bd', { roughness: 0.8 }), 0, 1.65, 0.33, g);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), std('#bcd6cf', { roughness: 0.6 }));
    head.position.set(0, 2.28, 0.02);
    solid(head, g);
    for (const ex of [-0.1, 0.1]) {
      const eye = new THREE.Mesh(
        new THREE.SphereGeometry(0.04, 10, 8),
        new THREE.MeshStandardMaterial({ color: '#12232b', emissive: '#3fe6ff', emissiveIntensity: 1.6, roughness: 0.4 }),
      );
      eye.position.set(ex, 2.32, 0.24);
      g.add(eye);
    }
    cyl(0.55, 0.62, 0.06, std('#3a8f9a', { roughness: 0.3, metalness: 0.4 }), 0, 0.03, 0, 18, g);
  }
  // The Iron Bride: white dress, veil, and a brass bell for a heart.
  {
    const g = figure('iron-bride');
    cyl(0.28, 0.72, 1.7, std('#efe9f2', { roughness: 0.75 }), 0, 0.85, 0, 18, g);
    cyl(0.24, 0.3, 0.5, std('#f6f0f7', { roughness: 0.75 }), 0, 1.85, 0, 16, g);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.26, 16, 12), std('#f1dfd4', { roughness: 0.6 }));
    head.position.set(0, 2.42, 0);
    solid(head, g);
    const veil = new THREE.Mesh(
      new THREE.ConeGeometry(0.44, 0.9, 14, 1, true),
      new THREE.MeshStandardMaterial({ color: '#f7f2ff', roughness: 0.9, transparent: true, opacity: 0.5, side: THREE.DoubleSide }),
    );
    veil.position.set(0, 2.5, -0.1);
    g.add(veil);
    const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.3, 14, 1, true), brass);
    bell.position.set(0, 1.42, 0.24);
    g.add(bell);
    const clapper = new THREE.Mesh(
      new THREE.SphereGeometry(0.07, 10, 8),
      new THREE.MeshStandardMaterial({ color: '#fff2c0', emissive: '#f0c96a', emissiveIntensity: 2.4, roughness: 0.3 }),
    );
    clapper.position.set(0, 1.32, 0.24);
    g.add(clapper);
  }
  // Uncle Cerebrum: a brain in a glass jar, carried on the shoulders of a strong nephew.
  {
    const g = figure('uncle-cerebrum');
    cyl(0.28, 0.34, 0.95, std('#4d5a4f', { roughness: 0.9 }), 0, 0.48, 0, 12, g);
    const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.7, 8, 14), std('#566356', { roughness: 0.9 }));
    torso.position.set(0, 1.35, 0);
    solid(torso, g);
    for (const sx of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 0.6, 6, 10), std('#566356', { roughness: 0.9 }));
      arm.position.set(sx * 0.4, 1.75, 0.05);
      arm.rotation.z = sx * -0.35;
      solid(arm, g);
    }
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), std('#5f6b5d', { roughness: 0.9 }));
    head.position.set(0, 2.12, 0);
    solid(head, g);
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.3, 0.3, 0.46, 16, 1, true),
      new THREE.MeshStandardMaterial({ color: '#bfe9f5', roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.4, side: THREE.DoubleSide }),
    );
    jar.position.set(0, 2.62, 0);
    g.add(jar);
    const brain = new THREE.Mesh(
      new THREE.SphereGeometry(0.2, 16, 12),
      new THREE.MeshStandardMaterial({ color: '#f2a6cf', emissive: '#d95fa8', emissiveIntensity: 1.4, roughness: 0.5 }),
    );
    brain.position.set(0, 2.6, 0);
    brain.scale.set(1.1, 0.85, 1);
    g.add(brain);
  }

  return {
    group,
    update(timeSec: number, _dt: number, view: TheatreView): void {
      sil.visible = view.busy && !view.awake;
      fluidMat.emissiveIntensity = view.awake
        ? 0.35
        : view.ready
          ? 2.0 + 0.5 * Math.sin(timeSec * 3)
          : view.busy
            ? 1.7 + 0.4 * Math.sin(timeSec * 6) + 0.15 * Math.sin(timeSec * 13)
            : 0.95 + 0.15 * Math.sin(timeSec * 1.6);
      vatLight.intensity = view.awake ? 5 : view.busy ? 17 : 13 + Math.sin(timeSec * 1.6) * 1.5;
      vatGlow.material.opacity = view.awake ? 0.2 : view.busy ? 0.58 : 0.42 + 0.05 * Math.sin(timeSec * 1.5);
      sparkMat.opacity = view.awake ? 0 : view.ready ? 0.85 + 0.15 * Math.sin(timeSec * 9) : view.busy ? 0.7 + 0.25 * Math.sin(timeSec * 17) : 0.08;
      for (const [id, g] of Object.entries(monsters)) {
        const show = id === view.monster && view.awake;
        g.visible = show;
        if (!show) continue;
        if (id === 'stitched-colossus') {
          heartMat.emissiveIntensity = 2.2 + 0.7 * Math.sin(timeSec * 3.2);
          g.position.y = 0.015 * Math.sin(timeSec * 1.8);
          g.rotation.y = Math.sin(timeSec * 0.7) * 0.06;
        } else {
          g.position.y = 0.02 * Math.sin(timeSec * 1.4 + id.length);
          g.rotation.y = Math.sin(timeSec * 0.8 + id.length) * 0.08;
        }
      }
    },
  };
}

// ----- The eight side rooms (Gallery, Stormworks, Nursery, Cloakroom, Bench, Reliquary, Root, Quiet Ward) -----
// One shared box room per room, with its own props. The main prop sits at ROOM_STATION[room] for the E action.

export interface SideRoomView {
  applause: number;
  jars: number;
  squads: number;
  cover: string;
  bridePrep: Record<string, boolean>;
  solved: boolean;
  monsters: string[];
}

export interface SideRoomScene {
  group: THREE.Group;
  update(timeSec: number, view: SideRoomView): void;
}

export function buildSideRooms(): Record<SideRoom, SideRoomScene> {
  const out = {} as Record<SideRoom, SideRoomScene>;
  const sideRooms = ALL_ROOMS.filter((r): r is SideRoom => r !== 'map' && r !== 'theatre');
  for (const room of sideRooms) {
    const origin = ROOM_ORIGIN[room];
    const station = ROOM_STATION[room];
    const group = new THREE.Group();
    group.position.set(origin.x, 0, origin.z);
    const glowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.4)');
    const solid = (mesh: THREE.Mesh, parent: THREE.Object3D = group): THREE.Mesh => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    const box = (w: number, h: number, d: number, mat: THREE.Material, x: number, y: number, z: number, parent: THREE.Object3D = group): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, y, z);
      return solid(m, parent);
    };
    const cyl = (rt: number, rb: number, h: number, mat: THREE.Material, x: number, y: number, z: number, seg = 16, parent: THREE.Object3D = group): THREE.Mesh => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
      m.position.set(x, y, z);
      return solid(m, parent);
    };
    const W = 16;
    const D = 18;
    const H = 7.4;
    const shell = new THREE.Mesh(
      new THREE.BoxGeometry(W, H, D),
      new THREE.MeshStandardMaterial({ color: '#33281f', roughness: 0.95, side: THREE.BackSide }),
    );
    shell.position.y = H / 2;
    group.add(shell);
    const floorTex = canvasTexture(128, 128, (g) => {
      g.fillStyle = room === 'root' ? '#26221d' : room === 'quiet' ? '#5d635f' : '#2c2a26';
      g.fillRect(0, 0, 128, 128);
      g.strokeStyle = 'rgba(0,0,0,0.35)';
      g.lineWidth = 3;
      for (const p of [0, 43, 86, 128]) {
        g.beginPath();
        g.moveTo(p, 0);
        g.lineTo(p, 128);
        g.stroke();
        g.beginPath();
        g.moveTo(0, p);
        g.lineTo(128, p);
        g.stroke();
      }
    });
    floorTex.wrapS = THREE.RepeatWrapping;
    floorTex.wrapT = THREE.RepeatWrapping;
    floorTex.repeat.set(7, 8);
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.85 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    group.add(floor);
    const wain = std('#241b14', { roughness: 0.85 });
    box(W - 0.1, 1.4, 0.08, wain, 0, 0.7, -D / 2 + 0.06);
    box(W - 0.1, 1.4, 0.08, wain, 0, 0.7, D / 2 - 0.06);
    box(0.08, 1.4, D - 0.1, wain, -W / 2 + 0.06, 0.7, 0);
    box(0.08, 1.4, D - 0.1, wain, W / 2 - 0.06, 0.7, 0);
    group.add(new THREE.HemisphereLight('#d8e2d8', '#3a2c20', 1.1));
    const lamp = new THREE.PointLight(room === 'stormworks' ? '#9fe8ff' : room === 'root' ? '#ffb060' : '#ffe0b0', 48, 24, 2);
    lamp.position.set(0, 4.8, 0.5);
    group.add(lamp);
    const fill = new THREE.DirectionalLight('#ffe8c8', 0.55);
    fill.position.set(3, 8, 7);
    fill.target.position.set(0, 0, -3);
    group.add(fill, fill.target);
    // Room name board above the door to the Hall.
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 0.7),
      new THREE.MeshBasicMaterial({
        map: makeLabelTexture([{ text: ROOM_NAMES[room].toUpperCase(), size: 46, color: '#f5d99a' }], 520, 100, '#140e0a', '#b48d45'),
        transparent: true,
      }),
    );
    sign.position.set(0, 4.6, 8.9);
    sign.rotation.y = Math.PI;
    group.add(sign);
    addDoorToHall(group, glowTex);

    const brass = std('#b48d45', { metalness: 0.75, roughness: 0.32 });
    const wood = std('#5a4028', { roughness: 0.8 });
    let spin: THREE.Object3D | null = null;
    let swing: THREE.Object3D | null = null;

    if (room === 'gallery') {
      // Curved rows of red velvet seats, the gramophone, and the big brass Applause meter.
      const velvet = std('#8c2030', { roughness: 0.9 });
      for (let row = 0; row < 3; row++) {
        for (let i = -3; i <= 3; i++) {
          const z = -2.4 + row * 1.1;
          box(0.62, 0.3, 0.6, velvet, i * 0.95, 0.45 + row * 0.12, z);
          box(0.62, 0.7, 0.12, std('#1d1a18', { roughness: 0.9 }), i * 0.95, 0.85 + row * 0.12, z - 0.28);
        }
      }
      box(5.6, 0.9, 0.5, wood, 0, 0.9, -4.6);
      cyl(0.5, 0.55, 0.12, wood, 0, 1.42, -4.6, 22);
      spin = new THREE.Group();
      spin.position.set(0, 1.52, -4.6);
      group.add(spin);
      cyl(0.34, 0.36, 0.36, std('#2a1f16', { roughness: 0.6 }), 0, 0.2, 0, 18, spin);
      box(0.5, 0.06, 0.16, brass, 0, 0.42, 0, spin);
      const horn = new THREE.Mesh(new THREE.ConeGeometry(0.42, 0.7, 18, 1, true), brass);
      horn.position.set(0.42, 0.62, 0);
      horn.rotation.z = -0.9;
      spin.add(horn);
      box(2.6, 1.3, 0.12, std('#2a1d14', { roughness: 0.6 }), -4.6, 2.6, -8.3);
      for (let i = 0; i < 5; i++) cyl(0.12, 0.12, 0.08, std('#f0c96a', { emissive: '#f0c96a', emissiveIntensity: 1.6, roughness: 0.4 }), -5.5 + i * 0.45, 2.9, -8.2, 14).rotation.x = Math.PI / 2;
      box(3.2, 0.2, 1.4, wood, 4.6, 0.5, 3.4);
      box(3.2, 0.2, 1.4, wood, -4.6, 0.5, 3.4);
    } else if (room === 'stormworks') {
      // Brass rods and tuning forks on the roof loft, three weather glasses, and the jar rack.
      for (let i = 0; i < 5; i++) {
        const x = -3 + i * 1.5;
        cyl(0.06, 0.09, 4.6, brass, x, 2.3, station.lz - 0.5, 10);
        const fork = box(0.06, 1.0, 0.06, brass, x, 4.8, station.lz - 0.5);
        fork.rotation.z = 0.2;
        const fork2 = box(0.06, 1.0, 0.06, brass, x + 0.24, 4.8, station.lz - 0.5);
        fork2.rotation.z = -0.2;
        const orb = new THREE.Mesh(
          new THREE.SphereGeometry(0.11, 12, 8),
          new THREE.MeshStandardMaterial({ color: '#d8f4ff', emissive: '#7fd4ff', emissiveIntensity: 1.8, roughness: 0.3 }),
        );
        orb.position.set(x, 5.35, station.lz - 0.5);
        group.add(orb);
      }
      const glassColors = ['#4fb3e8', '#3fe6ff', '#f0c96a'];
      for (let i = 0; i < 3; i++) {
        cyl(0.42, 0.46, 0.12, std('#2a231d', { roughness: 0.6 }), -2 + i * 2, 1.1, -4.9, 20);
        const glass = new THREE.Mesh(
          new THREE.SphereGeometry(0.42, 18, 12),
          new THREE.MeshStandardMaterial({ color: glassColors[i], emissive: glassColors[i], emissiveIntensity: 0.9, roughness: 0.2, transparent: true, opacity: 0.55 }),
        );
        glass.position.set(-2 + i * 2, 1.62, -4.9);
        group.add(glass);
      }
      box(3.4, 2.4, 0.7, std('#3a2c20', { roughness: 0.8 }), 5.2, 1.2, -8.0);
      for (let r = 0; r < 2; r++) for (let j = 0; j < 4; j++) cyl(0.16, 0.16, 0.42, std('#9fd8e8', { roughness: 0.25, transparent: true, opacity: 0.7 }), 4.1 + j * 0.72, 0.9 + r * 0.75, -7.5, 12);
      box(4.4, 0.3, 1.1, wood, 0, 0.8, station.lz + 1.0);
    } else if (room === 'nursery') {
      // Clone pods and iron bunks, numbered, and the Ditto desk.
      for (let i = 0; i < 4; i++) {
        const x = -5.2 + i * 1.15;
        cyl(0.36, 0.42, 2.4, std('#cfd8d2', { roughness: 0.35, metalness: 0.3 }), x, 1.2, -7.6, 16);
        cyl(0.3, 0.3, 2.2, std('#8fe0cc', { roughness: 0.2, transparent: true, opacity: 0.45 }), x, 1.25, -7.6, 16);
        box(0.5, 0.22, 0.06, brass, x, 0.35, -7.15);
      }
      for (let i = 0; i < 4; i++) {
        box(1.4, 0.26, 2.4, std('#3a4045', { roughness: 0.8 }), 5.4, 0.5, -5.6 + i * 2.7);
        box(1.2, 0.14, 1.9, std('#e8e2d4', { roughness: 0.9 }), 5.4, 0.72, -5.6 + i * 2.7);
        box(0.9, 0.1, 0.5, std('#f4f0e6', { roughness: 0.9 }), 5.4, 0.85, -6.2 + i * 2.7);
      }
      box(3.4, 1.0, 0.9, wood, 0, 0.5, station.lz);
      box(3.0, 0.08, 0.7, std('#6a4e33', { roughness: 0.7 }), 0, 1.08, station.lz);
      for (let i = -2; i <= 2; i++) box(0.42, 0.04, 0.32, std('#e8dfc8', { roughness: 0.9 }), i * 0.56, 1.14, station.lz);
    } else if (room === 'cloakroom') {
      // Three wardrobes (Modern orderly coat, Sci-fi coverall, Fantasy white hood), alms boxes.
      const colors = ['#4fb3e8', '#3fe6ff', '#f0c96a'];
      for (let i = 0; i < 3; i++) {
        const x = -3.6 + i * 3.6;
        box(2.2, 4.2, 1.0, wood, x, 2.1, -7.6);
        box(1.9, 3.6, 0.08, std('#2c2118', { roughness: 0.85 }), x, 2.1, -7.08);
        const coat = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 1.1, 6, 12), std(colors[i], { roughness: 0.85 }));
        coat.position.set(x, 2.3, -7.0);
        solid(coat, group);
        box(0.1, 0.5, 0.1, brass, x - 0.2, 2.6, -7.02);
        box(0.1, 0.5, 0.1, brass, x + 0.2, 2.6, -7.02);
        box(0.7, 0.4, 0.5, std('#7a6040', { roughness: 0.8 }), x, 0.2, -6.3);
      }
      box(3.4, 0.85, 0.9, wood, 0, 0.42, station.lz);
      box(0.9, 0.5, 0.5, std('#8a6a44', { roughness: 0.85 }), -1.0, 1.1, station.lz);
      box(0.9, 0.5, 0.5, std('#8a6a44', { roughness: 0.85 }), 1.0, 1.1, station.lz);
      box(2.2, 0.06, 0.4, std('#e8dfc8', { roughness: 0.9 }), 0, 1.32, station.lz - 0.1);
      for (let i = 0; i < 3; i++) box(0.5, 0.62, 0.12, std('#efe7d2', { roughness: 0.9 }), 4.8, 2.9 + i * 0.7, -8.3).rotation.z = i * 0.08;
    } else if (room === 'bench') {
      // Wet lab: slate benches, glassware, centrifuge, surgical table, glowing jars, kettle.
      box(5.6, 0.9, 1.2, std('#4a5258', { roughness: 0.6 }), -3.6, 0.45, station.lz - 0.8);
      box(5.6, 0.12, 1.35, std('#59626a', { roughness: 0.45 }), -3.6, 0.96, station.lz - 0.8);
      for (let i = 0; i < 5; i++) {
        const x = -5.6 + i * 0.9;
        cyl(0.09, 0.11, 0.34, std('#bfe9f5', { roughness: 0.2, transparent: true, opacity: 0.7 }), x, 1.19, station.lz - 0.8, 12);
        cyl(0.03, 0.03, 0.16, std('#e8e2d4', { roughness: 0.6 }), x, 1.42, station.lz - 0.8, 8);
      }
      cyl(0.3, 0.3, 0.42, std('#cfd8d2', { roughness: 0.35, metalness: 0.4 }), -6.6, 1.23, station.lz - 0.8, 16);
      cyl(0.12, 0.16, 0.22, std('#d9d2bd', { roughness: 0.5 }), -1.3, 1.13, station.lz - 0.8, 12);
      cyl(0.16, 0.18, 0.2, std('#2c3033', { roughness: 0.6 }), 1.4, 1.12, station.lz - 0.8, 14);
      box(3.4, 0.3, 1.5, std('#2f3a40', { roughness: 0.6, metalness: 0.3 }), 3.6, 0.9, -5.0);
      box(3.0, 0.14, 1.2, std('#d9e2e4', { roughness: 0.7 }), 3.6, 1.08, -5.0);
      for (let i = 0; i < 3; i++) {
        const jarMat = new THREE.MeshStandardMaterial({ color: '#b9f0c4', emissive: '#6fe08a', emissiveIntensity: 1.5, roughness: 0.25, transparent: true, opacity: 0.75 });
        cyl(0.2, 0.22, 0.46, jarMat, 5.9, 1.2 + i * 0.55, -7.9, 14);
        box(0.5, 0.08, 0.5, wood, 5.9, 1.4 + i * 0.55, -7.9);
      }
      box(2.2, 1.2, 0.08, std('#2a3320', { roughness: 0.9 }), 0, 3.1, -8.9);
    } else if (room === 'reliquary') {
      // Glass cases of relics, the strongbox, and the cracked First Bell.
      const shelf = std('#3a2c20', { roughness: 0.8 });
      for (let s = -1; s <= 1; s += 2) {
        box(0.8, 4.2, 4.6, shelf, s * 6.9, 2.1, -1.0);
        for (let lvl = 0; lvl < 4; lvl++) {
          const y = 1.1 + lvl * 0.95;
          for (let k = 0; k < 3; k++) {
            const z = -2.6 + k * 1.3;
            const relicMat = new THREE.MeshStandardMaterial({
              color: ['#f0c96a', '#9fdf80', '#ff9ad5', '#7fd4ff'][(lvl + k + (s > 0 ? 1 : 0)) % 4],
              emissive: ['#f0c96a', '#9fdf80', '#ff9ad5', '#7fd4ff'][(lvl + k + (s > 0 ? 1 : 0)) % 4],
              emissiveIntensity: 0.7,
              roughness: 0.4,
            });
            cyl(0.13, 0.16, 0.36, relicMat, s * 6.5, y, z, 12);
          }
        }
      }
      box(3.2, 1.1, 2.0, std('#26201a', { roughness: 0.6, metalness: 0.3 }), 0, 0.55, station.lz);
      box(3.4, 0.16, 2.2, brass, 0, 1.14, station.lz);
      box(0.5, 0.4, 0.14, std('#d9a441', { metalness: 0.8, roughness: 0.3 }), 0, 0.8, station.lz + 1.02);
      // The cracked First Bell in its open crate.
      box(2.0, 0.5, 2.0, wood, 4.6, 0.25, -6.4);
      swing = new THREE.Group();
      swing.position.set(4.6, 3.0, -6.4);
      group.add(swing);
      cyl(0.06, 0.06, 1.4, std('#3a2c1d', { roughness: 0.8 }), 0, 0.7, 0, 8, swing);
      const bellMat = std('#c9a45a', { metalness: 0.7, roughness: 0.45 });
      const bell = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.72, 1.1, 20, 1, true), bellMat);
      bell.material = new THREE.MeshStandardMaterial({ color: '#c9a45a', metalness: 0.7, roughness: 0.45, side: THREE.DoubleSide });
      bell.position.set(0, 2.1, 0);
      bell.castShadow = true;
      swing.add(bell);
      box(0.07, 0.7, 0.03, std('#14100c', { roughness: 0.95 }), 0.22, 2.15, 0.58, swing).rotation.z = 0.25;
      box(0.07, 0.45, 0.03, std('#14100c', { roughness: 0.95 }), -0.16, 2.0, 0.6, swing).rotation.z = -0.2;
    } else if (room === 'root') {
      // Brick arches, black water, sewer boat, barrels, holding cells, hidden stair.
      for (let i = -1; i <= 1; i++) {
        box(0.9, 4.6, 1.0, std('#3a2a21', { roughness: 0.95 }), i * 5.2, 2.3, -6.2);
      }
      box(13, 0.6, 0.9, std('#3a2a21', { roughness: 0.95 }), 0, 4.8, -6.2);
      const water = new THREE.Mesh(
        new THREE.PlaneGeometry(13, 4.6),
        new THREE.MeshStandardMaterial({ color: '#0b1a1c', roughness: 0.15, metalness: 0.5, emissive: '#0a2a2c', emissiveIntensity: 0.5 }),
      );
      water.rotation.x = -Math.PI / 2;
      water.position.set(0, 0.06, -1.4);
      group.add(water);
      // Sewer boat at the station.
      box(2.6, 0.3, 1.1, wood, station.lx, 0.35, station.lz);
      box(2.8, 0.12, 0.2, wood, station.lx, 0.56, station.lz - 0.55);
      box(2.8, 0.12, 0.2, wood, station.lx, 0.56, station.lz + 0.55);
      const pole = box(0.07, 2.4, 0.07, wood, station.lx + 0.9, 1.5, station.lz);
      pole.rotation.z = 0.25;
      for (let i = 0; i < 4; i++) cyl(0.36, 0.4, 0.9, wood, -5.6 + (i % 2) * 0.8, 0.45, 3.0 + Math.floor(i / 2) * 0.85, 12);
      // Two holding cells along the east wall.
      for (let c = 0; c < 2; c++) {
        const cz = 0.2 + c * 3.0;
        box(0.14, 3.0, 2.6, std('#23272b', { metalness: 0.6, roughness: 0.5 }), 6.6, 1.5, cz);
        for (let b = 0; b < 5; b++) box(0.1, 2.7, 0.08, std('#3a4045', { metalness: 0.6, roughness: 0.5 }), 6.5, 1.4, cz - 1.0 + b * 0.5);
        box(2.4, 0.16, 2.8, std('#23272b', { metalness: 0.6, roughness: 0.5 }), 5.4, 2.95, cz);
      }
      // Hidden stair to the Undercroft behind the cells (lights up when the Dial Lock is open).
      const stairMat = new THREE.MeshStandardMaterial({ color: '#d9a441', emissive: '#d9a441', emissiveIntensity: 0.2, roughness: 0.6 });
      for (let s = 0; s < 5; s++) box(1.6, 0.22, 0.5, stairMat, 4.6, 0.15 + s * 0.3, -4.4 - s * 0.45);
    } else {
      // Quiet Ward: six white iron beds, a bottle line, one lamp, a nurse clone.
      for (let i = 0; i < 6; i++) {
        const sx = i % 2 === 0 ? -1 : 1;
        const z = -5.6 + Math.floor(i / 2) * 2.5;
        box(1.6, 0.24, 2.4, std('#c9d2cf', { roughness: 0.6, metalness: 0.25 }), sx * 4.9, 0.5, z);
        box(1.42, 0.16, 2.1, std('#f2eee4', { roughness: 0.9 }), sx * 4.9, 0.68, z);
        box(1.0, 0.12, 0.5, std('#ffffff', { roughness: 0.9 }), sx * 4.9, 0.82, z - 0.75);
        for (const ez of [-1.2, 1.2]) box(0.08, 1.0, 0.08, std('#c9d2cf', { roughness: 0.5, metalness: 0.4 }), sx * 4.9, 0.9, z + ez);
      }
      box(1.9, 0.9, 0.9, std('#dfe6e2', { roughness: 0.7 }), 0, 0.45, station.lz);
      box(1.7, 0.08, 0.75, std('#f7f4ec', { roughness: 0.9 }), 0, 0.94, station.lz);
      for (let i = 0; i < 3; i++) cyl(0.07, 0.08, 0.28, std('#6fbf9a', { roughness: 0.25, transparent: true, opacity: 0.8 }), -0.5 + i * 0.5, 1.11, station.lz, 10);
      // Nurse clone beside the bed.
      cyl(0.26, 0.32, 1.3, std('#e9e6dd', { roughness: 0.9 }), 2.2, 0.65, station.lz - 1.4, 14);
      const nhead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 14, 10), std('#e8d4c4', { roughness: 0.7 }));
      nhead.position.set(2.2, 1.52, station.lz - 1.4);
      solid(nhead, group);
      box(0.5, 0.12, 0.5, std('#ffffff', { roughness: 0.9 }), 2.2, 1.74, station.lz - 1.4);
    }

    const scene: SideRoomScene = {
      group,
      update(timeSec: number, view: SideRoomView): void {
        if (spin) spin.rotation.y = timeSec * (room === 'gallery' ? 1.1 : 0);
        if (swing) swing.rotation.z = room === 'reliquary' && view.solved ? Math.sin(timeSec * 2.2) * 0.16 : 0;
        if (room === 'stormworks') {
          const open = view.jars < 3;
          lamp.intensity = open ? 48 + Math.sin(timeSec * 2.4) * 8 : 38;
        }
        if (room === 'root') {
          const stair = group.children.find((c) => c instanceof THREE.Mesh && (c.material as THREE.MeshStandardMaterial)?.emissive?.getHexString?.() === 'd9a441');
          if (stair) ((stair as THREE.Mesh).material as THREE.MeshStandardMaterial).emissiveIntensity = view.solved ? 1.4 + 0.4 * Math.sin(timeSec * 2) : 0.2;
        }
        if (room === 'gallery') {
          for (let i = 0; i < 5; i++) {
            const meter = group.children.find((c) => c.position.x === -5.5 + i * 0.45 && Math.abs(c.position.y - 2.9) < 0.01);
            if (meter) meter.visible = i < view.applause;
          }
        }
      },
    };
    out[room] = scene;
  }
  return out;
}

// ----- Caper job marker in town (shown while the caper is active) -----

export interface JobMarker {
  group: THREE.Group;
  update(timeSec: number, show: boolean): void;
}

export function buildJobMarker(job: CaperJobDef, caperTag: string): JobMarker {
  const group = new THREE.Group();
  const glowTex = makeGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.4)');
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.95, 0.055, 8, 36),
    new THREE.MeshStandardMaterial({ color: job.color, emissive: job.color, emissiveIntensity: 2.0, roughness: 0.4 }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.06;
  group.add(ring);
  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(0.92, 32),
    new THREE.MeshBasicMaterial({ color: job.color, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = 0.02;
  group.add(disc);
  const beamMat = new THREE.MeshBasicMaterial({
    color: job.color,
    transparent: true,
    opacity: 0.28,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.2, 4.2, 12, 1, true), beamMat);
  beam.position.y = 2.1;
  group.add(beam);
  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: glowTex, color: job.color, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  glow.position.y = 1.2;
  glow.scale.set(2.4, 2.4, 1);
  group.add(glow);
  const labelTex = makeLabelTexture(
    [
      { text: job.action.toUpperCase(), size: 38, color: job.color },
      { text: caperTag, size: 20, color: '#eadfc8', bold: false },
    ],
    640,
    170,
    '#100c09',
    job.color,
  );
  // Two back-to-back signs, so the words read the right way round from any side.
  const signMat = new THREE.MeshBasicMaterial({ map: labelTex, transparent: true });
  for (const side of [1, -1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 0.69), signMat);
    sign.position.set(0, 3.05, side * 0.01);
    sign.rotation.y = side === 1 ? 0 : Math.PI;
    group.add(sign);
  }
  return {
    group,
    update(timeSec: number, show: boolean): void {
      group.visible = show;
      if (!show) return;
      ring.scale.setScalar(1 + 0.05 * Math.sin(timeSec * 2.6));
      glow.material.opacity = 0.4 + 0.12 * Math.sin(timeSec * 2.1);
      beamMat.opacity = 0.24 + 0.07 * Math.sin(timeSec * 1.7);
    },
  };
}
