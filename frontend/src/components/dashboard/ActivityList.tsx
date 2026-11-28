import React from 'react';
import { Link } from 'react-router-dom';
import {
  HiOutlineCash,
  HiOutlineCreditCard,
  HiOutlineCalendar,
  HiOutlineUserAdd,
  HiOutlineArrowRight,
  HiOutlineClipboardList,
} from 'react-icons/hi';

export type ActivityKind = 'simpanan' | 'pinjaman' | 'angsuran' | 'calon_anggota';

export interface ActivityItem {
  id: string;
  kind: ActivityKind;
  description: string;
  amount?: number | null;
  timestamp: string;
}

interface ActivityListProps {
  items: ActivityItem[];
  loading?: boolean;
  viewAllPath?: string;
}

const KIND_STYLE: Record<ActivityKind, { bg: string; color: string; icon: React.ReactNode }> = {
  simpanan: { bg: '#DCFCE7', color: '#047857', icon: <HiOutlineCash size={18} /> },
  pinjaman: { bg: '#FEF3C7', color: '#B45309', icon: <HiOutlineCreditCard size={18} /> },
  angsuran: { bg: '#CCFBF1', color: '#0F766E', icon: <HiOutlineCalendar size={18} /> },
  calon_anggota: { bg: '#DBEAFE', color: '#1D4ED8', icon: <HiOutlineUserAdd size={18} /> },
};

const formatRupiah = (val: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(val || 0);

const formatRelativeTime = (dateStr: string) => {
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return '-';
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return 'Baru saja';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)} menit lalu`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)} jam lalu`;
  const diffDays = Math.floor(diffSec / 86400);
  if (diffDays <= 30) return `${diffDays} hari lalu`;
  return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
};

const ActivityList: React.FC<ActivityListProps> = ({
  items,
  loading = false,
  viewAllPath = '/laporan',
}) => {
  return (
    <section className="card" aria-label="Aktivitas Terbaru">
      <div className="dashboard-card-header">
        <div>
          <h2 className="dashboard-section-title" style={{ margin: 0 }}>
            Aktivitas Terbaru
          </h2>
          <p className="dashboard-card-subtitle">
            5 aktivitas transaksi dan keanggotaan terakhir
          </p>
        </div>
        <Link to={viewAllPath} className="dashboard-view-all-link">
          Lihat Semua <HiOutlineArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="skeleton" style={{ height: 52, borderRadius: 10 }} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="dashboard-empty-state" style={{ padding: '24px 12px' }}>
          <div className="dashboard-empty-icon" aria-hidden="true">
            <HiOutlineClipboardList size={26} />
          </div>
          <p className="dashboard-empty-title">Belum ada aktivitas terbaru</p>
          <p className="dashboard-empty-desc" style={{ marginBottom: 0 }}>
            Setoran simpanan, pengajuan pinjaman, pembayaran angsuran, dan pendaftar baru akan muncul di sini.
          </p>
        </div>
      ) : (
        <ul className="activity-list">
          {items.map((item) => {
            const cfg = KIND_STYLE[item.kind];
            return (
              <li key={item.id} className="activity-item">
                <span
                  className="activity-item-icon"
                  style={{ backgroundColor: cfg.bg, color: cfg.color }}
                  aria-hidden="true"
                >
                  {cfg.icon}
                </span>
                <div className="activity-item-body">
                  <div className="activity-item-desc">{item.description}</div>
                  <div className="activity-item-time">{formatRelativeTime(item.timestamp)}</div>
                </div>
                {item.amount !== undefined && item.amount !== null && item.amount > 0 && (
                  <div className="activity-item-amount">{formatRupiah(item.amount)}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
};

export default ActivityList;
