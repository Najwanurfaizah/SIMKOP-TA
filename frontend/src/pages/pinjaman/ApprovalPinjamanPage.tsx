import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { pinjamanService } from '../../services';
import toast from 'react-hot-toast';
import {
  HiOutlineClipboardCheck,
  HiOutlineClock,
  HiOutlineCheckCircle,
  HiOutlineSearch,
  HiOutlineRefresh,
  HiOutlineExclamationCircle,
  HiOutlineArrowRight,
} from 'react-icons/hi';

interface ApprovalPinjamanItem {
  pinjaman_id?: number | string;
  id?: number | string;
  nomor_pinjaman: string;
  jenis_pinjaman?: string;
  jumlah_pinjaman: number | string;
  tenor?: number;
  lama_angsuran?: number;
  status: string;
  tanggal_pengajuan?: string | null;
  tanggal_persetujuan?: string | null;
  anggota?: {
    nama_lengkap?: string;
    no_anggota?: string;
    nip_nik?: string;
  };
}

const ApprovalPinjamanPage: React.FC = () => {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'menunggu' | 'riwayat'>('menunggu');
  const [menungguList, setMenungguList] = useState<ApprovalPinjamanItem[]>([]);
  const [riwayatList, setRiwayatList] = useState<ApprovalPinjamanItem[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const [resMenunggu, resRiwayat] = await Promise.all([
        pinjamanService.getMenunggu<{ pinjaman: ApprovalPinjamanItem[] }>(),
        pinjamanService.getRiwayatApproval<{ pinjaman: ApprovalPinjamanItem[] }>(),
      ]);
      setMenungguList(resMenunggu.data?.pinjaman || []);
      setRiwayatList(resRiwayat.data?.pinjaman || []);
    } catch {
      setError(true);
      toast.error('Gagal memuat data approval pinjaman');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const formatRupiah = (val?: number | string | null) =>
    new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
    }).format(Number(val || 0));

  const formatDate = (dateStr?: string | null) => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return '-';
    return d.toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const statusBadge = (status: string) => {
    const map: Record<string, { cls: string; label: string }> = {
      diajukan: { cls: 'badge-info', label: 'Diajukan' },
      ditinjau: { cls: 'badge-warning', label: 'Menunggu Persetujuan' },
      disetujui_ketua: { cls: 'badge-info', label: 'Disetujui Ketua' },
      ditolak_bendahara: { cls: 'badge-danger', label: 'Ditolak Bendahara' },
      ditolak_ketua: { cls: 'badge-danger', label: 'Ditolak Ketua' },
      dicairkan: { cls: 'badge-success', label: 'Dicairkan' },
      selesai: { cls: 'badge-secondary', label: 'Selesai' },
      dibatalkan: { cls: 'badge-secondary', label: 'Dibatalkan' },
    };
    const item = map[status] || { cls: 'badge-secondary', label: status ? status.replace(/_/g, ' ') : '-' };
    return <span className={`badge ${item.cls}`}>{item.label}</span>;
  };

  const jenisBadge = (jenis?: string) => {
    if (jenis === 'pertama') return <span className="badge badge-info">Pertama</span>;
    if (jenis === 'perpanjangan') return <span className="badge badge-warning">Perpanjangan</span>;
    return <span className="badge badge-secondary">Berikutnya</span>;
  };

  const currentList = activeTab === 'menunggu' ? menungguList : riwayatList;
  const normalizedQuery = search.trim().toLowerCase();
  const filteredList = normalizedQuery
    ? currentList.filter((p) => {
        const fields = [
          p.nomor_pinjaman,
          p.anggota?.nama_lengkap,
          p.anggota?.no_anggota,
          p.anggota?.nip_nik,
        ];
        return fields.some((f) => String(f || '').toLowerCase().includes(normalizedQuery));
      })
    : currentList;

  if (error && !loading) {
    return (
      <div className="card dashboard-error-card" role="alert">
        <div className="dashboard-error-icon" aria-hidden="true">
          <HiOutlineExclamationCircle size={32} />
        </div>
        <h2 className="dashboard-error-title">Gagal memuat data</h2>
        <p className="dashboard-error-desc">
          Terjadi gangguan saat mengambil daftar approval pinjaman. Silakan coba lagi.
        </p>
        <button type="button" onClick={fetchData} className="btn btn-primary" style={{ minHeight: 44 }}>
          <HiOutlineRefresh size={18} /> Coba Lagi
        </button>
      </div>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* HEADER */}
      <div className="page-header flex justify-between items-center flex-wrap gap-12" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title" style={{ marginBottom: 4 }}>Approval Pinjaman</h1>
          <p className="page-subtitle">
            Tinjau dan berikan persetujuan akhir atas pengajuan pinjaman yang telah diverifikasi Bendahara.
          </p>
        </div>
        <button
          type="button"
          onClick={fetchData}
          className="btn btn-secondary"
          disabled={loading}
          style={{ minHeight: 42 }}
        >
          <HiOutlineRefresh size={18} /> Segarkan
        </button>
      </div>

      {/* TAB & PENCARIAN */}
      <div className="card" style={{ padding: 16 }}>
        <div className="flex justify-between items-center flex-wrap gap-12">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setActiveTab('menunggu')}
              className={`btn ${activeTab === 'menunggu' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: 42 }}
            >
              <HiOutlineClock size={18} />
              Menunggu Persetujuan
              <span
                className="badge"
                style={{
                  background: activeTab === 'menunggu' ? 'rgba(255,255,255,0.22)' : 'var(--warning-bg)',
                  color: activeTab === 'menunggu' ? '#FFFFFF' : 'var(--warning-text)',
                  marginLeft: 4,
                }}
              >
                {menungguList.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('riwayat')}
              className={`btn ${activeTab === 'riwayat' ? 'btn-primary' : 'btn-secondary'}`}
              style={{ minHeight: 42 }}
            >
              <HiOutlineCheckCircle size={18} />
              Riwayat Persetujuan
              <span
                className="badge"
                style={{
                  background: activeTab === 'riwayat' ? 'rgba(255,255,255,0.22)' : 'var(--info-bg)',
                  color: activeTab === 'riwayat' ? '#FFFFFF' : 'var(--info-text)',
                  marginLeft: 4,
                }}
              >
                {riwayatList.length}
              </span>
            </button>
          </div>

          <div style={{ position: 'relative', minWidth: 260, flex: '0 1 320px' }}>
            <HiOutlineSearch
              style={{
                position: 'absolute',
                left: 14,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-secondary)',
              }}
            />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: 40 }}
              placeholder="Cari no. pinjaman atau nama anggota..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* TABEL DAFTAR */}
      <div className="card">
        <div className="dashboard-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="announcement-header-icon" aria-hidden="true">
              <HiOutlineClipboardCheck size={20} />
            </span>
            <div>
              <h2 className="dashboard-section-title" style={{ margin: 0 }}>
                {activeTab === 'menunggu'
                  ? 'Pinjaman Menunggu Persetujuan'
                  : 'Riwayat Persetujuan Pinjaman'}
              </h2>
              <p className="dashboard-card-subtitle">
                {activeTab === 'menunggu'
                  ? 'Daftar pengajuan berstatus ditinjau yang siap diputuskan Ketua'
                  : 'Daftar pengajuan pinjaman yang telah Anda setujui'}
              </p>
            </div>
          </div>
        </div>

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton" style={{ height: 48, borderRadius: 8 }} />
            ))}
          </div>
        ) : filteredList.length === 0 ? (
          <div className="dashboard-empty-state" style={{ padding: '32px 16px' }}>
            <div className="dashboard-empty-icon" aria-hidden="true">
              <HiOutlineCheckCircle size={28} />
            </div>
            <p className="dashboard-empty-title">
              {normalizedQuery
                ? 'Data tidak ditemukan'
                : activeTab === 'menunggu'
                ? 'Tidak ada pinjaman yang menunggu persetujuan'
                : 'Belum ada riwayat persetujuan pinjaman'}
            </p>
            <p className="dashboard-empty-desc" style={{ marginBottom: 0 }}>
              {normalizedQuery
                ? 'Coba ubah kata kunci pencarian Anda.'
                : activeTab === 'menunggu'
                ? 'Semua pengajuan pinjaman yang diteruskan Bendahara sudah diproses.'
                : 'Riwayat persetujuan Anda akan tercatat otomatis di sini.'}
            </p>
          </div>
        ) : (
          <div className="table-container">
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th>No. Pinjaman</th>
                  <th>Anggota</th>
                  <th>Jenis</th>
                  <th style={{ textAlign: 'right' }}>Jumlah Pinjaman</th>
                  <th>Tenor</th>
                  <th>{activeTab === 'menunggu' ? 'Tgl. Pengajuan' : 'Tgl. Persetujuan'}</th>
                  {activeTab === 'riwayat' && <th>Status</th>}
                  <th style={{ textAlign: 'center' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filteredList.map((p) => {
                  const loanId = p.pinjaman_id || p.id;
                  return (
                    <tr key={loanId}>
                      <td style={{ fontWeight: 600 }}>{p.nomor_pinjaman}</td>
                      <td>
                        <div style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {p.anggota?.nama_lengkap || '-'}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                          {p.anggota?.no_anggota || p.anggota?.nip_nik || '-'}
                        </div>
                      </td>
                      <td>{jenisBadge(p.jenis_pinjaman)}</td>
                      <td className="trx-amount" style={{ textAlign: 'right', color: 'var(--text-primary)' }}>
                        {formatRupiah(p.jumlah_pinjaman)}
                      </td>
                      <td>{p.tenor || p.lama_angsuran} bulan</td>
                      <td>
                        {formatDate(
                          activeTab === 'menunggu' ? p.tanggal_pengajuan : p.tanggal_persetujuan
                        )}
                      </td>
                      {activeTab === 'riwayat' && <td>{statusBadge(p.status)}</td>}
                      <td style={{ textAlign: 'center' }}>
                        {activeTab === 'menunggu' ? (
                          <button
                            type="button"
                            onClick={() => navigate(`/pinjaman/approval/${loanId}`)}
                            className="btn btn-primary btn-sm"
                          >
                            Review &amp; Setujui <HiOutlineArrowRight size={14} />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => navigate(`/pinjaman/${loanId}`)}
                            className="btn btn-secondary btn-sm"
                          >
                            Detail
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default ApprovalPinjamanPage;
