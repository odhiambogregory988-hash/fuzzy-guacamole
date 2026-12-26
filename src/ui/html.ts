export function $<T extends Element = HTMLElement>(selector: string): T {
  const el = document.querySelector<T>(selector);
  if (!el) throw new Error(`Missing element: ${selector}`);
  return el;
}

const ESCAPES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

export const esc = (value: string | number): string =>
  String(value).replace(/[&<>"']/g, (c) => ESCAPES[c]);

export const fmtTime = (d: Date): string =>
  d.toLocaleString('en-GB', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });

export type Tone = 'miss' | 'ok' | 'pend' | 'info';
export const pill = (text: string, tone: Tone): string => `<span class="pill p-${tone}">${esc(text)}</span>`;

export const markCell = (v: number | null): string =>
  v === null ? pill('Missing', 'miss') : `<span class="num">${v}</span>`;

export function table(heads: readonly string[], rows: readonly (readonly string[])[]): string {
  const body = rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('');
  const head = heads.map((h) => `<th scope="col">${esc(h)}</th>`).join('');
  return `<div class="tbl-wrap" tabindex="0"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
}

export const empty = (message: string): string => `<div class="empty">${esc(message)}</div>`;
