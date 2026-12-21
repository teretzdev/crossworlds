import * as THREE from 'three';
import type { Zone } from '../data/town';
import { canStand, groundHeight } from '../data/world';

export interface MoveInput {
  forward: number;
  strafe: number;
}

const ZONE_STYLE: Record<Zone, { jacket: string; accent: string; glow: number }> = {
  modern: { jacket: '#2f4f6b', accent: '#4fb3e8', glow: 0.4 },
  scifi: { jacket: '#18233f', accent: '#3fe6ff', glow: 2.4 },
  fantasy: { jacket: '#3c5a34', accent: '#f0c96a', glow: 1.2 },
};

export class PlayerRig {
  readonly group = new THREE.Group();
  x: number;
  z: number;
  y = 0;
  facing = Math.PI;
  camYaw = 0;
  camPitch = 0.5;
  camDist = 12.5;

  private readonly jacketMat: THREE.MeshStandardMaterial;
  private readonly accentMat: THREE.MeshStandardMaterial;
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();
  private readonly armL = new THREE.Group();
  private readonly armR = new THREE.Group();
  private walkPhase = 0;
  private downed = false;
  private readonly camPos = new THREE.Vector3();
  private readonly camLook = new THREE.Vector3();
  private readonly desired = new THREE.Vector3();
  private readonly lookTarget = new THREE.Vector3();
  private camInit = false;

