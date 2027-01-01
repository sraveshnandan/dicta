'use client';

import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';

interface LocalAi3DCanvasProps {
  active?: boolean;
}

export function LocalAi3DCanvas({ active = false }: LocalAi3DCanvasProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const activeRef = useRef(active);

  useEffect(() => {
    activeRef.current = active;
  }, [active]);

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'low-power' });
    } catch {
      return;
    }

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    camera.position.set(0, 0.15, 4.3);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    host.appendChild(renderer.domElement);

    const group = new THREE.Group();
    scene.add(group);

    // Inner glowing neural core
    const coreGeo = new THREE.IcosahedronGeometry(0.72, 1);
    const coreMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      wireframe: true,
      transparent: true,
      opacity: 0.72,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    group.add(coreMesh);

    // Solid inner nucleus
    const nucleusGeo = new THREE.OctahedronGeometry(0.36, 0);
    const nucleusMat = new THREE.MeshBasicMaterial({
      color: 0xe85535,
      transparent: true,
      opacity: 0.88,
    });
    const nucleusMesh = new THREE.Mesh(nucleusGeo, nucleusMat);
    group.add(nucleusMesh);

    // Outer air-gapped security shield cage
    const shieldGeo = new THREE.IcosahedronGeometry(1.22, 1);
    const shieldMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.22,
    });
    const shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    group.add(shieldMesh);

    // Orbiting local Wasm token ring (confined inside shield)
    const ringGeo = new THREE.TorusGeometry(1.02, 0.016, 12, 72);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x4ade80,
      transparent: true,
      opacity: 0.45,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.rotation.x = Math.PI / 2.6;
    group.add(ringMesh);

    // Confined local particles
    const count = 48;
    const positions = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / count);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const r = 0.88 + (i % 3) * 0.08;
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);
    }
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const ptsMat = new THREE.PointsMaterial({
      color: 0x4ade80,
      size: 0.055,
      transparent: true,
      opacity: 0.85,
    });
    const ptsMesh = new THREE.Points(ptsGeo, ptsMat);
    group.add(ptsMesh);

    const resize = () => {
      const w = host.clientWidth || 280;
      const h = host.clientHeight || 220;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();

    let pointerX = 0;
    let pointerY = 0;
    const onPointerMove = (e: PointerEvent) => {
      const rect = host.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      pointerX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.6;
      pointerY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.6;
    };
    host.addEventListener('pointermove', onPointerMove, { passive: true });

    let visible = true;
    const io = new IntersectionObserver(
      (entries) => {
        visible = Boolean(entries[0]?.isIntersecting);
      },
      { threshold: 0.05 }
    );
    io.observe(host);

    const ro = new ResizeObserver(resize);
    ro.observe(host);

    let rafId = 0;
    let t = 0;
    const tick = () => {
      rafId = requestAnimationFrame(tick);
      if (!visible) return;
      const speed = reducedMotion ? 0 : activeRef.current ? 0.028 : 0.008;
      t += speed;

      coreMesh.rotation.y += speed * 1.4;
      coreMesh.rotation.x += speed * 0.7;
      nucleusMesh.rotation.y -= speed * 2.1;
      shieldMesh.rotation.y -= speed * 0.5;
      ringMesh.rotation.z += speed * 1.8;
      ptsMesh.rotation.y += speed * 0.9;

      const pulse = activeRef.current && !reducedMotion ? 1 + Math.sin(t * 6) * 0.08 : 1;
      coreMesh.scale.setScalar(pulse);
      nucleusMesh.scale.setScalar(activeRef.current && !reducedMotion ? 1 + Math.cos(t * 8) * 0.14 : 1);

      group.rotation.y += (pointerX - group.rotation.y) * 0.06;
      group.rotation.x += (pointerY - group.rotation.x) * 0.06;

      renderer.render(scene, camera);
    };
    renderer.render(scene, camera);
    if (!reducedMotion) {
      rafId = requestAnimationFrame(tick);
    }

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      ro.disconnect();
      host.removeEventListener('pointermove', onPointerMove);
      coreGeo.dispose();
      coreMat.dispose();
      nucleusGeo.dispose();
      nucleusMat.dispose();
      shieldGeo.dispose();
      shieldMat.dispose();
      ringGeo.dispose();
      ringMat.dispose();
      ptsGeo.dispose();
      ptsMat.dispose();
      renderer.dispose();
      if (renderer.domElement.parentNode === host) {
        host.removeChild(renderer.domElement);
      }
    };
  }, []);

  return (
    <div className="ob-local-3d-wrap" aria-label="3D visualization of local on-device neural speech processing">
      <div ref={hostRef} className="ob-local-3d-canvas" />
      <div className="ob-local-3d-hud">
        <span className="ob-local-3d-pill">3D WASM CORE · AIR-GAPPED</span>
      </div>
    </div>
  );
}
