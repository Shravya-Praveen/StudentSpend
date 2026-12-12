import mysql from 'mysql2/promise';
import 'dotenv/config';

const cfg = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
};
const DB_NAME = process.env.DB_NAME || 'studentspend';

let pool;

const TABLES = [
  `CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    email VARCHAR(190) NOT NULL UNIQUE,
    password_hash VARCHAR(100) NOT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE TABLE IF NOT EXISTS expenses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(120) NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    category VARCHAR(30) NOT NULL,
    expense_date DATE NOT NULL,
    description VARCHAR(500) NULL,
    recurring TINYINT(1) NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user_date (user_id, expense_date),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS budgets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    month CHAR(7) NOT NULL,
    amount DECIMAL(12,2) NOT NULL,
    UNIQUE KEY uq_user_month (user_id, month),
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
  `CREATE TABLE IF NOT EXISTS goals (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL,
    name VARCHAR(120) NOT NULL,
    target_amount DECIMAL(12,2) NOT NULL,
    saved_amount DECIMAL(12,2) NOT NULL DEFAULT 0,
    deadline DATE NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
  )`,
];

/** Creates the database and tables if they do not exist yet. */
export async function initDb() {
  const conn = await mysql.createConnection(cfg);
  await conn.query(
    `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await conn.end();
  pool = mysql.createPool({
    ...cfg,
    database: DB_NAME,
    dateStrings: true, // DATE columns come back as 'YYYY-MM-DD'
    decimalNumbers: true, // DECIMAL columns come back as numbers
    connectionLimit: 10,
  });
  for (const sql of TABLES) await pool.query(sql);
  await migrate();
}

const hasColumn = async (table, col) => {
  const [r] = await pool.query(
    `SELECT COUNT(*) AS n FROM information_schema.COLUMNS
      WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND COLUMN_NAME=?`, [DB_NAME, table, col]);
  return r[0].n > 0;
};
const hasIndex = async (table, idx) => {
  const [r] = await pool.query(
    `SELECT COUNT(*) AS n FROM information_schema.STATISTICS
      WHERE TABLE_SCHEMA=? AND TABLE_NAME=? AND INDEX_NAME=?`, [DB_NAME, table, idx]);
  return r[0].n > 0;
};

/**
 * Brings tables created by an older version of the app up to the current schema.
 * Safe to run on every start: each step only runs when it is still needed, and
 * existing rows are kept (columns are renamed, never dropped).
 */
async function migrate() {
  const run = (sql) => pool.query(sql);

  // users: password -> password_hash, created_at
  if ((await hasColumn('users', 'password')) && !(await hasColumn('users', 'password_hash')))
    await run('ALTER TABLE users CHANGE password password_hash VARCHAR(255) NOT NULL');
  if (!(await hasColumn('users', 'created_at')))
    await run('ALTER TABLE users ADD created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP');

  // expenses: expense_name -> name, description, created_at, index
  if ((await hasColumn('expenses', 'expense_name')) && !(await hasColumn('expenses', 'name')))
    await run('ALTER TABLE expenses CHANGE expense_name name VARCHAR(120) NOT NULL');
  if (!(await hasColumn('expenses', 'description')))
    await run('ALTER TABLE expenses ADD description VARCHAR(500) NULL');
  if (!(await hasColumn('expenses', 'created_at')))
    await run('ALTER TABLE expenses ADD created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
  // recurring = a fixed monthly payment (mess fees, rent, bus pass); used by the prediction
  if (!(await hasColumn('expenses', 'recurring')))
    await run('ALTER TABLE expenses ADD recurring TINYINT(1) NOT NULL DEFAULT 0 AFTER description');
  if (!(await hasIndex('expenses', 'idx_user_date')))
    await run('ALTER TABLE expenses ADD INDEX idx_user_date (user_id, expense_date)');

  // budgets: one budget per user per month
  if (!(await hasIndex('budgets', 'uq_user_month'))) {
    try { await run('ALTER TABLE budgets ADD UNIQUE KEY uq_user_month (user_id, month)'); }
    catch (e) { console.warn('Could not add unique (user, month) on budgets - duplicate rows exist:', e.code); }
  }

  // goals: goal_name -> name, deadline, created_at, saved_amount never NULL
  if ((await hasColumn('goals', 'goal_name')) && !(await hasColumn('goals', 'name')))
    await run('ALTER TABLE goals CHANGE goal_name name VARCHAR(120) NOT NULL');
  if (!(await hasColumn('goals', 'deadline')))
    await run('ALTER TABLE goals ADD deadline DATE NULL');
  if (!(await hasColumn('goals', 'created_at')))
    await run('ALTER TABLE goals ADD created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP');
  await run('UPDATE goals SET saved_amount=0 WHERE saved_amount IS NULL');
  await run('ALTER TABLE goals MODIFY saved_amount DECIMAL(12,2) NOT NULL DEFAULT 0');
}

/** Run a query and return rows (or the result header for writes). */
export async function query(sql, params = []) {
  const [rows] = await pool.query(sql, params);
  return rows;
}
