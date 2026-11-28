import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  HiOutlineCreditCard,
  HiOutlineCash,
  HiOutlineCalendar,
  HiOutlineChevronRight,
} from 'react-icons/hi';

export interface QuickActionItem {
  label: string;
  description: string;
  to: string;
  icon: React.ReactNode;
  toneBg: string;
  toneColor: string;
}

const DEFAULT_ACTIONS: QuickActionItem[] = [
  {
    label: 'Ajukan Pinjaman',
    description: 'Buat pengajuan pinjaman baru atau perpanjangan',
    to: '/pinjaman',
    icon: <HiOutlineCreditCard size={22} />,
    toneBg: '#DCFCE7',
    toneColor: '#065F46',
  },
  {
    label: 'Lihat Simpanan',
    description: 'Cek rincian Simpanan Pokok dan Wajib',
    to: '/simpanan',
    icon: <HiOutlineCash size={22} />,
    toneBg: '#DBEAFE',
    toneColor: '#1D4ED8',
  },
  {
    label: 'Bayar Angsuran',
    description: 'Lihat jadwal & status angsuran bulanan',
    to: '/angsuran',
    icon: <HiOutlineCalendar size={22} />,
    toneBg: '#FEF3C7',
    toneColor: '#B45309',
  },
];

interface QuickActionsProps {
  actions?: QuickActionItem[];
}

const QuickActions: React.FC<QuickActionsProps> = ({ actions = DEFAULT_ACTIONS }) => {
  const navigate = useNavigate();

  return (
    <section className="dashboard-section" aria-label="Aksi Cepat">
      <div className="dashboard-section-header">
        <h2 className="dashboard-section-title">Aksi Cepat</h2>
      </div>
      <div className="quick-actions-grid">
        {actions.map((action) => (
          <button
            key={action.to}
            type="button"
            className="quick-action-btn"
            onClick={() => navigate(action.to)}
          >
            <span
              className="quick-action-icon"
              style={{ backgroundColor: action.toneBg, color: action.toneColor }}
              aria-hidden="true"
            >
              {action.icon}
            </span>
            <span className="quick-action-text">
              <span className="quick-action-label">{action.label}</span>
              <span className="quick-action-desc">{action.description}</span>
            </span>
            <HiOutlineChevronRight className="quick-action-arrow" size={20} aria-hidden="true" />
          </button>
        ))}
      </div>
    </section>
  );
};

export default QuickActions;
