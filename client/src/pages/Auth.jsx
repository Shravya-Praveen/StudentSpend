import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, Mail, Lock, User, Eye, EyeOff, TrendingUp, PiggyBank, ShieldCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { errMsg } from '../api.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function Shell({ title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <section className="auth-hero">
        <div className="brand light">
          <span className="brand-mark"><Sparkles size={18} /></span> StudentSpend
        </div>
        <h2>Spend Smart.<br />Save Better.<br />Stay in Control.</h2>
        <p>The finance companion built for college students — track every rupee, stick to your allowance and see where your money really goes.</p>
        <ul>
          <li><TrendingUp size={18} /> Live analytics and spending trends</li>
          <li><ShieldCheck size={18} /> Budget warnings before you overspend</li>
          <li><PiggyBank size={18} /> Savings goals and smart insights</li>
        </ul>
      </section>
      <section className="auth-card-wrap">
        <div className="auth-card">
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
          <p className="auth-foot">{footer}</p>
        </div>
      </section>
    </div>
  );
}

function Field({ icon: Icon, error, right, ...props }) {
  return (
    <label className="field">
      <span>{props.label}</span>
      <div className={`input-icon ${error ? 'invalid' : ''}`}>
        <Icon size={17} />
        <input {...props} label={undefined} />
        {right}
      </div>
      {error && <small className="field-error">{error}</small>}
    </label>
  );
}

export function Login() {
  const { login } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [serverErr, setServerErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const er = {};
    if (!EMAIL_RE.test(f.email.trim())) er.email = 'Enter a valid email address.';
    if (!f.password) er.password = 'Password is required.';
    setErrors(er);
    setServerErr('');
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await login(f.email.trim(), f.password);
      nav('/dashboard');
    } catch (err) {
      setServerErr(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Shell title="Welcome back" subtitle="Log in to see your spending dashboard."
      footer={<>New to StudentSpend? <Link to="/register">Create an account</Link></>}>
      <form onSubmit={submit} noValidate>
        {serverErr && <div className="form-error">{serverErr}</div>}
        <Field icon={Mail} label="Email" type="email" placeholder="you@college.edu" autoComplete="email"
          value={f.email} error={errors.email} onChange={(e) => setF({ ...f, email: e.target.value })} />
        <Field icon={Lock} label="Password" type={show ? 'text' : 'password'} placeholder="Your password"
          autoComplete="current-password" value={f.password} error={errors.password}
          onChange={(e) => setF({ ...f, password: e.target.value })}
          right={<button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label="Toggle password">
            {show ? <EyeOff size={16} /> : <Eye size={16} />}</button>} />
        <button className="btn primary block" disabled={busy}>{busy ? 'Logging in…' : 'Log in'}</button>
      </form>
    </Shell>
  );
}

export function Register() {
  const { register } = useAuth();
  const nav = useNavigate();
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [serverErr, setServerErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  async function submit(e) {
    e.preventDefault();
    const er = {};
    if (f.name.trim().length < 2) er.name = 'Enter your name (at least 2 characters).';
    if (!EMAIL_RE.test(f.email.trim())) er.email = 'Enter a valid email address.';
    if (f.password.length < 8) er.password = 'Use at least 8 characters.';
    else if (!/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) er.password = 'Include at least one letter and one number.';
    if (f.confirm !== f.password) er.confirm = 'Passwords do not match.';
    setErrors(er);
    setServerErr('');
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      await register(f.name.trim(), f.email.trim(), f.password);
      nav('/dashboard');
    } catch (err) {
      setServerErr(errMsg(err));
    } finally {
      setBusy(false);
    }
  }

  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  return (
    <Shell title="Create your account" subtitle="Start tracking your student spending in minutes."
      footer={<>Already have an account? <Link to="/login">Log in</Link></>}>
      <form onSubmit={submit} noValidate>
        {serverErr && <div className="form-error">{serverErr}</div>}
        <Field icon={User} label="Full name" placeholder="Aarav Sharma" autoComplete="name"
          value={f.name} error={errors.name} onChange={set('name')} />
        <Field icon={Mail} label="Email" type="email" placeholder="you@college.edu" autoComplete="email"
          value={f.email} error={errors.email} onChange={set('email')} />
        <Field icon={Lock} label="Password" type={show ? 'text' : 'password'} placeholder="Min 8 characters, letters + numbers"
          autoComplete="new-password" value={f.password} error={errors.password} onChange={set('password')}
          right={<button type="button" className="icon-btn" onClick={() => setShow(!show)} aria-label="Toggle password">
            {show ? <EyeOff size={16} /> : <Eye size={16} />}</button>} />
        <Field icon={Lock} label="Confirm password" type={show ? 'text' : 'password'} placeholder="Repeat password"
          autoComplete="new-password" value={f.confirm} error={errors.confirm} onChange={set('confirm')} />
        <button className="btn primary block" disabled={busy}>{busy ? 'Creating account…' : 'Create account'}</button>
      </form>
    </Shell>
  );
}
