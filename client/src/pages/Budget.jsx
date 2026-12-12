import { useEffect, useState } from 'react';
import { Save, Trash2, CheckCircle2, AlertTriangle, AlertOctagon, Wallet } from 'lucide-react';
import api, { errMsg } from '../api.js';
import { useMonth } from '../context/MonthContext.jsx';
import { useFetch } from '../hooks.js';
import { inr, monthLabel } from '../utils.js';
import { ProgressBar, StatusPill, Loading, ErrorBox, PageHead, Empty } from '../components/ui.jsx';

export default function Budget() {
  const { month, setMonth } = useMonth();
  const cur = useFetch('/budgets', { month });
  const hist = useFetch('/budgets/history');
  const [amount, setAmount] = useState('');
  const [msg, setMsg] = useState(null); // {type, text}
  const [busy, setBusy] = useState(false);

  useEffect(() => { setAmount(cur.data?.budget != null ? String(cur.data.budget) : ''); setMsg(null); }, [cur.data]);

  async function save(e) {
    e.preventDefault();
    if (!(Number(amount) > 0)) return setMsg({ type: 'error', text: 'Enter a budget greater than 0.' });
    setBusy(true);
    try {
      await api.put('/budgets', { month, amount: Number(amount) });
      setMsg({ type: 'ok', text: `Budget for ${monthLabel(month)} saved.` });
      cur.reload(); hist.reload();
    } catch (ex) { setMsg({ type: 'error', text: errMsg(ex) }); }
    setBusy(false);
  }

  async function remove(m) {
    if (!window.confirm(`Remove the budget for ${monthLabel(m)}?`)) return;
    try { await api.delete(`/budgets/${m}`); cur.reload(); hist.reload(); }
    catch (ex) { setMsg({ type: 'error', text: errMsg(ex) }); }
  }

  const d = cur.data;
  const Warn = d?.status === 'exceeded' ? AlertOctagon : d?.status === 'warning' ? AlertTriangle : CheckCircle2;

  return (
    <>
      <PageHead title="Monthly budget" subtitle={`Plan and track your allowance for ${monthLabel(month)}. Use the month selector above to manage other months.`} />
      {cur.error ? <ErrorBox message={cur.error} onRetry={cur.reload} /> : !d ? <Loading /> : (
        <div className="grid two">
          <section className="card">
            <div className="card-head"><h3>{d.budget == null ? 'Set budget' : 'Edit budget'}</h3><StatusPill status={d.status} /></div>
            <form onSubmit={save} className="budget-form">
              <label className="field"><span>Budget for {monthLabel(month)} (₹)</span>
                <input type="number" min="0" step="1" inputMode="decimal" value={amount}
                  onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 8000" />
              </label>
              <button className="btn primary" disabled={busy}><Save size={16} /> {busy ? 'Saving…' : 'Save budget'}</button>
            </form>
            {msg && <p className={`note ${msg.type === 'ok' ? 'good' : 'bad'}`}>{msg.text}</p>}
          </section>

          <section className="card">
            <div className="card-head"><h3>Budget utilisation</h3></div>
            {d.budget == null ? (
              <Empty icon={Wallet} title="No budget set" text={`You have spent ${inr(d.spent)} this month with no budget to compare against.`} />
            ) : (
              <>
                <div className="big-progress"><strong>{Math.round(d.percent)}%</strong> <span className="muted">of budget used</span></div>
                <ProgressBar percent={d.percent} status={d.status} height={18} />
                <div className="progress-scale"><span>0%</span><span>50%</span><span>80%</span><span>100%</span></div>
                <div className="mini-stats">
                  <div><small>Budget</small><strong>{inr(d.budget)}</strong></div>
                  <div><small>Spent</small><strong>{inr(d.spent)}</strong></div>
                  <div><small>{d.remaining < 0 ? 'Over by' : 'Remaining'}</small><strong className={d.remaining < 0 ? 'neg' : 'pos'}>{inr(Math.abs(d.remaining))}</strong></div>
                </div>
                <div className={`banner ${d.status}`}>
                  <Warn size={18} />
                  <span>
                    {d.status === 'exceeded' && 'Budget exceeded! You have spent more than planned this month.'}
                    {d.status === 'warning' && `Warning: you have used ${Math.round(d.percent)}% of your budget.`}
                    {d.status === 'normal' && (d.percent >= 50 ? 'Halfway there — spending is still under control.' : 'You are well within your budget.')}
                  </span>
                </div>
              </>
            )}
          </section>
        </div>
      )}

      <section className="card">
        <div className="card-head"><h3>All budgets</h3></div>
        {hist.error ? <ErrorBox message={hist.error} onRetry={hist.reload} /> : !hist.data ? <Loading /> :
          hist.data.budgets.length === 0 ? <Empty title="No budgets saved yet" text="Budgets you set for any month will be listed here." /> : (
            <div className="table-scroll">
              <table>
                <thead><tr><th>Month</th><th className="right">Budget</th><th className="right">Spent</th><th>Usage</th><th>Status</th><th className="right">Actions</th></tr></thead>
                <tbody>
                  {hist.data.budgets.map((b) => (
                    <tr key={b.month}>
                      <td data-label="Month"><button className="link-btn" onClick={() => setMonth(b.month)}>{monthLabel(b.month)}</button></td>
                      <td data-label="Budget" className="right">{inr(b.amount)}</td>
                      <td data-label="Spent" className="right">{inr(b.spent)}</td>
                      <td data-label="Usage" style={{ minWidth: 140 }}><ProgressBar percent={b.percent} status={b.status} height={8} /></td>
                      <td data-label="Status"><StatusPill status={b.status} /></td>
                      <td className="right"><button className="icon-btn danger" onClick={() => remove(b.month)} aria-label="Remove budget"><Trash2 size={16} /></button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
      </section>
    </>
  );
}
