import { useState } from 'react';
import { Plus, Trash2, Pencil, Target, PiggyBank, CheckCircle2 } from 'lucide-react';
import api, { errMsg } from '../api.js';
import { useFetch } from '../hooks.js';
import { inr, fmtDate } from '../utils.js';
import { Modal, ConfirmDialog, ProgressBar, Loading, ErrorBox, PageHead, Empty } from '../components/ui.jsx';

function GoalForm({ goal, onClose, onSaved }) {
  const [f, setF] = useState(goal
    ? { name: goal.name, target_amount: goal.target_amount, saved_amount: goal.saved_amount, deadline: goal.deadline || '' }
    : { name: '', target_amount: '', saved_amount: '', deadline: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    if (!f.name.trim()) return setErr('Give your goal a name.');
    if (!(Number(f.target_amount) > 0)) return setErr('Target must be greater than 0.');
    setBusy(true);
    try {
      const body = {
        name: f.name.trim(), target_amount: Number(f.target_amount),
        saved_amount: Number(f.saved_amount) || 0, deadline: f.deadline || undefined,
      };
      if (goal) await api.put(`/goals/${goal.id}`, body);
      else await api.post('/goals', body);
      onSaved();
    } catch (ex) { setErr(errMsg(ex)); setBusy(false); }
  }

  return (
    <Modal title={goal ? 'Edit savings goal' : 'New savings goal'} onClose={onClose}>
      <form onSubmit={submit} className="form" noValidate>
        {err && <div className="form-error">{err}</div>}
        <label className="field"><span>Goal name</span>
          <input value={f.name} onChange={set('name')} placeholder="e.g. New laptop" maxLength={120} autoFocus /></label>
        <div className="row2">
          <label className="field"><span>Target (₹)</span>
            <input type="number" min="0" value={f.target_amount} onChange={set('target_amount')} placeholder="50000" /></label>
          <label className="field"><span>Already saved (₹)</span>
            <input type="number" min="0" value={f.saved_amount} onChange={set('saved_amount')} placeholder="0" /></label>
        </div>
        <label className="field"><span>Target date <em className="muted">(optional)</em></span>
          <input type="date" value={f.deadline} onChange={set('deadline')} /></label>
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : goal ? 'Save changes' : 'Create goal'}</button>
        </div>
      </form>
    </Modal>
  );
}

function GoalCard({ g, onChange, onDelete, onEdit }) {
  const [amt, setAmt] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const pct = (g.saved_amount / g.target_amount) * 100;
  const done = pct >= 100;

  async function contribute(sign) {
    const n = Number(amt);
    if (!(n > 0)) return setErr('Enter an amount.');
    setBusy(true); setErr('');
    try { await api.post(`/goals/${g.id}/contribute`, { amount: sign * n }); setAmt(''); onChange(); }
    catch (e) { setErr(errMsg(e)); }
    setBusy(false);
  }

  return (
    <div className={`card goal ${done ? 'done' : ''}`}>
      <div className="card-head">
        <h3>{done && <CheckCircle2 size={18} />} {g.name}</h3>
        <span>
          <button className="icon-btn" onClick={onEdit} aria-label={`Edit ${g.name}`}><Pencil size={16} /></button>
          <button className="icon-btn danger" onClick={onDelete} aria-label={`Delete ${g.name}`}><Trash2 size={16} /></button>
        </span>
      </div>
      <div className="big-progress"><strong>{inr(g.saved_amount)}</strong> <span className="muted">of {inr(g.target_amount)}</span></div>
      <ProgressBar percent={pct} status="saving" height={12} />
      <div className="goal-meta">
        <span>{Math.round(pct)}% saved</span>
        <span>{done ? 'Goal reached 🎉' : `${inr(g.target_amount - g.saved_amount)} to go`}</span>
        {g.deadline && <span>By {fmtDate(g.deadline)}</span>}
      </div>
      <div className="contribute">
        <input type="number" min="0" placeholder="Amount ₹" value={amt} onChange={(e) => setAmt(e.target.value)} aria-label="Amount" />
        <button className="btn primary small" disabled={busy} onClick={() => contribute(1)}>Add</button>
        <button className="btn ghost small" disabled={busy} onClick={() => contribute(-1)}>Withdraw</button>
      </div>
      {err && <small className="field-error">{err}</small>}
    </div>
  );
}

export default function Goals() {
  const { data, loading, error, reload } = useFetch('/goals');
  const [adding, setAdding] = useState(false);
  const [deleting, setDeleting] = useState(null);
  const [editing, setEditing] = useState(null);

  async function del() {
    try { await api.delete(`/goals/${deleting.id}`); } catch { /* ignore */ }
    setDeleting(null); reload();
  }

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;
  const total = data.goals.reduce((s, g) => s + g.saved_amount, 0);

  return (
    <>
      <PageHead title="Savings goals" subtitle="Set targets, add what you save and watch the progress grow.">
        <button className="btn primary" onClick={() => setAdding(true)}><Plus size={16} /> New goal</button>
      </PageHead>
      {data.goals.length > 0 && (
        <div className="card stat save" style={{ maxWidth: 360 }}>
          <span className="stat-icon"><PiggyBank size={20} /></span>
          <div><small>Total saved across goals</small><strong>{inr(total)}</strong></div>
        </div>
      )}
      {data.goals.length === 0 ? (
        <section className="card"><Empty icon={Target} title="No savings goals yet" text="Saving for a laptop, a trip or an emergency fund? Create your first goal.">
          <button className="btn primary small" onClick={() => setAdding(true)}>Create goal</button></Empty></section>
      ) : (
        <div className="grid goals" style={{ opacity: loading ? 0.6 : 1 }}>
          {data.goals.map((g) => <GoalCard key={g.id} g={g} onChange={reload} onDelete={() => setDeleting(g)} onEdit={() => setEditing(g)} />)}
        </div>
      )}
      {adding && <GoalForm onClose={() => setAdding(false)} onSaved={() => { setAdding(false); reload(); }} />}
      {editing && <GoalForm goal={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); reload(); }} />}
      {deleting && <ConfirmDialog title="Delete goal?" message={`"${deleting.name}" and its progress will be removed.`}
        onConfirm={del} onCancel={() => setDeleting(null)} />}
    </>
  );
}
