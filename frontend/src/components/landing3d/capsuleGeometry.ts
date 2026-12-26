import * as THREE from 'three';
import { mulberry32 } from './dnaGeometry';

export interface CapsuleParticleBuffers {
  assembled: Float32Array;
  scattered: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  seeds: Float32Array;
}

/**
 * Generates deterministic surface + core particles that smoothly assemble into
 * a sleek 3D medical capsule silhouette and disperse organically on scroll.
 */
export function buildCapsuleParticles(count = 420): CapsuleParticleBuffers {
  const rand = mulberry32(773192);
  const assembled = new Float32Array(count * 3);
  const scattered = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);

  const radius = 0.86;
  const halfLen = 1.15;

  const palette = [
    new THREE.Color('#2F4A3A'), // Forest Green cap
    new THREE.Color('#6E7C61'), // Olive Sage mid
    new THREE.Color('#D8C8B4'), // Warm Beige champagne body
    new THREE.Color('#EDE5D8'), // Linen Cream pearl highlight
    new THREE.Color('#9B8D7A'), // Mushroom Taupe rim
  ];

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const u = rand();
    let x = 0;
    let y = 0;
    let z = 0;

    if (u < 0.56) {
      // Cylindrical mid-body surface
      const theta = rand() * Math.PI * 2;
      const rJitter = radius + (rand() - 0.5) * 0.08;
      y = (rand() - 0.5) * halfLen * 2;
      x = Math.cos(theta) * rJitter;
      z = Math.sin(theta) * rJitter;
    } else if (u < 0.78) {
      // Upper hemisphere cap
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(rand());
      x = Math.sin(phi) * Math.cos(theta) * radius;
      y = halfLen + Math.cos(phi) * radius;
      z = Math.sin(phi) * Math.sin(theta) * radius;
    } else {
      // Lower hemisphere cap
      const theta = rand() * Math.PI * 2;
      const phi = Math.acos(rand());
      x = Math.sin(phi) * Math.cos(theta) * radius;
      y = -halfLen - Math.cos(phi) * radius;
      z = Math.sin(phi) * Math.sin(theta) * radius;
    }

    assembled[i3] = x;
    assembled[i3 + 1] = y;
    assembled[i3 + 2] = z;

    // Smooth radial outward dispersion vector for disassembly
    const outR = 2.6 + rand() * 3.8;
    const outTheta = rand() * Math.PI * 2;
    const outPhi = Math.acos(2 * rand() - 1);
    scattered[i3] = Math.sin(outPhi) * Math.cos(outTheta) * outR;
    scattered[i3 + 1] = Math.cos(outPhi) * outR * 0.82;
    scattered[i3 + 2] = Math.sin(outPhi) * Math.sin(outTheta) * outR * 0.75;

    // Top half leans Olive/Forest, lower half leans Warm Beige/Champagne Linen
    const cIdx = y >= 0.08 ? (rand() < 0.55 ? 0 : 1) : rand() < 0.45 ? 2 : rand() < 0.8 ? 3 : 4;
    const col = palette[cIdx];
    colors[i3] = col.r;
    colors[i3 + 1] = col.g;
    colors[i3 + 2] = col.b;

    sizes[i3 / 3] = 2.0 + rand() * 3.2;
    seeds[i3 / 3] = rand();
  }

  return { assembled, scattered, colors, sizes, seeds };
}

/**
 * Reusable shader for capsule particle assembly / disassembly.
 */
