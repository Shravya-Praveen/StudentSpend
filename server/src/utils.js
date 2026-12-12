import { validationResult } from 'express-validator';

export const CATEGORIES = [
  'Food', 'Travel', 'Shopping', 'Education',
  'Entertainment', 'Health', 'Accommodation', 'Other',
];

export const pad = (n) => String(n).padStart(2, '0');

export function todayStr() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
export const currentMonth = () => todayStr().slice(0, 7);

export const isMonth = (m) => /^\d{4}-(0[1-9]|1[0-2])$/.test(m || '');
export const isDate = (d) =>
  /^\d{4}-\d{2}-\d{2}$/.test(d || '') && !Number.isNaN(Date.parse(d));

/** First day, last day and number of days of a 'YYYY-MM' month. */
export function monthBounds(m) {
  const [y, mo] = m.split('-').map(Number);
  const days = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  return { from: `${m}-01`, to: `${m}-${pad(days)}`, days };
}

export function prevMonth(m, n = 1) {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(Date.UTC(y, mo - 1 - n, 1));
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

/** Days of the month that have passed (all for past months, 0 for future). */
export function elapsedDays(m) {
  const cur = currentMonth();
  if (m < cur) return monthBounds(m).days;
  if (m > cur) return 0;
  return Number(todayStr().slice(8));
}

export function eachDay(from, to) {
  const out = [];
  const d = new Date(`${from}T00:00:00Z`);
  const end = new Date(`${to}T00:00:00Z`);
  while (d <= end && out.length < 400) {
    out.push(d.toISOString().slice(0, 10));
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

export const money = (n) => Math.round(Number(n) * 100) / 100;

export const inr = (n) =>
  '₹' + Math.round(Number(n)).toLocaleString('en-IN');

/** Express middleware: returns 400 with the first validation message. */
export function validate(req, res, next) {
  const errors = validationResult(req);
  if (errors.isEmpty()) return next();
  const list = errors.array();
  res.status(400).json({ message: list[0].msg, errors: list.map((e) => e.msg) });
}

export const wrap = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
