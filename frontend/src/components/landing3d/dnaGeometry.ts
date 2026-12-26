import * as THREE from 'three';

/** Deterministic PRNG so DNA beads & particles assemble cleanly every load without flicker. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates an offline procedural studio PMREM environment map tinted with
 * MedLedger's warm ivory, soft sage, moss-green, and subtle peach reflections.
 * Gives refractive/liquid-glass specular highlights with zero external HDRI downloads.
 */
export function createStudioEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color('#DFCEB2');

  const panelGeo = new THREE.PlaneGeometry(14, 14);
  const panels: Array<{ pos: [number, number, number]; rot: [number, number, number]; color: string; intensity: number }> = [
    { pos: [0, 9, 2], rot: [Math.PI / 2, 0, 0], color: '#F5EFE4', intensity: 1.65 },   // Warm Ivory softbox
    { pos: [9, 3, 5], rot: [0, -Math.PI / 2.6, 0], color: '#D6B878', intensity: 1.55 }, // Champagne Gold key bounce
    { pos: [-9, 2, 4], rot: [0, Math.PI / 2.6, 0], color: '#566A42', intensity: 1.4 }, // Rich Moss rim
    { pos: [0, -8, -2], rot: [-Math.PI / 2, 0, 0], color: '#2F4A3A', intensity: 0.9 }, // Forest Green ground
    { pos: [0, 2, -10], rot: [0, 0, 0], color: '#B89555', intensity: 1.1 },            // Antique Gold backlight
  ];

  const tempMats: THREE.Material[] = [];
  for (const p of panels) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(p.color).multiplyScalar(p.intensity),
      side: THREE.DoubleSide,
    });
    tempMats.push(mat);
    const mesh = new THREE.Mesh(panelGeo, mat);
    mesh.position.set(...p.pos);
    mesh.rotation.set(...p.rot);
    envScene.add(mesh);
  }

  const rt = pmrem.fromScene(envScene, 0.045);
  panelGeo.dispose();
  tempMats.forEach((m) => m.dispose());
  pmrem.dispose();
  return rt.texture;
}

export interface HelixRungData {
  pointA: THREE.Vector3;
  pointB: THREE.Vector3;
  midpoint: THREE.Vector3;
  quaternion: THREE.Quaternion;
  length: number;
  scatterDir: THREE.Vector3;
  scatterAngle: number;
  isAccent: boolean;
}

export interface HelixBeadData {
  position: THREE.Vector3;
  scatterOffset: THREE.Vector3;
  scale: number;
  colorIndex: number;
  seed: number;
}

export interface HelixGeometrySpec {
  strandACurve: THREE.CatmullRomCurve3;
  strandBCurve: THREE.CatmullRomCurve3;
  rungs: HelixRungData[];
  beads: HelixBeadData[];
}

