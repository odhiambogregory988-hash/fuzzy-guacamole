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
import { UNITS } from './data/seed';
import { answer } from './assistant/answer';
import { buildCsv } from './ui/reports';
import { $, esc } from './ui/html';
import { initUnits, renderAll, setView, toast } from './ui/views';
import type { View } from './ui/views';
import type { Stage } from './scene/engine';
import { Sfx } from './scene/sfx';

const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const sfx = new Sfx();
const story = $('#story');
const chat = $('#chat');
const initialChat = chat.innerHTML;
const askInput = $<HTMLInputElement>('#askIn');
const officerSelect = $<HTMLSelectElement>('#officer');

function navigate(view: View, scroll = true): void {
  setView(view);
  if (!scroll) return;
  const header = document.querySelector<HTMLElement>('.site-header');
  const workspace = $('#workspace');
  const top = workspace.getBoundingClientRect().top + window.scrollY - (header?.offsetHeight ?? 0) - 12;
  window.scrollTo({ top: Math.max(0, top), behavior: reduced ? 'auto' : 'smooth' });
}

const progress = (): number => {
  const range = story.offsetHeight - window.innerHeight;
  return range <= 0 ? 0 : window.scrollY / range;
};

let stage: Stage | null = null;

// Three.js is the largest dependency. Load it after the workspace UI initialises so the
// app is interactive sooner, and keep it in its own long-lived cache entry.
async function initStage(): Promise<void> {
  const fallback = document.querySelector<HTMLElement>('#webglFallback');
  try {
    const { startStage } = await import('./scene/engine');
    const instance = startStage({
      canvas: $<HTMLCanvasElement>('#stage'),
      story,
      labelLayer: $('#labels'),
      leaderLayer: $<SVGSVGElement>('#leaders'),
      progress,
      reduced,
      sfx,
      onNavigate: (view) => navigate(view as View),
    });
    stage = instance;
    if (scanRunning) instance.setScanning(true);
    if (apart) instance.setTakeApart(true);
    if (blueprint) instance.setBlueprint(true);
  } catch (err) {
    console.error('3D stage unavailable:', err);
    if (fallback) fallback.hidden = false;
  }
}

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
let storyFrame = 0;
function scheduleStoryUpdate(): void {
  if (storyFrame) return;
  storyFrame = requestAnimationFrame(() => {
    storyFrame = 0;
    updateStory();
  });
}
window.addEventListener('scroll', scheduleStoryUpdate, { passive: true });
window.addEventListener('resize', scheduleStoryUpdate);

// Hold-to-scan: a 1.2 s hold with a progress ring. The hold is also the first gesture that unlocks sound.
const holdBtn = $<HTMLButtonElement>('#holdBtn');
const ring = $<SVGCircleElement>('#ringFg');
const RING_LENGTH = 2 * Math.PI * 17;
const HOLD_MS = 1200;
let holdStart: number | null = null;
let holdFrame = 0;
let scanRunning = false;

const scanOverlay = $('#scanOverlay');
const scanBar = $('#scanBar');
const scanStudents = $('#scanStudents');
const scanUnits = $('#scanUnits');
const scanGaps = $('#scanGaps');
const scanStep = $('#scanStep');

function setRing(p: number): void {
  ring.style.strokeDashoffset = String(RING_LENGTH * (1 - p));
}

function runScanSequence(done: () => void): void {
  const students = getStudents().length;
  const units = Object.keys(UNITS).length;
  const gaps = missingEntries().length;
  scanRunning = true;
  scanOverlay.classList.add('show');
  scanOverlay.setAttribute('aria-hidden', 'false');
  stage?.setScanning(true);
  scanStep.textContent = 'Opening records…';
  scanBar.style.width = '0%';
  scanStudents.textContent = '0';
  scanUnits.textContent = '0';
  scanGaps.textContent = '0';

  const duration = reduced ? 550 : 1700;
  const start = performance.now();
  const tick = (now: number): void => {
    const p = Math.min(1, (now - start) / duration);
    const eased = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
    scanBar.style.width = `${(eased * 100).toFixed(1)}%`;
    scanStudents.textContent = String(Math.round(eased * students));
    scanUnits.textContent = String(Math.round(eased * units));
    scanGaps.textContent = String(Math.round(eased * gaps));
    scanStep.textContent =
      p < 0.35
        ? 'Opening records…'
        : p < 0.7
          ? 'Checking CAT and exam marks…'
          : p < 0.95
            ? 'Cross-checking unit registrations…'
            : 'Compiling the missing-marks report…';
    if (p < 1) {
      requestAnimationFrame(tick);
      return;
    }
    scanStudents.textContent = String(students);
    scanUnits.textContent = String(units);
    scanGaps.textContent = String(gaps);
    sfx.chime();
    scanOverlay.classList.remove('show');
    scanOverlay.setAttribute('aria-hidden', 'true');
    stage?.setScanning(false);
    scanRunning = false;
    done();
  };
  requestAnimationFrame(tick);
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
  if (holdStart !== null || scanRunning) return;
  sfx.unlock();
  holdStart = performance.now();
  stage?.setScanning(true);
  holdFrame = requestAnimationFrame(holdStep);
}

