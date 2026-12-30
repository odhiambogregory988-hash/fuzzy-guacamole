import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { buildLoupe } from './loupe';
import type { PartKey } from './loupe';
import { buildStudio } from './studio';
import { GRAIN } from './grain';
import type { Sfx } from './sfx';

export interface StageOptions {
  canvas: HTMLCanvasElement;
  story: HTMLElement;
  labelLayer: HTMLElement;
  leaderLayer: SVGSVGElement;
  /** Raw scroll progress: 0 at the top of the story, 1 at its end. Above 1 the story is off screen. */
  progress: () => number;
  reduced: boolean;
  sfx: Sfx;
  onNavigate: (view: string) => void;
}

export interface Stage {
  setBlueprint(on: boolean): void;
  /** true = take the object apart, null = follow the scroll again. */
  setTakeApart(on: boolean | null): void;
  /** Pulses the 3D object while a full scan is running. */
  setScanning(on: boolean): void;
  /** Resolves when shaders are compiled and the first frame is scheduled. */
  ready: Promise<void>;
}

interface Cue {
  at: number;
  frame: number; // visible height in mm
  polar: number; // camera tilt in degrees
  targetY: number;
  explode: number;
  timeScale: number;
}

/** Camera script: cues pinned to scroll positions. The engine blends between them. */
const CUES: readonly Cue[] = [
  { at: 0, frame: 120, polar: 12, targetY: -28, explode: 0, timeScale: 1 },
  { at: 0.4, frame: 44, polar: 6, targetY: 0, explode: 0, timeScale: 1 / 12 }, // close-up, slow motion
  { at: 0.7, frame: 132, polar: 58, targetY: -28, explode: 1, timeScale: 1 }, // apart
  { at: 1, frame: 120, polar: 12, targetY: -28, explode: 0, timeScale: 1 }, // back together
];

const LABELS: ReadonlyArray<{ key: PartKey; text: string; view: string; side: 'left' | 'right'; row: number }> = [
  { key: 'lens', text: 'Search by reg number', view: 'student', side: 'left', row: 0 },
  { key: 'rim', text: 'Search by unit', view: 'unit', side: 'left', row: 1 },
  { key: 'collar', text: 'Approval queue', view: 'approvals', side: 'right', row: 0 },
  { key: 'handle', text: 'Missing marks', view: 'missing', side: 'right', row: 1 },
];

const SVG_NS = 'http://www.w3.org/2000/svg';
const smoothstep = (t: number): number => t * t * (3 - 2 * t);

function sampleCue(p: number): Cue {
  if (p <= CUES[0].at) return CUES[0];
  for (let i = 0; i < CUES.length - 1; i++) {
    const a = CUES[i];
    const b = CUES[i + 1];
    if (p <= b.at) {
      const t = smoothstep((p - a.at) / (b.at - a.at));
      const mix = (x: number, y: number): number => x + (y - x) * t;
      return {
        at: p,
        frame: mix(a.frame, b.frame),
        polar: mix(a.polar, b.polar),
        targetY: mix(a.targetY, b.targetY),
        explode: mix(a.explode, b.explode),
        timeScale: mix(a.timeScale, b.timeScale),
      };
    }
  }
  return CUES[CUES.length - 1];
}

