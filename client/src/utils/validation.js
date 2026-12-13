/**
 * Client-side validation mirrors the server rules for instant feedback.
 * The server stays the source of truth and validates everything again.
 * Each function returns { field: message } - empty means valid.
 */
import { rupeesToPaise } from './money';

const EMAIL_RE = /^\S+@\S+\.\S+$/;
export const USERNAME_RE = /^[a-z0-9](?:[a-z0-9-_]{1,28}[a-z0-9])$/;

const required = (v, label) => (!String(v ?? '').trim() ? `${label} is required` : undefined);
const maxLen = (v, max, label) => (String(v ?? '').length > max ? `${label} must be at most ${max} characters` : undefined);

export function isHttpUrl(value) {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
}
const optionalUrl = (v) => (v?.trim() && !isHttpUrl(v.trim()) ? 'Enter a full link starting with https://' : undefined);

export function validateLogin({ email, password }) {
  return {
    email: required(email, 'Email') || (!EMAIL_RE.test(email.trim()) ? 'Email is invalid' : undefined),
    password: required(password, 'Password'),
  };
}

export function validateRegister(v) {
  const name = v.name.trim();
  let password;
  if (!v.password) password = 'Password is required';
  else if (v.password.length < 8) password = 'Password must be at least 8 characters';
  else if (!/[A-Za-z]/.test(v.password) || !/\d/.test(v.password)) password = 'Password must contain a letter and a number';

  return {
    name: !name ? 'Name is required' : name.length < 2 || name.length > 50 ? 'Name must be 2-50 characters' : undefined,
    username: !USERNAME_RE.test(v.username.trim().toLowerCase())
      ? '3-30 characters: letters, numbers, - or _ (not at the start or end)'
      : undefined,
    email: validateLogin(v).email,
    password,
    confirmPassword: v.confirmPassword !== v.password ? 'Passwords do not match' : undefined,
  };
}

export function validateExpense(v, { memberCount }) {
  const amount = rupeesToPaise(v.amount);
  const errors = {
    description: required(v.description, 'Description') || maxLen(v.description, 100, 'Description'),
    amount: amount === null ? 'Enter an amount like 450 or 450.50' : amount < 1 ? 'Amount must be more than zero' : undefined,
    paidBy: required(v.paidBy, 'Payer'),
  };
  if (v.splitType === 'equal' && v.participants.length === 0) errors.participants = 'Choose at least one person';
  if (v.splitType === 'exact' && amount) {
    const parsed = Object.values(v.shares).map((s) => (String(s).trim() === '' ? 0 : rupeesToPaise(s)));
    if (parsed.some((p) => p === null)) errors.shares = 'Each share must be an amount like 120 or 120.50';
    else if (parsed.reduce((a, b) => a + b, 0) !== amount) errors.shares = 'Shares must add up to the total';
  }
  return errors;
}

export function validateGroup({ name, members }) {
  const names = members.map((m) => m.trim().toLowerCase()).filter(Boolean);
  return {
    name: required(name, 'Group name') || maxLen(name, 60, 'Group name'),
    members: names.length === 0 ? 'Add at least one other person' : new Set(names).size !== names.length ? 'Names must be different' : undefined,
  };
}

export function validateTask(v) {
  return { title: required(v.title, 'Title') || maxLen(v.title, 120, 'Title'), notes: maxLen(v.notes, 1000, 'Notes') };
}

export function validateSubject(v) {
  return { name: required(v.name, 'Subject name') || maxLen(v.name, 60, 'Subject name'), code: maxLen(v.code, 20, 'Code') };
}

export function validateSnippet(v) {
  return {
    title: required(v.title, 'Title') || maxLen(v.title, 120, 'Title'),
    content: required(v.content, 'Content') || maxLen(v.content, 20000, 'Content'),
  };
}

export function validatePortfolioItem(v) {
  return {
    title: required(v.title, 'Title') || maxLen(v.title, 120, 'Title'),
    url: optionalUrl(v.url),
    repoUrl: optionalUrl(v.repoUrl),
    endDate: !v.current && v.startDate && v.endDate && v.endDate < v.startDate ? 'End date cannot be before the start date' : undefined,
  };
}

export function validateProfile(v) {
  const errors = { summary: maxLen(v.summary, 1500, 'Summary') };
  v.links.forEach((l, i) => {
    if ((l.label.trim() || l.url.trim()) && (!l.label.trim() || !isHttpUrl(l.url.trim()))) {
      errors[`links.${i}`] = 'Each link needs a label and a full https:// URL';
    }
  });
  return errors;
}
