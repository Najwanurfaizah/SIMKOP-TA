import React from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineArrowRight } from 'react-icons/hi';

export interface ActionCardProps {
  icon: React.ReactNode;
  label: string;
  count: number;
  to: string;
  loading?: boolean;
}

const ActionCard: React.FC<ActionCardProps> = ({
  icon,
  label,
  count,
  to,
  loading = false,
}) => {
  if (loading) {
    return (
      <div className="action-card action-card--neutral" aria-busy="true">
        <div className="skeleton skeleton-icon" />
        <div className="skeleton skeleton-line skeleton-line-sm" />
        <div className="skeleton skeleton-line skeleton-line-lg" />
        <div className="skeleton skeleton-line skeleton-line-md" />
      </div>
    );
  }

  const hasPending = count > 0;

  return (
    <Link
      to={to}
      className={`action-card ${hasPending ? 'action-card--pending' : 'action-card--neutral'}`}
    >
      <div className="action-card-top">
        <span
          className={`dashboard-stat-icon ${
            hasPending ? 'action-icon--pending' : 'action-icon--neutral'
          }`}
          style={{ marginBottom: 0 }}
          aria-hidden="true"
        >
          {icon}
        </span>
        {hasPending && (
          <span className="action-card-badge">Perlu Tindakan</span>
        )}
      </div>

      <div className="dashboard-stat-label" style={{ marginTop: 12 }}>
        {label}
      </div>
      <div className="dashboard-stat-value">{count}</div>

      <div className="action-card-footer">
        {hasPending ? (
          <span className="action-card-cta">
            Tinjau <HiOutlineArrowRight size={16} aria-hidden="true" />
          </span>
        ) : (
          <span className="action-card-empty">Tidak ada yang menunggu</span>
        )}
      </div>
    </Link>
  );
};

export default ActionCard;
