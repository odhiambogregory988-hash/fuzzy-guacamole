import { FIELD_RULES, OFFICERS, PROGRAMMES, UNITS, buildStudents } from '../data/seed';
import type { MarkField, Student } from '../data/seed';

export type ChangeStatus = 'pending' | 'approved' | 'rejected' | 'blocked';
export type MissingPart = 'CAT' | 'Exam' | 'CAT and exam';

export interface MarkChange {
  id: number;
  reg: string;
  studentName: string;
  unit: string;
  field: MarkField;
  before: number | null;
  after: number;
  reason: string;
  requestedBy: string;
  status: ChangeStatus;
  requestedAt: Date;
  decidedBy?: string;
  decidedAt?: Date;
}

export interface LogEntry {
  at: Date;
  actor: string;
  action: string;
  detail: string;
  outcome: string;
}

export interface MissingEntry {
  reg: string;
  name: string;
  unit: string;
  part: MissingPart;
}

export interface ProposalInput {
  reg: string;
  unit: string;
  field: MarkField;
  value: number;
  reason: string;
  requestedBy: string;
}

export type Result<T> = { ok: true; value: T } | { ok: false; error: string };

// All state lives here. Only decide(..., 'approve') writes a mark, and only a person can call it through the UI.
let students: Student[] = [];
let changes: MarkChange[] = [];
let log: LogEntry[] = [];
let nextId = 1;
let officer: string = OFFICERS[0].name;
let silent = false;
const listeners = new Set<() => void>();

const emit = (): void => {
  if (silent) return;
  listeners.forEach((fn) => fn());
};

const record = (actor: string, action: string, detail: string, outcome: string): void => {
  log = [{ at: new Date(), actor, action, detail, outcome }, ...log];
};

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export const getStudents = (): readonly Student[] => students;
export const getChanges = (): readonly MarkChange[] => changes;
export const getLog = (): readonly LogEntry[] => log;
export const getOfficer = (): string => officer;
export const pendingCount = (): number => changes.filter((c) => c.status === 'pending').length;

export function findStudent(reg: string): Student | undefined {
  return students.find((s) => s.reg === reg.trim().toUpperCase());
}

export function setOfficer(name: string): void {
  officer = name;
  emit();
}

export function logEvent(actor: string, action: string, detail: string, outcome: string): void {
  record(actor, action, detail, outcome);
  emit();
}

export function missingEntries(unit?: string): MissingEntry[] {
  const out: MissingEntry[] = [];
  for (const s of students) {
    for (const u of PROGRAMMES[s.programme].units) {
      if (unit && u !== unit) continue;
      const m = s.marks[u];
      if (m.cat !== null && m.exam !== null) continue;
      const part: MissingPart =
        m.cat === null && m.exam === null ? 'CAT and exam' : m.cat === null ? 'CAT' : 'Exam';
      out.push({ reg: s.reg, name: s.name, unit: u, part });
    }
  }
  return out;
}

/** Drafts a change. It does NOT touch the mark. */
export function proposeChange(input: ProposalInput): Result<MarkChange> {
  const s = findStudent(input.reg);
  if (!s) return { ok: false, error: `No student with reg number ${input.reg.toUpperCase()}.` };
  if (!PROGRAMMES[s.programme].units.includes(input.unit)) {
    return { ok: false, error: `${s.reg} is not registered for ${input.unit}, so I cannot change that mark.` };
  }
  const rule = FIELD_RULES[input.field];
  if (!Number.isInteger(input.value) || input.value < 0 || input.value > rule.max) {
    return { ok: false, error: `${rule.label} marks run from 0 to ${rule.max}. ${input.value} is outside that range.` };
  }
  const change: MarkChange = {
    id: nextId++,
    reg: s.reg,
    studentName: s.name,
    unit: input.unit,
    field: input.field,
    before: s.marks[input.unit][input.field],
    after: input.value,
    reason: input.reason,
    requestedBy: input.requestedBy,
    status: 'pending',
    requestedAt: new Date(),
  };
  changes = [...changes, change];
  record(
    input.requestedBy,
    'Drafted mark change',
    `${s.reg} · ${input.unit} · ${rule.label}: ${change.before ?? 'blank'} → ${change.after}`,
    'Waiting for approval',
  );
  emit();
  return { ok: true, value: change };
}

/** The only path that writes a mark. Called from the approval queue after a person confirms. */
export function decide(id: number, decision: 'approve' | 'reject'): ChangeStatus | undefined {
  const c = changes.find((x) => x.id === id);
  if (!c || c.status !== 'pending') return undefined;
  const label = `${c.reg} · ${c.unit} · ${FIELD_RULES[c.field].label}`;
  c.decidedBy = officer;
  c.decidedAt = new Date();

  if (decision === 'reject') {
    c.status = 'rejected';
    record(officer, 'Rejected mark change', label, 'Not recorded');
  } else {
    const s = findStudent(c.reg);
    const current = s ? s.marks[c.unit][c.field] : null;
    if (!s || current !== c.before) {
      c.status = 'blocked';
      record(officer, 'Approval blocked', `${label}: the mark changed after it was requested`, 'Not recorded');
    } else {
      s.marks[c.unit][c.field] = c.after;
      c.status = 'approved';
      record(officer, 'Approved mark change', `${label}: ${c.before ?? 'blank'} → ${c.after}`, 'Recorded');
    }
  }
  emit();
  return c.status;
}

export function resetDemo(): void {
  students = buildStudents();
  changes = [];
  log = [];
  nextId = 1;
  silent = true;
  try {
    record('System', 'Demo data loaded', `${students.length} students, ${Object.keys(UNITS).length} units`, 'Ready');

    // Two pending proposals so the approval queue is populated for the demo.
    const gaps = missingEntries();
    const catGap = gaps.find((m) => m.part !== 'Exam');
    if (catGap) {
      proposeChange({
        reg: catGap.reg,
        unit: catGap.unit,
        field: 'cat',
        value: 17,
        reason: "Lecturer's mark sheet received by email",
        requestedBy: 'Assistant',
      });
    }
    const examGap = gaps.find((m) => m !== catGap && m.part !== 'CAT');
    if (examGap) {
      proposeChange({
        reg: examGap.reg,
        unit: examGap.unit,
        field: 'exam',
        value: 52,
        reason: 'Unit lecturer confirmed the missing exam mark',
        requestedBy: 'Assistant',
      });
    }

    // A short approval/rejection history so the activity log and decided table are alive.
    const completeInput = (field: MarkField): ProposalInput | null => {
      for (const s of students) {
        for (const u of PROGRAMMES[s.programme].units) {
          const mark = s.marks[u][field];
          const max = FIELD_RULES[field].max;
          if (mark === null || mark >= max) continue;
          return {
            reg: s.reg,
            unit: u,
            field,
            value: Math.min(max, mark + (field === 'cat' ? 2 : 3)),
            reason:
              field === 'cat'
                ? 'Moderation review completed'
                : 'Lecturer requested a re-check without a signed mark sheet',
            requestedBy: 'Assistant',
          };
        }
      }
      return null;
    };

    const approvedInput = completeInput('cat');
    if (approvedInput) {
      const r = proposeChange(approvedInput);
      if (r.ok) decide(r.value.id, 'approve');
    }
    const rejectedInput = completeInput('exam');
    if (rejectedInput) {
      const r = proposeChange(rejectedInput);
      if (r.ok) decide(r.value.id, 'reject');
    }
  } finally {
    silent = false;
  }
  emit();
}