function endHold(): void {
  holdStart = null;
  cancelAnimationFrame(holdFrame);
  setRing(0);
  if (!scanRunning) stage?.setScanning(false);
}

function completeScan(): void {
  if (scanRunning) return;
  const gaps = missingEntries();
  logEvent(getOfficer(), 'Ran a full scan', `${getStudents().length} students checked, ${gaps.length} gaps found`, 'Complete');
  runScanSequence(() => {
    toast(`Scan complete. ${gaps.length} missing entries found.`);
    navigate('missing');
  });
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
window.addEventListener('blur', endHold);

// Story toggles
const takeApartBtn = $<HTMLButtonElement>('#takeApart');
const blueprintBtn = $<HTMLButtonElement>('#blueprint');
let apart = false;
let blueprint = false;

takeApartBtn.addEventListener('click', () => {
  apart = !apart;
  takeApartBtn.setAttribute('aria-pressed', String(apart));
  stage?.setTakeApart(apart ? true : null);
  sfx.unlock();
});
blueprintBtn.addEventListener('click', () => {
  blueprint = !blueprint;
  blueprintBtn.setAttribute('aria-pressed', String(blueprint));
  stage?.setBlueprint(blueprint);
});

// Assistant
function sendAsk(text: string): void {
  const clean = text.trim();
  if (!clean) return;
  const before = pendingCount();
  chat.insertAdjacentHTML('beforeend', `<div class="me">${esc(clean)}</div>`);
  const bot = document.createElement('div');
  bot.className = 'bot thinking';
  bot.innerHTML =
    '<span class="thinking-dots" aria-hidden="true"><span></span><span></span><span></span></span><span>Checking records…</span>';
  chat.append(bot);
  askInput.value = '';
  chat.lastElementChild?.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  window.setTimeout(() => {
    if (!bot.isConnected) return;
    bot.classList.remove('thinking');
    bot.innerHTML = answer(clean);
    if (pendingCount() > before) toast('Change drafted. A supervisor must approve it before it is saved.');
    bot.scrollIntoView({ block: 'nearest', behavior: reduced ? 'auto' : 'smooth' });
  }, reduced ? 120 : 650);
}

const askBtn = $<HTMLButtonElement>('#askBtn');
let askTickTimer = 0;
function flashAskButton(): void {
  askBtn.textContent = '✓ Received';
  askBtn.classList.add('sent');
  window.clearTimeout(askTickTimer);
  askTickTimer = window.setTimeout(() => {
    askBtn.textContent = 'Ask';
    askBtn.classList.remove('sent');
  }, 1400);
}

$<HTMLFormElement>('#askForm').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!askInput.value.trim()) return;
  sendAsk(askInput.value);
  flashAskButton();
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

const regIn = $<HTMLInputElement>('#regIn');
const regHint = $('#regHint');
function updateRegHint(): void {
  const value = regIn.value.trim();
  regHint.className = 'field-hint';
  regIn.removeAttribute('aria-invalid');
  if (!value) {
    regHint.textContent = 'Format: MSU/BIT/21/001';
    return;
  }
  if (/^MSU\/[A-Z]{2,4}\/\d{2}\/\d{3}$/i.test(value)) {
    regHint.classList.add('ok');
    regHint.textContent = '✓ Format looks right';
  } else {
    regHint.classList.add('warn');
    regHint.textContent = 'Use the full format, e.g. MSU/BIT/21/001';
    regIn.setAttribute('aria-invalid', 'true');
  }
}
regIn.addEventListener('input', () => {
  renderAll();
  updateRegHint();
});
updateRegHint();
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

// Sound toggle
const soundBtn = $<HTMLButtonElement>('#soundToggle');
function syncSoundButton(): void {
  soundBtn.textContent = sfx.muted ? 'Sound off' : 'Sound on';
  soundBtn.setAttribute('aria-pressed', String(!sfx.muted));
  soundBtn.title = sfx.muted ? 'Unmute demo sounds' : 'Mute demo sounds';
}
soundBtn.addEventListener('click', () => {
  sfx.setMuted(!sfx.muted);
  if (!sfx.muted) sfx.unlock();
  syncSoundButton();
});
syncSoundButton();