export const CAPSULE_PARTICLE_VERT = /* glsl */ `
  attribute vec3 aScattered;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aSeed;

  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uAssemble; // 0 = dispersed, 1 = assembled on capsule surface
  uniform float uOpacity;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float stagger = clamp((uAssemble * 1.42) - aSeed * 0.42, 0.0, 1.0);
    float ease = stagger * stagger * (3.0 - 2.0 * stagger);

    vec3 swirl = vec3(
      sin(aSeed * 19.0 + uTime * 0.7) * (1.0 - ease) * 0.9,
      cos(aSeed * 15.0 + uTime * 0.55) * (1.0 - ease) * 0.7,
      sin(aSeed * 23.0 + uTime * 0.65) * (1.0 - ease) * 0.8
    );

    vec3 pos = mix(aScattered, position, ease) + swirl;
    pos.y += sin(uTime * 0.9 + aSeed * 14.0) * 0.035;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    float dist = max(1.6, -mvPos.z);
    gl_PointSize = clamp(aSize * uPixelRatio * (15.5 / dist), 2.2, 36.0);

    vColor = aColor;
    vAlpha = uOpacity * (0.45 + 0.5 * sin(uTime * 1.2 + aSeed * 28.0) * 0.25 + 0.2 * ease);
    gl_Position = projectionMatrix * mvPos;
  }
`;

export const CAPSULE_PARTICLE_FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 uv = gl_PointCoord - vec2(0.5);
    float d = length(uv);
    if (d > 0.5) discard;
    float soft = smoothstep(0.5, 0.14, d);
    vec3 col = mix(vColor, vec3(0.95, 0.92, 0.86), smoothstep(0.22, 0.0, d) * 0.45);
    gl_FragColor = vec4(col, soft * vAlpha);
  }
`;

/**
 * Builds a complete translucent jelly-glass 3D medical capsule group
 * (upper Forest/Olive cap, lower Warm Beige champagne shell, seam ring, glowing internal core).
 */
export function buildJellyCapsuleGroup(
  track: <T extends { dispose: () => void }>(obj: T) => T
): {
  group: THREE.Group;
  shellTopMat: THREE.MeshPhysicalMaterial;
  shellBotMat: THREE.MeshPhysicalMaterial;
  coreMat: THREE.MeshPhysicalMaterial;
  seamMat: THREE.MeshPhysicalMaterial;
} {
  const group = new THREE.Group();

  const shellTopMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#566A42',
      emissive: '#2F4A3A',
      emissiveIntensity: 0.26,
      roughness: 0.1,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      transparent: true,
      opacity: 0,
      envMapIntensity: 2.2,
      side: THREE.FrontSide,
    })
  );
  const shellBotMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#D6B878',
      emissive: '#B89555',
      emissiveIntensity: 0.2,
      roughness: 0.11,
      metalness: 0.1,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0,
      envMapIntensity: 2.15,
      side: THREE.FrontSide,
    })
  );
  const coreMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#F5EFE4',
      emissive: '#D6B878',
      emissiveIntensity: 0.72,
      roughness: 0.16,
      clearcoat: 0.95,
      transparent: true,
      opacity: 0,
    })
  );
  const seamMat = track(
    new THREE.MeshPhysicalMaterial({
      color: '#F7F3EC',
      roughness: 0.16,
      metalness: 0.22,
      clearcoat: 1.0,
      transparent: true,
      opacity: 0,
    })
  );

  // Upper half cylinder + hemisphere cap
  const topCyl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.84, 0.84, 1.15, 32, 1, false)), shellTopMat);
  topCyl.position.y = 0.575;
  const topCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.84, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2)),
    shellTopMat
  );
  topCap.position.y = 1.15;

  // Lower half cylinder + hemisphere cap
  const botCyl = new THREE.Mesh(track(new THREE.CylinderGeometry(0.82, 0.82, 1.15, 32, 1, false)), shellBotMat);
  botCyl.position.y = -0.575;
  const botCap = new THREE.Mesh(
    track(new THREE.SphereGeometry(0.82, 32, 20, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2)),
    shellBotMat
  );
  botCap.position.y = -1.15;

  // Glowing inner core pill suspended inside translucent shell
  const innerCore = new THREE.Mesh(track(new THREE.CapsuleGeometry(0.42, 1.25, 10, 20)), coreMat);

  // Subtle champagne glass seam ring where both halves meet
  const seamRing = new THREE.Mesh(track(new THREE.TorusGeometry(0.855, 0.028, 12, 64)), seamMat);
  seamRing.rotation.x = Math.PI / 2;

  group.add(topCyl, topCap, botCyl, botCap, innerCore, seamRing);
  return { group, shellTopMat, shellBotMat, coreMat, seamMat };
}
