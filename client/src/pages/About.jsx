import { GraduationCap, Recycle, Target, Cpu } from 'lucide-react';
import { PageHead } from '../components/ui.jsx';

export default function About() {
  return (
    <>
      <PageHead title="About StudentSpend" subtitle="Spend Smart. Save Better. Stay in Control." />

      <section className="card">
        <div className="card-head"><h3><Target size={16} style={{ verticalAlign: -2 }} /> The problem we solve</h3></div>
        <p>
          Many college students struggle to track daily expenses, stretch a monthly allowance, spot unnecessary spending
          and save money. StudentSpend turns every expense you log into clear budgets, charts, savings goals and
          practical insights, so you can understand your habits and make better financial decisions.
        </p>
      </section>

      <section className="card">
        <div className="card-head"><h3>Sustainable Development Goals</h3></div>
        <div className="grid two">
          <div className="sdg sdg4">
            <span className="sdg-badge">SDG 4</span>
            <h4><GraduationCap size={18} /> Quality Education</h4>
            <p>StudentSpend builds financial literacy. Students learn budgeting, saving and responsible money decisions
              by practising them every day, skills that classrooms rarely teach.</p>
          </div>
          <div className="sdg sdg12">
            <span className="sdg-badge">SDG 12</span>
            <h4><Recycle size={18} /> Responsible Consumption and Production</h4>
            <p>By showing where money goes and which spending is unnecessary, the platform encourages mindful
              consumption and helps students cut wasteful purchases.</p>
          </div>
        </div>
      </section>

      <section className="card">
        <div className="card-head"><h3><Cpu size={16} style={{ verticalAlign: -2 }} /> How the smart features work</h3></div>
        <ul className="plain-list">
          <li><strong>Insights</strong> are rule-based. They are calculated from your own expense history in MySQL (budget
            thresholds, month-to-month changes, category trends). They are not AI.</li>
          <li><strong>Predictions</strong> are simple estimates: average daily spending so far multiplied by the days in the
            month. They are a guide, not a guarantee.</li>
          <li>The insights engine is a separate module, so an optional AI service can be added later without changing the rest of the app.</li>
        </ul>
      </section>

      <section className="card">
        <div className="card-head"><h3>Built with</h3></div>
        <p className="muted">React + Vite · Recharts · Node.js + Express · MySQL · bcrypt password hashing · JWT sessions in httpOnly cookies</p>
      </section>
    </>
  );
}
