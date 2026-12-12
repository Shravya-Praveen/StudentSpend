# StudentSpend — Spend Smart. Save Better. Stay in Control.

A full-stack student finance manager: expense tracking, monthly budgets with 50/80/100% warnings,
analytics charts, savings goals and a rule-based insights engine that reads your real expense history.

**Stack:** React + Vite · Recharts · Lucide · Axios · Node.js + Express · MySQL (`mysql2`) · bcrypt · JWT in an httpOnly cookie. No PHP.

## Run it locally

### 1. Start MySQL (XAMPP)
Open the XAMPP Control Panel and click **Start** next to **MySQL**. (Apache is not needed.)
The backend creates the `studentspend` database and all tables automatically on first start.
(Optional: `server/schema.sql` can be imported in phpMyAdmin instead.)

### 2. Backend — http://localhost:5000
```bash
cd server
npm install
npm start
```
`server/.env` is preconfigured for XAMPP defaults (user `root`, empty password). Change `JWT_SECRET` to your own random string. If you set a MySQL password, put it in `DB_PASSWORD`.

### 3. Frontend — http://localhost:5173
```bash
cd client
npm install
npm run dev
```
Open http://localhost:5173, register an account and start adding expenses.

### Demo data (for presentations)
```bash
cd server
npm run seed:demo
```
Creates a demo student, **Priya Nair** — log in with `demo@studentspend.app` / `Demo@2026`.
She has ~160 realistic expenses over the last six months (mess fees, canteen, Swiggy, bus pass, books,
festival shopping...), a budget for every month and four savings goals. Dates are relative to today, so the
demo always looks current. The months are tuned to show every state: on-track months, a close call, a
festival month over budget, and a current month that triggers the "you may exceed your budget" prediction.

Run it again before each demo to reset the account (it deletes and rebuilds only the demo user).

To load the same data into **your own** registered account instead:
```bash
npm run seed:demo -- --email you@example.com             # only if the account has no data yet
npm run seed:demo -- --email you@example.com --replace   # DELETES that account's expenses, budgets and goals first
```

## Features
| Area | What it does |
|---|---|
| Auth | Register / login / logout, bcrypt hashing, email + password validation, protected routes, session persists via httpOnly cookie, every query is scoped to the logged-in user |
| Dashboard | Budget, spent, remaining, savings progress, % used, budget bar, recent transactions, category overview, top insights |
| Expenses | Add / edit / delete (with confirmation), search, category + date filters, sort by date/amount/name/category |
| Budget | Per-month budgets (use the month selector), utilisation bar, status: normal → warning (80%) → exceeded (100%), budget history |
| Analytics | Doughnut (category), bar (6 months), line (daily), breakdown table, highest category, average daily, total; month or custom date range |
| Insights | Rule-based: budget thresholds, projected overspend, category and month-over-month changes, dominant category, savings tips, goal progress |
| Savings goals | Create goals, add/withdraw savings, progress bars |
| Prediction | Average daily spend x days in month = estimated month-end total, compared with your budget; chart of actual vs projected; shows "not enough data" until 3+ expenses over 3+ days |
| What-if calculator | Monthly saving, total over N months, % spending cut, plus 3/6/12-month quick view |
| Reports | Monthly summary, category table, budget use, savings summary, 6-month comparison, CSV download (month or all) |
| About | Project purpose and SDG 4 / SDG 12 alignment |

## Upgrading an existing database
If your `studentspend` database was created by an older version (columns like `password`, `expense_name`, `goal_name`),
just start the server: it migrates the tables in place on startup (renames columns, adds missing ones, keeps all rows).
A backup is a good idea first: `mysqldump -uroot studentspend > backup.sql` (in `C:\xampp\mysql\bin`).

## Project structure
```
server/src
  index.js        Express app + startup
  db.js           MySQL pool, auto-creates DB & tables
  auth.js         JWT cookie + requireAuth middleware
  insights.js     Rule-based insights engine
  routes/         auth, expenses, budgets, goals, analytics
client/src
  pages/          Auth, Dashboard, Expenses, Budget, Analytics, Insights, Goals
  components/     Layout (sidebar/topbar), shared UI
  context/        Auth + selected-month state
```

## REST API (all except `/auth/*` require login)
- `POST /api/auth/register | login | logout`, `GET /api/auth/me`
- `GET/POST /api/expenses`, `PUT/DELETE /api/expenses/:id` — GET supports `q, category, from, to, sort, order`
- `GET /api/budgets?month=YYYY-MM`, `PUT /api/budgets`, `GET /api/budgets/history`, `DELETE /api/budgets/:month`
- `POST /api/budgets` (same as PUT), `PUT /api/budgets/:id`
- `GET/POST /api/goals`, `PUT /api/goals/:id`, `POST /api/goals/:id/contribute`, `DELETE /api/goals/:id`
- `GET /api/analytics?month=` (or `from`/`to`), `/analytics/summary`, `/analytics/categories`, `/analytics/monthly`, `/analytics/prediction?month=`, `/analytics/insights?month=`, `/analytics/dashboard?month=`
- `GET /api/reports?month=`, `GET /api/reports/csv?month=` or `?scope=all`

## Troubleshooting
- **"Could not connect to MySQL"** — MySQL isn't running in the XAMPP Control Panel, or credentials in `server/.env` are wrong. Port 3306 busy? Change `DB_PORT`.
- **"Cannot reach the server"** in the browser — backend isn't running on port 5000.
- Login cookie not saved — use `http://localhost:5173` (not `127.0.0.1`) so the cookie matches the CORS origin.
