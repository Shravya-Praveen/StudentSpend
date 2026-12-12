import { query } from './db.js';
import { monthBounds, prevMonth, money } from './utils.js';

const key = (name) => String(name).trim().toLowerCase();

/**
 * Month-end spending projection that treats fixed monthly payments separately.
 *
 * A naive projection (average daily spend x days in month) assumes every rupee spent so far
 * will repeat every day. That badly overestimates months where big monthly payments
 * (mess fees, rent, bus pass) are paid at the start. Instead:
 *
 *   fixedPaid     = expenses marked "recurring" already paid this month
 *   fixedDue      = recurring payments from last month that have not been paid yet this month
 *                   (matched by name), expected to come up again
 *   variableDaily = (spent so far - fixedPaid) / days elapsed        <- day-to-day spending rate
 *   projected     = fixedPaid + fixedDue + variableDaily x days in month
 */
export async function projectMonth(userId, month, elapsed) {
  const { from, to, days } = monthBounds(month);
  const pb = monthBounds(prevMonth(month));

  const [rows, prevFixed] = await Promise.all([
    query(
      `SELECT name, amount, recurring, expense_date AS d FROM expenses
        WHERE user_id=? AND expense_date BETWEEN ? AND ?`,
      [userId, from, to]
    ),
    query(
      `SELECT name, amount, DAY(expense_date) AS day FROM expenses
        WHERE user_id=? AND recurring=1 AND expense_date BETWEEN ? AND ?
        ORDER BY expense_date`,
      [userId, pb.from, pb.to]
    ),
  ]);

  const spent = rows.reduce((s, r) => s + Number(r.amount), 0);
  const fixedRows = rows.filter((r) => Number(r.recurring) === 1);
  const fixedPaid = fixedRows.reduce((s, r) => s + Number(r.amount), 0);
  const paid = new Set(fixedRows.map((r) => key(r.name)));

  const seen = new Set();
  const dueItems = [];
  for (const r of prevFixed) {
    const k = key(r.name);
    if (paid.has(k) || seen.has(k)) continue;
    seen.add(k);
    dueItems.push({ name: r.name, amount: money(r.amount), day: Math.min(Number(r.day), days) });
  }
  const fixedDue = dueItems.reduce((s, r) => s + r.amount, 0);

  const variableSpent = spent - fixedPaid;
  // Round the daily rate first so the breakdown shown to the user adds up exactly.
  const variableDaily = money(elapsed > 0 ? variableSpent / elapsed : 0);
  const projected = fixedPaid + fixedDue + variableDaily * days;

  return {
    days,
    spent: money(spent),
    transactions: rows.length,
    fixedPaid: money(fixedPaid),
    fixedCount: fixedRows.length,
    fixedDue: money(fixedDue),
    dueItems,
    variableSpent: money(variableSpent),
    variableDaily: money(variableDaily),
    projected: money(projected),
    rows,
  };
}