  constructor(scene: THREE.Scene, x: number, z: number) {
    this.x = x;
    this.z = z;
    this.jacketMat = new THREE.MeshStandardMaterial({ color: ZONE_STYLE.modern.jacket, roughness: 0.75, metalness: 0.1 });
    this.accentMat = new THREE.MeshStandardMaterial({
      color: ZONE_STYLE.modern.accent,
      emissive: ZONE_STYLE.modern.accent,
      emissiveIntensity: ZONE_STYLE.modern.glow,
      roughness: 0.4,
    });
    const pants = new THREE.MeshStandardMaterial({ color: '#1c2330', roughness: 0.85 });
    const boots = new THREE.MeshStandardMaterial({ color: '#11151c', roughness: 0.6, metalness: 0.15 });
    const skin = new THREE.MeshStandardMaterial({ color: '#e3bc96', roughness: 0.7 });
    const pack = new THREE.MeshStandardMaterial({ color: '#30363f', roughness: 0.7, metalness: 0.2 });

    const add = (mesh: THREE.Mesh, parent: THREE.Object3D = this.group): THREE.Mesh => {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };

    // Legs (pivot at the hip)
    this.legL.position.set(-0.16, 0.72, 0);
    this.legR.position.set(0.16, 0.72, 0);
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.72, 10), pants), this.legL).position.y = -0.36;
    add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.72, 10), pants), this.legR).position.y = -0.36;
    add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.32), boots), this.legL).position.set(0, -0.68, 0.06);
    add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.12, 0.32), boots), this.legR).position.set(0, -0.68, 0.06);
    this.group.add(this.legL, this.legR);

    // Torso and head
    const torso = add(new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 0.5, 6, 14), this.jacketMat));
    torso.position.y = 1.2;
    torso.scale.set(1, 1, 0.82);
    const head = add(new THREE.Mesh(new THREE.SphereGeometry(0.23, 18, 14), skin));
    head.position.y = 1.82;
    const hair = add(new THREE.Mesh(new THREE.SphereGeometry(0.235, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), new THREE.MeshStandardMaterial({ color: '#2a2018', roughness: 0.9 })));
    hair.position.y = 1.84;
    hair.rotation.x = -0.25;
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.27, 0.07, 0.07), this.accentMat);
    visor.position.set(0, 1.85, 0.2);
    this.group.add(visor);
    for (const sx of [-0.37, 0.37]) {
      const pad = add(new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), this.jacketMat));
      pad.position.set(sx, 1.53, 0);
      pad.scale.set(1.05, 0.78, 1.0);
    }

    // Arms (pivot at the shoulder)
    this.armL.position.set(-0.4, 1.5, 0);
    this.armR.position.set(0.4, 1.5, 0);
    add(new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.46, 4, 10), this.jacketMat), this.armL).position.y = -0.3;
    add(new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.46, 4, 10), this.jacketMat), this.armR).position.y = -0.3;
    this.group.add(this.armL, this.armR);

    // Backpack with glowing strip
    const bag = add(new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.52, 0.22), pack));
    bag.position.set(0, 1.22, -0.33);
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.07, 0.03), this.accentMat);
    strip.position.set(0, 1.3, -0.45);
    this.group.add(strip);
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.035, 8, 24), this.accentMat);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 1.6;
    this.group.add(collar);

    // Ring under the feet so the player reads on dark ground
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.035, 8, 36), this.accentMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.04;
    this.group.add(ring);

    this.y = groundHeight(x, z);
    this.group.position.set(x, this.y, z);
    scene.add(this.group);
  }

  setZone(zone: Zone): void {
    const s = ZONE_STYLE[zone];
    this.jacketMat.color.set(s.jacket);
    this.accentMat.color.set(s.accent);
    this.accentMat.emissive.set(s.accent);
    this.accentMat.emissiveIntensity = s.glow;
  }

  placeAt(x: number, z: number): void {
    this.x = x;
    this.z = z;
    this.y = groundHeight(x, z);
    this.group.position.set(x, this.y, z);
    this.camInit = false;
  }

  setDowned(value: boolean): void {
    this.downed = value;
  }

  update(dt: number, input: MoveInput, speed = 7): boolean {
    const len = Math.hypot(input.forward, input.strafe);
    let moving = false;
    if (len > 0.01) {
      const f = input.forward / len;
      const s = input.strafe / len;
      const dirX = -Math.sin(this.camYaw) * f + Math.cos(this.camYaw) * s;
      const dirZ = -Math.cos(this.camYaw) * f - Math.sin(this.camYaw) * s;
      const nx = this.x + dirX * speed * dt;
      const nz = this.z + dirZ * speed * dt;
      if (canStand(nx, this.z)) this.x = nx;
      if (canStand(this.x, nz)) this.z = nz;
      const target = Math.atan2(dirX, dirZ);
      let diff = target - this.facing;
      diff = Math.atan2(Math.sin(diff), Math.cos(diff));
      this.facing += diff * Math.min(1, dt * 12);
      moving = true;
      this.walkPhase += dt * 10.5;
    } else {
      this.walkPhase *= Math.max(0, 1 - dt * 9);
    }

    this.y = groundHeight(this.x, this.z);
    const bob = moving ? Math.abs(Math.sin(this.walkPhase)) * 0.04 : 0;
    this.group.position.set(this.x, this.y + (this.downed ? 0.3 : bob), this.z);
    this.group.rotation.y = this.facing;
    this.group.rotation.z = this.downed ? Math.PI / 2 : 0;

    const swing = Math.sin(this.walkPhase) * 0.6 * (moving ? 1 : 0);
    this.legL.rotation.x = swing;
    this.legR.rotation.x = -swing;
    this.armL.rotation.x = -swing * 0.75;
    this.armR.rotation.x = swing * 0.75;
    return moving;
  }

  updateCamera(camera: THREE.PerspectiveCamera, dt: number): void {
    const ty = this.y + 1.35;
    const cp = Math.cos(this.camPitch);
    this.desired.set(
      this.x + Math.sin(this.camYaw) * cp * this.camDist,
      ty + Math.sin(this.camPitch) * this.camDist,
      this.z + Math.cos(this.camYaw) * cp * this.camDist,
    );
    this.lookTarget.set(this.x, ty, this.z);
    if (!this.camInit) {
      this.camPos.copy(this.desired);
      this.camLook.copy(this.lookTarget);
      this.camInit = true;
    }
    const kPos = 1 - Math.exp(-dt * 8);
    const kLook = 1 - Math.exp(-dt * 12);
    this.camPos.lerp(this.desired, kPos);
    this.camLook.lerp(this.lookTarget, kLook);
    if (this.camPos.y < 1.1) this.camPos.y = 1.1;
    camera.position.copy(this.camPos);
    camera.lookAt(this.camLook);
  }
}