export function buildHelixSpec(isMobile: boolean): HelixGeometrySpec {
  const rand = mulberry32(20261224);
  const height = isMobile ? 6.6 : 7.8;
  const radius = isMobile ? 1.12 : 1.38;
  const turns = 2.05;
  const curveSteps = 96;

  const ptsA: THREE.Vector3[] = [];
  const ptsB: THREE.Vector3[] = [];
  for (let i = 0; i <= curveSteps; i++) {
    const t = i / curveSteps;
    const y = (t - 0.5) * height;
    const theta = t * Math.PI * 2 * turns;
    ptsA.push(new THREE.Vector3(Math.cos(theta) * radius, y, Math.sin(theta) * radius));
    ptsB.push(new THREE.Vector3(Math.cos(theta + Math.PI) * radius, y, Math.sin(theta + Math.PI) * radius));
  }

  const strandACurve = new THREE.CatmullRomCurve3(ptsA);
  const strandBCurve = new THREE.CatmullRomCurve3(ptsB);

  const rungCount = isMobile ? 16 : 22;
  const rungs: HelixRungData[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 1; i < rungCount; i++) {
    const t = i / rungCount;
    const pointA = strandACurve.getPoint(t);
    const pointB = strandBCurve.getPoint(t);
    const dir = new THREE.Vector3().subVectors(pointB, pointA);
    const length = dir.length();
    const midpoint = new THREE.Vector3().addVectors(pointA, pointB).multiplyScalar(0.5);
    const quaternion = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());

    const scatterDir = new THREE.Vector3(
      (rand() - 0.5) * 2.2,
      (rand() - 0.5) * 1.4,
      (rand() - 0.5) * 2.2
    ).normalize();

    rungs.push({
      pointA,
      pointB,
      midpoint,
      quaternion,
      length,
      scatterDir,
      scatterAngle: (rand() - 0.5) * 2.8,
      isAccent: i % 3 === 0,
    });
  }

  // Organic frosted-bead clusters along both twisting strands (inspired by reference images 1 & 2)
  const beadCountPerStrand = isMobile ? 64 : 138;
  const beads: HelixBeadData[] = [];
  for (let s = 0; s < 2; s++) {
    const curve = s === 0 ? strandACurve : strandBCurve;
    for (let i = 0; i < beadCountPerStrand; i++) {
      const t = i / (beadCountPerStrand - 1);
      const base = curve.getPoint(t);
      const jitterR = 0.08 + rand() * 0.16;
      const phi = rand() * Math.PI * 2;
      const costh = rand() * 2 - 1;
      const sinth = Math.sqrt(Math.max(0, 1 - costh * costh));

      const offset = new THREE.Vector3(
        sinth * Math.cos(phi) * jitterR,
        costh * jitterR * 0.85,
        sinth * Math.sin(phi) * jitterR
      );

      const position = base.clone().add(offset);
      const scatterOffset = new THREE.Vector3(
        position.x * (1.8 + rand() * 1.8) + (rand() - 0.5) * 3.0,
        (rand() - 0.5) * 4.5,
        position.z * (1.8 + rand() * 1.8) + (rand() - 0.5) * 3.0
      );

      // Gentle palette distribution: moss, sage, ivory pearl, occasional soft peach
      const cPick = rand();
      const colorIndex = cPick < 0.34 ? 0 : cPick < 0.68 ? 1 : cPick < 0.88 ? 2 : 3;

      beads.push({
        position,
        scatterOffset,
        scale: 0.055 + rand() * 0.085,
        colorIndex,
        seed: rand(),
      });
    }
  }

  return { strandACurve, strandBCurve, rungs, beads };
}

export interface AmbientParticleBuffers {
  scattered: Float32Array;
  helix: Float32Array;
  network: Float32Array;
  flow: Float32Array;
  calm: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  seeds: Float32Array;
}

