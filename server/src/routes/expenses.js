import { Router } from 'express';
import { body, param } from 'express-validator';
import { query } from '../db.js';
import { CATEGORIES, validate, wrap, isDate, money } from '../utils.js';

const router = Router();

const rules = [
  body('name').trim().isLength({ min: 1, max: 120 }).withMessage('Expense name is required (max 120 characters).'),
  body('amount').isFloat({ gt: 0, max: 99999999 }).withMessage('Amount must be greater than 0.').toFloat(),
  body('category').isIn(CATEGORIES).withMessage('Choose a valid category.'),
  body('expense_date').custom(isDate).withMessage('Enter a valid date.'),
  body('description').optional({ nullable: true }).trim().isLength({ max: 500 }).withMessage('Description is too long (max 500).'),
  body('recurring').optional({ nullable: true }).isBoolean().withMessage('Recurring must be true or false.').toBoolean(),
];

const SORTS = {
  date: 'expense_date', amount: 'amount', name: 'name', category: 'category',
};

// List with search / filter / sort
router.get('/', wrap(async (req, res) => {
  const { q, category, from, to, sort = 'date', order = 'desc' } = req.query;
  const where = ['user_id=?'];
  const params = [req.userId];
  if (q) {
    where.push('(name LIKE ? OR description LIKE ?)');
    params.push(`%${q}%`, `%${q}%`);
  }
  if (category && CATEGORIES.includes(category)) { where.push('category=?'); params.push(category); }
  if (isDate(from)) { where.push('expense_date>=?'); params.push(from); }
  if (isDate(to)) { where.push('expense_date<=?'); params.push(to); }
  const col = SORTS[sort] || 'expense_date';
  const dir = order === 'asc' ? 'ASC' : 'DESC';
  const rows = await query(
    `SELECT id,name,amount,category,expense_date,description,recurring FROM expenses
      WHERE ${where.join(' AND ')} ORDER BY ${col} ${dir}, id DESC LIMIT 1000`,
    params
  );
  const total = rows.reduce((s, r) => s + Number(r.amount), 0);
  res.json({ expenses: rows, total: money(total), count: rows.length });
}));

router.post('/', rules, validate, wrap(async (req, res) => {
  const { name, amount, category, expense_date, description, recurring } = req.body;
  const result = await query(
    'INSERT INTO expenses (user_id,name,amount,category,expense_date,description,recurring) VALUES (?,?,?,?,?,?,?)',
    [req.userId, name, amount, category, expense_date, description || null, recurring ? 1 : 0]
  );
  const [row] = await query('SELECT id,name,amount,category,expense_date,description,recurring FROM expenses WHERE id=?', [result.insertId]);
  res.status(201).json({ expense: row });
}));

router.put('/:id', param('id').isInt(), rules, validate, wrap(async (req, res) => {
  const { name, amount, category, expense_date, description, recurring } = req.body;
  const result = await query(
    `UPDATE expenses SET name=?,amount=?,category=?,expense_date=?,description=?,recurring=?
      WHERE id=? AND user_id=?`,
    [name, amount, category, expense_date, description || null, recurring ? 1 : 0, req.params.id, req.userId]
  );
  if (!result.affectedRows) return res.status(404).json({ message: 'Expense not found.' });
  const [row] = await query('SELECT id,name,amount,category,expense_date,description,recurring FROM expenses WHERE id=?', [req.params.id]);
  res.json({ expense: row });
}));

router.delete('/:id', param('id').isInt(), validate, wrap(async (req, res) => {
  const result = await query('DELETE FROM expenses WHERE id=? AND user_id=?', [req.params.id, req.userId]);
  if (!result.affectedRows) return res.status(404).json({ message: 'Expense not found.' });
  res.json({ ok: true });
}));

export default router;
