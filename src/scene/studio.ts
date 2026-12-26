import * as THREE from 'three';

/** A tiny photo studio: dark room, one off-axis softbox, two strip lights. Baked to an environment map. */
export function buildStudio(): THREE.Scene {
  const s = new THREE.Scene();
  s.add(
    new THREE.Mesh(
      new THREE.SphereGeometry(60, 32, 16),
      new THREE.MeshBasicMaterial({ color: 0x0b1113, side: THREE.BackSide }),
    ),
  );

  const panel = (w: number, h: number, x: number, y: number, z: number, intensity: number): void => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(intensity, intensity, intensity * 0.92), side: THREE.DoubleSide }),
    );
    m.position.set(x, y, z);
    m.lookAt(0, 0, 0);
    s.add(m);
  };

  panel(22, 14, -22, 20, 20, 3.2); // key softbox, off-axis
  panel(2.4, 34, 30, 4, 12, 7); // strip light
  panel(2.4, 34, -30, 4, -12, 5); // second strip light
  return s;
}
