import { useState } from 'react';
import { PiggyBank, TrendingDown, Percent, Zap } from 'lucide-react';
import { useMonth } from '../context/MonthContext.jsx';
import { useFetch } from '../hooks.js';
import { inr, monthLabel } from '../utils.js';
import { PageHead } from '../components/ui.jsx';

export default function WhatIf() {
  const { month } = useMonth();
  const { data: a } = useFetch('/analytics/summary', { month });
  const [spend, setSpend] = useState('');
  const [cut, setCut] = useState('500');
  const [months, setMonths] = useState('6');

  const s = Number(spend);
  const c = Number(cut);
  const m = Math.floor(Number(months));
  const valid = s > 0 && c > 0 && c <= s && m >= 1 && m <= 120;

  let msg = '';
  if (spend !== '' && !(s > 0)) msg = 'Enter your current monthly spending (more than 0).';
  else if (cut !== '' && !(c > 0)) msg = 'Enter an amount to reduce (more than 0).';
  else if (s > 0 && c > s) msg = 'You cannot reduce by more than you spend.';
  else if (months !== '' && !(m >= 1 && m <= 120)) msg = 'Enter a number of months between 1 and 120.';

  const pct = valid ? (c / s) * 100 : 0;
  const total = valid ? c * m : 0;

  return (
    <>
      <PageHead title="What-if savings calculator"
        subtitle="See how much you could save by trimming unnecessary spending. Results update as you type." />

      <div className="grid two">
        <section className="card">
          <div className="card-head"><h3>Your numbers</h3></div>
          <label className="field"><span>Current monthly spending (₹)</span>
            <input type="number" min="0" value={spend} onChange={(e) => setSpend(e.target.value)} placeholder="e.g. 8000" /></label>
          {a && a.total > 0 && (
            <button type="button" className="link-btn" style={{ marginTop: -6, marginBottom: 14 }}
              onClick={() => setSpend(String(a.total))}>
              Use my spending for {monthLabel(month)} ({inr(a.total)})
            </button>
          )}
          <label className="field"><span>Amount to reduce each month (₹)</span>
            <input type="number" min="0" value={cut} onChange={(e) => setCut(e.target.value)} placeholder="e.g. 500" /></label>
          <label className="field"><span>Number of months</span>
            <input type="number" min="1" max="120" value={months} onChange={(e) => setMonths(e.target.value)} placeholder="e.g. 6" /></label>
          {msg && <div className="form-error">{msg}</div>}
        </section>

        <section className="card">
          <div className="card-head"><h3>Your result</h3></div>
          {valid ? (
            <div className="whatif-results">
              <div className="mini-stats" style={{ marginTop: 0 }}>
                <div><small><PiggyBank size={13} /> Monthly savings</small><strong className="pos">{inr(c)}</strong></div>
                <div><small><TrendingDown size={13} /> Total in {m} mo</small><strong className="pos">{inr(total)}</strong></div>
                <div><small><Percent size={13} /> Spending cut</small><strong>{pct.toFixed(1)}%</strong></div>
              </div>
              <p className="note good">New monthly spending would be {inr(s - c)} instead of {inr(s)}.</p>
            </div>
          ) : (
            <p className="muted">Fill in all three fields to see your savings.</p>
          )}
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h3><Zap size={16} style={{ verticalAlign: -2 }} /> Quick view: 3, 6 and 12 months</h3></div>
        {c > 0 ? (
          <div className="grid three">
            {[3, 6, 12].map((n) => (
              <div key={n} className="whatif-tile">
                <small>{n} months</small>
                <strong>{inr(c * n)}</strong>
                <em>saved at {inr(c)} / month</em>
              </div>
            ))}
          </div>
        ) : <p className="muted">Enter an amount to reduce to see the 3, 6 and 12 month totals.</p>}
      </section>
    </>
  );
}
