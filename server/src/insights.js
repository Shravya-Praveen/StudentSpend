import { query } from './db.js';
import { projectMonth } from './projection.js';
import {
  monthBounds, prevMonth, elapsedDays, currentMonth, inr, money,
} from './utils.js';

export async function totalBetween(userId, from, to) {
  const [r] = await query(
    'SELECT COALESCE(SUM(amount),0) AS total FROM expenses WHERE user_id=? AND expense_date BETWEEN ? AND ?',
    [userId, from, to]
  );
  return money(r.total);
}

export function categoryTotals(userId, from, to) {
  return query(
    `SELECT category, SUM(amount) AS total, COUNT(*) AS count
       FROM expenses WHERE user_id=? AND expense_date BETWEEN ? AND ?
       GROUP BY category ORDER BY total DESC`,
    [userId, from, to]
  );
}

export async function getBudget(userId, month) {
  const [r] = await query('SELECT amount FROM budgets WHERE user_id=? AND month=?', [userId, month]);
  return r ? Number(r.amount) : null;
}

export function budgetStatus(pct) {
  if (pct >= 100) return 'exceeded';
  if (pct >= 80) return 'warning';
  return 'normal';
}

/**
 * Rule-based insights engine. Every rule reads the user's real data from MySQL.
 * Returns [{ id, type: 'danger'|'warning'|'info'|'success', title, message }]
 */
