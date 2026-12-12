import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Plus, Search, Pencil, Trash2, Receipt, FilterX } from 'lucide-react';
import api, { errMsg } from '../api.js';
import { useFetch } from '../hooks.js';
import { CATEGORIES, inr, fmtDate, todayStr } from '../utils.js';
import {
  Modal, ConfirmDialog, CategoryBadge, Loading, ErrorBox, PageHead, Empty,
} from '../components/ui.jsx';

const BLANK = { name: '', amount: '', category: 'Food', expense_date: todayStr(), description: '', recurring: false };

function ExpenseForm({ initial, onSaved, onClose }) {
  const editing = Boolean(initial?.id);
  const [f, setF] = useState(initial ? { ...BLANK, ...initial, description: initial.description || '', recurring: Boolean(Number(initial.recurring)) } : { ...BLANK, expense_date: todayStr() });
  const [err, setErr] = useState({});
  const [serverErr, setServerErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    const er = {};
    if (!f.name.trim()) er.name = 'Give the expense a name.';
    if (!(Number(f.amount) > 0)) er.amount = 'Enter an amount greater than 0.';
    if (!f.expense_date) er.expense_date = 'Pick a date.';
    setErr(er);
    if (Object.keys(er).length) return;
    setBusy(true);
    setServerErr('');
    const body = {
      name: f.name.trim(), amount: Number(f.amount), category: f.category,
      expense_date: f.expense_date, description: f.description.trim(), recurring: f.recurring,
    };
    try {
      if (editing) await api.put(`/expenses/${initial.id}`, body);
      else await api.post('/expenses', body);
      onSaved();
    } catch (ex) {
      setServerErr(errMsg(ex));
      setBusy(false);
    }
  }

  return (
    <Modal title={editing ? 'Edit expense' : 'Add expense'} onClose={onClose}>
      <form onSubmit={submit} noValidate className="form">
        {serverErr && <div className="form-error">{serverErr}</div>}
        <label className="field"><span>Expense name</span>
          <input className={err.name ? 'invalid' : ''} value={f.name} onChange={set('name')} placeholder="e.g. Canteen lunch" maxLength={120} autoFocus />
          {err.name && <small className="field-error">{err.name}</small>}
        </label>
        <div className="row2">
          <label className="field"><span>Amount (₹)</span>
            <input className={err.amount ? 'invalid' : ''} type="number" min="0" step="0.01" inputMode="decimal"
              value={f.amount} onChange={set('amount')} placeholder="0.00" />
            {err.amount && <small className="field-error">{err.amount}</small>}
          </label>
          <label className="field"><span>Date</span>
            <input className={err.expense_date ? 'invalid' : ''} type="date" value={f.expense_date} onChange={set('expense_date')} />
            {err.expense_date && <small className="field-error">{err.expense_date}</small>}
          </label>
        </div>
        <label className="field"><span>Category</span>
          <select value={f.category} onChange={set('category')}>
            {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="check-field">
          <input type="checkbox" checked={f.recurring} onChange={(e) => setF({ ...f, recurring: e.target.checked })} />
          <span><strong>Monthly payment</strong>
            <small className="muted">Paid once a month, e.g. mess fees, rent, bus pass. Predictions count it once instead of projecting it daily.</small></span>
        </label>
        <label className="field"><span>Description <em className="muted">(optional)</em></span>
          <textarea rows={2} value={f.description} onChange={set('description')} maxLength={500} placeholder="Any notes…" />
        </label>
        <div className="modal-actions">
          <button type="button" className="btn ghost" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : editing ? 'Save changes' : 'Add expense'}</button>
        </div>
      </form>
    </Modal>
  );
}

