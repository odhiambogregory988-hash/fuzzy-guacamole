import { FIELD_RULES, OFFICERS, PROGRAMMES, UNITS } from '../data/seed';
import { getChanges, getLog, getOfficer, getStudents, missingEntries, pendingCount } from '../state/store';
import { reportHTML, studentHTML, unitHTML } from './reports';
import { $, empty, esc, fmtTime, pill, table } from './html';

export type View = 'dashboard' | 'student' | 'unit' | 'missing' | 'approvals' | 'activity';

const TITLES: Record<View, string> = {
  dashboard: 'Dashboard',
  student: 'Search by reg number',
  unit: 'Search by unit',
  missing: 'Missing marks',
  approvals: 'Approvals',
  activity: 'Activity log',
};

let current: View = 'dashboard';

const prefersReduced = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const countFrames = new WeakMap<HTMLElement, number>();
const countTargets = new WeakMap<HTMLElement, number>();

function countTo(el: HTMLElement, target: number): void {
  if (countTargets.get(el) === target) return;
  countTargets.set(el, target);
  const from = Number(el.textContent) || 0;
  const oldFrame = countFrames.get(el);
  if (oldFrame) cancelAnimationFrame(oldFrame);
  if (from === target || prefersReduced()) {
    el.textContent = String(target);
    countFrames.delete(el);
    return;
  }
  const start = performance.now();
  const duration = 450;
  const tick = (now: number): void => {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    el.textContent = String(Math.round(from + (target - from) * eased));
    if (p < 1) {
      countFrames.set(el, requestAnimationFrame(tick));
    } else {
      el.textContent = String(target);
      countFrames.delete(el);
    }
  };
  countFrames.set(el, requestAnimationFrame(tick));
}

const ringFrames = new WeakMap<HTMLElement, number>();

function setRingValue(el: HTMLElement, value: number): void {
  el.style.setProperty('--p', String(value));
  el.setAttribute('aria-label', `Completion rate ${value} percent`);
  const label = el.querySelector<HTMLElement>('b');
  if (label) label.textContent = `${value}%`;
}

function animateRing(el: HTMLElement, target: number): void {
  if (el.dataset.target === String(target)) return;
  el.dataset.target = String(target);
  const from = Number(el.dataset.value ?? '0');
  const oldFrame = ringFrames.get(el);
  if (oldFrame) cancelAnimationFrame(oldFrame);
  if (from === target || prefersReduced()) {
    el.dataset.value = String(target);
    setRingValue(el, target);
    ringFrames.delete(el);
    return;
  }
  const start = performance.now();
  const duration = 550;
  const tick = (now: number): void => {
    const p = Math.min(1, (now - start) / duration);
    const eased = 1 - Math.pow(1 - p, 3);
    const value = Math.round(from + (target - from) * eased);
    el.dataset.value = String(value);
    setRingValue(el, value);
    if (p < 1) {
      ringFrames.set(el, requestAnimationFrame(tick));
    } else {
      el.dataset.value = String(target);
      setRingValue(el, target);
      ringFrames.delete(el);
    }
  };
  ringFrames.set(el, requestAnimationFrame(tick));
}

export function setView(view: View): void {
  current = view;
  document.querySelectorAll<HTMLElement>('[data-view-panel]').forEach((el) => {
    el.hidden = el.dataset.viewPanel !== view;
  });
  document.querySelectorAll<HTMLElement>('.nav-btn[data-go]').forEach((b) => {
    b.setAttribute('aria-current', b.dataset.go === view ? 'page' : 'false');
  });
  $('#pageTitle').textContent = TITLES[view];
  renderAll();
}

export function initUnits(): void {
  $<HTMLSelectElement>('#unitSel').innerHTML = Object.keys(UNITS)
    .map((u) => `<option value="${esc(u)}">${esc(u)} · ${esc(UNITS[u])}</option>`)
    .join('');
  $<HTMLSelectElement>('#officer').innerHTML = OFFICERS.map(
    (o) => `<option value="${esc(o.name)}">${esc(o.name)} (${esc(o.role)})</option>`,
  ).join('');
  $<HTMLSelectElement>('#officer').value = getOfficer();
}

