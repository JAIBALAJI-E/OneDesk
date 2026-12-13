/**
 * The API stores money as integer paise (₹1 = 100 paise).
 * These helpers convert at the edge of the UI using string maths,
 * so "0.1 + 0.2" style floating-point errors never creep in.
 */

/** "1,200.5" | "1200.50" | 1200.5 -> 120050. Returns null if not a valid amount. */
export function rupeesToPaise(input) {
  const text = String(input ?? '').replace(/[,\s₹]/g, '');
  const match = /^(\d{1,7})(?:\.(\d{0,2}))?$/.exec(text);
  if (!match) return null;
  const [, whole, fraction = ''] = match;
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}

/** 120050 -> "1200.50" (for pre-filling inputs) */
export function paiseToInput(paise) {
  if (!Number.isInteger(paise)) return '';
  return `${Math.floor(paise / 100)}.${String(paise % 100).padStart(2, '0')}`;
}

/** 12345678 -> "₹1,23,456.78"; drops ".00" when `compact` is true. */
export function formatMoney(paise, { compact = false, sign = false } = {}) {
  const value = Number(paise) || 0;
  const abs = Math.abs(value);
  const rupees = Math.floor(abs / 100).toLocaleString('en-IN');
  const fraction = String(abs % 100).padStart(2, '0');
  const body = compact && fraction === '00' ? `₹${rupees}` : `₹${rupees}.${fraction}`;
  if (value < 0) return `-${body}`;
  return sign && value > 0 ? `+${body}` : body;
}

/**
 * Client-side preview of an equal split, mirroring the server (leftover paise go
 * to the first people). The server recomputes; this is only for display.
 */
export function previewEqualSplit(amount, count) {
  if (!amount || !count) return [];
  const base = Math.floor(amount / count);
  const remainder = amount - base * count;
  return Array.from({ length: count }, (_, i) => base + (i < remainder ? 1 : 0));
}
