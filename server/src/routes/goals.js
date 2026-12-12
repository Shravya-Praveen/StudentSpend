import { Router } from 'express';
import { body, param } from 'express-validator';
import { query } from '../db.js';
import { validate, wrap, isDate } from '../utils.js';

const router = Router();
const COLS = 'id,name,target_amount,saved_amount,deadline';

router.get('/', wrap(async (req, res) => {
  const goals = await query(`SELECT ${COLS} FROM goals WHERE user_id=? ORDER BY created_at DESC`, [req.userId]);
  res.json({ goals });
}));

router.post(
  '/',
  body('name').trim().isLength({ min: 1, max: 120 }).withMessage('Goal name is required.'),
  body('target_amount').isFloat({ gt: 0, max: 99999999 }).withMessage('Target must be greater than 0.').toFloat(),
  body('saved_amount').optional().isFloat({ min: 0 }).withMessage('Saved amount cannot be negative.').toFloat(),
  body('deadline').optional({ values: 'falsy' }).custom(isDate).withMessage('Invalid deadline.'),
  validate,
  wrap(async (req, res) => {
    const { name, target_amount, saved_amount = 0, deadline } = req.body;
    const r = await query(
      'INSERT INTO goals (user_id,name,target_amount,saved_amount,deadline) VALUES (?,?,?,?,?)',
      [req.userId, name, target_amount, Math.min(saved_amount, target_amount), deadline || null]
    );
    const [goal] = await query(`SELECT ${COLS} FROM goals WHERE id=?`, [r.insertId]);
    res.status(201).json({ goal });
  })
);

// Edit a goal (name, target, saved amount, deadline)
router.put(
  '/:id',
  param('id').isInt({ min: 1 }),
  body('name').trim().isLength({ min: 1, max: 120 }).withMessage('Goal name is required.'),
  body('target_amount').isFloat({ gt: 0, max: 99999999 }).withMessage('Target must be greater than 0.').toFloat(),
  body('saved_amount').optional().isFloat({ min: 0 }).withMessage('Saved amount cannot be negative.').toFloat(),
  body('deadline').optional({ values: 'falsy' }).custom(isDate).withMessage('Invalid deadline.'),
  validate,
  wrap(async (req, res) => {
    const [g] = await query('SELECT * FROM goals WHERE id=? AND user_id=?', [req.params.id, req.userId]);
    if (!g) return res.status(404).json({ message: 'Goal not found.' });
    const { name, target_amount, deadline } = req.body;
    const saved = Math.min(req.body.saved_amount ?? g.saved_amount, target_amount);
    await query('UPDATE goals SET name=?, target_amount=?, saved_amount=?, deadline=? WHERE id=? AND user_id=?',
      [name, target_amount, saved, deadline || null, g.id, req.userId]);
    const [goal] = await query(`SELECT ${COLS} FROM goals WHERE id=?`, [g.id]);
    res.json({ goal });
  })
);

// Add money to (or withdraw from) a goal
router.post(
  '/:id/contribute',
  param('id').isInt(),
  body('amount').isFloat().withMessage('Enter an amount.').toFloat(),
  validate,
  wrap(async (req, res) => {
    const [g] = await query('SELECT * FROM goals WHERE id=? AND user_id=?', [req.params.id, req.userId]);
    if (!g) return res.status(404).json({ message: 'Goal not found.' });
    const next = Math.max(0, Math.min(g.target_amount, g.saved_amount + req.body.amount));
    await query('UPDATE goals SET saved_amount=? WHERE id=?', [next, g.id]);
    const [goal] = await query(`SELECT ${COLS} FROM goals WHERE id=?`, [g.id]);
    res.json({ goal });
  })
);

router.delete('/:id', param('id').isInt(), validate, wrap(async (req, res) => {
  const r = await query('DELETE FROM goals WHERE id=? AND user_id=?', [req.params.id, req.userId]);
  if (!r.affectedRows) return res.status(404).json({ message: 'Goal not found.' });
  res.json({ ok: true });
}));

export default router;
