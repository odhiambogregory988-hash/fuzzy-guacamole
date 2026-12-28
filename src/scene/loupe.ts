import * as THREE from 'three';
import { traceContours } from './tracer';

export type PartKey = 'lens' | 'rim' | 'collar' | 'handle';

export interface Part {
  key: PartKey;
  mesh: THREE.Mesh;
  edges: THREE.LineSegments;
  base: THREE.Vector3;
  lift: THREE.Vector3;
  order: number;
}

export interface Loupe {
  root: THREE.Group;
  parts: Part[];
  setExplode(amount: number): void;
  setBlueprint(on: boolean): void;
}

// --- 2D signed-distance helpers (units are millimetres) ---
const sdCapsule = (x: number, y: number, ax: number, ay: number, bx: number, by: number, r: number): number => {
  const pax = x - ax, pay = y - ay, bax = bx - ax, bay = by - ay;
  const h = Math.min(1, Math.max(0, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
};
const sdCircle = (x: number, y: number, cx: number, cy: number, r: number): number => Math.hypot(x - cx, y - cy) - r;
const smoothMin = (a: number, b: number, k: number): number => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

const ease = (x: number): number => {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
};

/** Brushed direction texture, generated at boot (no image files). */
function brushedTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.fillStyle = '#808080';
    g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const v = Math.floor(110 + Math.random() * 90);
      g.strokeStyle = `rgba(${v},${v},${v},0.35)`;
      const y = Math.random() * 256;
      g.beginPath();
      g.moveTo(0, y);
      g.lineTo(256, y + (Math.random() - 0.5) * 2);
      g.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

/** Handle outline: a capsule smooth-unioned with a knob, traced then extruded with a 0.05 mm bevel. */
function handleGeometry(): THREE.ExtrudeGeometry {
  const field = (x: number, y: number): number =>
    smoothMin(sdCapsule(x, y, 0, -26, 0, -76, 6.5), sdCircle(x, y, 0, -82, 9), 3);
  const loops = traceContours(field, -16, -96, 16, -18, 0.35);
  const outline = loops.slice().sort((a, b) => b.length - a.length)[0];
  if (!outline) throw new Error('Handle outline could not be traced');
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 4,
    bevelEnabled: true,
    bevelThickness: 0.05,
    bevelSize: 0.05,
    bevelSegments: 3,
    curveSegments: 12,
  });
  geo.translate(0, 0, -2);
  return geo;
}

export function buildLoupe(): Loupe {
  const satin = new THREE.MeshPhysicalMaterial({
    color: 0xa6a29c,
    metalness: 1,
    roughness: 0.3,
    anisotropy: 0.8,
    anisotropyMap: brushedTexture(),
  });
  // Maseno gold for the polished edges (placeholder palette; swap for the official one)
  const polished = new THREE.MeshPhysicalMaterial({ color: 0xc9a24a, metalness: 1, roughness: 0.08 });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    metalness: 0,
    roughness: 0.04,
    transmission: 1,
    thickness: 1.2,
    ior: 1.5,
    envMapIntensity: 1.4,
  });
  const edgeMaterial = new THREE.LineBasicMaterial({ color: 0xc9a24a });

  const root = new THREE.Group();
  const parts: Part[] = [];

  const add = (
    key: PartKey,
    geometry: THREE.BufferGeometry,
    material: THREE.Material | THREE.Material[],
    position: THREE.Vector3,
    lift: THREE.Vector3,
    order: number,
  ): void => {
    const mesh = new THREE.Mesh(geometry, material);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geometry, 30), edgeMaterial);
    mesh.position.copy(position);
    edges.position.copy(position);
    edges.visible = false;
    root.add(mesh, edges);
    parts.push({ key, mesh, edges, base: position.clone(), lift, order });
  };

  const lensGeo = new THREE.CylinderGeometry(20, 20, 1.4, 96);
  lensGeo.rotateX(Math.PI / 2);
  add('lens', lensGeo, glass, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 24), 1.0);

  add('rim', new THREE.TorusGeometry(22, 2.4, 24, 128), satin, new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 12), 0.7);

  add(
    'collar',
    new THREE.CylinderGeometry(7.5, 7.5, 8, 48),
    polished,
    new THREE.Vector3(0, -27, 0),
    new THREE.Vector3(0, -6, -14),
    0.4,
  );

  add('handle', handleGeometry(), [satin, polished], new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, -14, -26), 0.1);

  return {
    root,
    parts,
    setExplode(amount: number): void {
      for (const p of parts) {
        const delay = (1 - p.order) * 0.42; // top parts leave first, come back last
        const t = ease((amount - delay) / 0.58);
        const x = p.base.x + p.lift.x * t;
        const y = p.base.y + p.lift.y * t;
        const z = p.base.z + p.lift.z * t;
        p.mesh.position.set(x, y, z);
        p.edges.position.set(x, y, z);
      }
    },
    setBlueprint(on: boolean): void {
      for (const p of parts) {
        p.mesh.visible = !on;
        p.edges.visible = on;
      }
    },
  };
}