export function startStage(o: StageOptions): Stage {
  const renderer = new THREE.WebGLRenderer({
    canvas: o.canvas,
    antialias: false, // MSAA lives on the render target instead
    powerPreference: 'high-performance',
  });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b1417);
  const camera = new THREE.PerspectiveCamera(30, 1, 1, 1000);

  // Lighting comes only from the baked studio. There are no direct lights.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(buildStudio(), 0.03).texture;

  const loupe = buildLoupe();
  scene.add(loupe.root);

  let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.75);
  const composer = new EffectComposer(
    renderer,
    new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }),
  );
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.35, 0.4, 0.92); // high threshold: glints only
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grain = new ShaderPass(GRAIN);
  composer.addPass(grain);

  const size = { w: 1, h: 1 };
  const resize = (): void => {
    size.w = window.innerWidth;
    size.h = window.innerHeight;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(size.w, size.h, false);
    composer.setPixelRatio(pixelRatio);
    composer.setSize(size.w, size.h);
    camera.aspect = size.w / size.h;
    camera.updateProjectionMatrix();
    o.leaderLayer.setAttribute('viewBox', `0 0 ${size.w} ${size.h}`);
    // Place each label box on its row, then attach its leader line to the box edge, mid-height.
    for (const row of labelRows) {
      const ly = size.h * (0.34 + row.def.row * 0.22);
      row.button.style.top = `${ly}px`;
      row.ax = row.def.side === 'left' ? row.button.offsetLeft + row.button.offsetWidth : row.button.offsetLeft;
      row.line.setAttribute('x1', String(row.ax));
      row.line.setAttribute('y1', String(ly));
    }
  };

  // Labels are DOM elements, so they stay keyboard-accessible.
  const partByKey = new Map(loupe.parts.map((p) => [p.key, p]));
  const labelRows = LABELS.map((def) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = `stage-label ${def.side}`;
    button.textContent = def.text;
    button.addEventListener('click', () => o.onNavigate(def.view));
    o.labelLayer.append(button);
    const line = document.createElementNS(SVG_NS, 'line');
    line.setAttribute('class', 'leader');
    o.leaderLayer.append(line);
    return { def, button, line, part: partByKey.get(def.key), ax: 0 };
  });

  // Labels show only in the apart beat, and never on phones (CSS hides them under 760 px).
  const narrow = window.matchMedia('(max-width: 760px)');
  let labelsShown = false;
  const setLabelsShown = (on: boolean): void => {
    if (on === labelsShown) return;
    labelsShown = on;
    o.labelLayer.classList.toggle('show', on);
    o.leaderLayer.classList.toggle('show', on);
  };

  // Pointer position is sampled once per animation frame, not on every event.
  let rawPointerX = 0;
  let rawPointerY = 0;
  let pointerX = 0;
  let pointerY = 0;
  window.addEventListener(
    'pointermove',
    (e) => {
      rawPointerX = e.clientX;
      rawPointerY = e.clientY;
    },
    { passive: true },
  );

  const live = {
    frame: CUES[0].frame,
    polar: CUES[0].polar,
    targetY: CUES[0].targetY,
    timeScale: CUES[0].timeScale,
  };
  let explode = 0;
  let manual: number | null = null;
  let scanGoal = 0;
  let scanAmount = 0;
  let time = 0;
  let lastBeat = -1;
  let last = performance.now();
  let fpsAcc = 0;
  let fpsFrames = 0;
  let storyVisible = !('IntersectionObserver' in window);
  let running = false;
  let frameId = 0;
  const tmp = new THREE.Vector3();
  const tmpEuler = new THREE.Euler();
  const damp = (k: number, dt: number): number => (o.reduced ? 1 : 1 - Math.exp(-dt * k));

  // Runs only while labels are visible: the story is on screen, the apart beat is active and the screen is wide.
  const updateLabels = (): void => {
    for (const row of labelRows) {
      if (!row.part) continue;
      row.part.mesh.getWorldPosition(tmp).project(camera);
      row.line.setAttribute('x2', ((tmp.x * 0.5 + 0.5) * size.w).toFixed(1));
      row.line.setAttribute('y2', ((-tmp.y * 0.5 + 0.5) * size.h).toFixed(1));
    }
  };

  const frame = (now: number): void => {
    frameId = 0;
    if (!running) return;
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;

    const raw = o.progress();
    if (raw > 1.02) {
      // The final copy has faded; avoid rendering until the story leaves view.
      setLabelsShown(false);
      frameId = requestAnimationFrame(frame);
      return;
    }

    const cue = sampleCue(Math.min(1, Math.max(0, raw)));
    const k = damp(5, dt);
    live.frame += (cue.frame - live.frame) * k;
    live.polar += (cue.polar - live.polar) * k;
    live.targetY += (cue.targetY - live.targetY) * k;
    live.timeScale += (cue.timeScale - live.timeScale) * k;

    const goal = manual ?? cue.explode;
    explode += (goal - explode) * k;

    // Sample pointer once per frame; constant damping feels consistent at any frame rate.
    const targetPX = (rawPointerX / size.w) * 2 - 1;
    const targetPY = (rawPointerY / size.h) * 2 - 1;
    const kp = o.reduced ? 0.5 : 0.15;
    pointerX += (targetPX - pointerX) * kp;
    pointerY += (targetPY - pointerY) * kp;

    scanAmount += (scanGoal - scanAmount) * damp(6, dt);

    time += dt * live.timeScale;
    const beat = Math.floor(time * 6);
    if (Math.abs(goal - explode) > 0.02 && beat !== lastBeat) o.sfx.tick();
    lastBeat = beat;

    const motion = o.reduced ? 0 : 1;
    tmpEuler.set(
      pointerY * 0.35 + Math.sin(time * 0.37) * 0.04 * motion,
      pointerX * 0.6 + Math.sin(time * 0.5) * 0.18 * motion,
      0
    );
    loupe.root.rotation.copy(tmpEuler);
    scene.environmentRotation.copy(tmpEuler.set(pointerY * 0.45, -pointerX * 0.8, 0));
    loupe.root.scale.setScalar(1 + scanAmount * 0.035 * Math.sin(time * 9) * motion);
    bloom.strength = 0.35 + scanAmount * 0.45;
    loupe.setExplode(explode);

    // Frame by size, not distance: "fit N mm on screen" works on a phone and a monitor alike.
    const height = Math.max(live.frame, 66 / camera.aspect);
    const dist = height / 2 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const pol = THREE.MathUtils.degToRad(live.polar);
    camera.position.set(0, live.targetY + Math.sin(pol) * dist, Math.cos(pol) * dist);
    camera.lookAt(0, live.targetY, 0);

    grain.uniforms.uTime.value = time;
    const showLabels = explode > 0.05 && !narrow.matches;
    setLabelsShown(showLabels);
    if (showLabels) updateLabels();
    composer.render(dt);

    // Adaptive quality: drop resolution first, then bloom, if frame rate falls under 40 fps.
    fpsAcc += dt;
    fpsFrames += 1;
    if (fpsAcc >= 2) {
      const fps = fpsFrames / fpsAcc;
      fpsAcc = 0;
      fpsFrames = 0;
      if (fps < 40) {
        if (pixelRatio > 1) {
          pixelRatio = 1;
          resize();
        } else {
          bloom.enabled = false;
        }
      }
    }
    if (running) frameId = requestAnimationFrame(frame);
  };

  const startAnimation = (): void => {
    if (running || !storyVisible || document.hidden) return;
    running = true;
    last = performance.now();
    frameId = requestAnimationFrame(frame);
  };
  const stopAnimation = (): void => {
    running = false;
    cancelAnimationFrame(frameId);
    frameId = 0;
  };
  const updateAnimationVisibility = (): void => {
    if (storyVisible && !document.hidden) startAnimation();
    else stopAnimation();
  };

  resize();
  window.addEventListener('resize', resize);
  narrow.addEventListener('change', resize);
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(([entry]) => {
      storyVisible = entry.isIntersecting;
      updateAnimationVisibility();
    });
    observer.observe(o.story);
  }
  document.addEventListener('visibilitychange', updateAnimationVisibility);
  // Compile shaders asynchronously after the workspace is visible to avoid a first-frame hitch.
  const ready = renderer
    .compileAsync(scene, camera)
    .catch(() => undefined)
    .then(() => {
      updateAnimationVisibility();
    });

  return {
    setBlueprint: (on) => loupe.setBlueprint(on),
    setTakeApart: (on) => {
      manual = on === null ? null : on ? 1 : 0;
    },
    setScanning: (on) => {
      scanGoal = on ? 1 : 0;
    },
    ready,
  };
}
