import { useMonth } from '../context/MonthContext.jsx';
import { useFetch } from '../hooks.js';
import { monthLabel } from '../utils.js';
import { InsightCard, Loading, ErrorBox, PageHead, Empty } from '../components/ui.jsx';
import { Lightbulb } from 'lucide-react';

const GROUPS = [
  ['danger', 'Needs attention'],
  ['warning', 'Warnings'],
  ['info', 'Good to know'],
  ['success', 'Good news'],
];

export default function Insights() {
  const { month } = useMonth();
  const { data, loading, error, reload } = useFetch('/analytics/insights', { month });
  if (error) return <ErrorBox message={error} onRetry={reload} />;
  if (!data) return <Loading />;

  return (
    <>
      <PageHead title="Smart insights"
        subtitle={`Generated from your real expense history for ${monthLabel(month)} — updated every time your data changes.`} />
      {data.insights.length === 0 ? (
        <Empty icon={Lightbulb} title="No insights yet" text="Log a few expenses and set a budget to unlock personalised tips." />
      ) : (
        <div style={{ opacity: loading ? 0.6 : 1 }}>
          {GROUPS.map(([type, label]) => {
            const items = data.insights.filter((i) => i.type === type);
            if (!items.length) return null;
            return (
              <section key={type} className="insight-group">
                <h3 className="group-title">{label}</h3>
                <div className="insight-grid">{items.map((i) => <InsightCard key={i.id} insight={i} />)}</div>
              </section>
            );
          })}
        </div>
      )}
    </>
  );
}
