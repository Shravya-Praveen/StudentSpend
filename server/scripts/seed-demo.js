/**
 * Demo data for presentations.
 *
 *   npm run seed:demo        (from the server folder; MySQL must be running)
 *
 * Creates (or fully resets) one demo student account with about six months of
 * realistic expenses, a budget for every month and four savings goals.
 * Dates are relative to today, so the demo always looks current: the last five
 * full months plus the current month up to today.
 *
 * Re-running it deletes the demo account and rebuilds it, so any changes made
 * during a demo are wiped. No other account is touched.
 */
import bcrypt from 'bcrypt';
import { initDb, query } from '../src/db.js';

// ---- Demo login (local demo only) ------------------------------------------
export const DEMO_EMAIL = 'demo@studentspend.app';
export const DEMO_PASSWORD = 'Demo@2026';
const DEMO_NAME = 'Priya Nair';

// ---- Deterministic random numbers, so every reset gives the same data ------
let seed = 20261212;
const rand = () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const between = (min, max) => Math.round(min + rand() * (max - min));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const chance = (p) => rand() < p;
const round10 = (n) => Math.round(n / 10) * 10;

const pad = (n) => String(n).padStart(2, '0');
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

// ---- Month plan: last 5 full months + current month ------------------------
const today = new Date();
const months = [];
for (let back = 5; back >= 0; back--) {
  const d = new Date(today.getFullYear(), today.getMonth() - back, 1);
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const daysInMonth = new Date(y, m, 0).getDate();
  const lastDay = back === 0 ? today.getDate() : daysInMonth;
  months.push({ y, m, key: `${y}-${pad(m)}`, lastDay, daysInMonth, back });
}

// Monthly personality: index 0 = oldest month, 5 = current month.
// Budgets and spending moods are chosen so the demo shows every budget status:
// normal months, one month over budget (festival shopping), one close call,
// and a current month that is running hot so the warnings and prediction fire.
const PROFILE = [
  { budget: 8000, mood: 0.85, note: 'semester start' },
  { budget: 9500, mood: 0.95, note: 'books & fees' },
  { budget: 8500, mood: 1.10, note: 'festival month' },
  { budget: 8500, mood: 0.75, note: 'exam month, cut back' },
  { budget: 9000, mood: 1.00, note: 'normal month' },
  { budget: 9000, mood: 1.20, note: 'current month, running hot' },
];

const expenses = [];
const add = (mo, day, name, category, amount, description = null, recurring = 0) => {
  if (day < 1 || day > mo.lastDay) return; // never create future expenses
  expenses.push([name, Math.max(10, Math.round(amount)), category, ymd(mo.y, mo.m, day), description, recurring]);
};
const monthly = (mo, day, name, category, amount, description = null) => add(mo, day, name, category, amount, description, 1);

const SNACKS = ['Canteen snacks', 'Chai & samosa', 'Canteen lunch', 'Juice', 'Maggi at night canteen', 'Cold coffee'];
const DELIVERY = ['Swiggy dinner', 'Zomato biryani', 'Domino’s pizza', 'Swiggy Instamart snacks', 'Burger with friends'];
const RIDES = ['Auto to college', 'Rapido bike ride', 'Uber to station', 'Metro top-up'];
const FUN = ['Movie ticket', 'BGMI top-up', 'Bowling with friends', 'Netflix share', 'Cafe hangout', 'Comedy show ticket'];
const SHOP = ['T-shirt', 'Earphones', 'Backpack', 'Jeans', 'Phone cover', 'Hoodie', 'Sneakers'];
const STUDY = ['Printouts', 'Stationery', 'Lab record book', 'Reference book', 'Xerox notes', 'Online course'];
const HEALTH = ['Pharmacy', 'Doctor consultation', 'Gym day pass', 'Vitamins'];

months.forEach((mo, i) => {
  const p = PROFILE[i];
  const mood = p.mood;

  // Fixed monthly costs
  // Fixed monthly payments (flagged recurring, so the prediction counts them once)
  monthly(mo, 2, 'Mess fees', 'Food', 2600, 'Monthly hostel mess');
  monthly(mo, 3, 'Bus pass', 'Travel', 650, 'College bus monthly pass');
  monthly(mo, 5, 'Mobile recharge', 'Other', 299, '28-day plan');
  monthly(mo, 7, 'Hostel laundry', 'Accommodation', round10(between(250, 350)));
  if (i % 2 === 0) add(mo, 15, 'Room supplies', 'Accommodation', round10(between(150, 300)));

  // Everyday spending
  for (let d = 1; d <= mo.daysInMonth; d++) {
    if (chance(0.5)) add(mo, d, pick(SNACKS), 'Food', between(20, 80));
    if (chance(0.07 * mood)) add(mo, d, pick(DELIVERY), 'Food', between(180, 420));
    if (chance(0.09)) add(mo, d, pick(RIDES), 'Travel', between(50, 220));
    if (chance(0.05 * mood)) add(mo, d, pick(FUN), 'Entertainment', between(150, 450));
    if (chance(0.05)) add(mo, d, pick(STUDY), 'Education', between(40, 250));
  }

  // Occasional bigger purchases
  add(mo, between(14, 27), pick(SHOP), 'Shopping', round10(between(399, 999) * mood));
  if (chance(0.5)) add(mo, between(4, 25), pick(HEALTH), 'Health', round10(between(120, 450)));

  // Story beats per month
  if (i === 1) {
    add(mo, 6, 'Semester textbooks', 'Education', 1450, 'Data Structures + DBMS books');
    add(mo, 9, 'Exam registration fee', 'Education', 500);
  }
  if (i === 2) {
    add(mo, 18, 'Festival shopping', 'Shopping', 1800, 'New kurta + gifts for family');
    add(mo, 20, 'Train ticket home', 'Travel', 890, 'Festival trip home');
    add(mo, 24, 'Train ticket back', 'Travel', 890);
  }
  if (i === 3) {
    add(mo, 10, 'Exam printouts', 'Education', 260, 'Previous year papers');
    add(mo, 22, 'Group study snacks', 'Food', 180);
  }
  if (i === 5) {
    add(mo, 8, 'Hackathon registration', 'Education', 300, 'College tech fest');
  }
});

