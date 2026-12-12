import { Router } from 'express';
import { body, param } from 'express-validator';
import { query } from '../db.js';
import { validate, wrap, isMonth, monthBounds, currentMonth, money } from '../utils.js';
import { getBudget, totalBetween, budgetStatus } from '../insights.js';

const router = Router();

// Budget + usage for one month
router.get('/', wrap(async (req, res) => {
  const month = isMonth(req.query.month) ? req.query.month : currentMonth();
  const { from, to } = monthBounds(month);
  const [budget, spent] = await Promise.all([
    getBudget(req.userId, month),
    totalBetween(req.userId, from, to),
  ]);
  const pct = budget ? (spent / budget) * 100 : 0;
  const [row] = await query('SELECT id FROM budgets WHERE user_id=? AND month=?', [req.userId, month]);
  res.json({
    id: row ? row.id : null, month, budget, spent,
    remaining: budget == null ? null : money(budget - spent),
    percent: money(pct),
    status: budget == null ? 'none' : budgetStatus(pct),
  });
}));

// Every month that has a budget, with how much was spent
router.get('/history', wrap(async (req, res) => {
  const rows = await query(
    `SELECT b.month, b.amount,
       (SELECT COALESCE(SUM(e.amount),0) FROM expenses e
         WHERE e.user_id=b.user_id AND e.expense_date BETWEEN CONCAT(b.month,'-01')
           AND LAST_DAY(CONCAT(b.month,'-01'))) AS spent
       FROM budgets b WHERE b.user_id=? ORDER BY b.month DESC LIMIT 24`,
    [req.userId]
  );
  res.json({
    budgets: rows.map((r) => {
      const pct = (r.spent / r.amount) * 100;
      return { month: r.month, amount: r.amount, spent: money(r.spent), percent: money(pct), status: budgetStatus(pct) };
    }),
  });
}));

const amountRule = body('amount').isFloat({ gt: 0, max: 99999999 })
  .withMessage('Budget must be greater than 0.').toFloat();

// Create or update a month's budget (POST and PUT both upsert on user + month)
const upsert = [
  body('month').custom(isMonth).withMessage('Invalid month.'),
  amountRule,
  validate,
  wrap(async (req, res) => {
    const { month, amount } = req.body;
    await query(
      `INSERT INTO budgets (user_id,month,amount) VALUES (?,?,?)
       ON DUPLICATE KEY UPDATE amount=VALUES(amount)`,
      [req.userId, month, amount]
    );
    const [row] = await query('SELECT id FROM budgets WHERE user_id=? AND month=?', [req.userId, month]);
    res.json({ id: row.id, month, amount });
  }),
];
router.put('/', ...upsert);
router.post('/', ...upsert);

// Edit a budget by its id (only the owner's budgets can be changed)
router.put(
  '/:id',
  param('id').isInt({ min: 1 }).withMessage('Invalid budget id.'),
  amountRule,
  validate,
  wrap(async (req, res) => {
    const r = await query('UPDATE budgets SET amount=? WHERE id=? AND user_id=?',
      [req.body.amount, req.params.id, req.userId]);
    if (!r.affectedRows) return res.status(404).json({ message: 'Budget not found.' });
    const [row] = await query('SELECT id,month,amount FROM budgets WHERE id=?', [req.params.id]);
    res.json(row);
  })
);

router.delete('/:month', wrap(async (req, res) => {
  if (!isMonth(req.params.month)) return res.status(400).json({ message: 'Invalid month.' });
  await query('DELETE FROM budgets WHERE user_id=? AND month=?', [req.userId, req.params.month]);
  res.json({ ok: true });
}));

export default router;
