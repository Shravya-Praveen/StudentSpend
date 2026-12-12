import { Router } from 'express';
import { query } from '../db.js';
import {
  wrap, isMonth, monthBounds, currentMonth, prevMonth, money,
} from '../utils.js';
import { categoryTotals, getBudget, totalBetween, budgetStatus } from '../insights.js';

const router = Router();

// Monthly report: summary, categories, budget use, savings and 6-month comparison
router.get('/', wrap(async (req, res) => {
  const month = isMonth(req.query.month) ? req.query.month : currentMonth();
  const uid = req.userId;
  const { from, to } = monthBounds(month);
  const pm = prevMonth(month);
  const pb = monthBounds(pm);

  const [spent, prevSpent, budget, cats, [count], goals] = await Promise.all([
    totalBetween(uid, from, to),
    totalBetween(uid, pb.from, pb.to),
    getBudget(uid, month),
    categoryTotals(uid, from, to),
    query('SELECT COUNT(*) AS n, MAX(amount) AS biggest FROM expenses WHERE user_id=? AND expense_date BETWEEN ? AND ?', [uid, from, to]),
    query('SELECT name,target_amount,saved_amount FROM goals WHERE user_id=? ORDER BY created_at DESC', [uid]),
  ]);

  const pct = budget ? (spent / budget) * 100 : 0;
  const savedTotal = goals.reduce((s, g) => s + g.saved_amount, 0);
  const targetTotal = goals.reduce((s, g) => s + g.target_amount, 0);

  // Six months ending at the selected month, with each month's budget
  const months = Array.from({ length: 6 }, (_, i) => prevMonth(month, 5 - i));
  const spentRows = await query(
    `SELECT DATE_FORMAT(expense_date,'%Y-%m') AS m, SUM(amount) AS total, COUNT(*) AS n FROM expenses
      WHERE user_id=? AND expense_date BETWEEN ? AND ? GROUP BY m`,
    [uid, `${months[0]}-01`, to]
  );
  const budRows = await query('SELECT month, amount FROM budgets WHERE user_id=? AND month BETWEEN ? AND ?',
    [uid, months[0], month]);
  const sMap = Object.fromEntries(spentRows.map((r) => [r.m, r]));
  const bMap = Object.fromEntries(budRows.map((r) => [r.month, Number(r.amount)]));
  const comparison = months.map((m, i) => {
    const s = sMap[m] ? Number(sMap[m].total) : 0;
    const prev = i > 0 ? (sMap[months[i - 1]] ? Number(sMap[months[i - 1]].total) : 0) : null;
    return {
      month: m, spent: money(s), transactions: sMap[m] ? Number(sMap[m].n) : 0,
      budget: bMap[m] ?? null,
      changePercent: prev ? money(((s - prev) / prev) * 100) : null,
    };
  });

  res.json({
    month,
    summary: {
      spent, transactions: count.n, biggestExpense: count.biggest ? Number(count.biggest) : 0,
      previousMonthSpent: prevSpent,
      changePercent: prevSpent ? money(((spent - prevSpent) / prevSpent) * 100) : null,
    },
    categories: cats.map((c) => ({
      category: c.category, total: money(c.total), count: c.count,
      percent: spent ? money((Number(c.total) / spent) * 100) : 0,
    })),
    budget: {
      amount: budget, spent, remaining: budget == null ? null : money(budget - spent),
      percent: money(pct), status: budget == null ? 'none' : budgetStatus(pct),
    },
    savings: {
      goals: goals.length, saved: money(savedTotal), target: money(targetTotal),
      percent: targetTotal ? money((savedTotal / targetTotal) * 100) : 0,
      list: goals.map((g) => ({
        name: g.name, saved: g.saved_amount, target: g.target_amount,
        percent: money((g.saved_amount / g.target_amount) * 100),
      })),
    },
    comparison,
  });
}));

// Spreadsheet formulas in text cells could run when opened in Excel, so neutralise them.
function cell(v) {
  let s = v == null ? '' : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// CSV download of the user's own expenses: ?month=YYYY-MM or ?scope=all
router.get('/csv', wrap(async (req, res) => {
  const all = req.query.scope === 'all';
  const month = isMonth(req.query.month) ? req.query.month : currentMonth();
  const params = [req.userId];
  let where = 'user_id=?';
  if (!all) {
    const { from, to } = monthBounds(month);
    where += ' AND expense_date BETWEEN ? AND ?';
    params.push(from, to);
  }
  const rows = await query(
    `SELECT expense_date, name, category, amount, description FROM expenses
      WHERE ${where} ORDER BY expense_date, id`, params);

  const lines = [['Date', 'Expense', 'Category', 'Amount (INR)', 'Description'].join(',')];
  for (const r of rows) {
    lines.push([r.expense_date, r.name, r.category, r.amount.toFixed(2), r.description].map(cell).join(','));
  }
  const total = rows.reduce((s, r) => s + r.amount, 0);
  lines.push(['', 'TOTAL', '', total.toFixed(2), ''].join(','));

  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="studentspend-${all ? 'all' : month}.csv"`);
  res.send('﻿' + lines.join('\r\n')); // BOM so Excel reads ₹/UTF-8 correctly
}));

export default router;
