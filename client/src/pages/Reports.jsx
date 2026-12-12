import { useState } from 'react';
import { Download, FileText } from 'lucide-react';
import api, { errMsg } from '../api.js';
import { useMonth } from '../context/MonthContext.jsx';
import { useFetch } from '../hooks.js';
import { inr, monthLabel } from '../utils.js';
import { CategoryBadge, ProgressBar, StatusPill, Loading, ErrorBox, PageHead, Empty } from '../components/ui.jsx';

export default function Reports() {
  const { month } = useMonth();
  const { data: r, loading, error, reload } = useFetch('/reports', { month });
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');

  async function download(scope) {
    setBusy(scope); setErr('');
    try {
      const res = await api.get('/reports/csv', {
        params: scope === 'all' ? { scope: 'all' } : { month }, responseType: 'blob',
      });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url; a.download = `studentspend-${scope === 'all' ? 'all' : month}.csv`;
      document.body.appendChild(a); a.click(); a.remove();
      URL.revokeObjectURL(url);
    } catch (e) { setErr(errMsg(e)); }
    setBusy('');
  }

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!r) return <Loading />;
  const { summary: s, budget: b, savings: sv } = r;
  const change = s.changePercent;

  return (
    <>
      <PageHead title="Financial reports" subtitle={`Summary for ${monthLabel(month)}. Download your data as a CSV file for Excel or Google Sheets.`}>
        <button className="btn primary" disabled={!!busy} onClick={() => download('month')}>
          <Download size={16} /> {busy === 'month' ? 'Preparing…' : `CSV – ${monthLabel(month, true)}`}
        </button>
        <button className="btn ghost" disabled={!!busy} onClick={() => download('all')}>
          <Download size={16} /> {busy === 'all' ? 'Preparing…' : 'CSV – all expenses'}
        </button>
      </PageHead>
      {err && <div className="form-error">{err}</div>}

      <div style={{ opacity: loading ? 0.6 : 1, display: 'flex', flexDirection: 'column', gap: 20 }}>
        <section className="card">
          <div className="card-head"><h3>Monthly expense summary</h3></div>
          <div className="mini-stats four">
            <div><small>Total spent</small><strong>{inr(s.spent)}</strong></div>
            <div><small>Transactions</small><strong>{s.transactions}</strong></div>
            <div><small>Biggest expense</small><strong>{inr(s.biggestExpense)}</strong></div>
            <div><small>vs last month</small>
              <strong className={change == null ? '' : change > 0 ? 'neg' : 'pos'}>
                {change == null ? 'No data' : `${change > 0 ? '+' : ''}${change}%`}</strong></div>
          </div>
        </section>

        <div className="grid two">
          <section className="card">
            <div className="card-head"><h3>Budget utilisation</h3><StatusPill status={b.status} /></div>
            {b.amount == null ? <Empty title="No budget set for this month" text="Set one on the Budget page." /> : (
              <>
                <div className="big-progress"><strong>{Math.round(b.percent)}%</strong><span className="muted">{inr(b.spent)} of {inr(b.amount)}</span></div>
                <ProgressBar percent={b.percent} status={b.status} />
                <p className={`note ${b.remaining < 0 ? 'bad' : 'good'}`}>
                  {b.remaining < 0 ? `${inr(-b.remaining)} over budget` : `${inr(b.remaining)} remaining`}</p>
              </>
            )}
          </section>

          <section className="card">
            <div className="card-head"><h3>Savings summary</h3></div>
            {sv.goals === 0 ? <Empty title="No savings goals yet" text="Create one on the Savings Goals page." /> : (
              <>
                <div className="big-progress"><strong>{inr(sv.saved)}</strong><span className="muted">of {inr(sv.target)} across {sv.goals} goal{sv.goals > 1 ? 's' : ''}</span></div>
                <ProgressBar percent={sv.percent} status="saving" />
                <ul className="tx-list" style={{ marginTop: 12 }}>
                  {sv.list.slice(0, 5).map((g, i) => (
                    <li key={i}><div><strong>{g.name}</strong><small>{inr(g.saved)} of {inr(g.target)}</small></div><span className="amount">{Math.round(g.percent)}%</span></li>
                  ))}
                </ul>
              </>
            )}
          </section>
        </div>

        <section className="card">
          <div className="card-head"><h3>Category-wise expenditure</h3></div>
          {r.categories.length === 0 ? <Empty icon={FileText} title="No expenses this month" /> : (
            <div className="table-scroll"><table>
              <thead><tr><th>Category</th><th className="right">Transactions</th><th className="right">Amount</th><th className="right">Share</th></tr></thead>
              <tbody>{r.categories.map((c) => (
                <tr key={c.category}>
                  <td data-label="Category"><CategoryBadge category={c.category} /></td>
                  <td data-label="Transactions" className="right">{c.count}</td>
                  <td data-label="Amount" className="right amount">{inr(c.total)}</td>
                  <td data-label="Share" className="right">{Math.round(c.percent)}%</td>
                </tr>))}
              </tbody></table></div>
          )}
        </section>

        <section className="card">
          <div className="card-head"><h3>Monthly comparison</h3><small className="muted">Last 6 months</small></div>
          <div className="table-scroll"><table>
            <thead><tr><th>Month</th><th className="right">Spent</th><th className="right">Budget</th><th className="right">Used</th><th className="right">Change</th></tr></thead>
            <tbody>{[...r.comparison].reverse().map((m) => {
              const used = m.budget ? (m.spent / m.budget) * 100 : null;
              return (
                <tr key={m.month}>
                  <td data-label="Month">{monthLabel(m.month)}</td>
                  <td data-label="Spent" className="right amount">{inr(m.spent)}</td>
                  <td data-label="Budget" className="right">{m.budget != null ? inr(m.budget) : '—'}</td>
                  <td data-label="Used" className={`right ${used > 100 ? 'neg' : ''}`}>{used != null ? `${Math.round(used)}%` : '—'}</td>
                  <td data-label="Change" className={`right ${m.changePercent > 0 ? 'neg' : m.changePercent < 0 ? 'pos' : ''}`}>
                    {m.changePercent == null ? '—' : `${m.changePercent > 0 ? '+' : ''}${m.changePercent}%`}</td>
                </tr>);
            })}</tbody></table></div>
        </section>
      </div>
    </>
  );
}
