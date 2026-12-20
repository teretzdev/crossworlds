import * as THREE from 'three';
import { makeRng } from '../data/world';

function toTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  return tex;
}

// One shared facade sheet: grey walls with a window grid.
// The emissive sheet is black with white lit windows. The material emissive color tints them.
export function makeFacadeTextures(seed: number, cols = 4, rows = 6): { map: THREE.CanvasTexture; emissiveMap: THREE.CanvasTexture } {
  const size = 128;
  const cMap = document.createElement('canvas');
  cMap.width = cMap.height = size;
  const gMap = cMap.getContext('2d')!;
  const cEm = document.createElement('canvas');
  cEm.width = cEm.height = size;
  const gEm = cEm.getContext('2d')!;
  const rng = makeRng(seed);

  gMap.fillStyle = '#c8c8c8';
  gMap.fillRect(0, 0, size, size);
  gEm.fillStyle = '#000000';
  gEm.fillRect(0, 0, size, size);

  const cw = size / cols;
  const ch = size / rows;
  for (let r = 0; r < rows; r++) {
    gMap.fillStyle = '#a8a8a8';
    gMap.fillRect(0, r * ch, size, 2);
    for (let c = 0; c < cols; c++) {
      const px = c * cw + cw * 0.2;
      const py = r * ch + ch * 0.24;
      const pw = cw * 0.6;
      const ph = ch * 0.52;
      gMap.fillStyle = rng() > 0.5 ? '#787878' : '#9e9e9e';
      gMap.fillRect(px, py, pw, ph);
      if (rng() < 0.66) {
        const b = 160 + Math.floor(rng() * 95);
        gEm.fillStyle = `rgb(${b},${b},${b})`;
        gEm.fillRect(px, py, pw, ph);
      }
    }
  }
  return { map: toTexture(cMap), emissiveMap: toTexture(cEm) };
}

// Abstract neon sign sheet: bright bars and blocks on black. No real text.
export function makeSignTexture(seed: number, colorA: string, colorB: string): THREE.CanvasTexture {
  const w = 64;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const g = canvas.getContext('2d')!;
  const rng = makeRng(seed);
  g.fillStyle = '#05030c';
  g.fillRect(0, 0, w, h);
  g.strokeStyle = colorA;
  g.lineWidth = 3;
  g.strokeRect(4, 4, w - 8, h - 8);
  let y = 12;
  while (y < h - 16) {
    const bh = 5 + Math.floor(rng() * 8);
    g.fillStyle = rng() > 0.45 ? colorA : colorB;
    const bw = 10 + rng() * (w - 30);
    const bx = 9 + rng() * Math.max(0, w - 18 - bw);
    g.fillRect(bx, y, bw, bh);
    y += bh + 5 + Math.floor(rng() * 5);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

// Soft round sprite for lamps, light pools, and stars.
export function makeGlowTexture(inner: string, outer: string): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(0.35, outer);
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export interface WaterUniforms {
  [key: string]: THREE.IUniform;
  uTime: { value: number };
  uDeep: { value: THREE.Color };
  uShallow: { value: THREE.Color };
  uGlow: { value: THREE.Color };
}

export function makeWaterMaterial(deep: string, shallow: string, glow: string): THREE.ShaderMaterial {
  const uniforms: WaterUniforms = {
    uTime: { value: 0 },
    uDeep: { value: new THREE.Color(deep) },
    uShallow: { value: new THREE.Color(shallow) },
    uGlow: { value: new THREE.Color(glow) },
  };
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorld;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorld = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeep;
      uniform vec3 uShallow;
      uniform vec3 uGlow;
      varying vec3 vWorld;
      void main() {
        vec2 p = vWorld.xz;
        float w = sin(p.x * 0.9 + uTime * 1.1) * 0.5 + sin(p.y * 1.2 - uTime * 0.8) * 0.5;
        float rip = sin(p.x * 2.6 + uTime * 1.8 + w) * sin(p.y * 2.2 - uTime * 1.3);
        float line = smoothstep(0.7, 0.98, sin(p.x * 0.85 + p.y * 1.15 + uTime * 0.9 + w * 1.6));
        float glint = smoothstep(0.82, 1.0, rip);
        vec3 col = mix(uDeep, uShallow, 0.35 + 0.22 * w + 0.12 * rip);
        col += uGlow * (line * 0.14 + glint * 0.12);
        gl_FragColor = vec4(col, 0.94);
      }
    `,
  });
}

export function makeSkyDome(top: string, horizon: string): THREE.Mesh {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(top) },
      uHorizon: { value: new THREE.Color(horizon) },
    },
    vertexShader: /* glsl */ `
      varying vec3 vPos;
      void main() {
        vPos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop;
      uniform vec3 uHorizon;
      varying vec3 vPos;
      void main() {
        float h = normalize(vPos).y;
        float t = smoothstep(-0.04, 0.6, h);
        gl_FragColor = vec4(mix(uHorizon, uTop, t), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(420, 24, 12), material);
  mesh.renderOrder = -10;
  return mesh;
}

// Flat polygon in the XZ plane from world [x, z] points.
export function flatPolygon(points: Array<[number, number]>, material: THREE.Material, y: number): THREE.Mesh {
  const shape = new THREE.Shape(points.map(([x, z]) => new THREE.Vector2(x, -z)));
  const geo = new THREE.ShapeGeometry(shape);
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.y = y;
  return mesh;
}
