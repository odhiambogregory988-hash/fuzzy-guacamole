import type { MarkField } from '../data/seed';

export type Intent =
  | { kind: 'student'; reg: string }
  | { kind: 'unit'; unit: string }
  | { kind: 'report' }
  | { kind: 'approvals' }
  | { kind: 'propose'; reg: string; unit: string; field: MarkField; value: number }
  | { kind: 'error'; message: string }
  | { kind: 'help' };

const REG_RE = /msu\/[a-z]{2,4}\/\d{2}\/\d{3}/i;
const UNIT_RE = /\b([a-z]{3})\s?(\d{3})\b/i;
const WRITE_RE = /\b(enter|set|record|update|change)\b/i;
const CAT_RE = /\bcat\b/i;

/** Turns a plain-English question into a typed intent. Pure function, no DOM. */
export function parseIntent(text: string, knownUnits: readonly string[]): Intent {
  const clean = text.trim();
  if (!clean) return { kind: 'help' };
  const lower = clean.toLowerCase();

  const regMatch = clean.match(REG_RE);
  const reg = regMatch ? regMatch[0].toUpperCase() : null;
  const unitMatch = clean.match(UNIT_RE);
  const unit = unitMatch ? `${unitMatch[1].toUpperCase()} ${unitMatch[2]}` : null;

  if (unit && !knownUnits.includes(unit)) {
    return { kind: 'error', message: `I could not find unit ${unit}. Check the unit code and try again.` };
  }

  if (WRITE_RE.test(lower)) {
    const rest = clean.replace(regMatch?.[0] ?? '', '').replace(unitMatch?.[0] ?? '', '');
    const num = rest.match(/\b(\d{1,3})\b/);
    if (num) {
      if (!reg) return { kind: 'error', message: 'Which student is this for? Give the reg number, for example MSU/BIT/21/001.' };
      if (!unit) return { kind: 'error', message: 'Which unit is this for? Give the unit code, for example BIT 201.' };
      return { kind: 'propose', reg, unit, field: CAT_RE.test(lower) ? 'cat' : 'exam', value: Number(num[1]) };
    }
  }

  if (reg) return { kind: 'student', reg };
  if (unit) return { kind: 'unit', unit };
  if (/missing|report|gap|semester/.test(lower)) return { kind: 'report' };
  if (/approv|pending|queue/.test(lower)) return { kind: 'approvals' };
  return { kind: 'help' };
}
