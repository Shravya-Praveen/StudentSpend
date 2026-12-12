import { Router } from 'express';
import { query } from '../db.js';
import {
  wrap, isMonth, isDate, monthBounds, currentMonth, prevMonth, eachDay, money, todayStr, CATEGORIES,
} from '../utils.js';
import { categoryTotals, buildInsights, getBudget, totalBetween, budgetStatus } from '../insights.js';
import { buildPrediction } from '../prediction.js';

const router = Router();

// Charts + stats. Accepts ?month=YYYY-MM or a custom ?from=&to= range.
// The same data is also exposed in slices: /summary, /categories, /monthly.
async function overview(req) {
  const month = isMonth(req.query.month) ? req.query.month : currentMonth();
  let from; let to; let label = month;
  if (isDate(req.query.from) && isDate(req.query.to) && req.query.from <= req.query.to) {
    from = req.query.from; to = req.query.to; label = 'custom';
  } else {
    ({ from, to } = monthBounds(month));
  }
  const uid = req.userId;

  const cats = await categoryTotals(uid, from, to);
  const total = money(cats.reduce((s, c) => s + Number(c.total), 0));

  const dailyRows = await query(
    `SELECT expense_date AS d, SUM(amount) AS total FROM expenses
      WHERE user_id=? AND expense_date BETWEEN ? AND ? GROUP BY expense_date`,
    [uid, from, to]
  );
  const dayMap = Object.fromEntries(dailyRows.map((r) => [r.d, Number(r.total)]));
  const daily = eachDay(from, to).map((d) => ({ date: d, total: money(dayMap[d] || 0) }));

  // Last 6 months ending at the selected month
  const endMonth = label === 'custom' ? to.slice(0, 7) : month;
  const startMonth = prevMonth(endMonth, 5);
  const monthRows = await query(
    `SELECT DATE_FORMAT(expense_date,'%Y-%m') AS m, SUM(amount) AS total FROM expenses
      WHERE user_id=? AND expense_date BETWEEN ? AND ? GROUP BY m`,
    [uid, `${startMonth}-01`, monthBounds(endMonth).to]
  );
  const mMap = Object.fromEntries(monthRows.map((r) => [r.m, Number(r.total)]));
  const monthly = Array.from({ length: 6 }, (_, i) => {
    const m = prevMonth(endMonth, 5 - i);
    return { month: m, total: money(mMap[m] || 0) };
  });

  // Average over days that have actually elapsed in the range
  const today = todayStr();
  const effectiveTo = to > today ? today : to;
  const dayCount = effectiveTo >= from ? eachDay(from, effectiveTo).length : 0;
  const breakdown = cats.map((c) => ({
    category: c.category,
    total: money(c.total),
    count: c.count,
    percent: total ? money((Number(c.total) / total) * 100) : 0,
  }));

  return {
    range: { from, to, month: label === 'custom' ? null : month },
    total,
    avgDaily: dayCount ? money(total / dayCount) : 0,
    highestCategory: breakdown[0] || null,
    transactions: breakdown.reduce((s, c) => s + c.count, 0),
    categories: breakdown,
    daily,
    monthly,
  };
}

router.get('/', wrap(async (req, res) => res.json(await overview(req))));

router.get('/summary', wrap(async (req, res) => {
  const { categories, daily, monthly, ...summary } = await overview(req);
  res.json(summary);
}));
router.get('/categories', wrap(async (req, res) => {
  const o = await overview(req);
  res.json({ range: o.range, total: o.total, categories: o.categories });
}));
router.get('/monthly', wrap(async (req, res) => {
  const o = await overview(req);
  res.json({ range: o.range, monthly: o.monthly, daily: o.daily });
}));

router.get('/prediction', wrap(async (req, res) => {
  const month = isMonth(req.query.month) ? req.query.month : currentMonth();
  res.json(await buildPrediction(req.userId, month));
}));

router.get('/insights', wrap(async (req, res) => {
  const month = isMonth(req.query.month) ? req.query.month : currentMonth();
  res.json({ month, insights: await buildInsights(req.userId, month) });
}));

// Everything the dashboard needs in one call
router.get('/dashboard', wrap(async (req, res) => {
  const month = isMonth(req.query.month) ? req.query.month : currentMonth();
  const { from, to } = monthBounds(month);
  const uid = req.userId;
  const [budget, spent, recent, cats, goals, insights] = await Promise.all([
    getBudget(uid, month),
    totalBetween(uid, from, to),
    query(
      `SELECT id,name,amount,category,expense_date FROM expenses WHERE user_id=?
        ORDER BY expense_date DESC, id DESC LIMIT 6`, [uid]),
    categoryTotals(uid, from, to),
    query('SELECT COALESCE(SUM(saved_amount),0) AS saved, COALESCE(SUM(target_amount),0) AS target, COUNT(*) AS count FROM goals WHERE user_id=?', [uid]),
    buildInsights(uid, month),
  ]);
  const pct = budget ? (spent / budget) * 100 : 0;
  const g = goals[0];
  res.json({
    month,
    budget,
    spent,
    remaining: budget == null ? null : money(budget - spent),
    percent: money(pct),
    status: budget == null ? 'none' : budgetStatus(pct),
    savings: {
      saved: Number(g.saved), target: Number(g.target), count: g.count,
      percent: g.target > 0 ? money((g.saved / g.target) * 100) : 0,
    },
    recent,
    categories: cats.map((c) => ({ category: c.category, total: money(c.total) })),
    insights: insights.slice(0, 4),
  });
}));

export default router;