// Guided walkthrough
type WalkthroughStep = {
  title: string;
  text: string;
  run: () => void;
};

const walkthroughBtn = $<HTMLButtonElement>('#walkthroughBtn');
const walkthroughPanel = $('#walkthroughPanel');
const walkthroughRail = $<HTMLOListElement>('#walkthroughRail');
const walkthroughProgress = $('#walkthroughProgress');
const walkthroughStepTitle = $('#walkthroughStepTitle');
const walkthroughStepText = $('#walkthroughStepText');
const walkthroughNext = $<HTMLButtonElement>('#walkthroughNext');
const walkthroughClose = $<HTMLButtonElement>('#walkthroughClose');
let walkthroughIndex = 0;

const walkthroughSteps: WalkthroughStep[] = [
  {
    title: 'Scan all records',
    text: 'Checks every student result for missing CAT and exam entries.',
    run: () => completeScan(),
  },
  {
    title: 'Ask about a unit',
    text: 'Shows missing marks for a selected unit in plain language.',
    run: () => {
      navigate('dashboard');
      sendAsk('Show students with missing marks in BIT 201');
    },
  },
  {
    title: 'Draft a mark change',
    text: 'Creates a proposed CAT mark update for review. Nothing is saved until it is approved.',
    run: () => {
      navigate('dashboard');
      sendAsk('Enter 18 as CAT for MSU/BIT/21/004 in BIT 204');
    },
  },
  {
    title: 'Review and approve',
    text: 'Opens the approval queue where an officer confirms or rejects a drafted change.',
    run: () => navigate('approvals'),
  },
  {
    title: 'View the audit trail',
    text: 'Shows every scan, draft and approval decision in a single activity log.',
    run: () => navigate('activity'),
  },
];

for (const [index, step] of walkthroughSteps.entries()) {
  const item = document.createElement('li');
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.walkthroughStep = String(index);
  button.setAttribute('aria-label', `Step ${index + 1}: ${step.title}`);
  button.append(document.createElement('span'));
  item.append(button);
  walkthroughRail.append(item);
}

function renderWalkthrough(): void {
  const step = walkthroughSteps[walkthroughIndex];
  walkthroughProgress.textContent = `Step ${walkthroughIndex + 1} of ${walkthroughSteps.length}`;
  walkthroughStepTitle.textContent = step.title;
  walkthroughStepText.textContent = step.text;
  walkthroughNext.textContent = walkthroughIndex === walkthroughSteps.length - 1 ? 'Finish' : 'Next step';
  walkthroughRail.querySelectorAll<HTMLButtonElement>('button').forEach((button, index) => {
    button.classList.toggle('done', index < walkthroughIndex);
    if (index === walkthroughIndex) button.setAttribute('aria-current', 'step');
    else button.removeAttribute('aria-current');
  });
}

function setWalkthroughOpen(open: boolean, focusToggle = false): void {
  walkthroughPanel.hidden = !open;
  walkthroughBtn.setAttribute('aria-expanded', String(open));
  if (open) renderWalkthrough();
  else if (focusToggle) walkthroughBtn.focus();
}

walkthroughBtn.addEventListener('click', () => setWalkthroughOpen(walkthroughPanel.hidden));
walkthroughClose.addEventListener('click', () => setWalkthroughOpen(false, true));

walkthroughRail.addEventListener('click', (e) => {
  const button = (e.target as Element).closest<HTMLButtonElement>('[data-walkthrough-step]');
  if (!button) return;
  walkthroughIndex = Number(button.dataset.walkthroughStep);
  renderWalkthrough();
});

walkthroughNext.addEventListener('click', () => {
  const step = walkthroughSteps[walkthroughIndex];
  if (walkthroughIndex === walkthroughSteps.length - 1) setWalkthroughOpen(false);
  else {
    walkthroughIndex += 1;
    renderWalkthrough();
  }
  step.run();
});

$('#resetDemoBtn').addEventListener('click', () => {
  resetDemo();
  chat.innerHTML = initialChat;
  walkthroughIndex = 0;
  renderWalkthrough();
  navigate('dashboard');
  toast('Demo data reset. Sample records and the approval queue have been restored.');
});

document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !walkthroughPanel.hidden) setWalkthroughOpen(false, true);
});

// Unlock audio on the first interaction.
window.addEventListener('pointerdown', () => sfx.unlock(), { once: true, passive: true });

// Boot: initialise the workspace first, then start the 3D stage in the background.
initUnits();
subscribe(renderAll);
resetDemo();
navigate('dashboard', false);
updateStory();
const boot = $('#boot');
window.requestAnimationFrame(() => {
  boot.classList.add('done');
  window.requestAnimationFrame(() => void initStage());
});
