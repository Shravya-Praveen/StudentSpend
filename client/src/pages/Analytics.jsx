import { useState } from 'react';
import {
  PieChart, Pie, Cell, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer,
} from 'recharts';
import { Crown, CalendarDays, Wallet, Receipt, FilterX } from 'lucide-react';
import { useMonth } from '../context/MonthContext.jsx';
import { useFetch } from '../hooks.js';
import { inr, inrShort, monthLabel, fmtDate, CAT_META } from '../utils.js';
import { CategoryBadge, Loading, ErrorBox, PageHead, Empty } from '../components/ui.jsx';

const AXIS = { fontSize: 12, fill: '#6b7390' };
const tip = (v) => inr(v);

function Stat({ icon: Icon, label, value, sub }) {
  return (
    <div className="card stat">
      <span className="stat-icon"><Icon size={20} /></span>
      <div><small>{label}</small><strong>{value}</strong>{sub && <em>{sub}</em>}</div>
    </div>
  );
}

export default function Analytics() {
  const { month } = useMonth();
  const [range, setRange] = useState({ from: '', to: '' });
  const custom = range.from && range.to && range.from <= range.to;
  const { data: d, loading, error, reload } = useFetch('/analytics',
    custom ? { from: range.from, to: range.to } : { month });

  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!d) return <Loading />;

  const title = custom ? `${fmtDate(range.from)} – ${fmtDate(range.to)}` : monthLabel(month);
  const hasData = d.total > 0;
  const top = d.highestCategory;

  return (
    <>
      <PageHead title="Spending analytics" subtitle={`Charts update automatically as you add, edit or delete expenses. Showing ${title}.`}>
        <div className="range-filter">
          <label>From <input type="date" value={range.from} max={range.to || undefined} onChange={(e) => setRange({ ...range, from: e.target.value })} /></label>
          <label>To <input type="date" value={range.to} min={range.from || undefined} onChange={(e) => setRange({ ...range, to: e.target.value })} /></label>
          {(range.from || range.to) && (
            <button className="btn ghost small" onClick={() => setRange({ from: '', to: '' })}><FilterX size={15} /> Use month</button>
          )}
        </div>
      </PageHead>

      <div className="grid stats four" style={{ opacity: loading ? 0.6 : 1 }}>
        <Stat icon={Wallet} label={custom ? 'Total expenditure' : 'Total monthly expenditure'} value={inr(d.total)} sub={`${d.transactions} transactions`} />
        <Stat icon={CalendarDays} label="Average daily expenditure" value={inr(d.avgDaily)} />
        <Stat icon={Crown} label="Highest spending category" value={top ? top.category : '—'} sub={top ? `${inr(top.total)} · ${Math.round(top.percent)}%` : null} />
        <Stat icon={Receipt} label="Categories used" value={d.categories.length} />
      </div>

      <div className="grid two">
        <section className="card">
          <div className="card-head"><h3>Category-wise spending</h3></div>
          {hasData ? (
            <div className="chart tall">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={d.categories} dataKey="total" nameKey="category" innerRadius="58%" outerRadius="85%" paddingAngle={2} stroke="none">
                    {d.categories.map((c) => <Cell key={c.category} fill={CAT_META[c.category]?.color} />)}
                  </Pie>
                  <Tooltip formatter={tip} />
                </PieChart>
              </ResponsiveContainer>
              <div className="donut-center"><small>Total</small><strong>{inrShort(d.total)}</strong></div>
            </div>
          ) : <Empty icon={Receipt} title="No data for this period" />}
        </section>

        <section className="card">
          <div className="card-head"><h3>Monthly spending</h3><small className="muted">Last 6 months</small></div>
          <div className="chart tall">
            <ResponsiveContainer>
              <BarChart data={d.monthly.map((m) => ({ ...m, label: monthLabel(m.month, true) }))}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7e9f3" />
                <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} />
                <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={inrShort} width={50} />
                <Tooltip formatter={tip} cursor={{ fill: 'rgba(99,102,241,.08)' }} />
                <Bar dataKey="total" name="Spent" fill="#4c52c7" radius={[8, 8, 0, 0]} maxBarSize={44} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      <section className="card">
        <div className="card-head"><h3>Daily spending trend</h3></div>
        <div className="chart">
          <ResponsiveContainer>
            <LineChart data={d.daily.map((x) => ({ ...x, label: x.date.slice(8) + '/' + x.date.slice(5, 7) }))}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7e9f3" />
              <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} minTickGap={18} />
              <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={inrShort} width={50} />
              <Tooltip formatter={tip} labelFormatter={(l, p) => (p?.[0] ? fmtDate(p[0].payload.date) : l)} />
              <Line type="monotone" dataKey="total" name="Spent" stroke="#4c52c7" strokeWidth={2.5} dot={d.daily.length <= 31 ? { r: 3 } : false} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h3>Category breakdown</h3></div>
        {d.categories.length === 0 ? <Empty title="Nothing to break down yet" text="Add expenses to see where your money goes." /> : (
          <div className="table-scroll">
            <table>
              <thead><tr><th>Category</th><th className="right">Transactions</th><th className="right">Amount</th><th style={{ minWidth: 180 }}>Share</th></tr></thead>
              <tbody>
                {d.categories.map((c) => (
                  <tr key={c.category}>
                    <td data-label="Category"><CategoryBadge category={c.category} /></td>
                    <td data-label="Transactions" className="right">{c.count}</td>
                    <td data-label="Amount" className="right amount">{inr(c.total)}</td>
                    <td data-label="Share">
                      <div className="share"><div className="bar-track"><div className="bar-fill" style={{ width: `${c.percent}%`, background: CAT_META[c.category]?.color }} /></div><span>{Math.round(c.percent)}%</span></div>
                    </td>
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
