import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, ReferenceLine, Legend,
} from 'recharts';
import { TrendingUp, CalendarDays, Wallet, Gauge, Info, Hourglass } from 'lucide-react';
import { useMonth } from '../context/MonthContext.jsx';
import { useFetch } from '../hooks.js';
import { inr, inrShort, monthLabel, fmtDate } from '../utils.js';
import { ProgressBar, Loading, ErrorBox, PageHead, Empty } from '../components/ui.jsx';

const AXIS = { fontSize: 12, fill: '#6b7390' };
const BANNER = { 'on-track': 'normal', 'at-risk': 'warning', over: 'exceeded' };
const BAR = { 'on-track': 'normal', 'at-risk': 'warning', over: 'exceeded' };

function Stat({ icon: Icon, label, value, sub, tone = '' }) {
  return (
    <div className={`card stat ${tone}`}>
      <span className="stat-icon"><Icon size={20} /></span>
      <div><small>{label}</small><strong>{value}</strong>{sub && <em>{sub}</em>}</div>
    </div>
  );
}

export default function Prediction() {
  const { month } = useMonth();
  const { data: p, loading, error, reload } = useFetch('/analytics/prediction', { month });
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!p) return <Loading />;

  const tone = { 'on-track': 'good', 'at-risk': 'warn', over: 'bad' }[p.status] || '';
  const ratio = p.budget && p.projected != null ? (p.projected / p.budget) * 100 : 0;

  return (
    <>
      <PageHead title="Spending prediction"
        subtitle={`Estimated month-end spending for ${monthLabel(month)}: monthly payments counted once, plus your day-to-day spending rate.`} />

      <div className="banner info-note"><Info size={18} /> <span>{p.disclaimer}</span></div>

      {!p.enough ? (
        <section className="card">
          <Empty icon={Hourglass} title="Not enough data to predict yet" text={p.message}>
            <small className="muted">So far: {p.transactions} expense{p.transactions === 1 ? '' : 's'} over {p.daysElapsed} day{p.daysElapsed === 1 ? '' : 's'}.</small>
          </Empty>
        </section>
      ) : (
        <div style={{ opacity: loading ? 0.6 : 1, display: 'flex', flexDirection: 'column', gap: 20 }}>
          <div className="grid stats four">
            <Stat icon={CalendarDays} label="Day-to-day spending" value={`${inr(p.variableDaily)}/day`} sub="excluding monthly payments" />
            <Stat icon={Wallet} label="Spent so far" value={inr(p.spent)} sub={`${p.transactions} expenses`} />
            <Stat icon={TrendingUp} label="Predicted month total" value={inr(p.projected)} tone={tone} />
            <Stat icon={Gauge} label="Monthly budget" value={p.budget != null ? inr(p.budget) : 'Not set'}
              sub={p.difference != null ? (p.difference > 0 ? `${inr(p.difference)} over` : `${inr(-p.difference)} under`) : null} />
          </div>

          <section className="card">
            <div className="card-head"><h3>Will you stay within budget?</h3></div>
            {p.budget != null && (
              <>
                <div className="big-progress"><strong>{Math.round(ratio)}%</strong>
                  <span className="muted">of your budget is predicted to be used by month end</span></div>
                <ProgressBar percent={ratio} status={BAR[p.status] || 'normal'} height={14} />
                <div className="progress-scale"><span>₹0</span><span>Budget {inr(p.budget)}</span></div>
              </>
            )}
            <div className={`banner ${BANNER[p.status] || 'normal'}`}>{p.message}
              {p.safeDaily != null && p.status !== 'on-track' && <> Try to keep daily spending under <strong>{inr(p.safeDaily)}</strong> for the remaining {p.daysLeft} days{p.fixedDue > 0 ? ', after your monthly payments still due' : ''}.</>}
            </div>
          </section>

          {p.daysLeft > 0 && (
            <section className="card">
              <div className="card-head"><h3>How this is calculated</h3></div>
              <div className="calc">
                <div className="calc-row">
                  <span>Monthly payments already paid
                    <small>{p.fixedCount} expense{p.fixedCount === 1 ? '' : 's'} marked “Monthly payment” – counted once</small></span>
                  <strong>{inr(p.fixedPaid)}</strong>
                </div>
                <div className="calc-row">
                  <span>Monthly payments still due
                    <small>{p.dueItems.length
                      ? `Paid last month, not yet this month: ${p.dueItems.map((d) => d.name).join(', ')}`
                      : 'None – every monthly payment from last month is already paid'}</small></span>
                  <strong>+ {inr(p.fixedDue)}</strong>
                </div>
                <div className="calc-row">
                  <span>Day-to-day spending for the whole month
                    <small>{inr(p.variableSpent)} over {p.daysElapsed} days = {inr(p.variableDaily)}/day × {p.daysInMonth} days</small></span>
                  <strong>+ {inr(p.variableDaily * p.daysInMonth)}</strong>
                </div>
                <div className="calc-row total">
                  <span><strong>Predicted month total</strong></span>
                  <strong>{inr(p.projected)}</strong>
                </div>
              </div>
            </section>
          )}

          <section className="card">
            <div className="card-head"><h3>Cumulative spending</h3><small className="muted">Actual vs projected</small></div>
            <div className="chart tall">
              <ResponsiveContainer>
                <LineChart data={p.series.map((x) => ({ ...x, label: x.date.slice(8) }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e7e9f3" />
                  <XAxis dataKey="label" tick={AXIS} axisLine={false} tickLine={false} minTickGap={14} />
                  <YAxis tick={AXIS} axisLine={false} tickLine={false} tickFormatter={inrShort} width={50} />
                  <Tooltip formatter={(v) => inr(v)} labelFormatter={(l, pl) => (pl?.[0] ? fmtDate(pl[0].payload.date) : l)} />
                  <Legend />
                  {p.budget != null && <ReferenceLine y={p.budget} stroke="#e5484d" strokeDasharray="6 4"
                    label={{ value: 'Budget', fill: '#e5484d', fontSize: 12, position: 'insideTopLeft' }} />}
                  <Line type="monotone" dataKey="actual" name="Actual" stroke="#4c52c7" strokeWidth={2.5} dot={false} connectNulls={false} />
                  <Line type="monotone" dataKey="projected" name="Projected" stroke="#8f8bf5" strokeWidth={2.5} strokeDasharray="6 5" dot={false} connectNulls={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
            {p.prevAvgMonthly != null && (
              <p className="muted" style={{ marginTop: 12 }}>
                For reference, your average monthly spending over the previous 3 months was {inr(p.prevAvgMonthly)}.
              </p>
            )}
          </section>
        </div>
      )}
    </>
  );
}
