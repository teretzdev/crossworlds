import * as THREE from 'three';
import { DISTRICTS, type Zone } from '../data/town';
import { PALETTES } from '../data/palettes';
import {
  BUILDINGS,
  LANDMARK_POS,
  ROAD_RINGS,
  ROAD_STRIPS,
  TREES,
  WATER_BAY,
  WATER_RIVER,
  districtRect,
  makeRng,
} from '../data/world';
import { buildLandmarks } from './landmarks';
import { flatPolygon, makeFacadeTextures, makeSignTexture, makeSkyDome, makeWaterMaterial } from './textures';

export interface ZoneAtmosphere {
  background: number;
  fogColor: number;
  fogDensity: number;
  nightBackground: number;
  nightFogColor: number;
  exposure: number;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
}

export interface ZoneWorld {
  zone: Zone;
  group: THREE.Group;
  atmosphere: ZoneAtmosphere;
  update(timeSec: number, dt: number, dark: boolean): void;
}

interface ZoneConfig {
  ground: string;
  groundRough: number;
  groundMetal: number;
  road: string;
  roadEmissive: string;
  roadEmissiveIntensity: number;
  roadLine: string;
  body: string[];
  roof: string[];
  roofStyle: 'flat' | 'cone';
  windowEmissive: string;
  windowLit: number;
  windowNight: number;
  roughness: number;
  metalness: number;
  skyTop: string;
  skyHorizon: string;
  skyTopNight: string;
  skyHorizonNight: string;
  fogColor: number;
  fogDensity: number;
  background: number;
  nightBackground: number;
  nightFogColor: number;
  hemiSky: string;
  hemiGround: string;
  hemiIntensity: number;
  sun: string;
  sunIntensity: number;
  sunPos: [number, number, number];
  exposure: number;
  bloomStrength: number;
  bloomRadius: number;
  bloomThreshold: number;
  waterDeep: string;
  waterShallow: string;
  waterGlow: string;
  foliage: string;
  park: string;
}