export function buildAmbientParticles(
  count: number,
  helixSpec: HelixGeometrySpec
): AmbientParticleBuffers {
  const rand = mulberry32(847291);
  const scattered = new Float32Array(count * 3);
  const helix = new Float32Array(count * 3);
  const network = new Float32Array(count * 3);
  const flow = new Float32Array(count * 3);
  const calm = new Float32Array(count * 3);
  const colors = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const seeds = new Float32Array(count);

  const palette = [
    new THREE.Color('#566A42'), // Rich Moss (primary organic tone)
    new THREE.Color('#D6B878'), // Champagne Gold highlight
    new THREE.Color('#B89555'), // Antique Gold depth
    new THREE.Color('#2F4A3A'), // Forest Green anchor
    new THREE.Color('#B87962'), // Subtle Copper / Terracotta accent
  ];

  const hubs = getHospitalHubs();

  for (let i = 0; i < count; i++) {
    const i3 = i * 3;
    const r = rand();

    // 1. Scattered start across viewport volume
    const sRad = 4.6 + rand() * 6.8;
    const sTheta = rand() * Math.PI * 2;
    const sPhi = Math.acos(2 * rand() - 1);
    scattered[i3] = sRad * Math.sin(sPhi) * Math.cos(sTheta) * 1.25;
    scattered[i3 + 1] = sRad * Math.cos(sPhi) * 0.85;
    scattered[i3 + 2] = sRad * Math.sin(sPhi) * Math.sin(sTheta) * 0.7 - 1.0;

    // 2. Assembled DNA halo / strand aura
    const t = rand();
    if (r < 0.72) {
      const curve = i % 2 === 0 ? helixSpec.strandACurve : helixSpec.strandBCurve;
      const p = curve.getPoint(t);
      const aura = 0.08 + rand() * 0.58;
      const ang = rand() * Math.PI * 2;
      helix[i3] = p.x + Math.cos(ang) * aura;
      helix[i3 + 1] = p.y + (rand() - 0.5) * 0.35;
      helix[i3 + 2] = p.z + Math.sin(ang) * aura;
    } else if (r < 0.86) {
      // Along connecting rung bridges
      const pA = helixSpec.strandACurve.getPoint(t);
      const pB = helixSpec.strandBCurve.getPoint(t);
      const k = rand();
      helix[i3] = pA.x + (pB.x - pA.x) * k + (rand() - 0.5) * 0.14;
      helix[i3 + 1] = pA.y + (pB.y - pA.y) * k + (rand() - 0.5) * 0.14;
      helix[i3 + 2] = pA.z + (pB.z - pA.z) * k + (rand() - 0.5) * 0.14;
    } else {
      // Sparse ambient molecular dust around the helix
      const hRad = 2.4 + rand() * 3.8;
      const hAng = rand() * Math.PI * 2;
      helix[i3] = Math.cos(hAng) * hRad;
      helix[i3 + 1] = (rand() - 0.5) * 8.2;
      helix[i3 + 2] = Math.sin(hAng) * hRad * 0.75;
    }

    // 3. Connected hospital memory constellation
    const hub = hubs[i % hubs.length];
    const spread = i % 3 === 0 ? 0.25 + rand() * 0.6 : 0.8 + rand() * 2.4;
    const nAng = rand() * Math.PI * 2;
    if (i % 3 === 0) {
      // Clustered around hospital/patient nodes
      network[i3] = hub.x + Math.cos(nAng) * spread * 0.45;
      network[i3 + 1] = hub.y + (rand() - 0.5) * spread * 0.45;
      network[i3 + 2] = hub.z + Math.sin(nAng) * spread * 0.35;
    } else {
      // Flowing along edges linking hub -> central patient core (0,0,0)
      const k = rand();
      network[i3] = hub.x * k + (rand() - 0.5) * 0.28;
      network[i3 + 1] = hub.y * k + (rand() - 0.5) * 0.28;
      network[i3 + 2] = hub.z * k + (rand() - 0.5) * 0.28;
    }

    // 4. How It Works orbital medical document flow vortex
    const fTheta = rand() * Math.PI * 2;
    const fRad = 1.6 + rand() * 4.1;
    flow[i3] = Math.cos(fTheta) * fRad;
    flow[i3 + 1] = (rand() - 0.5) * 4.2 + Math.sin(fTheta * 2.0) * 0.45;
    flow[i3 + 2] = Math.sin(fTheta) * fRad * 0.72;

    // 5. Calm minimal final CTA luminous core
    const cRad = 0.25 + Math.pow(rand(), 1.6) * 4.4;
    const cAng = rand() * Math.PI * 2;
    calm[i3] = Math.cos(cAng) * cRad;
    calm[i3 + 1] = (rand() - 0.5) * 3.0;
    calm[i3 + 2] = Math.sin(cAng) * cRad * 0.5 - 0.8;

    const cIdx = rand() < 0.32 ? 0 : rand() < 0.58 ? 1 : rand() < 0.8 ? 2 : rand() < 0.9 ? 3 : 4;
    const c = palette[cIdx];
    colors[i3] = c.r;
    colors[i3 + 1] = c.g;
    colors[i3 + 2] = c.b;

    sizes[i] = 1.4 + rand() * 3.1;
    seeds[i] = rand();
  }

  return { scattered, helix, network, flow, calm, colors, sizes, seeds };
}

export function getHospitalHubs(): THREE.Vector3[] {
  return [
    new THREE.Vector3(0, 0, 0),          // Patient memory core
    new THREE.Vector3(-2.6, 1.4, -0.5),  // District hospital
    new THREE.Vector3(2.8, 1.2, 0.3),    // Referral hospital
    new THREE.Vector3(-2.2, -1.35, 0.6), // Diagnostic lab
    new THREE.Vector3(2.3, -1.45, -0.4), // Pharmacy / meds
    new THREE.Vector3(0.2, 2.35, -0.9),  // Specialist clinic
    new THREE.Vector3(-0.3, -2.3, -0.3), // Emergency QR
    new THREE.Vector3(-3.8, -0.1, -1.0), // Rural clinic
    new THREE.Vector3(3.7, -0.25, -0.9), // Digital records
  ];
}
