import React from 'react';
import { Link } from 'react-router-dom';

export type StatCardTone = 'emerald' | 'blue' | 'amber' | 'teal' | 'neutral';

export interface StatCardProps {
  icon: React.ReactNode;
  label: string;
  value: React.ReactNode;
  subtitle?: React.ReactNode;
  footer?: React.ReactNode;
  tone?: StatCardTone;
  to?: string;
  onClick?: () => void;
  loading?: boolean;
}

const TONE_STYLES: Record<StatCardTone, { bg: string; color: string }> = {
  emerald: { bg: '#DCFCE7', color: '#047857' },
  blue: { bg: '#DBEAFE', color: '#1D4ED8' },
  amber: { bg: '#FEF3C7', color: '#B45309' },
  teal: { bg: '#CCFBF1', color: '#0F766E' },
  neutral: { bg: '#F3F4F6', color: '#4B5563' },
};

const StatCard: React.FC<StatCardProps> = ({
  icon,
  label,
  value,
  subtitle,
  footer,
  tone = 'emerald',
  to,
  onClick,
  loading = false,
}) => {
  if (loading) {
    return (
      <div className="dashboard-stat-card" aria-busy="true">
        <div className="skeleton skeleton-icon" />
        <div className="skeleton skeleton-line skeleton-line-sm" />
        <div className="skeleton skeleton-line skeleton-line-lg" />
        <div className="skeleton skeleton-line skeleton-line-md" />
      </div>
    );
  }

  const palette = TONE_STYLES[tone];
  const content = (
    <>
      <div
        className="dashboard-stat-icon"
        style={{ backgroundColor: palette.bg, color: palette.color }}
        aria-hidden="true"
      >
        {icon}
      </div>
      <div className="dashboard-stat-label">{label}</div>
      <div className="dashboard-stat-value">{value}</div>
      {subtitle && <div className="dashboard-stat-subtitle">{subtitle}</div>}
      {footer && <div className="dashboard-stat-footer">{footer}</div>}
    </>
  );

  if (to) {
    return (
      <Link to={to} className="dashboard-stat-card dashboard-stat-card--clickable">
        {content}
      </Link>
    );
  }

  return (
    <div
      className={`dashboard-stat-card ${onClick ? 'dashboard-stat-card--clickable' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
    >
      {content}
    </div>
  );
};

export default StatCard;
