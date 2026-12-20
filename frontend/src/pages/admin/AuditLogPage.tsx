import React, { useState, useEffect, useCallback } from 'react';
import { adminService } from '../../services';
import toast from 'react-hot-toast';
import {
  HiOutlineShieldCheck,
  HiOutlineSearch,
  HiOutlineRefresh,
  HiOutlineChevronLeft,
  HiOutlineChevronRight
} from 'react-icons/hi';

interface ActivityLogItem {
  activity_log_id: number;
  user_id: number | null;
  activity_type: string;
  description: string | null;
  reference_type: string | null;
  reference_id: number | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  user?: {
    user_id: number;
    email: string | null;
    nama_lengkap: string | null;
    userRole?: {
      nama_role: string;
    };
  } | null;
}

const AuditLogPage: React.FC = () => {
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [activityTypes, setActivityTypes] = useState<string[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [page, setPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [total, setTotal] = useState<number>(0);

  const [search, setSearch] = useState<string>('');
  const [activityType, setActivityType] = useState<string>('all');
  const [dateFrom, setDateFrom] = useState<string>('');
  const [dateTo, setDateTo] = useState<string>('');

  const fetchLogs = useCallback(async (targetPage = page) => {
    setLoading(true);
    try {
      const res = await adminService.getActivityLogs({
        page: targetPage,
        limit: 25,
        activity_type: activityType !== 'all' ? activityType : undefined,
        search: search.trim() || undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined
      });
      setLogs(res.data.logs || []);
      setActivityTypes(res.data.activity_types || []);
      setTotal(res.data.pagination?.total || 0);
      setTotalPages(res.data.pagination?.totalPages || 1);
    } catch {
      toast.error('Gagal memuat data audit log.');
    } finally {
      setLoading(false);
    }
  }, [page, activityType, search, dateFrom, dateTo]);

  useEffect(() => {
    fetchLogs(page);
  }, [page, activityType, dateFrom, dateTo]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchLogs(1);
  };

  const handleResetFilter = () => {
    setSearch('');
    setActivityType('all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const formatDateTime = (iso: string) => {
    if (!iso) return '-';
    try {
      return new Date(iso).toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      });
    } catch {
      return iso;
    }
  };

  const getBadgeStyle = (type: string): React.CSSProperties => {
    if (type.includes('FAILED') || type.includes('BLOCKED') || type.includes('REJECT') || type.includes('TOLAK') || type.includes('NONAKTIF')) {
      return { background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' };
    }
    if (type.includes('APPROVE') || type.includes('SETTLEMENT') || type.includes('CAIRKAN') || type.includes('LUNAS')) {
      return { background: '#f0fdf4', color: '#15803d', border: '1px solid #bbf7d0' };
    }
    if (type.includes('ADMIN') || type.includes('PENGATURAN') || type.includes('PASSWORD')) {
      return { background: '#fffbeb', color: '#b45309', border: '1px solid #fde68a' };
    }
    return { background: '#eff6ff', color: '#1d4ed8', border: '1px solid #bfdbfe' };
  };

  return (
    <div className="page-container">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <HiOutlineShieldCheck /> Audit Log & Akuntabilitas Sistem
          </h1>
          <p className="page-subtitle">
            Rekaman jejak aktivitas pengguna, perubahan data keuangan, persetujuan, dan aksi administratif ({total} entri).
          </p>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => fetchLogs(page)}>
          <HiOutlineRefresh /> Muat Ulang
        </button>
      </div>

      {/* Filter Bar */}
      <div className="card" style={{ marginBottom: 20, padding: 16 }}>
        <form onSubmit={handleSearchSubmit} style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: 12, alignItems: 'end' }}>
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Pencarian</label>
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Cari deskripsi, tipe, atau IP..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Jenis Aktivitas</label>
            <select
              className="form-input"
              value={activityType}
              onChange={(e) => {
                setActivityType(e.target.value);
                setPage(1);
              }}
            >
              <option value="all">Semua Aktivitas</option>
              {activityTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Dari Tanggal</label>
            <input
              type="date"
              className="form-input"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label">Sampai Tanggal</label>
            <input
              type="date"
              className="form-input"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <div style={{ display: 'flex', gap: 8 }}>
            <button type="submit" className="btn btn-primary" style={{ flex: 1 }}>
              <HiOutlineSearch /> Cari
            </button>
            <button type="button" className="btn btn-secondary" onClick={handleResetFilter}>
              Reset
            </button>
          </div>
        </form>
      </div>

      {/* Table */}
      <div className="card">
        <div className="table-responsive">
          <table className="table">
            <thead>
              <tr>
                <th>Waktu</th>
                <th>Aktor</th>
                <th>Aktivitas</th>
                <th>Deskripsi</th>
                <th>Referensi</th>
                <th>IP Address</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 32 }}>
                    Memuat data audit log...
                  </td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                    Belum ada catatan aktivitas yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                logs.map((log) => (
                  <tr key={log.activity_log_id}>
                    <td style={{ whiteSpace: 'nowrap', fontSize: 13 }}>
                      {formatDateTime(log.created_at)}
                    </td>
                    <td>
                      {log.user ? (
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 13 }}>
                            {log.user.nama_lengkap || log.user.email || `User #${log.user.user_id}`}
                          </div>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            {log.user.userRole?.nama_role || '-'} {log.user.email ? `• ${log.user.email}` : ''}
                          </div>
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>Sistem / Publik</span>
                      )}
                    </td>
                    <td>
                      <span
                        style={{
                          ...getBadgeStyle(log.activity_type),
                          display: 'inline-block',
                          padding: '3px 8px',
                          borderRadius: 6,
                          fontSize: 11,
                          fontWeight: 600,
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {log.activity_type}
                      </span>
                    </td>
                    <td style={{ maxWidth: 380, minWidth: 220, whiteSpace: 'normal', fontSize: 13, lineHeight: 1.4 }}>
                      {log.description || '-'}
                    </td>
                    <td style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {log.reference_type ? `${log.reference_type}${log.reference_id ? ` #${log.reference_id}` : ''}` : '-'}
                    </td>
                    <td style={{ fontSize: 12, fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
                      {log.ip_address || '-'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '14px 16px', borderTop: '1px solid var(--border-color)' }}>
            <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
              Halaman {page} dari {totalPages} (Total {total} aktivitas)
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <HiOutlineChevronLeft /> Sebelumnya
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Berikutnya <HiOutlineChevronRight />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuditLogPage;