export function renderAll(): void {
  const pending = pendingCount();
  const badge = $('#badgeAppr');
  badge.textContent = String(pending);
  badge.hidden = pending === 0;

  const miss = missingEntries();
  countTo($('#stGaps'), new Set(miss.map((m) => m.reg)).size);
  $('#stGapsSub').textContent = `of ${getStudents().length} students`;
  countTo($('#stMiss'), miss.length);
  countTo($('#stPend'), pending);
  countTo($('#stDone'), getChanges().filter((c) => c.status === 'approved').length);

  if (current === 'dashboard') renderDashboard();

  switch (current) {
    case 'student': {
      const reg = $<HTMLInputElement>('#regIn').value.trim();
      $('#studentOut').innerHTML = reg
        ? `<div class="panel-inner">${studentHTML(reg)}</div>`
        : empty('Enter a registration number to see every unit and its marks.');
      break;
    }
    case 'unit':
      $('#unitOut').innerHTML = `<div class="panel-inner">${unitHTML($<HTMLSelectElement>('#unitSel').value)}</div>`;
      break;
    case 'missing':
      $('#missingOut').innerHTML = missingHTML();
      break;
    case 'approvals':
      $('#approvalsOut').innerHTML = approvalsHTML();
      break;
    case 'activity':
      $('#activityOut').innerHTML = activityHTML();
      break;
    case 'dashboard':
      break;
  }
}

function renderDashboard(): void {
  const miss = missingEntries();
  const students = getStudents();

  const counts = Object.keys(UNITS)
    .map((unit) => ({ unit, name: UNITS[unit], count: miss.filter((m) => m.unit === unit).length }))
    .filter((entry) => entry.count > 0)
    .sort((a, b) => b.count - a.count);
  const max = counts[0]?.count ?? 1;
  const chart = document.querySelector<HTMLElement>('#unitChart');
  if (chart) {
    chart.innerHTML = counts.length
      ? counts
          .map(
            (entry) => `<div class="bar-row" title="${esc(entry.unit)} · ${esc(entry.name)}: ${entry.count} missing">
              <span class="bar-label">${esc(entry.unit)}</span>
              <span class="bar-track"><span class="bar-fill" style="--w:${Math.max(10, (entry.count / max) * 100).toFixed(1)}%"></span></span>
              <span class="bar-value">${entry.count}</span>
            </div>`,
          )
          .join('')
      : empty('No missing marks.');
  }
  const chartMeta = document.querySelector<HTMLElement>('#chartMeta');
  if (chartMeta) chartMeta.textContent = `${miss.length} missing in ${counts.length} units`;

  let totalMarks = 0;
  for (const s of students) totalMarks += PROGRAMMES[s.programme].units.length * 2;
  const completion = totalMarks ? Math.round(((totalMarks - miss.length) / totalMarks) * 100) : 100;
  const ring = document.querySelector<HTMLElement>('#completionRing');
  if (ring) animateRing(ring, completion);
  const completionNote = document.querySelector<HTMLElement>('#completionNote');
  if (completionNote) completionNote.textContent = `${totalMarks - miss.length} of ${totalMarks} CAT + exam marks recorded`;

  const pendingList = document.querySelector<HTMLElement>('#dashPending');
  if (pendingList) {
    const pending = getChanges().filter((c) => c.status === 'pending').slice(0, 3);
    pendingList.innerHTML = pending.length
      ? `<p class="pending-count"><b>${pending.length}</b> waiting for an officer</p>
        <ul class="pending-list">${pending
          .map(
            (c) =>
              `<li><b>${esc(c.studentName)}</b><span class="muted">${esc(c.reg)} · ${esc(c.unit)} · ${esc(FIELD_RULES[c.field].label)}</span></li>`,
          )
          .join('')}</ul>
        <button class="btn ghost" type="button" data-go="approvals">Review queue</button>`
      : empty('Nothing is waiting for approval.');
  }

  const activity = document.querySelector<HTMLElement>('#dashActivity');
  if (activity) {
    const entries = getLog().slice(0, 4);
    activity.innerHTML = entries.length
      ? entries
          .map(
            (entry) => `<div class="mini-log-row">
              <span class="mini-log-dot" aria-hidden="true"></span>
              <div><b>${esc(entry.action)}</b><small>${esc(entry.actor)} · ${fmtTime(entry.at)} · ${esc(entry.outcome)}</small></div>
            </div>`,
          )
          .join('')
      : empty('No activity yet.');
  }
}

