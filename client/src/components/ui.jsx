import { useEffect } from 'react';
import {
  X, AlertOctagon, AlertTriangle, Info, CheckCircle2,
} from 'lucide-react';
import { CAT_META, STATUS_TEXT } from '../utils.js';

export function Modal({ title, onClose, children, width = 480 }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-wrap" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: width }} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-head">
          <h3>{title}</h3>
          <button className="icon-btn" onClick={onClose} aria-label="Close"><X size={18} /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmDialog({ title, message, confirmText = 'Delete', onConfirm, onCancel, busy }) {
  return (
    <Modal title={title} onClose={onCancel} width={420}>
      <p className="muted">{message}</p>
      <div className="modal-actions">
        <button className="btn ghost" onClick={onCancel}>Cancel</button>
        <button className="btn danger" onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmText}
        </button>
      </div>
    </Modal>
  );
}

export function CategoryBadge({ category, iconOnly = false }) {
  const meta = CAT_META[category] || CAT_META.Other;
  const Icon = meta.icon;
  return (
    <span className="cat-badge" style={{ '--c': meta.color }}>
      <span className="cat-icon"><Icon size={15} /></span>
      {!iconOnly && category}
    </span>
  );
}

export function ProgressBar({ percent, status = 'normal', height = 12 }) {
  return (
    <div className={`progress ${status}`} style={{ height }}
      role="progressbar" aria-valuenow={Math.round(percent)} aria-valuemin={0} aria-valuemax={100}>
      <div className="progress-fill" style={{ width: `${Math.min(100, Math.max(0, percent))}%` }} />
    </div>
  );
}

export function StatusPill({ status }) {
  return <span className={`pill ${status}`}>{STATUS_TEXT[status]}</span>;
}

const INSIGHT_ICON = {
  danger: AlertOctagon, warning: AlertTriangle, info: Info, success: CheckCircle2,
};
export function InsightCard({ insight }) {
  const Icon = INSIGHT_ICON[insight.type] || Info;
  return (
    <div className={`insight ${insight.type}`}>
      <span className="insight-icon"><Icon size={18} /></span>
      <div>
        <strong>{insight.title}</strong>
        <p>{insight.message}</p>
      </div>
    </div>
  );
}

export function Loading() {
  return <div className="loading"><div className="spinner" /> Loading…</div>;
}

export function ErrorBox({ message, onRetry }) {
  return (
    <div className="error-box">
      <AlertTriangle size={18} /> <span>{message}</span>
      {onRetry && <button className="btn small ghost" onClick={onRetry}>Retry</button>}
    </div>
  );
}

export function PageHead({ title, subtitle, children }) {
  return (
    <div className="page-head">
      <div>
        <h1>{title}</h1>
        {subtitle && <p className="muted">{subtitle}</p>}
      </div>
      <div className="page-actions">{children}</div>
    </div>
  );
}

export function Empty({ icon: Icon, title, text, children }) {
  return (
    <div className="empty">
      {Icon && <span className="empty-icon"><Icon size={26} /></span>}
      <strong>{title}</strong>
      {text && <p className="muted">{text}</p>}
      {children}
    </div>
  );
}
