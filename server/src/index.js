import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import { initDb } from './db.js';
import { requireAuth } from './auth.js';
import authRoutes from './routes/auth.js';
import expenseRoutes from './routes/expenses.js';
import budgetRoutes from './routes/budgets.js';
import goalRoutes from './routes/goals.js';
import analyticsRoutes from './routes/analytics.js';
import reportRoutes from './routes/reports.js';

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173', credentials: true }));
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.get('/api/health', (req, res) => res.json({ ok: true }));
app.use('/api/auth', authRoutes);
app.use('/api/expenses', requireAuth, expenseRoutes);
app.use('/api/budgets', requireAuth, budgetRoutes);
app.use('/api/goals', requireAuth, goalRoutes);
app.use('/api/analytics', requireAuth, analyticsRoutes);
app.use('/api/reports', requireAuth, reportRoutes);

app.use('/api', (req, res) => res.status(404).json({ message: 'Not found.' }));

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error(err);
  res.status(500).json({ message: 'Something went wrong on the server.' });
});

try {
  await initDb();
  app.listen(PORT, () => console.log(`StudentSpend API running on http://localhost:${PORT}`));
} catch (err) {
  console.error('\n✖ Could not connect to MySQL:', err.code || err.message);
  console.error('  Start MySQL in the XAMPP Control Panel and check server/.env, then retry.\n');
  process.exit(1);
}
