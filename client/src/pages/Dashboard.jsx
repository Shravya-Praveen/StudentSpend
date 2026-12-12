import { Link } from 'react-router-dom';
import { Wallet, TrendingDown, PiggyBank, Percent, Scale, ArrowRight, Receipt } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { useMonth } from '../context/MonthContext.jsx';
import { useFetch } from '../hooks.js';
import { inr, monthLabel, fmtDate, CAT_META } from '../utils.js';
import {
  ProgressBar, StatusPill, InsightCard, CategoryBadge, Loading, ErrorBox, PageHead, Empty,
} from '../components/ui.jsx';

function Stat({ icon: Icon, label, value, sub, tone }) {
  return (
    <div className={`card stat ${tone || ''}`}>
      <span className="stat-icon"><Icon size={20} /></span>
      <div>
        <small>{label}</small>
        <strong>{value}</strong>
        {sub && <em>{sub}</em>}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  const { month } = useMonth();
  const { data: d, loading, error, reload } = useFetch('/analytics/dashboard', { month });
  const first = user.name.split(' ')[0];

  if (loading && !d) return <Loading />;
  if (error) return <ErrorBox message={error} onRetry={reload} />;

  const hasBudget = d.budget != null;
  const maxCat = Math.max(1, ...d.categories.map((c) => c.total));

  return (
    <>
      <PageHead title={`Welcome back, ${first} 👋`} subtitle={`Your financial snapshot for ${monthLabel(month)}`}>
        <Link to="/expenses?new=1" className="btn primary"><Receipt size={16} /> Add expense</Link>
      </PageHead>

      <div className="grid stats">
        <Stat icon={Wallet} label="Monthly budget" value={hasBudget ? inr(d.budget) : 'Not set'}
          sub={hasBudget ? null : 'Set one on the Budget page'} />
        <Stat icon={TrendingDown} label="Total spent" value={inr(d.spent)} tone="spent" />
        <Stat icon={Scale} label="Remaining balance" value={hasBudget ? inr(d.remaining) : '—'}
          tone={hasBudget && d.remaining < 0 ? 'bad' : 'good'} />
        <Stat icon={PiggyBank} label="Savings progress"
          value={d.savings.count ? `${Math.round(d.savings.percent)}%` : '—'}
          sub={d.savings.count ? `${inr(d.savings.saved)} of ${inr(d.savings.target)}` : 'No goals yet'} tone="save" />
        <Stat icon={Percent} label="Spending used" value={hasBudget ? `${Math.round(d.percent)}%` : '—'}
          tone={d.status === 'exceeded' ? 'bad' : d.status === 'warning' ? 'warn' : ''} />
      </div>

      <div className="grid two">
        <section className="card">
          <div className="card-head">
            <h3>Budget progress</h3>
            <StatusPill status={d.status} />
          </div>
          {hasBudget ? (
            <>
              <div className="big-progress">
                <strong>{inr(d.spent)}</strong> <span className="muted">of {inr(d.budget)}</span>
              </div>
              <ProgressBar percent={d.percent} status={d.status} height={16} />
              <div className="progress-scale"><span>0%</span><span>50%</span><span>80%</span><span>100%</span></div>
              {d.status === 'exceeded' && <p className="note bad">You are {inr(d.spent - d.budget)} over budget this month.</p>}
              {d.status === 'warning' && <p className="note warn">Careful — only {inr(d.remaining)} left to spend.</p>}
              {d.status === 'normal' && <p className="note good">You are within budget. {inr(d.remaining)} left.</p>}
            </>
          ) : (
            <Empty icon={Wallet} title="No budget for this month"
              text="Set a monthly budget to get progress tracking and warnings.">
              <Link to="/budget" className="btn primary small">Set budget</Link>
            </Empty>
          )}
        </section>

        <section className="card">
          <div className="card-head"><h3>Spending overview</h3><Link to="/analytics" className="link">Analytics <ArrowRight size={14} /></Link></div>
          {d.categories.length ? (
            <div className="bars">
              {d.categories.map((c) => (
                <div key={c.category} className="bar-row">
                  <CategoryBadge category={c.category} />
                  <div className="bar-track">
                    <div className="bar-fill" style={{ width: `${(c.total / maxCat) * 100}%`, background: CAT_META[c.category]?.color }} />
                  </div>
                  <strong>{inr(c.total)}</strong>
                </div>
              ))}
            </div>
          ) : <Empty icon={TrendingDown} title="No spending this month" text="Add an expense to see your breakdown." />}
        </section>
      </div>

      <div className="grid two">
        <section className="card">
          <div className="card-head"><h3>Recent transactions</h3><Link to="/expenses" className="link">View all <ArrowRight size={14} /></Link></div>
          {d.recent.length ? (
            <ul className="tx-list">
              {d.recent.map((t) => (
                <li key={t.id}>
                  <CategoryBadge category={t.category} iconOnly />
                  <div><strong>{t.name}</strong><small>{t.category} · {fmtDate(t.expense_date)}</small></div>
                  <span className="amount">−{inr(t.amount)}</span>
                </li>
              ))}
            </ul>
          ) : <Empty icon={Receipt} title="No transactions yet" text="Your latest expenses will show up here." />}
        </section>

        <section className="card">
          <div className="card-head"><h3>Smart insights</h3><Link to="/insights" className="link">All insights <ArrowRight size={14} /></Link></div>
          <div className="insight-list">
            {d.insights.length ? d.insights.map((i) => <InsightCard key={i.id} insight={i} />)
              : <Empty title="No insights yet" />}
          </div>
        </section>
      </div>
    </>
  );
}
