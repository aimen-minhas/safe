import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface ThreeCityHeaderProps {
  title: string;
  subtitle: string;
  accentLabel?: string;
}

export const ThreeCityHeader: React.FC<ThreeCityHeaderProps> = ({
  title,
  subtitle,
  accentLabel,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param));
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return true;
      }
    })();

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      return;
    }

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.setSize(container.clientWidth || 800, container.clientHeight || 180);
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.fog = new THREE.FogExp2(0x07090e, 0.055);

    const camera = new THREE.PerspectiveCamera(
      45,
      (container.clientWidth || 800) / (container.clientHeight || 180),
      0.1,
      120
    );
    camera.position.set(0, 6.5, 16);
    camera.lookAt(0, 1.4, 0);

    const cityGroup = new THREE.Group();
    scene.add(cityGroup);

    const gridHelper = new THREE.GridHelper(48, 36, 0x00f5d4, 0x162233);
    (gridHelper.material as THREE.Material).transparent = true;
    (gridHelper.material as THREE.Material).opacity = 0.28;
    cityGroup.add(gridHelper);

    const goldLineMat = new THREE.LineBasicMaterial({
      color: 0xd4af37,
      transparent: true,
      opacity: 0.45,
    });
    const emeraldLineMat = new THREE.LineBasicMaterial({
      color: 0x00f5d4,
      transparent: true,
      opacity: 0.42,
    });
    const bodyMat = new THREE.MeshBasicMaterial({
      color: 0x0b101b,
      transparent: true,
      opacity: 0.72,
    });

    const geometries: THREE.BufferGeometry[] = [];
    const blockCount = 34;

    for (let i = 0; i < blockCount; i++) {
      const angle = (i / blockCount) * Math.PI * 2;
      const ring = i % 2 === 0 ? 5.2 + (i % 5) * 1.4 : 8.5 + (i % 4) * 1.8;
      const x = Math.cos(angle) * ring * 1.45;
      const z = Math.sin(angle) * ring * 0.85 - 2;
      const w = 0.8 + (i % 3) * 0.45;
      const d = 0.8 + ((i + 1) % 3) * 0.45;
      const h = 1.6 + ((i * 7) % 11) * 0.48;

      const towerGroup = new THREE.Group();
      const boxGeo = new THREE.BoxGeometry(w, h, d);
      const edgesGeo = new THREE.EdgesGeometry(boxGeo);
      geometries.push(boxGeo, edgesGeo);

      const coreMesh = new THREE.Mesh(boxGeo, bodyMat);
      coreMesh.position.y = h / 2;
      const wireMesh = new THREE.LineSegments(
        edgesGeo,
        i % 3 === 0 ? emeraldLineMat : goldLineMat
      );
      wireMesh.position.y = h / 2;

      const spireGeo = new THREE.CylinderGeometry(0.02, 0.06, 0.55, 6);
      geometries.push(spireGeo);
      const spireMesh = new THREE.Mesh(spireGeo, bodyMat);
      spireMesh.position.y = h + 0.275;

      towerGroup.add(coreMesh, wireMesh, spireMesh);
      towerGroup.position.set(x, 0, z);
      cityGroup.add(towerGroup);
    }

    let frameId = 0;
    let disposed = false;
    const clock = new THREE.Clock();

    const afterDraw = (cb: () => void) => {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    };

    const tick = () => {
      if (disposed) return;
      const dt = clock.getDelta();
      if (!prefersReducedMotion) {
        cityGroup.rotation.y += dt * 0.085;
      }
      renderer.render(scene, camera);
      if (prefersReducedMotion) return;
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    };

    const onResize = () => {
      if (!container || disposed) return;
      const w = container.clientWidth || 800;
      const h = container.clientHeight || 180;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };

    window.addEventListener('resize', onResize);
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', onResize);
      geometries.forEach((g) => g.dispose());
      goldLineMat.dispose();
      emeraldLineMat.dispose();
      bodyMat.dispose();
      (gridHelper.material as THREE.Material).dispose();
      gridHelper.geometry.dispose();
      renderer.dispose();
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[#D4AF37]/25 bg-[#090C14]">
      <div
        ref={mountRef}
        className="pointer-events-none absolute inset-0 h-full w-full opacity-85"
        aria-hidden="true"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#07090E]/95 via-[#07090E]/65 to-[#07090E]/35" />
      <div className="relative z-10 flex flex-col justify-between gap-3 px-6 py-6 sm:flex-row sm:items-end">
        <div className="max-w-2xl">
          {accentLabel && (
            <p className="mb-1.5 text-xs font-medium tracking-wide text-[#00F5D4]">
              {accentLabel}
            </p>
          )}
          <h1 className="font-display text-2xl font-semibold tracking-tight text-white sm:text-3xl [text-wrap:balance]">
            {title}
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{subtitle}</p>
        </div>
      </div>
    </div>
  );
};
