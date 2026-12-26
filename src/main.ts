import './styles.css';
import {
  decide,
  getOfficer,
  getStudents,
  logEvent,
  missingEntries,
  pendingCount,
  resetDemo,
  setOfficer,
  subscribe,
} from './state/store';
import { answer } from './assistant/answer';
import { buildCsv } from './ui/reports';
import { $, esc } from './ui/html';
import { initUnits, renderAll, setView, toast } from './ui/views';
import type { View } from './ui/views';
import { startStage } from './scene/engine';
import { Sfx } from './scene/sfx';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const sfx = new Sfx();
const story = $('#story');
const chat = $('#chat');
const askInput = $<HTMLInputElement>('#askIn');
const officerSelect = $<HTMLSelectElement>('#officer');

function navigate(view: View, scroll = true): void {
  setView(view);
  if (scroll) $('#workspace').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
}

const progress = (): number => {
  const range = story.offsetHeight - window.innerHeight;
  return range <= 0 ? 0 : window.scrollY / range;
};

const stage = startStage({
  canvas: $<HTMLCanvasElement>('#stage'),
  labelLayer: $('#labels'),
  leaderLayer: $<SVGSVGElement>('#leaders'),
  progress,
  reduced,
  sfx,
  onNavigate: (view) => navigate(view as View),
});

// Story copy fades in from scroll position, not from observers (guide lesson 4).
const copyBlocks = Array.from(document.querySelectorAll<HTMLElement>('[data-from]'));
function updateStory(): void {
  const p = Math.min(1, Math.max(0, progress()));
  for (const el of copyBlocks) {
    const from = Number(el.dataset.from);
    const to = Number(el.dataset.to);
    const fade = 0.07;
    const o = Math.min(1, Math.max(0, Math.min((p - (from - fade)) / fade, (to + fade - p) / fade)));
    el.style.opacity = String(o);
    el.style.transform = `translateY(${(1 - o) * 18}px)`;
  }
}
window.addEventListener('scroll', () => requestAnimationFrame(updateStory), { passive: true });
window.addEventListener('resize', updateStory);

// Hold-to-scan: a 1.2 s hold with a progress ring. The hold is also the first gesture that unlocks sound.
const holdBtn = $<HTMLButtonElement>('#holdBtn');
const ring = $<SVGCircleElement>('#ringFg');
const RING_LENGTH = 2 * Math.PI * 17;
const HOLD_MS = 1200;
let holdStart: number | null = null;
let holdFrame = 0;

function setRing(p: number): void {
  ring.style.strokeDashoffset = String(RING_LENGTH * (1 - p));
}

function holdStep(now: number): void {
  if (holdStart === null) return;
  const p = Math.min(1, (now - holdStart) / HOLD_MS);
  setRing(p);
  if (p >= 1) {
    endHold();
    completeScan();
    return;
  }
  holdFrame = requestAnimationFrame(holdStep);
}

function startHold(): void {
  if (holdStart !== null) return;
  sfx.unlock();
  holdStart = performance.now();
  holdFrame = requestAnimationFrame(holdStep);
}

function endHold(): void {
  holdStart = null;
  cancelAnimationFrame(holdFrame);
  setRing(0);
}

function completeScan(): void {
  const gaps = missingEntries();
  logEvent(getOfficer(), 'Ran a full scan', `${getStudents().length} students checked, ${gaps.length} gaps found`, 'Complete');
  sfx.chime();
  toast(`Scan complete. ${gaps.length} missing entries found.`);
  navigate('missing');
}

holdBtn.addEventListener('pointerdown', (e) => {
  holdBtn.setPointerCapture(e.pointerId);
  startHold();
});
holdBtn.addEventListener('pointerup', endHold);
holdBtn.addEventListener('pointercancel', endHold);
holdBtn.addEventListener('keydown', (e) => {
  if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) {
    e.preventDefault();
    startHold();
  }
});
holdBtn.addEventListener('keyup', (e) => {
  if (e.key === 'Enter' || e.key === ' ') endHold();
});

// Story toggles
const takeApartBtn = $<HTMLButtonElement>('#takeApart');
const blueprintBtn = $<HTMLButtonElement>('#blueprint');
let apart = false;
let blueprint = false;

takeApartBtn.addEventListener('click', () => {
  apart = !apart;
  takeApartBtn.setAttribute('aria-pressed', String(apart));
  stage.setTakeApart(apart ? true : null);
  sfx.unlock();
});
blueprintBtn.addEventListener('click', () => {
  blueprint = !blueprint;
  blueprintBtn.setAttribute('aria-pressed', String(blueprint));
  stage.setBlueprint(blueprint);
});

// Assistant
function sendAsk(text: string): void {
  const clean = text.trim();
  if (!clean) return;
  const before = pendingCount();
  chat.insertAdjacentHTML('beforeend', `<div class="me">${esc(clean)}</div>`);
  chat.insertAdjacentHTML('beforeend', `<div class="bot">${answer(clean)}</div>`);
  askInput.value = '';
  if (pendingCount() > before) toast('Change drafted. A supervisor must approve it before it is saved.');
  chat.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
}

$<HTMLFormElement>('#askForm').addEventListener('submit', (e) => {
  e.preventDefault();
  sendAsk(askInput.value);
});

// Navigation, chips, approvals and CSV: one delegated listener
document.addEventListener('click', (e) => {
  const el = (e.target as Element).closest<HTMLElement>(
    '[data-go],[data-chip],[data-approve],[data-reject],[data-csv]',
  );
  if (!el) return;
  if (el.dataset.go) {
    navigate(el.dataset.go as View);
    return;
  }
  if (el.dataset.chip) {
    sendAsk(el.dataset.chip);
    return;
  }
  if (el.dataset.approve) {
    const status = decide(Number(el.dataset.approve), 'approve');
    toast(status === 'approved' ? 'Change recorded in the results.' : 'Not recorded. The mark changed after the request.');
    return;
  }
  if (el.dataset.reject) {
    decide(Number(el.dataset.reject), 'reject');
    toast('Change rejected and logged.');
    return;
  }
  if (el.dataset.csv) {
    const blob = new Blob([buildCsv()], { type: 'text/csv' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'missing-marks-semester-1.csv';
    a.click();
    URL.revokeObjectURL(a.href);
    logEvent(getOfficer(), 'Exported report', 'Missing marks CSV, semester I', 'Downloaded');
  }
});

document.addEventListener('change', (e) => {
  const t = e.target as HTMLInputElement;
  if (t.dataset.confirm) {
    const btn = document.querySelector<HTMLButtonElement>(`[data-approve="${t.dataset.confirm}"]`);
    if (btn) btn.disabled = !t.checked;
  }
});

$<HTMLInputElement>('#regIn').addEventListener('input', renderAll);
$<HTMLSelectElement>('#unitSel').addEventListener('change', renderAll);
officerSelect.addEventListener('change', () => setOfficer(officerSelect.value));

document.addEventListener('keydown', (e) => {
  const typing = document.activeElement instanceof HTMLInputElement || document.activeElement instanceof HTMLTextAreaElement;
  if (e.key === '/' && !typing) {
    e.preventDefault();
    askInput.focus();
  }
});

const menuBtn = $<HTMLButtonElement>('#menuToggle');
const nav = $('#mainNav');
menuBtn.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuBtn.setAttribute('aria-expanded', String(open));
});

// Boot
initUnits();
subscribe(renderAll);
resetDemo();
navigate('dashboard', false);
updateStory();
