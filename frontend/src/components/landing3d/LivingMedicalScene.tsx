import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import {
  buildAmbientParticles,
  buildHelixSpec,
  createStudioEnvironment,
  getHospitalHubs,
  mulberry32,
} from './dnaGeometry';
import {
  NEXA_ORB_FRAGMENT_SHADER,
  NEXA_ORB_VERTEX_SHADER,
  PARTICLE_FRAGMENT_SHADER,
  PARTICLE_VERTEX_SHADER,
} from './shaders';
import {
  buildCapsuleParticles,
  buildJellyCapsuleGroup,
  CAPSULE_PARTICLE_FRAG,
  CAPSULE_PARTICLE_VERT,
} from './capsuleGeometry';
import { MedicalFallbackVisual } from './MedicalFallbackVisual';

gsap.registerPlugin(ScrollTrigger);

interface LivingMedicalSceneProps {
  /** Fired once WebGL compiles (or fallback mounts) so the intro loader progresses truthfully. */
  onReady: () => void;
  /** Begins the DNA particle-swarm formation animation right as the intro loader exits. */
  startFormation: boolean;
  /** Interactive visual preview state for the public Nexa AI Showcase orb. */
  nexaPreviewState?: 'Idle' | 'Listening' | 'Thinking' | 'Speaking';
}