function missingHTML(): string {
  const rows = missingEntries().map((m) => [
    `<span class="num">${esc(m.reg)}</span>`,
    esc(m.name),
    esc(m.unit),
    pill(m.part, 'miss'),
  ]);
  return `${reportHTML()}<h3 class="sub">Every missing entry</h3>${
    rows.length ? table(['Reg number', 'Name', 'Unit', 'Missing'], rows) : empty('No missing entries.')
  }`;
}

function approvalsHTML(): string {
  const all = getChanges();
  const pending = all.filter((c) => c.status === 'pending');
  const decided = all.filter((c) => c.status !== 'pending').slice().reverse();

  let html = `<p class="muted">Approving as <b>${esc(getOfficer())}</b>. The assistant drafts changes, but a person must approve each one before it is recorded.</p>`;
  if (pending.length === 0) html += empty('Nothing is waiting for approval.');
  for (const c of pending) {
    html += `<article class="card-act" aria-label="Change ${c.id}">
      <div class="row-actions">${pill('Waiting for approval', 'pend')}<span class="muted">Drafted by ${esc(c.requestedBy)} · ${fmtTime(c.requestedAt)}</span></div>
      <h3>${esc(c.studentName)} <span class="muted num">${esc(c.reg)}</span></h3>
      <p class="muted">${esc(c.unit)} · ${esc(UNITS[c.unit] ?? '')}</p>
      <div class="diff">${esc(c.unit)} · ${FIELD_RULES[c.field].label}: ${c.before ?? 'blank'} → ${c.after}</div>
      <p class="muted">Reason: ${esc(c.reason)}</p>
      <label class="check"><input type="checkbox" data-confirm="${c.id}" /> I have checked this against the lecturer's mark sheet.</label>
      <div class="row-actions">
        <button class="btn" type="button" data-approve="${c.id}" disabled>Approve and record</button>
        <button class="btn danger" type="button" data-reject="${c.id}">Reject</button>
      </div>
    </article>`;
  }

  if (decided.length) {
    const statusPill: Record<string, string> = {
      approved: pill('Approved', 'ok'),
      blocked: pill('Blocked', 'miss'),
      rejected: pill('Rejected', 'info'),
    };
    html += `<h3 class="sub">Decided</h3>${table(
      ['Student', 'Unit', 'Change', 'Status', 'Decided by'],
      decided.map((c) => [
        `${esc(c.studentName)}<br><span class="muted num">${esc(c.reg)}</span>`,
        esc(c.unit),
        `${FIELD_RULES[c.field].label}: ${c.before ?? 'blank'} → ${c.after}`,
        statusPill[c.status] ?? '',
        `${esc(c.decidedBy ?? '')}<br><span class="muted">${c.decidedAt ? fmtTime(c.decidedAt) : ''}</span>`,
      ]),
    )}`;
  }
  return html;
}

function activityHTML(): string {
  const entries = getLog();
  if (entries.length === 0) return empty('No activity yet.');
  return `${table(
    ['Time', 'Who', 'What happened', 'Detail', 'Outcome'],
    entries.map((e) => [`<span class="num">${fmtTime(e.at)}</span>`, esc(e.actor), esc(e.action), esc(e.detail), esc(e.outcome)]),
  )}<p class="muted note">This log is kept for this session. Reloading the page restores the demo data.</p>`;
}

let toastTimer = 0;
export function toast(message: string): void {
  const el = $('#toast');
  el.textContent = message;
  el.classList.add('show');
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => el.classList.remove('show'), 3200);
}