const GOALS = [
  ['New laptop', 55000, 21500, `${today.getFullYear() + 1}-06-30`],
  ['Goa trip with friends', 12000, 9800, `${today.getFullYear() + 1}-03-15`],
  ['Emergency fund', 10000, 4000, null],
  ['Noise-cancelling headphones', 3500, 3500, null],
];

// ---- Write to the database ---------------------------------------------------
// Optional: load the same data into an EXISTING account instead of the demo user.
//   npm run seed:demo -- --email you@example.com            (account must have no data yet)
//   npm run seed:demo -- --email you@example.com --replace  (DELETES that account's expenses,
//                                                             budgets and goals first)
const argv = process.argv.slice(2);
const targetEmail = argv.includes('--email') ? argv[argv.indexOf('--email') + 1] : null;
const replace = argv.includes('--replace');

const wipeData = async (id) => {
  for (const table of ['expenses', 'budgets', 'goals']) await query(`DELETE FROM ${table} WHERE user_id=?`, [id]);
};

async function main() {
  await initDb();

  let userId; let who;
  if (targetEmail) {
    const [user] = await query('SELECT id, name, email FROM users WHERE email=?', [targetEmail]);
    if (!user) throw new Error(`No account with email ${targetEmail}. Register it in the app first.`);
    const [c] = await query(
      `SELECT (SELECT COUNT(*) FROM expenses WHERE user_id=?) + (SELECT COUNT(*) FROM budgets WHERE user_id=?)
            + (SELECT COUNT(*) FROM goals WHERE user_id=?) AS n`, [user.id, user.id, user.id]);
    if (c.n > 0 && !replace) {
      throw new Error(`${targetEmail} already has ${c.n} expenses/budgets/goals. Nothing was changed. `
        + 'Add --replace to delete them and load the demo data instead.');
    }
    await wipeData(user.id);
    userId = user.id; who = `${user.name} <${user.email}>`;
  } else {
    // Remove the previous demo account and everything that belongs to it.
    const old = await query('SELECT id FROM users WHERE email=?', [DEMO_EMAIL]);
    for (const { id } of old) {
      await wipeData(id);
      await query('DELETE FROM users WHERE id=?', [id]);
    }
    const hash = await bcrypt.hash(DEMO_PASSWORD, 12);
    const u = await query('INSERT INTO users (name,email,password_hash) VALUES (?,?,?)', [DEMO_NAME, DEMO_EMAIL, hash]);
    userId = u.insertId; who = `${DEMO_NAME} <${DEMO_EMAIL}>`;
  }

  for (let i = 0; i < months.length; i++) {
    await query('INSERT INTO budgets (user_id,month,amount) VALUES (?,?,?)', [userId, months[i].key, PROFILE[i].budget]);
  }

  const rows = expenses.map((e) => [userId, ...e]);
  for (let k = 0; k < rows.length; k += 200) {
    const chunk = rows.slice(k, k + 200);
    await query(
      `INSERT INTO expenses (user_id,name,amount,category,expense_date,description,recurring) VALUES ${chunk.map(() => '(?,?,?,?,?,?,?)').join(',')}`,
      chunk.flat()
    );
  }

  for (const [name, target, saved, deadline] of GOALS) {
    await query('INSERT INTO goals (user_id,name,target_amount,saved_amount,deadline) VALUES (?,?,?,?,?)',
      [userId, name, target, saved, deadline]);
  }

  // Summary
  console.log(`Demo data loaded for: ${who}`);
  console.log(`${expenses.length} expenses, ${months.length} budgets, ${GOALS.length} goals\n`);
  const summary = await query(
    `SELECT DATE_FORMAT(expense_date,'%Y-%m') AS month, SUM(amount) AS spent, COUNT(*) AS n
       FROM expenses WHERE user_id=? GROUP BY month ORDER BY month`, [userId]);
  for (const s of summary) {
    const i = months.findIndex((m) => m.key === s.month);
    const b = PROFILE[i].budget;
    const pct = Math.round((s.spent / b) * 100);
    console.log(`  ${s.month}  spent ₹${Math.round(s.spent).toLocaleString('en-IN').padStart(6)} of ₹${b.toLocaleString('en-IN')}  (${pct}%)  ${s.n} expenses  – ${PROFILE[i].note}`);
  }
  process.exit(0);
}

main().catch((err) => {
  console.error('Could not seed demo data:', err.message || err.code);
  if (['ECONNREFUSED', 'ER_ACCESS_DENIED_ERROR'].includes(err.code) || !err.message) {
    console.error('Is MySQL running in the XAMPP Control Panel?');
  }
  process.exit(1);
});
