import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { createStudioEnvironment } from '../landing3d/dnaGeometry';
import { buildJellyCapsuleGroup } from '../landing3d/capsuleGeometry';

interface AuthCardMini3DProps {
  kind: 'patient' | 'doctor';
}

function canUseWebGL(): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') return false;
  if (/jsdom/i.test(navigator.userAgent || '')) return false;
  try {
    const c = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

/**
 * Compact 3D medical illustration rendered strictly INSIDE the left column of the
 * foreground Authentication cards (lg+ desktop screens only — zero mobile GPU overhead):
 *   - Patient Login / Registration: Translucent jelly-glass medical capsule on an elegant podium.
 *   - Doctor Login / Registration:  3D sculpted stethoscope on an elegant podium with
 *                                   floating translucent medical tablets & glass bubbles.
 * Strictly honors MedLedger's 5-color Earthy Botanical palette.
 */
const AuthCardMini3D: React.FC<AuthCardMini3DProps> = ({ kind }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;
    if (
      window.innerWidth < 1024 ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ||
      !canUseWebGL()
    ) {
      setHidden(true);
      return;
    }

    const w = Math.max(220, container.clientWidth || 260);
    const h = Math.max(190, container.clientHeight || 220);

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setHidden(true);
      return;
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(w, h);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(36, w / h, 0.1, 40);
    camera.position.set(0, 0.55, 6.2);
    camera.lookAt(0, 0.05, 0);

    const disposables: Array<{ dispose: () => void }> = [];
    const track = <T extends { dispose: () => void }>(obj: T): T => {
      disposables.push(obj);
      return obj;
    };

    const env = track(createStudioEnvironment(renderer));
    scene.environment = env;

    // Warm, soft botanical studio lighting matched to the 5-color palette
    scene.add(
      new THREE.HemisphereLight('#F7F3EC', '#2F4A3A', 1.5),
      (() => {
        const key = new THREE.DirectionalLight('#EDE5D8', 2.4);
        key.position.set(4, 6, 5);
        return key;
      })(),
      (() => {
        const rim = new THREE.DirectionalLight('#D8C8B4', 1.65);
        rim.position.set(-4.5, 2.5, -3);
        return rim;
      })(),
      (() => {
        const under = new THREE.PointLight('#D6B878', 3.6, 12);
        under.position.set(0, -1.2, 2.4);
        return under;
      })(),
      (() => {
        const sage = new THREE.PointLight('#566A42', 2.6, 10);
        sage.position.set(-2.2, 1.4, 2.5);
        return sage;
      })()
    );

    const root = new THREE.Group();
    scene.add(root);

    // Elegant shared botanical glass podium
    const podiumMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#D6B878',
        emissive: '#B89555',
        emissiveIntensity: 0.22,
        roughness: 0.18,
        metalness: 0.12,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
        transparent: true,
        opacity: 0.72,
        envMapIntensity: 1.8,
      })
    );
    const podiumRimMat = track(
      new THREE.MeshPhysicalMaterial({
        color: '#F7F3EC',
        emissive: '#D8C8B4',
        emissiveIntensity: 0.35,
        roughness: 0.14,
        metalness: 0.2,
        clearcoat: 1.0,
        transparent: true,
        opacity: 0.85,
      })
    );
    const podiumBase = new THREE.Mesh(track(new THREE.CylinderGeometry(1.18, 1.32, 0.22, 48)), podiumMat);
    podiumBase.position.y = -1.25;
    const podiumTop = new THREE.Mesh(track(new THREE.CylinderGeometry(1.06, 1.12, 0.08, 48)), podiumRimMat);
    podiumTop.position.y = -1.1;
    const podiumGlowRing = new THREE.Mesh(track(new THREE.TorusGeometry(1.11, 0.022, 12, 64)), podiumRimMat);
    podiumGlowRing.rotation.x = Math.PI / 2;
    podiumGlowRing.position.y = -1.07;

    root.add(podiumBase, podiumTop, podiumGlowRing);

    const heroGroup = new THREE.Group();
    root.add(heroGroup);

    const floaters: Array<{ mesh: THREE.Object3D; baseY: number; speed: number; phase: number; rotSpeed: number }> = [];

    if (kind === 'patient') {
      // Translucent jelly-glass medical capsule hovering cleanly above the podium
      const capsule = buildJellyCapsuleGroup(track);
      capsule.group.scale.setScalar(0.68);
      capsule.group.rotation.set(0.24, -0.35, 0.56);
      capsule.shellTopMat.color.set('#6E7C61');
      capsule.shellTopMat.emissive.set('#2F4A3A');
      capsule.shellTopMat.emissiveIntensity = 0.28;
      capsule.shellTopMat.opacity = 0.82;
      capsule.shellBotMat.color.set('#EDE5D8');
      capsule.shellBotMat.emissive.set('#D8C8B4');
      capsule.shellBotMat.emissiveIntensity = 0.26;
      capsule.shellBotMat.opacity = 0.86;
      capsule.coreMat.emissive.set('#D8C8B4');
      capsule.coreMat.emissiveIntensity = 0.72;
      capsule.coreMat.opacity = 0.88;
      capsule.seamMat.opacity = 0.94;
      capsule.group.position.y = 0.22;
      heroGroup.add(capsule.group);

      // Soft warm translucent companion glass droplets
      const bubbleMat = track(
        new THREE.MeshPhysicalMaterial({
          color: '#EDE5D8',
          emissive: '#D8C8B4',
          emissiveIntensity: 0.28,
          roughness: 0.1,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.58,
        })
      );
      const bSpecs = [
        { pos: [-1.12, 0.55, 0.25] as const, r: 0.13, speed: 1.1, phase: 0.2 },
        { pos: [1.08, -0.18, 0.4] as const, r: 0.1, speed: 0.95, phase: 1.8 },
      ];
      bSpecs.forEach((b) => {
        const mesh = new THREE.Mesh(track(new THREE.SphereGeometry(b.r, 18, 18)), bubbleMat);
        mesh.position.set(b.pos[0], b.pos[1], b.pos[2]);
        root.add(mesh);
        floaters.push({ mesh, baseY: b.pos[1], speed: b.speed, phase: b.phase, rotSpeed: 0.2 });
      });
    } else {
      // Sculpted 3D Stethoscope above the podium
      const stethGroup = new THREE.Group();
      stethGroup.position.set(0, 0.18, 0);
      stethGroup.scale.setScalar(0.92);

      const tubeMat = track(
        new THREE.MeshPhysicalMaterial({
          color: '#566A42',
          emissive: '#2F4A3A',
          emissiveIntensity: 0.28,
          roughness: 0.2,
          metalness: 0.14,
          clearcoat: 0.95,
          clearcoatRoughness: 0.1,
        })
      );
      const metalMat = track(
        new THREE.MeshPhysicalMaterial({
          color: '#D6B878',
          emissive: '#B89555',
          emissiveIntensity: 0.24,
          roughness: 0.12,
          metalness: 0.72,
          clearcoat: 1.0,
          envMapIntensity: 2.25,
        })
      );
      const diaphragmMat = track(
        new THREE.MeshPhysicalMaterial({
          color: '#F5EFE4',
          emissive: '#D6B878',
          emissiveIntensity: 0.44,
          roughness: 0.1,
          metalness: 0.22,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.9,
        })
      );

      // Left & right curved binaural arms meeting into the Y-junction
      const leftArm = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-0.48, 1.06, 0),
        new THREE.Vector3(-0.62, 0.62, 0.05),
        new THREE.Vector3(-0.44, 0.16, 0.08),
        new THREE.Vector3(0, -0.08, 0.06),
      ]);
      const rightArm = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0.48, 1.06, 0),
        new THREE.Vector3(0.62, 0.62, 0.05),
        new THREE.Vector3(0.44, 0.16, 0.08),
        new THREE.Vector3(0, -0.08, 0.06),
      ]);
      stethGroup.add(
        new THREE.Mesh(track(new THREE.TubeGeometry(leftArm, 36, 0.055, 12, false)), metalMat),
        new THREE.Mesh(track(new THREE.TubeGeometry(rightArm, 36, 0.055, 12, false)), metalMat)
      );

      // Soft botanical ear tips
      const earTipGeo = track(new THREE.SphereGeometry(0.095, 16, 16));
      const leftTip = new THREE.Mesh(earTipGeo, tubeMat);
      leftTip.position.set(-0.45, 1.08, 0);
      leftTip.scale.set(1.15, 0.85, 0.9);
      const rightTip = new THREE.Mesh(earTipGeo, tubeMat);
      rightTip.position.set(0.45, 1.08, 0);
      rightTip.scale.set(1.15, 0.85, 0.9);
      stethGroup.add(leftTip, rightTip);

      // Lower flexible tubing sweeping gracefully to the floating chestpiece
      const flexCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.08, 0.06),
        new THREE.Vector3(0.04, -0.52, 0.08),
        new THREE.Vector3(0.36, -0.82, 0.18),
        new THREE.Vector3(0.76, -0.56, 0.28),
        new THREE.Vector3(0.78, -0.14, 0.26),
      ]);
      stethGroup.add(
        new THREE.Mesh(track(new THREE.TubeGeometry(flexCurve, 44, 0.065, 12, false)), tubeMat)
      );

      // Y-stem collar
      const collar = new THREE.Mesh(track(new THREE.CylinderGeometry(0.095, 0.085, 0.18, 20)), metalMat);
      collar.position.set(0, -0.1, 0.06);
      stethGroup.add(collar);

      // Chestpiece bell + translucent glowing diaphragm
      const chestGroup = new THREE.Group();
      chestGroup.position.set(0.78, -0.08, 0.28);
      chestGroup.rotation.set(Math.PI / 2 - 0.18, -0.15, 0.25);
      chestGroup.add(
        new THREE.Mesh(track(new THREE.CylinderGeometry(0.28, 0.22, 0.14, 28)), metalMat),
        (() => {
          const d = new THREE.Mesh(track(new THREE.CylinderGeometry(0.23, 0.23, 0.04, 28)), diaphragmMat);
          d.position.y = 0.065;
          return d;
        })(),
        (() => {
          const ring = new THREE.Mesh(track(new THREE.TorusGeometry(0.285, 0.025, 10, 36)), metalMat);
          ring.rotation.x = Math.PI / 2;
          ring.position.y = 0.05;
          return ring;
        })()
      );
      stethGroup.add(chestGroup);
      heroGroup.add(stethGroup);

      // 3 small floating medical tablets & glass bubbles orbiting gently
      const tabletMat = track(
        new THREE.MeshPhysicalMaterial({
          color: '#EDE5D8',
          emissive: '#D8C8B4',
          emissiveIntensity: 0.26,
          roughness: 0.16,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.84,
        })
      );
      const bubbleMat = track(
        new THREE.MeshPhysicalMaterial({
          color: '#D8C8B4',
          emissive: '#EDE5D8',
          emissiveIntensity: 0.28,
          roughness: 0.1,
          clearcoat: 1.0,
          transparent: true,
          opacity: 0.56,
        })
      );

      const tablet1 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.18, 0.18, 0.075, 24)), tabletMat);
      tablet1.position.set(-1.12, 0.36, 0.22);
      tablet1.rotation.set(0.7, 0.4, 0.5);
      const tablet2 = new THREE.Mesh(track(new THREE.CylinderGeometry(0.13, 0.13, 0.06, 24)), tabletMat);
      tablet2.position.set(-0.92, -0.45, 0.45);
      tablet2.rotation.set(0.5, -0.6, -0.4);
      const bubble = new THREE.Mesh(track(new THREE.SphereGeometry(0.12, 18, 18)), bubbleMat);
      bubble.position.set(1.16, 0.68, 0.12);

      root.add(tablet1, tablet2, bubble);
      floaters.push(
        { mesh: tablet1, baseY: 0.36, speed: 0.95, phase: 0.4, rotSpeed: 0.35 },
        { mesh: tablet2, baseY: -0.45, speed: 1.25, phase: 1.9, rotSpeed: -0.42 },
        { mesh: bubble, baseY: 0.68, speed: 0.8, phase: 2.7, rotSpeed: 0.15 }
      );
    }

    let raf = 0;
    let paused = document.hidden;
    const onVis = () => {
      paused = document.hidden;
    };
    const onResize = () => {
      if (!container) return;
      const nw = Math.max(200, container.clientWidth || 240);
      const nh = Math.max(180, container.clientHeight || 220);
      camera.aspect = nw / nh;
      camera.updateProjectionMatrix();
      renderer.setSize(nw, nh);
    };
    document.addEventListener('visibilitychange', onVis);
    window.addEventListener('resize', onResize, { passive: true });

    const clock = new THREE.Clock();
    let elapsed = 0;
    const animate = () => {
      raf = window.requestAnimationFrame(animate);
      if (paused) return;
      const dt = Math.min(0.05, clock.getDelta());
      elapsed += dt;

      heroGroup.rotation.y += dt * (kind === 'patient' ? 0.34 : 0.28);
      heroGroup.position.y = Math.sin(elapsed * 1.15) * 0.11;
      podiumGlowRing.scale.setScalar(1 + Math.sin(elapsed * 1.6) * 0.02);

      floaters.forEach((f) => {
        f.mesh.position.y = f.baseY + Math.sin(elapsed * f.speed + f.phase) * 0.11;
        f.mesh.rotation.y += dt * f.rotSpeed;
      });

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(raf);
      document.removeEventListener('visibilitychange', onVis);
      window.removeEventListener('resize', onResize);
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
    };
  }, [kind]);

  if (hidden) return null;

  return (
    <div
      className="relative my-4 flex h-[210px] w-full items-center justify-center rounded-2xl border border-[#D8C8B4]/20 bg-gradient-to-b from-[#EDE5D8]/10 via-transparent to-[#2F4A3A]/20"
      aria-hidden="true"
    >
      <div
        className="pointer-events-none absolute inset-0 rounded-2xl"
        style={{
          background:
            'radial-gradient(58% 60% at 50% 48%, rgba(216, 200, 180, 0.26) 0%, rgba(110, 124, 97, 0.12) 48%, transparent 78%)',
        }}
      />
      <div ref={containerRef} className="relative h-full w-full" />
    </div>
  );
};

export default AuthCardMini3D;
