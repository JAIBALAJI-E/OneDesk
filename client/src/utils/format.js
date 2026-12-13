/**
 * Date-only values are stored as UTC midnight (what <input type="date"> produces),
 * so they're always formatted in UTC to avoid off-by-one-day shifts.
 */
const dayFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const monthFmt = new Intl.DateTimeFormat('en-IN', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const shortFmt = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' });

const valid = (v) => v && !Number.isNaN(new Date(v).getTime());

export const formatDate = (v) => (valid(v) ? dayFmt.format(new Date(v)) : '—');
export const formatShortDate = (v) => (valid(v) ? shortFmt.format(new Date(v)) : '—');
export const formatMonth = (v) => (valid(v) ? monthFmt.format(new Date(v)) : '');

/** ISO -> "YYYY-MM-DD" for date inputs. */
export const toInputDate = (v) => (valid(v) ? new Date(v).toISOString().slice(0, 10) : '');

/** ISO -> "YYYY-MM" for month inputs (portfolio dates). */
export const toInputMonth = (v) => (valid(v) ? new Date(v).toISOString().slice(0, 7) : '');

/** Today in the user's local timezone as "YYYY-MM-DD". */
export function todayInputDate() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

/** Whole days from (local) today to a stored date. Negative = past. */
export function daysUntil(v) {
  if (!valid(v)) return null;
  return Math.round((Date.parse(toInputDate(v)) - Date.parse(todayInputDate())) / 86400000);
}

export function relativeDay(v) {
  const d = daysUntil(v);
  if (d === null) return '';
  if (d === 0) return 'today';
  if (d === 1) return 'tomorrow';
  if (d === -1) return 'yesterday';
  return d > 0 ? `in ${d} days` : `${-d} days ago`;
}

/** "Jan 2025 – Present" style ranges for the portfolio/resume. */
export function dateRange(start, end, current) {
  const from = formatMonth(start);
  const to = current ? 'Present' : formatMonth(end);
  if (from && to) return from === to ? from : `${from} – ${to}`;
  return from || to || '';
}

export const capitalize = (t = '') => t.charAt(0).toUpperCase() + t.slice(1);

/** "react, Node.js ,, hooks" -> ["react", "Node.js", "hooks"] */
export const splitList = (text, sep = ',') =>
  String(text || '')
    .split(sep)
    .map((s) => s.trim())
    .filter(Boolean);
