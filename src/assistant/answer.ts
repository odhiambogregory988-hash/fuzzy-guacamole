import { FIELD_RULES, UNITS } from '../data/seed';
import { parseIntent } from './intent';
import { pendingCount, proposeChange } from '../state/store';
import { reportHTML, studentHTML, unitHTML } from '../ui/reports';
import { esc, markCell, table } from '../ui/html';

const EXAMPLES = [
  'Show students with missing marks in BIT 201',
  'Check reg number MSU/BIT/21/001, which units are missing?',
  'Generate a missing marks report for this semester',
];

const queueButton = '<div class="row-actions"><button class="btn ghost" type="button" data-go="approvals">Open the approval queue</button></div>';

/** Turns a question into an HTML answer. Changes are only drafted here, never applied. */
export function answer(text: string): string {
  const intent = parseIntent(text, Object.keys(UNITS));
  switch (intent.kind) {
    case 'student':
      return studentHTML(intent.reg);
    case 'unit':
      return unitHTML(intent.unit);
    case 'report':
      return reportHTML();
    case 'approvals':
      return `<p>${pendingCount()} change${pendingCount() === 1 ? ' is' : 's are'} waiting for approval.</p>${queueButton}`;
    case 'propose': {
      const result = proposeChange({
        reg: intent.reg,
        unit: intent.unit,
        field: intent.field,
        value: intent.value,
        reason: 'Requested through the assistant',
        requestedBy: 'Assistant',
      });
      if (!result.ok) return `<p>${esc(result.error)}</p>`;
      const c = result.value;
      return `<p><b>I have drafted this change. It is not saved yet.</b> A supervisor must approve it first.</p>
        ${table(['Student', 'Unit', 'Mark', 'Current', 'Proposed'], [[
          `${esc(c.studentName)}<br><span class="muted num">${esc(c.reg)}</span>`,
          esc(c.unit),
          FIELD_RULES[c.field].label,
          markCell(c.before),
          `<b class="num">${c.after}</b>`,
        ]])}
        ${queueButton}`;
    }
    case 'error':
      return `<p>${esc(intent.message)}</p>`;
    case 'help':
      return `<p>I did not catch that. Try one of these:</p><div class="chips">${EXAMPLES.map(
        (q) => `<button class="chip" type="button" data-chip="${esc(q)}">${esc(q)}</button>`,
      ).join('')}</div>`;
  }
}
