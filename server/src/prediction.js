import { query } from './db.js';
import {
  monthBounds, prevMonth, elapsedDays, currentMonth, eachDay, money, todayStr,
} from './utils.js';
import { getBudget } from './insights.js';
import { projectMonth } from './projection.js';

// Fewer than this many days of data and the estimate is too shaky to show.
const MIN_DAYS = 3;
const MIN_TRANSACTIONS = 3;

/**
 * Month-end spending estimate (see projection.js for the formula):
 *   projected = monthly payments (paid + still due) + day-to-day spending rate x days in month
 * It is an estimate from past behaviour, not a guarantee - the API says so.
 */
export async function buildPrediction(userId, month) {
  const { from, to, days } = monthBounds(month);
  const isCurrent = month === currentMonth();
  const isPast = month < currentMonth();
  const elapsed = elapsedDays(month);

  const pr = await projectMonth(userId, month, elapsed);
  const { spent, transactions } = pr;
  const budget = await getBudget(userId, month);

  // Average of the previous three months, used as a sanity reference.
  const p3 = prevMonth(month, 3);
  const [hist] = await query(
    `SELECT COALESCE(SUM(amount),0) AS total FROM expenses
      WHERE user_id=? AND expense_date BETWEEN ? AND ?`,
    [userId, `${p3}-01`, monthBounds(prevMonth(month)).to]
  );
  const histMonths = await query(
    `SELECT COUNT(DISTINCT DATE_FORMAT(expense_date,'%Y-%m')) AS n FROM expenses
      WHERE user_id=? AND expense_date BETWEEN ? AND ?`,
    [userId, `${p3}-01`, monthBounds(prevMonth(month)).to]
  );
  const prevAvgMonthly = histMonths[0].n ? money(hist.total / histMonths[0].n) : null;

  const base = {
    month, budget, spent, transactions, daysInMonth: days, daysElapsed: elapsed,
    daysLeft: isCurrent ? Math.max(0, days - elapsed) : 0,
    prevAvgMonthly,
    fixedPaid: pr.fixedPaid, fixedCount: pr.fixedCount, fixedDue: pr.fixedDue, dueItems: pr.dueItems,
    variableSpent: pr.variableSpent, variableDaily: pr.variableDaily,
    disclaimer:
      'This is an estimate: monthly payments (expenses marked \u201cmonthly payment\u201d) are counted once, and only your day-to-day spending is projected forward. Real spending can change, so treat it as a guide, not a guarantee.',
  };

  if (month > currentMonth()) {
    return { ...base, enough: false, status: 'insufficient', avgDaily: 0, projected: null, series: [],
      message: 'This month has not started yet, so there is nothing to predict.' };
  }

  const avgDaily = elapsed > 0 ? money(spent / elapsed) : 0;
  const enough = isPast ? transactions > 0 : elapsed >= MIN_DAYS && transactions >= MIN_TRANSACTIONS;
  if (!enough) {
    return { ...base, enough: false, status: 'insufficient', avgDaily, projected: null, series: [],
      message: `Not enough data yet. Log at least ${MIN_TRANSACTIONS} expenses across ${MIN_DAYS} or more days of the month to see a prediction.` };
  }

  const projected = isPast ? spent : pr.projected;
  let status = 'no-budget';
  let message = 'Set a monthly budget to compare this estimate against it.';
  let safeDaily = null;
  if (budget != null) {
    const ratio = projected / budget;
    if (isPast) {
      status = spent > budget ? 'over' : 'on-track';
      message = spent > budget ? 'You finished this month over budget.' : 'You finished this month within budget.';
    } else if (spent >= budget) {
      status = 'over'; message = 'You have already passed your budget for this month.';
    } else if (ratio > 1) {
      status = 'over'; message = 'At this pace you are likely to exceed your budget.';
    } else if (ratio >= 0.9) {
      status = 'at-risk'; message = 'You should stay within budget, but only just. Watch your spending.';
    } else {
      status = 'on-track'; message = 'You are likely to stay within your budget.';
    }
    // What is left after the monthly payments still to come, spread over the remaining days.
    const left = days - elapsed;
    if (isCurrent && left > 0) safeDaily = money(Math.max(0, budget - spent - pr.fixedDue) / left);
  }

  // Cumulative series: actual up to today; from today, day-to-day rate plus due payments on their usual day.
  const byDay = {};
  for (const r of pr.rows) byDay[r.d] = (byDay[r.d] || 0) + Number(r.amount);
  const today = todayStr();
  let run = 0;
  const series = eachDay(from, to).map((date, i) => {
    const past = isPast || date <= today;
    if (past) run += byDay[date] || 0;
    const point = { date, actual: past ? money(run) : null, projected: null };
    if (!isPast && date >= today) {
      const dayNo = i + 1;
      const dueSoFar = pr.dueItems
        .filter((d) => Math.max(d.day, elapsed) <= dayNo)
        .reduce((s, d) => s + d.amount, 0);
      point.projected = money(spent + pr.variableDaily * (dayNo - elapsed) + dueSoFar);
    }
    return point;
  });

  return { ...base, enough: true, status, message, avgDaily, projected, safeDaily,
    difference: budget != null ? money(projected - budget) : null, series };
}