const ZONE_CONFIG: Record<Zone, ZoneConfig> = {
  modern: {
    ground: '#8e9089',
    groundRough: 0.94,
    groundMetal: 0.02,
    road: '#555b62',
    roadEmissive: '#000000',
    roadEmissiveIntensity: 0,
    roadLine: '#efe8d6',
    body: ['#b8ab97', '#a9b6bf', '#c7b9a4', '#9c7a66', '#8fa3ad', '#d0c6b4', '#a88f7a', '#9b968c'],
    roof: ['#5a5f66', '#4c5158', '#6b5f55'],
    roofStyle: 'flat',
    windowEmissive: '#ffd9a0',
    windowLit: 0.12,
    windowNight: 2.1,
    roughness: 0.82,
    metalness: 0.06,
    skyTop: '#5d92c4',
    skyHorizon: '#e2ecef',
    skyTopNight: '#0b1424',
    skyHorizonNight: '#26365a',
    fogColor: 0xc6d5dd,
    fogDensity: 0.0032,
    background: 0xb9d2df,
    nightBackground: 0x0b1220,
    nightFogColor: 0x121c30,
    hemiSky: '#e8f4ff',
    hemiGround: '#7a7164',
    hemiIntensity: 1.0,
    sun: '#fff1dc',
    sunIntensity: 2.9,
    sunPos: [45, 72, 32],
    exposure: 1.05,
    bloomStrength: 0.16,
    bloomRadius: 0.5,
    bloomThreshold: 0.86,
    waterDeep: '#235f80',
    waterShallow: '#6fb2c8',
    waterGlow: '#cdeef8',
    foliage: '#5fa35a',
    park: '#7fa66a',
  },
  scifi: {
    ground: '#0b1424',
    groundRough: 0.4,
    groundMetal: 0.45,
    road: '#0f2a45',
    roadEmissive: '#1f8fd0',
    roadEmissiveIntensity: 0.26,
    roadLine: '#6fe6ff',
    body: ['#1b2f55', '#1f3a66', '#252a5c', '#163a5c', '#2b2456', '#16324a', '#1d2b4f'],
    roof: ['#0e1c36', '#132648'],
    roofStyle: 'flat',
    windowEmissive: '#8fe9ff',
    windowLit: 1.3,
    windowNight: 1.3,
    roughness: 0.42,
    metalness: 0.42,
    skyTop: '#02060f',
    skyHorizon: '#0b2350',
    skyTopNight: '#02060f',
    skyHorizonNight: '#0b2350',
    fogColor: 0x050b1c,
    fogDensity: 0.006,
    background: 0x040a18,
    nightBackground: 0x040a18,
    nightFogColor: 0x050b1c,
    hemiSky: '#2b4f95',
    hemiGround: '#05070f',
    hemiIntensity: 0.8,
    sun: '#7fb6ff',
    sunIntensity: 1.0,
    sunPos: [-35, 65, -25],
    exposure: 1.05,
    bloomStrength: 0.55,
    bloomRadius: 0.5,
    bloomThreshold: 0.62,
    waterDeep: '#06182e',
    waterShallow: '#0f4a7a',
    waterGlow: '#2fd0ff',
    foliage: '#1fae86',
    park: '#103a3a',
  },
  fantasy: {
    ground: '#4a4f2e',
    groundRough: 0.95,
    groundMetal: 0.02,
    road: '#8a6d3c',
    roadEmissive: '#000000',
    roadEmissiveIntensity: 0,
    roadLine: '#d8b56a',
    body: ['#a8956f', '#b59c73', '#91815f', '#c0a57a', '#9b8462', '#ad9877', '#bda47c'],
    roof: ['#8a4a32', '#9b5a3a', '#6f5a3a', '#7a3f2e', '#a8613e'],
    roofStyle: 'cone',
    windowEmissive: '#ffcf80',
    windowLit: 0.22,
    windowNight: 2.0,
    roughness: 0.86,
    metalness: 0.03,
    skyTop: '#33492e',
    skyHorizon: '#e6c078',
    skyTopNight: '#0a1020',
    skyHorizonNight: '#3d3550',
    fogColor: 0x33422a,
    fogDensity: 0.0045,
    background: 0x33442a,
    nightBackground: 0x0d1118,
    nightFogColor: 0x121820,
    hemiSky: '#ffe8b8',
    hemiGround: '#3f4c28',
    hemiIntensity: 1.25,
    sun: '#ffd590',
    sunIntensity: 3.0,
    sunPos: [-45, 52, 48],
    exposure: 1.15,
    bloomStrength: 0.25,
    bloomRadius: 0.5,
    bloomThreshold: 0.8,
    waterDeep: '#123031',
    waterShallow: '#2f7a68',
    waterGlow: '#c4ffd8',
    foliage: '#4f9a4a',
    park: '#4c6a32',
  },
};

const NEON = ['#ff4fd8', '#3fe6ff', '#a56bff', '#ffb347', '#36e6c8', '#ff6b9d'];

const LAMP_POSTS: Array<[number, number]> = [
  [-3.1, -7.5], [0.3, -7.5], [-3.1, -16], [0.3, -16], [-3.1, -25], [0.3, -25],
  [-3.1, -33], [0.3, -33], [-3.1, 17], [0.3, 17], [-3.1, 23], [0.3, 23],
  [-3.1, 29], [0.3, 29], [8.3, 26.5], [-0.2, 26.5], [40, 25.5], [40, 31.2],
];

