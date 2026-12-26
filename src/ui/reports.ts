import { PROGRAMMES, SEMESTER, UNITS } from '../data/seed';
import { findStudent, getStudents, missingEntries } from '../state/store';
import { esc, markCell, pill, table } from './html';

export function studentHTML(reg: string): string {
  const s = findStudent(reg);
  if (!s) {
    return `<p>I could not find a student with reg number <b>${esc(reg.toUpperCase())}</b>. Check the format, for example MSU/BIT/21/001.</p>`;
  }
  const units = PROGRAMMES[s.programme].units;
  let gaps = 0;
  const rows = units.map((u) => {
    const m = s.marks[u];
    const complete = m.cat !== null && m.exam !== null;
    if (!complete) gaps++;
    const total = complete ? `<span class="num">${(m.cat ?? 0) + (m.exam ?? 0)}</span>` : '—';
    const status = complete
      ? pill('Complete', 'ok')
      : pill(`Missing ${m.cat === null && m.exam === null ? 'CAT and exam' : m.cat === null ? 'CAT' : 'exam'}`, 'miss');
    return [`${esc(u)} · ${esc(UNITS[u] ?? '')}`, markCell(m.cat), markCell(m.exam), total, status];
  });
  const summary = gaps === 0 ? 'All units are complete.' : `<b>${gaps}</b> of ${units.length} units are missing marks.`;
  return `<p><b>${esc(s.name)}</b> <span class="muted num">${esc(s.reg)} · ${esc(PROGRAMMES[s.programme].name)}</span></p>
    <p>${summary}</p>
    ${table(['Unit', 'CAT (30)', 'Exam (70)', 'Total', 'Status'], rows)}`;
}

export function unitHTML(unit: string): string {
  const list = missingEntries(unit);
  const head = `<p><b>${esc(unit)} · ${esc(UNITS[unit] ?? '')}</b></p>`;
  if (list.length === 0) return `${head}<p>No missing marks in ${esc(unit)}. Every registered student has both marks.</p>`;
  const plural = list.length === 1 ? '' : 's';
  return `${head}<p><b>${list.length}</b> student${plural} missing marks in this unit.</p>${table(
    ['Reg number', 'Name', 'Missing'],
    list.map((m) => [`<span class="num">${esc(m.reg)}</span>`, esc(m.name), pill(m.part, 'miss')]),
  )}`;
}

export function reportHTML(): string {
  const all = missingEntries();
  if (all.length === 0) return '<p>There are no missing marks this semester.</p>';
  const rows = Object.keys(UNITS)
    .map((u) => {
      const l = missingEntries(u);
      return {
        n: l.length,
        row: [
          esc(u),
          esc(UNITS[u]),
          `<span class="num">${l.length}</span>`,
          `<span class="num">${l.filter((x) => x.part !== 'Exam').length}</span>`,
          `<span class="num">${l.filter((x) => x.part !== 'CAT').length}</span>`,
        ],
      };
    })
    .filter((r) => r.n > 0)
    .map((r) => r.row);
  const students = new Set(all.map((m) => m.reg)).size;
  return `<p><b>${esc(SEMESTER)} report.</b> ${students} of ${getStudents().length} students have at least one gap, with ${all.length} missing entries in total.</p>
    ${table(['Unit', 'Name', 'Students missing', 'Missing CAT', 'Missing exam'], rows)}
    <div class="row-actions"><button class="btn ghost" type="button" data-csv="all">Download full list (CSV)</button></div>`;
}

export function buildCsv(): string {
  const rows: string[][] = [['reg_number', 'name', 'unit', 'unit_name', 'missing_part', 'semester']];
  for (const m of missingEntries()) rows.push([m.reg, m.name, m.unit, UNITS[m.unit] ?? '', m.part, SEMESTER]);
  return rows.map((r) => r.map((c) => `"${c.replace(/"/g, '""')}"`).join(',')).join('\n');
}
