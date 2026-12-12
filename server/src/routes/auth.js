import { Router } from 'express';
import bcrypt from 'bcrypt';
import { body } from 'express-validator';
import { query } from '../db.js';
import { setAuthCookie, clearAuthCookie, requireAuth } from '../auth.js';
import { validate, wrap } from '../utils.js';

const router = Router();
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email });

router.post(
  '/register',
  body('name').trim().isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters.'),
  body('email').trim().isEmail().withMessage('Enter a valid email address.').normalizeEmail(),
  body('password')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters.')
    .matches(/[A-Za-z]/).withMessage('Password must contain a letter.')
    .matches(/\d/).withMessage('Password must contain a number.'),
  validate,
  wrap(async (req, res) => {
    const { name, email, password } = req.body;
    const [exists] = await query('SELECT id FROM users WHERE email=?', [email]);
    if (exists) return res.status(409).json({ message: 'An account with this email already exists.' });
    const hash = await bcrypt.hash(password, 12);
    const result = await query(
      'INSERT INTO users (name,email,password_hash) VALUES (?,?,?)',
      [name, email, hash]
    );
    const user = { id: result.insertId, name, email };
    setAuthCookie(res, user);
    res.status(201).json({ user });
  })
);

router.post(
  '/login',
  body('email').trim().isEmail().withMessage('Enter a valid email address.').normalizeEmail(),
  body('password').notEmpty().withMessage('Password is required.'),
  validate,
  wrap(async (req, res) => {
    const { email, password } = req.body;
    const [user] = await query('SELECT * FROM users WHERE email=?', [email]);
    const ok = user && (await bcrypt.compare(password, user.password_hash));
    if (!ok) return res.status(401).json({ message: 'Incorrect email or password.' });
    setAuthCookie(res, user);
    res.json({ user: publicUser(user) });
  })
);

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get(
  '/me',
  requireAuth,
  wrap(async (req, res) => {
    const [user] = await query('SELECT id,name,email FROM users WHERE id=?', [req.userId]);
    if (!user) {
      clearAuthCookie(res);
      return res.status(401).json({ message: 'Account not found.' });
    }
    res.json({ user: publicUser(user) });
  })
);

export default router;
