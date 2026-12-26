import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { buildHelixSpec, createStudioEnvironment } from '../landing3d/dnaGeometry';
import { buildJellyCapsuleGroup } from '../landing3d/capsuleGeometry';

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
 * Full-viewport atmospheric 3D background dedicated exclusively to the Get Started page.
 *   - Left flank:  LARGE translucent liquid-glass 3D DNA double helix extending vertically.
 *   - Right flank: LARGE translucent jelly-like 3D medical capsule immersed in ambient light.
 * Zero 2D dots, zero 2D chromosomes, zero small floating foreground icons.
 * Strictly sits behind the heading & portal-selection cards with soft opacity & depth.
 */
const GetStartedBackdrop3D: React.FC = () => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [hiddenOnReduced, setHiddenOnReduced] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches || !canUseWebGL()) {
      setHiddenOnReduced(true);
      return;
    }

    let cancelled = false;
    let cleanupFn: (() => void) | null = null;

    // Defer WebGL initialization until right after first paint so heading & cards appear instantly
    const deferId = window.setTimeout(() => {
      if (cancelled || !container) return;

      const w = window.innerWidth;
      const h = window.innerHeight;
      const isMobile = w < 768;
      const isTablet = w >= 768 && w < 1100;

      let renderer: THREE.WebGLRenderer;
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: !isMobile,
          alpha: true,
          powerPreference: 'high-performance',
        });
      } catch {
        setHiddenOnReduced(true);
        return;
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 1.6));
      renderer.setSize(w, h);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.18;
      renderer.domElement.style.display = 'block';
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 60);
      camera.position.set(0, 0, isMobile ? 12.8 : 10.6);

      const disposables: Array<{ dispose: () => void }> = [];
      const track = <T extends { dispose: () => void }>(obj: T): T => {
        disposables.push(obj);
        return obj;
      };

      const env = track(createStudioEnvironment(renderer));
      scene.environment = env;

      scene.add(
        new THREE.HemisphereLight('#F7F3EC', '#2F4A3A', 1.6),
        (() => {
          const d = new THREE.DirectionalLight('#EDE5D8', 2.6);
          d.position.set(6, 7, 9);
          return d;
        })(),
        (() => {
          const d = new THREE.DirectionalLight('#6E7C61', 1.85);
          d.position.set(-8, 2, -4);
          return d;
        })(),
        (() => {
          const p = new THREE.PointLight('#D6B878', 4.2, 24);
          p.position.set(4.5, 1.8, 5);
          return p;
        })(),
        (() => {
          const p = new THREE.PointLight('#EDE5D8', 3.0, 20);
          p.position.set(-5, -1, 4.5);
          return p;
        })()
      );

      // ── LEFT SIDE: Large Translucent Liquid-Glass 3D DNA Double Helix ──
      const dnaGroup = new THREE.Group();
      const dnaX = isMobile ? -3.4 : isTablet ? -4.3 : -5.45;
      dnaGroup.position.set(dnaX, 0.0, -1.6);
      dnaGroup.rotation.z = -0.18;
      dnaGroup.scale.setScalar(isMobile ? 0.92 : isTablet ? 1.15 : 1.42);
      scene.add(dnaGroup);

      const helixSpec = buildHelixSpec(isMobile);
      const baseOpacity = isMobile ? 0.34 : isTablet ? 0.46 : 0.62;

      const strandAMat = track(
        new THREE.MeshPhysicalMaterial({
          color: '#566A42',
          emissive: '#2F4A3A',
          emissiveIntensity: 0.24,
          roughness: 0.13,
          metalness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.05,
          transparent: true,
          opacity: baseOpacity,
          envMapIntensity: 2.05,
        })
      );
      const strandBMat = track(
        new THREE.MeshPhysicalMaterial({
          color: '#D6B878',
          emissive: '#B89555',
          emissiveIntensity: 0.2,
          roughness: 0.14,
          metalness: 0.08,
          clearcoat: 1.0,
          clearcoatRoughness: 0.06,
          transparent: true,
          opacity: baseOpacity * 0.92,
          envMapIntensity: 2.05,
        })
      );
      dnaGroup.add(
        new THREE.Mesh(track(new THREE.TubeGeometry(helixSpec.strandACurve, 96, 0.135, 14, false)), strandAMat),
        new THREE.Mesh(track(new THREE.TubeGeometry(helixSpec.strandBCurve, 96, 0.135, 14, false)), strandBMat)
      );

      const rungGeo = track(new THREE.CylinderGeometry(0.044, 0.044, 1, 10));
      const rungMat = track(
        new THREE.MeshPhysicalMaterial({
          color: '#6E7C61',
          roughness: 0.18,
          metalness: 0.06,
          clearcoat: 0.9,
          transparent: true,
          opacity: baseOpacity * 0.78,
        })
      );
      const rungMesh = new THREE.InstancedMesh(rungGeo, rungMat, helixSpec.rungs.length);
      const dummy = new THREE.Object3D();
      helixSpec.rungs.forEach((r, i) => {
        dummy.position.copy(r.midpoint);
        dummy.quaternion.copy(r.quaternion);
        dummy.scale.set(1, r.length, 1);
        dummy.updateMatrix();
        rungMesh.setMatrixAt(i, dummy.matrix);
      });
      rungMesh.instanceMatrix.needsUpdate = true;

      const bondGeo = track(new THREE.SphereGeometry(0.11, 12, 12));
      const bondMat = track(
        new THREE.MeshPhysicalMaterial({
          color: '#EDE5D8',
          roughness: 0.16,
          clearcoat: 1.0,
          transparent: true,
          opacity: baseOpacity * 0.95,
        })
      );
      const bondMesh = new THREE.InstancedMesh(bondGeo, bondMat, helixSpec.rungs.length);
      helixSpec.rungs.forEach((r, i) => {
        dummy.position.copy(r.midpoint);
        dummy.quaternion.identity();
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        bondMesh.setMatrixAt(i, dummy.matrix);
      });
      bondMesh.instanceMatrix.needsUpdate = true;
      dnaGroup.add(rungMesh, bondMesh);

      // ── RIGHT SIDE: Large Translucent Jelly-Like 3D Medical Capsule ──
      const capsule = buildJellyCapsuleGroup(track);
      const capX = isMobile ? 3.45 : isTablet ? 4.35 : 5.4;
      capsule.group.position.set(capX, -0.15, -1.2);
      capsule.group.rotation.set(0.28, -0.35, 0.42);
      capsule.group.scale.setScalar(isMobile ? 1.08 : isTablet ? 1.48 : 1.92);
      capsule.shellTopMat.opacity = isMobile ? 0.34 : isTablet ? 0.46 : 0.62;
      capsule.shellBotMat.opacity = isMobile ? 0.32 : isTablet ? 0.44 : 0.6;
      capsule.coreMat.opacity = isMobile ? 0.3 : isTablet ? 0.42 : 0.56;
      capsule.seamMat.opacity = isMobile ? 0.4 : isTablet ? 0.54 : 0.72;
      scene.add(capsule.group);

      const syncTheme = () => {
        const dark = document.documentElement.classList.contains('dark');
        strandAMat.color.set(dark ? '#6E7C61' : '#4B6756');
        strandBMat.color.set(dark ? '#EDE5D8' : '#D8C8B4');
        capsule.shellTopMat.color.set(dark ? '#6E7C61' : '#4B6756');
        capsule.shellBotMat.color.set(dark ? '#EDE5D8' : '#D8C8B4');
      };
      syncTheme();
      const obs = new MutationObserver(syncTheme);
      obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });

      let raf = 0;
      let paused = document.hidden;
      const onVis = () => {
        paused = document.hidden;
      };
      const onResize = () => {
        const nw = window.innerWidth;
        const nh = window.innerHeight;
        camera.aspect = nw / nh;
        camera.updateProjectionMatrix();
        renderer.setSize(nw, nh);
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, nw < 768 ? 1.25 : 1.6));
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

        // Very slow, calm atmospheric rotation & floating
        dnaGroup.rotation.y += dt * 0.14;
        dnaGroup.position.y = Math.sin(elapsed * 0.48) * 0.24;

        capsule.group.rotation.y -= dt * 0.12;
        capsule.group.rotation.x = 0.28 + Math.sin(elapsed * 0.36) * 0.12;
        capsule.group.position.y = -0.15 + Math.cos(elapsed * 0.42) * 0.26;

        renderer.render(scene, camera);
      };
      animate();

      cleanupFn = () => {
        window.cancelAnimationFrame(raf);
        document.removeEventListener('visibilitychange', onVis);
        window.removeEventListener('resize', onResize);
        obs.disconnect();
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
    }, 35);

    return () => {
      cancelled = true;
      window.clearTimeout(deferId);
      cleanupFn?.();
    };
  }, []);

  if (hiddenOnReduced) return null;

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    />
  );
};

export default GetStartedBackdrop3D;