export async function buildInsights(userId, month) {
  const out = [];
  const add = (id, type, title, message) => out.push({ id, type, title, message });

  const { from, to, days } = monthBounds(month);
  const pm = prevMonth(month);
  const pb = monthBounds(pm);

  const [spent, prevSpent, budget, cats, prevCats] = await Promise.all([
    totalBetween(userId, from, to),
    totalBetween(userId, pb.from, pb.to),
    getBudget(userId, month),
    categoryTotals(userId, from, to),
    categoryTotals(userId, pb.from, pb.to),
  ]);

  const elapsed = elapsedDays(month);
  const isCurrent = month === currentMonth();
  const avgDaily = elapsed > 0 ? spent / elapsed : 0;

  if (spent === 0) {
    add('empty', 'info', 'No spending yet',
      'You have not logged any expenses this month. Add your first expense to unlock personalised insights.');
  }

  // --- Budget rules (50 / 80 / 100%) ---
  if (budget == null) {
    add('no-budget', 'info', 'Set a monthly budget',
      'You have not set a budget for this month. A budget lets StudentSpend warn you before you overspend.');
  } else {
    const pct = (spent / budget) * 100;
    if (pct >= 100) {
      add('budget-exceeded', 'danger', 'Budget exceeded',
        `You have spent ${inr(spent)} against a budget of ${inr(budget)} — that is ${inr(spent - budget)} over. Pause non-essential spending.`);
    } else if (pct >= 80) {
      add('budget-80', 'warning', 'Budget almost used up',
        `You have already used ${Math.round(pct)}% of your monthly budget. Only ${inr(budget - spent)} is left.`);
    } else if (pct >= 50) {
      add('budget-50', 'info', 'Halfway through your budget',
        `You have used ${Math.round(pct)}% of your budget with ${inr(budget - spent)} remaining.`);
    } else if (spent > 0) {
      add('budget-ok', 'success', 'Spending is on track',
        `Only ${Math.round(pct)}% of your budget is used so far. Keep it up!`);
    }

    // --- Projection ---
    if (isCurrent && elapsed >= 3 && spent > 0 && spent < budget) {
      // Same model as the Prediction page: monthly payments counted once, day-to-day spending projected.
      const { projected, fixedDue } = await projectMonth(userId, month, elapsed);
      if (projected > budget) {
        const daysLeft = days - elapsed;
        const safe = daysLeft > 0 ? Math.max(0, budget - spent - fixedDue) / daysLeft : 0;
        add('projection', 'warning', 'You may exceed your budget',
          `At your current pace you will spend about ${inr(projected)} this month, above your ${inr(budget)} budget. Try to keep daily spending under ${inr(safe)} for the rest of the month.`);
      } else {
        add('projection-ok', 'success', 'Projected to stay within budget',
          `At your current pace you will spend about ${inr(projected)} this month, within your ${inr(budget)} budget.`);
      }
    }
  }

  // --- Average daily spend ---
  if (spent > 0 && elapsed > 0) {
    add('avg-daily', 'info', 'Average daily spending',
      `Your average daily spending is ${inr(avgDaily)}${isCurrent ? ' so far this month' : ''}.`);
  }

  // --- Month over month total ---
  if (prevSpent > 0 && spent > 0 && (!isCurrent || elapsed >= 7)) {
    // Compare like-for-like for the running month by pro-rating last month.
    const base = isCurrent ? (prevSpent / pb.days) * elapsed : prevSpent;
    if (base > 0) {
      const change = ((spent - base) / base) * 100;
      if (change >= 20) {
        add('mom-up', 'warning', 'Spending is higher than last month',
          `You are spending about ${Math.round(change)}% more than the same period last month.`);
      } else if (change <= -20) {
        add('mom-down', 'success', 'Spending is lower than last month',
          `Great job — you are spending about ${Math.round(Math.abs(change))}% less than the same period last month.`);
      }
    }
  }

  // --- Category vs last month ---
  const prevMap = Object.fromEntries(prevCats.map((c) => [c.category, Number(c.total)]));
  const prevScale = isCurrent && elapsed > 0 ? elapsed / pb.days : 1; // pro-rate when month is still running
  for (const c of cats) {
    const cur = Number(c.total);
    const prev = (prevMap[c.category] || 0) * prevScale;
    if (prev > 0 && cur > prev * 1.2 && cur - prev >= 100) {
      const label = c.category === 'Food' ? 'food' : c.category.toLowerCase();
      add(`cat-up-${c.category}`, 'warning', `${c.category} spending is up`,
        c.category === 'Shopping'
          ? `You are spending more on shopping than last month (${inr(cur)} vs ${inr(prev)}).`
          : `Your ${label} expenses increased this month (${inr(cur)} vs ${inr(prev)} in the same period last month).`);
    } else if (prev > 0 && cur < prev * 0.8 && prev - cur >= 100) {
      add(`cat-down-${c.category}`, 'success', `${c.category} spending is down`,
        `You spent ${inr(prev - cur)} less on ${c.category.toLowerCase()} than in the same period last month.`);
    } else if (prev === 0 && cur >= 500 && pm && prevSpent > 0) {
      add(`cat-new-${c.category}`, 'info', `New ${c.category} spending`,
        `You spent ${inr(cur)} on ${c.category.toLowerCase()} this month but nothing last month.`);
    }
  }

  // --- Dominant category ---
  if (cats.length && spent > 0) {
    const top = cats[0];
    const share = (Number(top.total) / spent) * 100;
    if (share >= 40 && cats.length > 1) {
      add('top-cat', 'info', `${top.category} dominates your spending`,
        `${top.category} makes up ${Math.round(share)}% of this month's spending (${inr(top.total)}).`);
    }
  }

  // --- Savings opportunity ---
  const flex = cats
    .filter((c) => ['Shopping', 'Entertainment'].includes(c.category))
    .reduce((s, c) => s + Number(c.total), 0);
  if (spent > 0 && flex >= 300 && flex / spent >= 0.2) {
    add('save-tip', 'info', 'You could save more',
      `Shopping and entertainment add up to ${inr(flex)}. Cutting that by 20% would save about ${inr(flex * 0.2)} a month.`);
  }

  // --- Savings goals ---
  const [goal] = await query(
    `SELECT name, target_amount, saved_amount FROM goals
      WHERE user_id=? AND saved_amount < target_amount
      ORDER BY saved_amount/target_amount DESC LIMIT 1`,
    [userId]
  );
  if (goal) {
    const pct = (goal.saved_amount / goal.target_amount) * 100;
    add('goal', pct >= 75 ? 'success' : 'info', 'Savings goal progress',
      `You have saved ${Math.round(pct)}% of "${goal.name}". Only ${inr(goal.target_amount - goal.saved_amount)} to go!`);
  }

  const order = { danger: 0, warning: 1, info: 2, success: 3 };
  return out.sort((a, b) => order[a.type] - order[b.type]);
}