export function buildZone(zone: Zone, shadowSize = 2048): ZoneWorld {
  const cfg = ZONE_CONFIG[zone];
  const pal = PALETTES[zone];
  const group = new THREE.Group();
  const rng = makeRng(4242 + zone.length * 131 + (zone === 'modern' ? 1 : zone === 'scifi' ? 7 : 13));

  const sky = makeSkyDome(cfg.skyTop, cfg.skyHorizon);
  const skyMat = sky.material as THREE.ShaderMaterial;
  group.add(sky);

  // ----- Lights -----
  const hemi = new THREE.HemisphereLight(cfg.hemiSky, cfg.hemiGround, cfg.hemiIntensity);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(cfg.sun, cfg.sunIntensity);
  sun.position.set(...cfg.sunPos);
  sun.castShadow = true;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  const shadowCam = sun.shadow.camera;
  shadowCam.left = -98;
  shadowCam.right = 98;
  shadowCam.top = 98;
  shadowCam.bottom = -98;
  shadowCam.near = 1;
  shadowCam.far = 260;
  shadowCam.updateProjectionMatrix();
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  group.add(sun);
  group.add(sun.target);

  // ----- Ground, district pads, water -----
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(420, 340),
    new THREE.MeshStandardMaterial({ color: cfg.ground, roughness: cfg.groundRough, metalness: cfg.groundMetal }),
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.02;
  ground.receiveShadow = true;
  group.add(ground);

  DISTRICTS.forEach((d, i) => {
    const r = districtRect(d.id);
    const padColor = new THREE.Color(pal.districtFills[i] ?? cfg.ground).lerp(new THREE.Color(cfg.ground), 0.35);
    const pad = new THREE.Mesh(
      new THREE.BoxGeometry(r.x2 - r.x1, 0.06, r.z2 - r.z1),
      new THREE.MeshStandardMaterial({ color: padColor, roughness: 0.95, metalness: 0.02 }),
    );
    pad.position.set((r.x1 + r.x2) / 2, 0.0, (r.z1 + r.z2) / 2);
    pad.receiveShadow = true;
    group.add(pad);
  });

  const waterMat = makeWaterMaterial(cfg.waterDeep, cfg.waterShallow, cfg.waterGlow);
  group.add(flatPolygon(WATER_BAY, waterMat, 0.08));
  group.add(flatPolygon(WATER_RIVER, waterMat, 0.08));

  // Park lawn around the Glasshouse
  {
    const lawn = new THREE.Mesh(
      new THREE.CircleGeometry(5.6, 40),
      new THREE.MeshStandardMaterial({ color: cfg.park, roughness: 0.95 }),
    );
    lawn.rotation.x = -Math.PI / 2;
    lawn.position.set(LANDMARK_POS.glasshouse.x, 0.045, LANDMARK_POS.glasshouse.z);
    lawn.receiveShadow = true;
    group.add(lawn);
  }

  // ----- Roads -----
  const roadMat = new THREE.MeshStandardMaterial({
    color: cfg.road,
    roughness: cfg.roadEmissiveIntensity > 0 ? 0.35 : 0.88,
    metalness: cfg.roadEmissiveIntensity > 0 ? 0.4 : 0.04,
    emissive: cfg.roadEmissive,
    emissiveIntensity: cfg.roadEmissiveIntensity,
  });
  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  const strips = new THREE.InstancedMesh(unitBox, roadMat, ROAD_STRIPS.length);
  const lineMat =
    zone === 'scifi'
      ? new THREE.MeshStandardMaterial({ color: cfg.roadLine, emissive: cfg.roadLine, emissiveIntensity: 1.5, roughness: 0.4 })
      : new THREE.MeshStandardMaterial({ color: cfg.roadLine, roughness: 0.7 });
  const lines = new THREE.InstancedMesh(unitBox, lineMat, ROAD_STRIPS.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const v3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();
  ROAD_STRIPS.forEach((s, i) => {
    const dx = s.x2 - s.x1;
    const dz = s.z2 - s.z1;
    const len = Math.hypot(dx, dz) + s.w;
    const yaw = Math.atan2(dx, dz);
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    m4.compose(v3.set((s.x1 + s.x2) / 2, 0.045, (s.z1 + s.z2) / 2), q, s3.set(s.w, 0.05, len));
    strips.setMatrixAt(i, m4);
    m4.compose(v3.set((s.x1 + s.x2) / 2, 0.075, (s.z1 + s.z2) / 2), q, s3.set(0.14, 0.03, len - 0.6));
    lines.setMatrixAt(i, m4);
  });
  strips.receiveShadow = true;
  if (zone !== 'fantasy') group.add(strips, lines);

  for (const r of ROAD_RINGS) {
    const inner = 1 - r.w / r.rx;
    const ringGeo = new THREE.RingGeometry(inner, 1, 96);
    ringGeo.rotateX(-Math.PI / 2);
    const ring = new THREE.Mesh(ringGeo, roadMat);
    ring.position.set(r.cx, 0.055, r.cz);
    ring.scale.set(r.rx, 1, r.rz);
    ring.receiveShadow = true;
    group.add(ring);
    if (zone !== 'fantasy') {
      const lineGeo = new THREE.RingGeometry(1 - 0.05 / r.rx, 1 + 0.05 / r.rx, 96);
      lineGeo.rotateX(-Math.PI / 2);
      const line = new THREE.Mesh(lineGeo, lineMat);
      line.position.set(r.cx, 0.085, r.cz);
      line.scale.set(r.rx, 1, r.rz);
      group.add(line);
    }
  }

  // ----- Buildings (same footprints in all zones) -----
  const lowTex = makeFacadeTextures(11, 4, 5);
  const tallTex = makeFacadeTextures(29, 5, 12);
  const makeBodyMat = (tex: { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture }): THREE.MeshStandardMaterial =>
    new THREE.MeshStandardMaterial({
      map: tex.map,
      emissiveMap: tex.emissiveMap,
      emissive: new THREE.Color(cfg.windowEmissive),
      emissiveIntensity: cfg.windowLit,
      roughness: cfg.roughness,
      metalness: cfg.metalness,
    });
  const bodyMats = [makeBodyMat(lowTex), makeBodyMat(tallTex)];
  const lowBuildings = BUILDINGS.filter((b) => b.h < 7);
  const tallBuildings = BUILDINGS.filter((b) => b.h >= 7);
  const bodies: THREE.InstancedMesh[] = [];
  const color = new THREE.Color();

  const addBodies = (list: typeof BUILDINGS, mat: THREE.MeshStandardMaterial): void => {
    if (list.length === 0) return;
    const mesh = new THREE.InstancedMesh(unitBox, mat, list.length);
    list.forEach((b, i) => {
      m4.compose(v3.set(b.x, 0.05 + b.h / 2, b.z), q.identity(), s3.set(b.w, b.h, b.d));
      mesh.setMatrixAt(i, m4);
      color.set(cfg.body[Math.floor(rng() * cfg.body.length)]);
      mesh.setColorAt(i, color);
    });
    mesh.instanceColor!.needsUpdate = true;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    bodies.push(mesh);
  };
  addBodies(lowBuildings, bodyMats[0]);
  addBodies(tallBuildings, bodyMats[1]);

  // ----- Roofs -----
  const roofMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.85, metalness: 0.12 });
  if (cfg.roofStyle === 'cone') {
    const coneGeo = new THREE.ConeGeometry(1, 1, 4);
    coneGeo.rotateY(Math.PI / 4);
    const roofs = new THREE.InstancedMesh(coneGeo, roofMat, BUILDINGS.length);
    BUILDINGS.forEach((b, i) => {
      const rh = Math.min(b.w, b.d) * 0.55 + 0.6;
      m4.compose(v3.set(b.x, 0.05 + b.h + rh / 2, b.z), q.identity(), s3.set(b.w * 0.8, rh, b.d * 0.8));
      roofs.setMatrixAt(i, m4);
      color.set(cfg.roof[Math.floor(rng() * cfg.roof.length)]);
      roofs.setColorAt(i, color);
    });
    roofs.instanceColor!.needsUpdate = true;
    roofs.castShadow = true;
    roofs.receiveShadow = true;
    group.add(roofs);
  } else {
    const roofs = new THREE.InstancedMesh(unitBox, roofMat, BUILDINGS.length);
    BUILDINGS.forEach((b, i) => {
      m4.compose(v3.set(b.x, 0.05 + b.h + 0.09, b.z), q.identity(), s3.set(b.w + 0.18, 0.18, b.d + 0.18));
      roofs.setMatrixAt(i, m4);
      color.set(cfg.roof[Math.floor(rng() * cfg.roof.length)]);
      roofs.setColorAt(i, color);
    });
    roofs.instanceColor!.needsUpdate = true;
    roofs.castShadow = true;
    roofs.receiveShadow = true;
    group.add(roofs);

    const extras = BUILDINGS.filter((b) => b.kind !== 'shed' && b.h >= 4);
    if (extras.length > 0) {
      const units = new THREE.InstancedMesh(unitBox, roofMat, extras.length);
      extras.forEach((b, i) => {
        const uw = Math.min(1.25, b.w * 0.32);
        const ud = Math.min(1.25, b.d * 0.32);
        m4.compose(
          v3.set(b.x + b.w * 0.14, 0.05 + b.h + 0.18 + 0.3, b.z - b.d * 0.1),
          q.identity(),
          s3.set(uw, 0.6, ud),
        );
        units.setMatrixAt(i, m4);
        color.set(cfg.roof[Math.floor(rng() * cfg.roof.length)]);
        units.setColorAt(i, color);
      });
      units.instanceColor!.needsUpdate = true;
      units.castShadow = true;
      group.add(units);
    }
  }

  // ----- Trees (same spots in all zones) -----
  {
    const trunkGeo = new THREE.CylinderGeometry(0.12, 0.18, 1.4, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: zone === 'scifi' ? '#1c3340' : '#5c4630', roughness: 0.9 });
    const trunk = new THREE.InstancedMesh(trunkGeo, trunkMat, TREES.length);
    const crownGeo =
      zone === 'fantasy' ? new THREE.ConeGeometry(0.95, 2.3, 8) : new THREE.IcosahedronGeometry(0.98, 1);
    const crownMat = new THREE.MeshStandardMaterial({
      color: cfg.foliage,
      roughness: 0.9,
      emissive: cfg.foliage,
      emissiveIntensity: zone === 'scifi' ? 0.35 : 0.02,
    });
    const crown = new THREE.InstancedMesh(crownGeo, crownMat, TREES.length);
    TREES.forEach((t, i) => {
      m4.compose(v3.set(t.x, 0.045 + 0.7 * t.s, t.z), q.identity(), s3.set(t.s, t.s, t.s));
      trunk.setMatrixAt(i, m4);
      const cy = zone === 'fantasy' ? 0.045 + 1.4 * t.s + 1.15 * t.s : 0.045 + 1.55 * t.s;
      m4.compose(v3.set(t.x, cy, t.z), q.identity(), s3.set(t.s, t.s, t.s));
      crown.setMatrixAt(i, m4);
    });
    trunk.castShadow = true;
    crown.castShadow = true;
    group.add(trunk, crown);
  }

  // ----- Street lamps / lantern posts -----
  {
    const postMat = new THREE.MeshStandardMaterial({
      color: zone === 'modern' ? '#3a4048' : zone === 'scifi' ? '#16233c' : '#4a3a26',
      roughness: 0.6,
      metalness: zone === 'modern' ? 0.5 : 0.2,
    });
    const posts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.055, 0.085, 2.8, 8), postMat, LAMP_POSTS.length);
    const bulbColor =
      zone === 'modern' ? new THREE.Color(1.5, 1.2, 0.75) : zone === 'scifi' ? new THREE.Color(0.35, 1.2, 1.5) : new THREE.Color(1.7, 1.1, 0.5);
    const bulbs = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.17, 12, 10),
      new THREE.MeshBasicMaterial({ color: 0xffffff }),
      LAMP_POSTS.length,
    );
    LAMP_POSTS.forEach(([x, z], i) => {
      m4.compose(v3.set(x, 0.045 + 1.4, z), q.identity(), s3.set(1, 1, 1));
      posts.setMatrixAt(i, m4);
      m4.compose(v3.set(x, 0.045 + 2.92, z), q.identity(), s3.set(1, 1, 1));
      bulbs.setMatrixAt(i, m4);
      bulbs.setColorAt(i, bulbColor);
    });
    bulbs.instanceColor!.needsUpdate = true;
    posts.castShadow = true;
    group.add(posts, bulbs);
  }

  // ----- Zone extras -----
  let rainUpdate: ((dt: number) => void) | null = null;
  const torches: THREE.PointLight[] = [];

  if (zone === 'scifi') {
    // Rooftop neon strips and antennas
    const neonMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const stripsMesh = new THREE.InstancedMesh(unitBox, neonMat, BUILDINGS.length);
    const antennas = BUILDINGS.filter((b) => b.h >= 8);
    const antennaMesh = new THREE.InstancedMesh(unitBox, neonMat, Math.max(1, antennas.length));
    BUILDINGS.forEach((b, i) => {
      m4.compose(v3.set(b.x, 0.05 + b.h + 0.23, b.z + b.d / 2 - 0.12), q.identity(), s3.set(b.w * 0.82, 0.06, 0.08));
      stripsMesh.setMatrixAt(i, m4);
      color.set(NEON[Math.floor(rng() * NEON.length)]).multiplyScalar(1.7);
      stripsMesh.setColorAt(i, color);
    });
    stripsMesh.instanceColor!.needsUpdate = true;
    group.add(stripsMesh);
    antennas.forEach((b, i) => {
      const ah = 1.6 + rng() * 2.2;
      m4.compose(v3.set(b.x - b.w * 0.22, 0.05 + b.h + 0.2 + ah / 2, b.z + b.d * 0.18), q.identity(), s3.set(0.06, ah, 0.06));
      antennaMesh.setMatrixAt(i, m4);
      color.set(NEON[Math.floor(rng() * NEON.length)]).multiplyScalar(1.7);
      antennaMesh.setColorAt(i, color);
    });
    if (antennas.length > 0) {
      antennaMesh.count = antennas.length;
      antennaMesh.instanceColor!.needsUpdate = true;
      group.add(antennaMesh);
    }

    // Neon signs on facades
    const signCandidates = BUILDINGS.filter((b) => b.h >= 4.2);
    signCandidates.forEach((b, i) => {
      if (i % 5 !== 2) return;
      const ca = NEON[Math.floor(rng() * NEON.length)];
      const cb = NEON[Math.floor(rng() * NEON.length)];
      const tex = makeSignTexture(500 + i * 17, ca, cb);
      const sign = new THREE.Mesh(
        new THREE.PlaneGeometry(1.9, 3.2),
        new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.35, 1.35, 1.35), side: THREE.DoubleSide }),
      );
      const face = i % 3;
      if (face === 0) {
        sign.position.set(b.x + (i % 2 ? 0.7 : -0.7), Math.min(2.4, b.h * 0.62), b.z + b.d / 2 + 0.07);
      } else if (face === 1) {
        sign.position.set(b.x + b.w / 2 + 0.07, Math.min(2.6, b.h * 0.62), b.z + (i % 2 ? 0.6 : -0.6));
        sign.rotation.y = Math.PI / 2;
      } else {
        sign.position.set(b.x + (i % 2 ? 0.7 : -0.7), Math.min(2.4, b.h * 0.62), b.z - b.d / 2 - 0.07);
        sign.rotation.y = Math.PI;
      }
      group.add(sign);
    });

    // Rain
    const drops = 1400;
    const positions = new Float32Array(drops * 6);
    const meta: Array<{ x: number; y: number; z: number; len: number; speed: number }> = [];
    for (let i = 0; i < drops; i++) {
      meta.push({
        x: -88 + rng() * 176,
        y: rng() * 34,
        z: -56 + rng() * 112,
        len: 0.55 + rng() * 0.65,
        speed: 24 + rng() * 16,
      });
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const rain = new THREE.LineSegments(
      rainGeo,
      new THREE.LineBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.4, depthWrite: false }),
    );
    rain.frustumCulled = false;
    group.add(rain);
    rainUpdate = (dt: number) => {
      for (let i = 0; i < drops; i++) {
        const d = meta[i];
        d.y -= d.speed * dt;
        d.x -= d.speed * 0.16 * dt;
        if (d.y < 0) {
          d.y += 34;
          d.x = -88 + Math.random() * 176;
          d.z = -56 + Math.random() * 112;
        }
        const o = i * 6;
        positions[o] = d.x;
        positions[o + 1] = d.y;
        positions[o + 2] = d.z;
        positions[o + 3] = d.x - 0.12;
        positions[o + 4] = d.y - d.len;
        positions[o + 5] = d.z;
      }
      rainGeo.attributes.position.needsUpdate = true;
    };

    // Cold glow at the Glasshouse and the Tower plaza
    const green = new THREE.PointLight('#37f0c0', 35, 18, 2);
    green.position.set(LANDMARK_POS.glasshouse.x, 2.2, LANDMARK_POS.glasshouse.z);
    group.add(green);
  }

  if (zone === 'fantasy') {
    const spots: Array<[number, number, number]> = [
      [LANDMARK_POS.market.x, 2.6, LANDMARK_POS.market.z + 1.6],
      [LANDMARK_POS.shop.x, 2.6, LANDMARK_POS.shop.z - 2.2],
      [LANDMARK_POS.bridge.x, 2.4, LANDMARK_POS.bridge.z],
      [LANDMARK_POS.glasshouse.x, 2.0, LANDMARK_POS.glasshouse.z - 4.2],
      [LANDMARK_POS.docks.x, 2.4, LANDMARK_POS.docks.z],
      [LANDMARK_POS.harbor.x, 6.5, LANDMARK_POS.harbor.z],
      [LANDMARK_POS.vault.x, 2.4, LANDMARK_POS.vault.z + 3.4],
      [LANDMARK_POS.tower.x, 2.2, LANDMARK_POS.tower.z + 5.6],
    ];
    for (const [x, y, z] of spots) {
      const l = new THREE.PointLight('#ffb45c', 48, 20, 2);
      l.position.set(x, y, z);
      group.add(l);
      torches.push(l);
    }
  }

  const landmarks = buildLandmarks(zone);
  group.add(landmarks.group);

  const atmosphere: ZoneAtmosphere = {
    background: cfg.background,
    fogColor: cfg.fogColor,
    fogDensity: cfg.fogDensity,
    nightBackground: cfg.nightBackground,
    nightFogColor: cfg.nightFogColor,
    exposure: cfg.exposure,
    bloomStrength: cfg.bloomStrength,
    bloomRadius: cfg.bloomRadius,
    bloomThreshold: cfg.bloomThreshold,
  };

  return {
    zone,
    group,
    atmosphere,
    update(timeSec: number, dt: number, dark: boolean): void {
      waterMat.uniforms.uTime.value = timeSec;
      landmarks.update(timeSec);
      const lit = zone === 'scifi' ? cfg.windowLit : dark ? cfg.windowNight : cfg.windowLit;
      for (const m of bodyMats) m.emissiveIntensity = lit;
      const nightSky = dark && zone !== 'scifi';
      (skyMat.uniforms.uTop.value as THREE.Color).set(nightSky ? cfg.skyTopNight : cfg.skyTop);
      (skyMat.uniforms.uHorizon.value as THREE.Color).set(nightSky ? cfg.skyHorizonNight : cfg.skyHorizon);
      if (zone === 'modern') {
        sun.intensity = dark ? 0.25 : cfg.sunIntensity;
        sun.color.set(dark ? '#8fa6d8' : cfg.sun);
        hemi.intensity = dark ? 0.34 : cfg.hemiIntensity;
        hemi.color.set(dark ? '#3c4c7c' : cfg.hemiSky);
      } else if (zone === 'fantasy') {
        sun.intensity = dark ? 0.4 : cfg.sunIntensity;
        sun.color.set(dark ? '#9fb8ff' : cfg.sun);
        hemi.intensity = dark ? 0.38 : cfg.hemiIntensity;
        hemi.color.set(dark ? '#41527a' : cfg.hemiSky);
        for (const l of torches) l.intensity = dark ? 95 : 50;
      }
      if (rainUpdate) rainUpdate(dt);
    },
  };
}