export default function Expenses() {
  const [params, setParams] = useSearchParams();
  const [filters, setFilters] = useState({ q: '', category: '', from: '', to: '', sort: 'date', order: 'desc' });
  const [debouncedQ, setDebouncedQ] = useState('');
  const [editing, setEditing] = useState(null); // null | {} (new) | expense
  const [deleting, setDeleting] = useState(null);
  const [delBusy, setDelBusy] = useState(false);
  const [toast, setToast] = useState('');

  // Open the add form when arriving from the dashboard button
  useEffect(() => {
    if (params.get('new')) { setEditing({}); setParams({}, { replace: true }); }
  }, [params, setParams]);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedQ(filters.q.trim()), 300);
    return () => clearTimeout(t);
  }, [filters.q]);

  const query = { q: debouncedQ || undefined, category: filters.category || undefined,
    from: filters.from || undefined, to: filters.to || undefined, sort: filters.sort, order: filters.order };
  const { data, loading, error, reload } = useFetch('/expenses', query);

  const setF = (k) => (e) => setFilters({ ...filters, [k]: e.target.value });
  const hasFilters = filters.q || filters.category || filters.from || filters.to;
  const flash = (m) => { setToast(m); setTimeout(() => setToast(''), 2500); };

  async function confirmDelete() {
    setDelBusy(true);
    try {
      await api.delete(`/expenses/${deleting.id}`);
      setDeleting(null);
      flash('Expense deleted');
      reload();
    } catch (e) {
      flash(errMsg(e));
      setDeleting(null);
    } finally { setDelBusy(false); }
  }

  function toggleSort(col) {
    setFilters((p) => p.sort === col
      ? { ...p, order: p.order === 'asc' ? 'desc' : 'asc' }
      : { ...p, sort: col, order: 'desc' });
  }
  const arrow = (col) => (filters.sort === col ? (filters.order === 'asc' ? ' ↑' : ' ↓') : '');

  return (
    <>
      <PageHead title="Expenses" subtitle="Add, search and manage everything you spend.">
        <button className="btn primary" onClick={() => setEditing({})}><Plus size={16} /> Add expense</button>
      </PageHead>

      <div className="card filters">
        <div className="search">
          <Search size={16} />
          <input placeholder="Search by name or description…" value={filters.q} onChange={setF('q')} />
        </div>
        <select value={filters.category} onChange={setF('category')} aria-label="Category">
          <option value="">All categories</option>
          {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
        </select>
        <label className="date-filter">From <input type="date" value={filters.from} max={filters.to || undefined} onChange={setF('from')} /></label>
        <label className="date-filter">To <input type="date" value={filters.to} min={filters.from || undefined} onChange={setF('to')} /></label>
        <select value={`${filters.sort}-${filters.order}`} aria-label="Sort"
          onChange={(e) => { const [sort, order] = e.target.value.split('-'); setFilters({ ...filters, sort, order }); }}>
          <option value="date-desc">Newest first</option>
          <option value="date-asc">Oldest first</option>
          <option value="amount-desc">Amount: high to low</option>
          <option value="amount-asc">Amount: low to high</option>
        </select>
        {hasFilters && (
          <button className="btn ghost small" onClick={() => setFilters({ ...filters, q: '', category: '', from: '', to: '' })}>
            <FilterX size={15} /> Clear
          </button>
        )}
      </div>

      {error ? <ErrorBox message={error} onRetry={reload} /> : loading && !data ? <Loading /> : (
        <section className="card table-card">
          <div className="table-summary">
            <span>{data.count} {data.count === 1 ? 'expense' : 'expenses'}</span>
            <strong>Total: {inr(data.total)}</strong>
          </div>
          {data.expenses.length === 0 ? (
            <Empty icon={Receipt} title={hasFilters ? 'No expenses match your filters' : 'No expenses yet'}
              text={hasFilters ? 'Try clearing a filter.' : 'Add your first expense to start tracking.'} />
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th className="sortable" onClick={() => toggleSort('name')}>Expense{arrow('name')}</th>
                    <th className="sortable" onClick={() => toggleSort('category')}>Category{arrow('category')}</th>
                    <th className="sortable" onClick={() => toggleSort('date')}>Date{arrow('date')}</th>
                    <th className="sortable right" onClick={() => toggleSort('amount')}>Amount{arrow('amount')}</th>
                    <th className="right">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {data.expenses.map((x) => (
                    <tr key={x.id}>
                      <td data-label="Expense">
                        <strong>{x.name}</strong>
                        {Number(x.recurring) === 1 && <span className="pill monthly" title="Monthly payment">Monthly</span>}
                        {x.description && <small className="desc">{x.description}</small>}
                      </td>
                      <td data-label="Category"><CategoryBadge category={x.category} /></td>
                      <td data-label="Date">{fmtDate(x.expense_date)}</td>
                      <td data-label="Amount" className="right amount">{inr(x.amount)}</td>
                      <td className="right actions">
                        <button className="icon-btn" onClick={() => setEditing(x)} aria-label={`Edit ${x.name}`}><Pencil size={16} /></button>
                        <button className="icon-btn danger" onClick={() => setDeleting(x)} aria-label={`Delete ${x.name}`}><Trash2 size={16} /></button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {editing && (
        <ExpenseForm initial={editing.id ? editing : null} onClose={() => setEditing(null)}
          onSaved={() => { const wasEdit = Boolean(editing.id); setEditing(null); flash(wasEdit ? 'Expense updated' : 'Expense added'); reload(); }} />
      )}
      {deleting && (
        <ConfirmDialog title="Delete expense?" busy={delBusy}
          message={`"${deleting.name}" (${inr(deleting.amount)}) will be permanently removed. This cannot be undone.`}
          onConfirm={confirmDelete} onCancel={() => setDeleting(null)} />
      )}
      {toast && <div className="toast">{toast}</div>}
    </>
  );
}
