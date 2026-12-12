import {
  Utensils, Plane, ShoppingBag, GraduationCap, Film, HeartPulse, Home, MoreHorizontal,
} from 'lucide-react';

export const CATEGORIES = [
  'Food', 'Travel', 'Shopping', 'Education',
  'Entertainment', 'Health', 'Accommodation', 'Other',
];

export const CAT_META = {
  Food: { icon: Utensils, color: '#f59e0b' },
  Travel: { icon: Plane, color: '#0ea5e9' },
  Shopping: { icon: ShoppingBag, color: '#ec4899' },
  Education: { icon: GraduationCap, color: '#6366f1' },
  Entertainment: { icon: Film, color: '#8b5cf6' },
  Health: { icon: HeartPulse, color: '#ef4444' },
  Accommodation: { icon: Home, color: '#14b8a6' },
  Other: { icon: MoreHorizontal, color: '#94a3b8' },
};

export const inr = (n) =>
  '₹' + Number(n || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 });

export const inrShort = (n) => {
  n = Number(n || 0);
  if (n >= 100000) return `₹${(n / 100000).toFixed(1)}L`;
  if (n >= 1000) return `₹${(n / 1000).toFixed(1)}k`;
  return `₹${Math.round(n)}`;
};

const pad = (n) => String(n).padStart(2, '0');
export const todayStr = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};
export const currentMonth = () => todayStr().slice(0, 7);

export function shiftMonth(m, delta) {
  const [y, mo] = m.split('-').map(Number);
  const d = new Date(y, mo - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function monthLabel(m, short = false) {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y, mo - 1, 1).toLocaleDateString('en-IN', {
    month: short ? 'short' : 'long',
    year: short ? '2-digit' : 'numeric',
  });
}

export function fmtDate(s) {
  if (!s) return '';
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export const statusOf = (pct, hasBudget = true) =>
  !hasBudget ? 'none' : pct >= 100 ? 'exceeded' : pct >= 80 ? 'warning' : 'normal';

export const STATUS_TEXT = {
  none: 'No budget set',
  normal: 'On track',
  warning: 'Warning — 80% used',
  exceeded: 'Budget exceeded',
};