function canUseWebGL(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Single-canvas continuous Three.js + GSAP ScrollTrigger medical universe.
 * Morphs seamlessly (and 100% reversibly on scroll up) across:
 *   Hero (DNA formation + slow rotation)
 *   -> Scroll disassembly
 *   -> About (Connected Hospital Memory Constellation)
 *   -> How It Works (Flowing Medical Document Plates)
 *   -> Nexa AI Showcase (GLSL Luminous Breathing Orb)
 *   -> Medical Journey (Spatial Longitudinal Ribbon)
 *   -> Privacy & Security (Translucent Protective Lattice Shield)
 *   -> Final CTA & Footer (Calm Central Memory Core)
 */
const LivingMedicalScene: React.FC<LivingMedicalSceneProps> = ({
  onReady,
  startFormation,
  nexaPreviewState = 'Idle',
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const startFormationRef = useRef(startFormation);
  const nexaModeRef = useRef(nexaPreviewState);
  const triggerFormationFnRef = useRef<(() => void) | null>(null);
  const [fallbackMode, setFallbackMode] = useState(false);

  useEffect(() => {
    nexaModeRef.current = nexaPreviewState;
  }, [nexaPreviewState]);

  useEffect(() => {
    startFormationRef.current = startFormation;
    if (startFormation && triggerFormationFnRef.current) {
      triggerFormationFnRef.current();
    }
  }, [startFormation]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);

    if (prefersReduced || !canUseWebGL()) {
      setFallbackMode(true);
      onReady();
      return;
    }

    const width = window.innerWidth;
    const height = window.innerHeight;
    const isMobile = width < 768;
    const lowPower = (navigator.hardwareConcurrency || 4) <= 2;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setFallbackMode(true);
      onReady();
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.5));
    renderer.setSize(width, height);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.14;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 80);
    camera.position.set(0, 0, isMobile ? 11.4 : 9.6);

    const envTexture = createStudioEnvironment(renderer);
    scene.environment = envTexture;

    // ── Studio Lighting (Linen Cream, Warm Beige Key, Olive Sage Rim, Forest Green Ground) ──
    const hemi = new THREE.HemisphereLight('#EDE5D8', '#2F4A3A', 1.6);
    const keyLight = new THREE.DirectionalLight('#F7F3EC', 2.55);
    keyLight.position.set(6, 7, 8);
    const rimLight = new THREE.DirectionalLight('#6E7C61', 1.95);
    rimLight.position.set(-7, 2, -5);
    const warmPoint = new THREE.PointLight('#D6B878', 4.1, 24);
    warmPoint.position.set(3.2, 1.5, 4.5);
    const sageBackGlow = new THREE.PointLight('#F5EFE4', 2.6, 18);
    sageBackGlow.position.set(-2.6, 0.8, 3.8);
    scene.add(hemi, keyLight, rimLight, warmPoint, sageBackGlow);

    // ── Animation State (scrubbed directly by GSAP ScrollTrigger — zero React re-renders) ──
    const state = {
      formation: 0,
      disassemble: 0,
      network: 0,
      flow: 0,
      capsuleAssemble: 0,
      capsuleVis: 0,
      nexa: 0,
      journey: 0,
      shield: 0,
      calm: 0,
      darkMode: document.documentElement.classList.contains('dark') ? 1 : 0,
    };

    const disposables: Array<{ dispose: () => void }> = [envTexture];
    const track = <T extends { dispose: () => void }>(obj: T): T => {
      disposables.push(obj);
      return obj;
    };

    // ── 1. Living DNA Double Helix Group (Liquid-Glass Tubes + Frosted Bead Clusters + Rungs) ──
    const dnaGroup = new THREE.Group();
    const dnaBaseX = isMobile ? 0 : 2.18;
    const dnaBaseY = isMobile ? 0.55 : -0.1;
    dnaGroup.position.set(dnaBaseX, dnaBaseY, isMobile ? -1.4 : 0);
    dnaGroup.rotation.z = isMobile ? -0.18 : -0.28;
    dnaGroup.scale.setScalar(isMobile ? 0.72 : 0.94);
    scene.add(dnaGroup);

    const helixSpec = buildHelixSpec(isMobile);
    const tubeRadius = isMobile ? 0.085 : 0.105;
    const strandAGeo = track(new THREE.TubeGeometry(helixSpec.strandACurve, 96, tubeRadius, 14, false));
    const strandBGeo = track(new THREE.TubeGeometry(helixSpec.strandBCurve, 96, tubeRadius, 14, false));

    const glassStrandMatA = track(
      new THREE.MeshPhysicalMaterial({
        color: '#2F4A3A', // Forest Green translucent crystal strand A
        emissive: '#414D2F',
        emissiveIntensity: 0.24,
        roughness: 0.11,
        metalness: 0.1,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0,
        envMapIntensity: 2.05,
      })
    );
    const glassStrandMatB = track(
      new THREE.MeshPhysicalMaterial({
        color: '#566A42', // Rich Moss translucent crystal strand B
        emissive: '#B89555',
        emissiveIntensity: 0.22,
        roughness: 0.12,
        metalness: 0.08,
        clearcoat: 1.0,
        clearcoatRoughness: 0.06,
        transparent: true,
        opacity: 0,
        envMapIntensity: 2.1,
      })
    );

    const strandAMesh = new THREE.Mesh(strandAGeo, glassStrandMatA);
    const strandBMesh = new THREE.Mesh(strandBGeo, glassStrandMatB);
    dnaGroup.add(strandAMesh, strandBMesh);

    // Organic Frosted Bead Clusters (single draw call via InstancedMesh!)
    const beadGeo = track(new THREE.SphereGeometry(1, 12, 12));
    const beadMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#EDE5D8',
        roughness: 0.22,
        metalness: 0.05,
        clearcoat: 0.9,
        clearcoatRoughness: 0.16,
        transparent: true,
        opacity: 0.94,
      })
    );
    const beadMesh = new THREE.InstancedMesh(beadGeo, beadMat, helixSpec.beads.length);
    const beadColors = [
      new THREE.Color('#2F4A3A'), // Rich Forest Green
      new THREE.Color('#566A42'), // Vibrant Rich Moss
      new THREE.Color('#D6B878'), // Signature Champagne Gold
      new THREE.Color('#B87962'), // Subtle Copper / Warm Terracotta
    ];
    helixSpec.beads.forEach((b, idx) => {
      beadMesh.setColorAt(idx, beadColors[b.colorIndex]);
    });
    if (beadMesh.instanceColor) beadMesh.instanceColor.needsUpdate = true;
    dnaGroup.add(beadMesh);

    // Connecting Base-Pair Molecular Rungs + Central H-Bond Pearls (InstancedMesh)
    const rungGeo = track(new THREE.CylinderGeometry(0.034, 0.034, 1, 10));
    const rungMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#6E7C61', // Olive Sage connecting elements
        roughness: 0.18,
        metalness: 0.08,
        clearcoat: 0.9,
        transparent: true,
        opacity: 0,
      })
    );
    const rungMesh = new THREE.InstancedMesh(rungGeo, rungMat, helixSpec.rungs.length);

    const bondGeo = track(new THREE.SphereGeometry(0.085, 12, 12));
    const bondMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#EDE5D8',
        roughness: 0.18,
        metalness: 0.08,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0,
      })
    );
    const bondMesh = new THREE.InstancedMesh(bondGeo, bondMat, helixSpec.rungs.length);
    helixSpec.rungs.forEach((r, idx) => {
      bondMesh.setColorAt(idx, new THREE.Color(r.isAccent ? '#D6B878' : '#B89555'));
    });
    if (bondMesh.instanceColor) bondMesh.instanceColor.needsUpdate = true;
    dnaGroup.add(rungMesh, bondMesh);

    // Subtle Champagne-Gold Orbital Rings around Hero DNA
    const orbitMat = track(
      new THREE.MeshBasicMaterial({
        color: '#D6B878',
        transparent: true,
        opacity: 0,
      })
    );
    const orbitGeo1 = track(new THREE.TorusGeometry(2.55, 0.024, 10, 96));
    const orbitGeo2 = track(new THREE.TorusGeometry(3.15, 0.018, 10, 96));
    const orbit1 = new THREE.Mesh(orbitGeo1, orbitMat);
    orbit1.rotation.set(Math.PI / 2.25, 0.35, 0);
    const orbit2 = new THREE.Mesh(orbitGeo2, orbitMat);
    orbit2.rotation.set(Math.PI / 1.85, -0.45, 0.22);
    dnaGroup.add(orbit1, orbit2);

    // ── 2. Depth-Aware GPU Morphing Biological Particle Field ──
    const pCount = lowPower ? 320 : isMobile ? 480 : 1120;
    const pBuf = buildAmbientParticles(pCount, helixSpec);
    const pGeo = track(new THREE.BufferGeometry());
    pGeo.setAttribute('position', new THREE.BufferAttribute(pBuf.scattered, 3));
    pGeo.setAttribute('aHelix', new THREE.BufferAttribute(pBuf.helix, 3));
    pGeo.setAttribute('aNetwork', new THREE.BufferAttribute(pBuf.network, 3));
    pGeo.setAttribute('aFlow', new THREE.BufferAttribute(pBuf.flow, 3));
    pGeo.setAttribute('aCalm', new THREE.BufferAttribute(pBuf.calm, 3));
    pGeo.setAttribute('aColor', new THREE.BufferAttribute(pBuf.colors, 3));
    pGeo.setAttribute('aSize', new THREE.BufferAttribute(pBuf.sizes, 1));
    pGeo.setAttribute('aSeed', new THREE.BufferAttribute(pBuf.seeds, 1));

    const pMat = track(
      new THREE.ShaderMaterial({
        vertexShader: PARTICLE_VERTEX_SHADER,
        fragmentShader: PARTICLE_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: renderer.getPixelRatio() },
          uFormation: { value: 0 },
          uDisassemble: { value: 0 },
          uNetwork: { value: 0 },
          uFlow: { value: 0 },
          uCalm: { value: 0 },
          uDarkMode: { value: state.darkMode },
        },
        transparent: true,
        depthWrite: false,
      })
    );
    const particlePoints = new THREE.Points(pGeo, pMat);
    particlePoints.position.set(dnaBaseX, dnaBaseY, isMobile ? -1.4 : 0);
    scene.add(particlePoints);

    // ── 3. About Section: Connected Hospital Memory Constellation ──
    const networkGroup = new THREE.Group();
    networkGroup.visible = false;
    scene.add(networkGroup);

    const hubs = getHospitalHubs();
    const hubMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#1D3025',
        roughness: 0.18,
        metalness: 0.14,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0,
      })
    );
    const coreHubMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#2F4A3A',
        roughness: 0.15,
        metalness: 0.12,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0,
      })
    );
    const nodeGeo = track(new THREE.SphereGeometry(0.22, 18, 18));
    const coreGeo = track(new THREE.SphereGeometry(0.42, 24, 24));
    hubs.forEach((pt, idx) => {
      const m = new THREE.Mesh(idx === 0 ? coreGeo : nodeGeo, idx === 0 ? coreHubMat : hubMat);
      m.position.copy(pt);
      networkGroup.add(m);
    });

    const netLineMat = track(
      new THREE.MeshBasicMaterial({
        color: '#1D3025',
        transparent: true,
        opacity: 0,
      })
    );
    for (let i = 1; i < hubs.length; i++) {
      const mid = hubs[i].clone().multiplyScalar(0.5);
      mid.y += i % 2 === 0 ? 0.55 : -0.45;
      const curve = new THREE.QuadraticBezierCurve3(hubs[i], mid, hubs[0]);
      const lineTubeGeo = track(new THREE.TubeGeometry(curve, 32, 0.024, 8, false));
      networkGroup.add(new THREE.Mesh(lineTubeGeo, netLineMat));
    }

    // ── 4. How It Works: Flowing Medical Document Plates ──
    const flowGroup = new THREE.Group();
    flowGroup.visible = false;
    scene.add(flowGroup);
    const docCount = isMobile ? 10 : 18;
    const docGeo = track(new THREE.BoxGeometry(0.38, 0.5, 0.032));
    const docMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#2F4A3A',
        roughness: 0.2,
        metalness: 0.12,
        clearcoat: 0.9,
        transparent: true,
        opacity: 0,
      })
    );
    const docMesh = new THREE.InstancedMesh(docGeo, docMat, docCount);
    const docRand = mulberry32(44921);
    const docParams = Array.from({ length: docCount }, (_, i) => ({
      angle: (i / docCount) * Math.PI * 2,
      radius: 2.0 + docRand() * 2.1,
      yOff: (docRand() - 0.5) * 3.0,
      speed: 0.25 + docRand() * 0.22,
      tilt: (docRand() - 0.5) * 0.6,
    }));
    flowGroup.add(docMesh);

    // ── 5. Nexa AI Showcase: Custom GLSL Breathing Spherical Orb ──
    const nexaGroup = new THREE.Group();
    nexaGroup.position.set(isMobile ? 0 : -2.15, 0.05, 0.2);
    nexaGroup.visible = false;
    scene.add(nexaGroup);

    const nexaGeo = track(new THREE.SphereGeometry(isMobile ? 1.15 : 1.48, 48, 48));
    const nexaMat = track(
      new THREE.ShaderMaterial({
        vertexShader: NEXA_ORB_VERTEX_SHADER,
        fragmentShader: NEXA_ORB_FRAGMENT_SHADER,
        uniforms: {
          uTime: { value: 0 },
          uDarkMode: { value: state.darkMode },
        },
        transparent: true,
        depthWrite: false,
      })
    );
    const nexaOrb = new THREE.Mesh(nexaGeo, nexaMat);
    nexaGroup.add(nexaOrb);

    // Outer translucent Fresnel crystal shell wrapping the liquid-jelly orb
    const nexaShellGeo = track(new THREE.SphereGeometry(isMobile ? 1.24 : 1.6, 36, 36));
    const nexaShellMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#EDE5D8',
        roughness: 0.08,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        transparent: true,
        opacity: 0,
        envMapIntensity: 2.0,
      })
    );
    const nexaOuterShell = new THREE.Mesh(nexaShellGeo, nexaShellMat);
    // Glowing volumetric core suspended inside the liquid-crystal sphere
    const nexaCoreMat = track(
      new THREE.MeshBasicMaterial({
        color: '#F7F3EC',
        transparent: true,
        opacity: 0,
      })
    );
    const nexaInnerCore = new THREE.Mesh(track(new THREE.SphereGeometry(isMobile ? 0.42 : 0.56, 24, 24)), nexaCoreMat);
    nexaGroup.add(nexaInnerCore, nexaOuterShell);

    // 18 Micro-crystal pearls orbiting around the large Nexa Orb
    const nexaPearlCount = 18;
    const nexaPearlMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#D8C8B4',
        emissive: '#EDE5D8',
        emissiveIntensity: 0.52,
        roughness: 0.12,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0,
      })
    );
    const nexaPearls = new THREE.InstancedMesh(
      track(new THREE.SphereGeometry(0.068, 12, 12)),
      nexaPearlMat,
      nexaPearlCount
    );
    nexaGroup.add(nexaPearls);

    // ── 5B. How It Works & Features: Large Translucent Jelly-Like 3D Medical Capsule + Particle Assembly ──
    const capsuleRoot = new THREE.Group();
    capsuleRoot.position.set(isMobile ? 0 : 2.95, 0.1, -0.35);
    capsuleRoot.rotation.set(0.28, 0.2, -0.44);
    capsuleRoot.visible = false;
    scene.add(capsuleRoot);

    const capsuleObj = buildJellyCapsuleGroup(track);
    capsuleRoot.add(capsuleObj.group);

    const capCount = lowPower ? 180 : isMobile ? 240 : 420;
    const capBuf = buildCapsuleParticles(capCount);
    const capGeo = track(new THREE.BufferGeometry());
    capGeo.setAttribute('position', new THREE.BufferAttribute(capBuf.assembled, 3));
    capGeo.setAttribute('aScattered', new THREE.BufferAttribute(capBuf.scattered, 3));
    capGeo.setAttribute('aColor', new THREE.BufferAttribute(capBuf.colors, 3));
    capGeo.setAttribute('aSize', new THREE.BufferAttribute(capBuf.sizes, 1));
    capGeo.setAttribute('aSeed', new THREE.BufferAttribute(capBuf.seeds, 1));
    const capMat = track(
      new THREE.ShaderMaterial({
        vertexShader: CAPSULE_PARTICLE_VERT,
        fragmentShader: CAPSULE_PARTICLE_FRAG,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: renderer.getPixelRatio() },
          uAssemble: { value: 0 },
          uOpacity: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
      })
    );
    const capParticles = new THREE.Points(capGeo, capMat);
    capsuleRoot.add(capParticles);

    const nexaRingMat = track(
      new THREE.MeshBasicMaterial({
        color: '#D6B878',
        transparent: true,
        opacity: 0,
      })
    );
    const nexaRingGeo1 = track(new THREE.TorusGeometry(isMobile ? 1.65 : 2.15, 0.036, 12, 96));
    const nexaRingGeo2 = track(new THREE.TorusGeometry(isMobile ? 2.0 : 2.58, 0.026, 12, 96));
    const nexaRing1 = new THREE.Mesh(nexaRingGeo1, nexaRingMat);
    nexaRing1.rotation.set(1.18, 0.32, 0);
    const nexaRing2 = new THREE.Mesh(nexaRingGeo2, nexaRingMat);
    nexaRing2.rotation.set(1.4, -0.55, 0.25);
    nexaGroup.add(nexaRing1, nexaRing2);

    // ── 6. Medical Journey: Spatial Longitudinal Ribbon ──
    const journeyGroup = new THREE.Group();
    journeyGroup.visible = false;
    scene.add(journeyGroup);
    const jPts = [
      new THREE.Vector3(-4.2, -1.6, -1.2),
      new THREE.Vector3(-1.8, 0.8, 0.2),
      new THREE.Vector3(0.7, -0.5, 0.5),
      new THREE.Vector3(2.8, 1.1, -0.2),
      new THREE.Vector3(4.6, -0.3, -1.0),
    ];
    const jCurve = new THREE.CatmullRomCurve3(jPts);
    const jTubeGeo = track(new THREE.TubeGeometry(jCurve, 80, 0.088, 12, false));
    const jTubeMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#566A42',
        emissive: '#B89555',
        emissiveIntensity: 0.16,
        roughness: 0.15,
        metalness: 0.14,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0,
      })
    );
    journeyGroup.add(new THREE.Mesh(jTubeGeo, jTubeMat));
    jPts.forEach((pt, idx) => {
      const m = new THREE.Mesh(
        idx === 2 ? coreGeo : nodeGeo,
        idx % 2 === 0 ? hubMat : coreHubMat
      );
      m.position.copy(pt);
      m.scale.setScalar(0.85);
      journeyGroup.add(m);
    });

    // ── 7. Privacy & Security: Translucent 3D Protective Lattice Shield ──
    const shieldGroup = new THREE.Group();
    shieldGroup.position.set(isMobile ? 0 : -2.25, 0, 0);
    shieldGroup.visible = false;
    scene.add(shieldGroup);

    const shieldGeo = track(new THREE.IcosahedronGeometry(isMobile ? 1.55 : 2.02, 1));
    const shieldMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#2F4A3A',
        emissive: '#566A42',
        emissiveIntensity: 0.24,
        roughness: 0.12,
        metalness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05,
        transparent: true,
        opacity: 0,
        envMapIntensity: 2.2,
        side: THREE.DoubleSide,
      })
    );
    const shieldWireGeo = track(new THREE.WireframeGeometry(shieldGeo));
    const shieldWireMat = track(
      new THREE.LineBasicMaterial({
        color: '#D6B878',
        transparent: true,
        opacity: 0,
      })
    );
    const shieldRingMat = track(
      new THREE.MeshBasicMaterial({
        color: '#B89555',
        transparent: true,
        opacity: 0,
      })
    );
    const shieldRing1 = new THREE.Mesh(
      track(new THREE.TorusGeometry(isMobile ? 1.85 : 2.38, 0.032, 10, 96)),
      shieldRingMat
    );
    shieldRing1.rotation.set(Math.PI / 2.2, 0.4, 0);
    const shieldRing2 = new THREE.Mesh(
      track(new THREE.TorusGeometry(isMobile ? 2.1 : 2.68, 0.026, 10, 96)),
      shieldRingMat
    );
    shieldRing2.rotation.set(1.25, -0.5, 0.3);
    const shieldCore = new THREE.Mesh(coreGeo, coreHubMat);
    // Luminous 3D Medical Memory Cross embedded inside the translucent Security Shield
    const crossMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#F5EFE4',
        emissive: '#D6B878',
        emissiveIntensity: 0.56,
        roughness: 0.14,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0,
      })
    );
    const crossV = new THREE.Mesh(track(new THREE.BoxGeometry(0.18, 0.72, 0.12)), crossMat);
    const crossH = new THREE.Mesh(track(new THREE.BoxGeometry(0.72, 0.18, 0.12)), crossMat);
    const shieldEmblem = new THREE.Group();
    shieldEmblem.add(crossV, crossH);
    shieldGroup.add(
      new THREE.Mesh(shieldGeo, shieldMat),
      new THREE.LineSegments(shieldWireGeo, shieldWireMat),
      shieldRing1,
      shieldRing2,
      shieldCore,
      shieldEmblem
    );

    // ── Reusable scratch objects for zero-GC animation loop ──
    const dummy = new THREE.Object3D();
    const tmpPos = new THREE.Vector3();
    const tmpQuat = new THREE.Quaternion();
    const tmpAxis = new THREE.Vector3(0, 1, 0);

    // ── Slower, Cinematic DNA Formation Trigger (4.2s graceful particle assembly) ──
    let formationStarted = false;
    const triggerFormation = () => {
      if (formationStarted) return;
      formationStarted = true;
      gsap.to(state, {
        formation: 1,
        duration: 4.2,
        ease: 'power2.inOut',
      });
    };
    triggerFormationFnRef.current = triggerFormation;
    if (startFormationRef.current) triggerFormation();

    // ── Reversible GSAP ScrollTrigger Choreography ──
    const stCtx = gsap.context(() => {
      // Hero -> Disassembly (tighter scrub for smoother, more responsive wheel tracking)
      if (document.getElementById('hero-top')) {
        gsap.to(state, {
          disassemble: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '#hero-top',
            start: 'top top',
            end: 'bottom top',
            scrub: 0.6,
          },
        });
      }

      if (document.getElementById('about')) {
        gsap.timeline({
          scrollTrigger: {
            trigger: '#about',
            start: 'top 82%',
            end: 'bottom 25%',
            scrub: 0.6,
          },
        })
          .to(state, { network: 1, duration: 0.45, ease: 'power1.inOut' })
          .to(state, { network: 1, duration: 0.25 })
          .to(state, { network: 0, duration: 0.3, ease: 'power1.inOut' });
      }

      if (document.getElementById('how-it-works')) {
        gsap.timeline({
          scrollTrigger: {
            trigger: '#how-it-works',
            start: 'top 80%',
            end: 'bottom 22%',
            scrub: 0.6,
          },
        })
          .to(state, { flow: 1, duration: 0.4, ease: 'power1.inOut' })
          .to(state, { flow: 1, duration: 0.35 })
          .to(state, { flow: 0, duration: 0.25, ease: 'power1.inOut' });

        // Reversible scroll-driven Jelly Capsule particle assembly -> rotation -> gradual dispersion
        gsap.timeline({
          scrollTrigger: {
            trigger: '#how-it-works',
            start: 'top 88%',
            end: 'bottom 10%',
            scrub: 0.65,
          },
        })
          .to(state, { capsuleVis: 1, capsuleAssemble: 1, duration: 0.42, ease: 'power2.out' })
          .to(state, { capsuleVis: 1, capsuleAssemble: 1, duration: 0.28 })
          .to(state, { capsuleAssemble: 0, capsuleVis: 0.25, duration: 0.3, ease: 'power2.in' });
      }

      if (document.getElementById('features-gallery')) {
        gsap.timeline({
          scrollTrigger: {
            trigger: '#features-gallery',
            start: 'top 85%',
            end: 'bottom 20%',
            scrub: 0.65,
          },
        })
          .to(state, { capsuleVis: 0.85, capsuleAssemble: 0.72, duration: 0.4, ease: 'power1.inOut' })
          .to(state, { capsuleVis: 0.75, capsuleAssemble: 0.5, duration: 0.3 })
          .to(state, { capsuleVis: 0, capsuleAssemble: 0, duration: 0.3, ease: 'power2.in' });
      }

      if (document.getElementById('nexa-showcase')) {
        gsap.timeline({
          scrollTrigger: {
            trigger: '#nexa-showcase',
            start: 'top 82%',
            end: 'bottom 22%',
            scrub: 0.6,
          },
        })
          .to(state, { nexa: 1, duration: 0.35, ease: 'power1.inOut' })
          .to(state, { nexa: 1, duration: 0.35 })
          .to(state, { nexa: 0, duration: 0.3, ease: 'power1.inOut' });
      }

      if (document.getElementById('medical-journey')) {
        gsap.timeline({
          scrollTrigger: {
            trigger: '#medical-journey',
            start: 'top 82%',
            end: 'bottom 24%',
            scrub: 0.6,
          },
        })
          .to(state, { journey: 1, duration: 0.38, ease: 'power1.inOut' })
          .to(state, { journey: 1, duration: 0.32 })
          .to(state, { journey: 0, duration: 0.3, ease: 'power1.inOut' });
      }

      if (document.getElementById('security')) {
        gsap.timeline({
          scrollTrigger: {
            trigger: '#security',
            start: 'top 82%',
            end: 'bottom 24%',
            scrub: 0.6,
          },
        })
          .to(state, { shield: 1, duration: 0.38, ease: 'power1.inOut' })
          .to(state, { shield: 1, duration: 0.32 })
          .to(state, { shield: 0, duration: 0.3, ease: 'power1.inOut' });
      }

      if (document.getElementById('final-cta')) {
        gsap.to(state, {
          calm: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '#final-cta',
            start: 'top 88%',
            end: 'bottom bottom',
            scrub: 0.6,
          },
        });
      }
    });

    // Subtle pointer parallax (desktop non-touch only)
    let targetPtrX = 0;
    let targetPtrY = 0;
    let ptrX = 0;
    let ptrY = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType && e.pointerType !== 'mouse') return;
      targetPtrX = (e.clientX / window.innerWidth - 0.5) * 2;
      targetPtrY = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    if (!isMobile) {
      window.addEventListener('pointermove', onPointerMove, { passive: true });
    }

    // Dark-mode sync via MutationObserver
    const syncThemeColors = () => {
      const dark = document.documentElement.classList.contains('dark');
      state.darkMode = dark ? 1 : 0;
      pMat.uniforms.uDarkMode.value = state.darkMode;
      nexaMat.uniforms.uDarkMode.value = state.darkMode;
      orbitMat.color.set(dark ? '#D8C8B4' : '#1D3025');
      netLineMat.color.set(dark ? '#A4B297' : '#1D3025');
      nexaRingMat.color.set(dark ? '#D8C8B4' : '#1D3025');
      shieldWireMat.color.set(dark ? '#EDE5D8' : '#16251C');
      shieldRingMat.color.set(dark ? '#D8C8B4' : '#1D3025');
    };
    syncThemeColors();
    const themeObs = new MutationObserver(syncThemeColors);
    themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

    // Resize handling
    const onResize = () => {
      const w = window.innerWidth;
      const h = window.innerHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, w < 768 ? 1.25 : 1.5));
      pMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
      capMat.uniforms.uPixelRatio.value = renderer.getPixelRatio();
      ScrollTrigger.refresh();
    };
    window.addEventListener('resize', onResize, { passive: true });

    // WebGL context loss safety
    const onContextLost = (e: Event) => {
      e.preventDefault();
      paused = true;
      setFallbackMode(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    // Pause when tab is hidden
    let paused = document.hidden;
    const onVisibility = () => {
      paused = document.hidden;
    };
    document.addEventListener('visibilitychange', onVisibility);

    // Compile first frame & signal ready truthfully
    renderer.compile(scene, camera);
    onReady();

    // ── Main Render Loop ──
    const clock = new THREE.Clock();
    let elapsed = 0;
    let rafId = 0;

    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (paused) return;

      const delta = Math.min(0.05, clock.getDelta());
      elapsed += delta;

      ptrX += (targetPtrX - ptrX) * 0.04;
      ptrY += (targetPtrY - ptrY) * 0.04;

      const form = state.formation;
      const dis = state.disassemble;
      const net = state.network;
      const flow = state.flow;
      const nexa = state.nexa;
      const journey = state.journey;
      const shield = state.shield;
      const calm = state.calm;

      // Update GPU particle shader uniforms
      pMat.uniforms.uTime.value = elapsed;
      pMat.uniforms.uFormation.value = form;
      pMat.uniforms.uDisassemble.value = dis;
      pMat.uniforms.uNetwork.value = net;
      pMat.uniforms.uFlow.value = flow;
      pMat.uniforms.uCalm.value = calm;

      // Smoothly shift particle cloud from right-side hero center toward viewport center as user scrolls
      const centerBlend = Math.min(1, dis * 0.9 + net + flow + calm);
      particlePoints.position.x = THREE.MathUtils.lerp(dnaBaseX, 0, centerBlend) + ptrX * 0.14;
      particlePoints.position.y = THREE.MathUtils.lerp(dnaBaseY, 0, centerBlend) - ptrY * 0.1;

      // ── DNA Double Helix Update ──
      const helixVis = Math.max(0, 1 - dis * 1.15);
      dnaGroup.visible = helixVis > 0.015;
      if (dnaGroup.visible) {
        // Rotation slows gracefully as user scrolls down to disassemble
        const spinSpeed = 0.21 * (1 - dis * 0.72);
        dnaGroup.rotation.y += delta * spinSpeed;
        dnaGroup.rotation.x = ptrY * 0.08 * helixVis;
        dnaGroup.position.x = dnaBaseX + ptrX * 0.18 * helixVis;
        dnaGroup.position.y = dnaBaseY + Math.sin(elapsed * 0.72) * 0.14 - dis * 0.35;

        const tubeAlpha = Math.max(0, (form - 0.25) / 0.75) * helixVis * (isMobile ? 0.42 : 0.78);
        glassStrandMatA.opacity = tubeAlpha;
        glassStrandMatB.opacity = tubeAlpha * 0.9;
        rungMat.opacity = Math.max(0, (form - 0.4) / 0.6) * helixVis * (isMobile ? 0.34 : 0.62);
        bondMat.opacity = Math.max(0, (form - 0.45) / 0.55) * helixVis * (isMobile ? 0.46 : 0.85);
        beadMat.opacity = Math.max(0, form) * helixVis * (isMobile ? 0.52 : 0.92);
        orbitMat.opacity = Math.max(0, (form - 0.35) / 0.65) * helixVis * (state.darkMode > 0.5 ? 0.36 : 0.48);

        orbit1.rotation.z = elapsed * 0.08;
        orbit2.rotation.z = -elapsed * 0.06;

        // Organic beads assemble & disassemble reversibly
        for (let i = 0; i < helixSpec.beads.length; i++) {
          const b = helixSpec.beads[i];
          const stagger = THREE.MathUtils.clamp(form * 1.4 - b.seed * 0.4, 0, 1);
          const ease = stagger * stagger * (3 - 2 * stagger);
          const peel = dis * dis * (3 - 2 * dis);

          tmpPos.copy(b.position).addScaledVector(b.scatterOffset, (1 - ease) * 0.9 + peel * 1.15);
          tmpPos.y += Math.sin(elapsed * 1.1 + b.seed * 18) * 0.02;
          dummy.position.copy(tmpPos);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(b.scale * (0.45 + 0.55 * ease) * Math.max(0.01, 1 - peel * 0.55));
          dummy.updateMatrix();
          beadMesh.setMatrixAt(i, dummy.matrix);
        }
        beadMesh.instanceMatrix.needsUpdate = true;

        // Base-pair rungs decouple & drift apart reversibly
        const rungForm = THREE.MathUtils.clamp((form - 0.25) / 0.75, 0, 1);
        for (let i = 0; i < helixSpec.rungs.length; i++) {
          const r = helixSpec.rungs[i];
          const drift = dis * dis * 2.1 + (1 - rungForm) * 1.6;
          tmpPos.copy(r.midpoint).addScaledVector(r.scatterDir, drift);
          tmpQuat.setFromAxisAngle(tmpAxis, dis * r.scatterAngle);
          dummy.position.copy(tmpPos);
          dummy.quaternion.copy(r.quaternion).premultiply(tmpQuat);
          dummy.scale.set(1, r.length * (0.35 + 0.65 * rungForm) * Math.max(0.05, 1 - dis * 0.4), 1);
          dummy.updateMatrix();
          rungMesh.setMatrixAt(i, dummy.matrix);

          dummy.scale.setScalar(Math.max(0.05, rungForm * (1 - dis * 0.5)));
          dummy.updateMatrix();
          bondMesh.setMatrixAt(i, dummy.matrix);
        }
        rungMesh.instanceMatrix.needsUpdate = true;
        bondMesh.instanceMatrix.needsUpdate = true;
      }

      // ── About: Hospital Network Constellation ──
      networkGroup.visible = net > 0.02;
      if (networkGroup.visible) {
        networkGroup.rotation.y = elapsed * 0.09 + ptrX * 0.16;
        networkGroup.rotation.x = ptrY * 0.06;
        hubMat.opacity = net * 0.96;
        coreHubMat.opacity = Math.max(net, shield) * 0.98;
        netLineMat.opacity = net * (state.darkMode > 0.5 ? 0.62 : 0.78);
      }

      // ── How It Works: Flowing Medical Document Plates ──
      flowGroup.visible = flow > 0.02;
      if (flowGroup.visible) {
        docMat.opacity = flow * 0.82;
        for (let i = 0; i < docCount; i++) {
          const dp = docParams[i];
          const a = dp.angle + elapsed * dp.speed;
          const r = dp.radius * (0.82 + 0.18 * Math.sin(elapsed * 0.5 + i));
          dummy.position.set(Math.cos(a) * r, dp.yOff + Math.sin(elapsed * 0.7 + i) * 0.22, Math.sin(a) * r * 0.7);
          dummy.rotation.set(dp.tilt, -a + Math.PI / 2, dp.tilt * 0.5);
          dummy.scale.setScalar(0.85 + 0.15 * Math.sin(elapsed + i));
          dummy.updateMatrix();
          docMesh.setMatrixAt(i, dummy.matrix);
        }
        docMesh.instanceMatrix.needsUpdate = true;
      }

      // ── Jelly-Like 3D Medical Capsule Update (particle assembly -> solid glass -> dispersion) ──
      const cVis = state.capsuleVis;
      const cAsm = state.capsuleAssemble;
      capsuleRoot.visible = cVis > 0.02;
      if (capsuleRoot.visible) {
        capsuleRoot.rotation.y += delta * 0.28;
        capsuleRoot.rotation.x = 0.24 + Math.sin(elapsed * 0.52) * 0.14 + ptrY * 0.08;
        capsuleRoot.position.x = (isMobile ? 0 : 2.95) + ptrX * 0.16;
        capsuleRoot.position.y = (isMobile ? 0.5 : 0.08) + Math.sin(elapsed * 0.72) * 0.22;
        capsuleRoot.scale.setScalar((isMobile ? 0.68 : 0.92) * (0.86 + 0.18 * cAsm) * (1 + 0.025 * Math.sin(elapsed * 1.4)));

        const shellAlpha = THREE.MathUtils.clamp((cAsm - 0.25) / 0.75, 0, 1) * cVis;
        capsuleObj.shellTopMat.opacity = shellAlpha * 0.72;
        capsuleObj.shellBotMat.opacity = shellAlpha * 0.68;
        capsuleObj.coreMat.opacity = shellAlpha * 0.66;
        capsuleObj.seamMat.opacity = shellAlpha * 0.85;

        capMat.uniforms.uTime.value = elapsed;
        capMat.uniforms.uAssemble.value = cAsm;
        capMat.uniforms.uOpacity.value = cVis * (state.darkMode > 0.5 ? 0.85 : 0.76);
      }

      // ── Nexa AI Showcase: 3D Liquid-Crystal Orb + Fresnel Shell + Volumetric Core + Orbiting Pearls ──
      nexaGroup.visible = nexa > 0.02;
      if (nexaGroup.visible) {
        const mode = nexaModeRef.current;
        const rate = mode === 'Thinking' ? 2.4 : mode === 'Speaking' ? 1.9 : mode === 'Listening' ? 1.45 : 1.0;
        const scaleBoost = mode === 'Speaking' ? 1.06 + 0.05 * Math.sin(elapsed * 8.0) : mode === 'Listening' ? 1.04 : 1.0;
        nexaMat.uniforms.uTime.value = elapsed * rate;
        nexaGroup.scale.setScalar((0.72 + 0.36 * nexa) * scaleBoost);
        nexaGroup.position.x = isMobile ? 0 : -2.95 + ptrX * 0.14;
        nexaGroup.position.y = (isMobile ? 1.15 : 0.08) + Math.sin(elapsed * 0.8) * 0.12;
        nexaRingMat.opacity = nexa * (state.darkMode > 0.5 ? 0.58 : 0.72) * (mode === 'Idle' ? 1.0 : 1.2);
        nexaShellMat.opacity = nexa * (state.darkMode > 0.5 ? 0.22 : 0.18);
        nexaCoreMat.opacity = nexa * (0.48 + 0.18 * Math.sin(elapsed * 1.9));
        nexaInnerCore.scale.setScalar(0.92 + 0.14 * Math.sin(elapsed * 1.6 * rate));
        nexaPearlMat.opacity = nexa * 0.92;
        for (let i = 0; i < nexaPearlCount; i++) {
          const ang = (i / nexaPearlCount) * Math.PI * 2 + elapsed * (0.42 + (i % 3) * 0.08) * rate;
          const r = (isMobile ? 1.68 : 2.18) + (i % 2) * 0.34;
          const tiltY = i % 2 === 0 ? Math.sin(ang) * 0.82 : -Math.sin(ang) * 0.62;
          dummy.position.set(Math.cos(ang) * r, tiltY, Math.sin(ang) * r * 0.75);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(0.75 + 0.35 * Math.sin(elapsed * 1.8 + i));
          dummy.updateMatrix();
          nexaPearls.setMatrixAt(i, dummy.matrix);
        }
        nexaPearls.instanceMatrix.needsUpdate = true;
        nexaRing1.rotation.z = elapsed * 0.36 * rate;
        nexaRing2.rotation.z = -elapsed * 0.26 * rate;
      }

      // ── Medical Journey: Longitudinal Spatial Ribbon ──
      journeyGroup.visible = journey > 0.02;
      if (journeyGroup.visible) {
        jTubeMat.opacity = journey * 0.84;
        journeyGroup.rotation.y = Math.sin(elapsed * 0.22) * 0.09 + ptrX * 0.1;
        journeyGroup.position.y = Math.sin(elapsed * 0.5) * 0.12;
        if (net < 0.02) hubMat.opacity = journey * 0.92;
        if (net < 0.02 && shield < 0.02) coreHubMat.opacity = journey * 0.95;
      }

      // ── Privacy & Security: 3D Protective Lattice Shield + Guard Orbits ──
      shieldGroup.visible = shield > 0.02;
      if (shieldGroup.visible) {
        shieldGroup.rotation.y = elapsed * 0.18 + ptrX * 0.18;
        shieldGroup.rotation.x = Math.sin(elapsed * 0.38) * 0.14;
        shieldRing1.rotation.z = elapsed * 0.34;
        shieldRing2.rotation.z = -elapsed * 0.26;
        shieldMat.opacity = shield * (state.darkMode > 0.5 ? 0.28 : 0.38);
        shieldWireMat.opacity = shield * (state.darkMode > 0.5 ? 0.76 : 0.86);
        shieldRingMat.opacity = shield * (state.darkMode > 0.5 ? 0.56 : 0.68);
        crossMat.opacity = shield * 0.92;
        shieldEmblem.rotation.y = -elapsed * 0.24;
        shieldCore.scale.setScalar(0.92 + 0.16 * Math.sin(elapsed * 1.5));
        if (net < 0.02) coreHubMat.opacity = shield * 0.98;
      }

      renderer.render(scene, camera);
    };

    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibility);
      renderer.domElement.removeEventListener('webglcontextlost', onContextLost);
      themeObs.disconnect();
      stCtx.revert();
      gsap.killTweensOf(state);
      disposables.forEach((d) => {
        try {
          d.dispose();
        } catch {
          // ignore
        }
      });
      renderer.dispose();
      if (renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      triggerFormationFnRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (fallbackMode) {
    return (
      <div className="pointer-events-none fixed inset-0 z-0 flex items-center justify-end overflow-hidden opacity-75">
        <div className="mr-0 h-[540px] w-[540px] max-w-[92vw] sm:mr-8 lg:mr-16">
          <MedicalFallbackVisual />
        </div>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    />
  );
};

export default LivingMedicalScene;
