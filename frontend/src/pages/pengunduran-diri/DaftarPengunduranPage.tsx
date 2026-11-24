import React, { useState, useEffect } from 'react';
import { pengunduranDiriService, UPLOAD_BASE_URL } from '../../services';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import {
  HiOutlineDocumentText,
  HiOutlineCheckCircle,
  HiOutlineExclamationCircle,
  HiOutlineClock,
  HiOutlineDownload,
  HiOutlinePrinter,
  HiOutlineCreditCard,
  HiOutlineShieldCheck,
  HiOutlineXCircle,
  HiOutlineSearch,
  HiOutlineRefresh,
  HiOutlineUpload,
  HiOutlineX,
  HiOutlineCash,
  HiOutlineInformationCircle
} from 'react-icons/hi';
import './PengunduranDiri.css';

export interface AnggotaDetail {
  anggota_id?: number;
  user_id?: number;
  nama_lengkap?: string;
  nip_nik?: string;
  no_anggota?: string | null;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  jenis_kelamin?: 'L' | 'P' | string;
  status_kepegawaian?: string;
  unit_kerja?: string;
  jabatan?: string;
  pangkat_golongan?: string;
  alamat?: string;
  no_hp?: string;
  bank?: string;
  no_rekening?: string;
  status_keanggotaan?: string;
  tanggal_bergabung?: string;
  tanggal_keluar?: string;
}

export interface HakPengembalianDetail {
  simpanan_pokok_lunas?: number;
  simpanan_wajib_lunas?: number;
  simpanan_pokok?: number;
  simpanan_wajib?: number;
  total_pengembalian?: number;
}

export interface KewajibanDetail {
  hasKewajiban: boolean;
  activeLoansCount: number;
  unpaidAngsuransCount: number;
  sisaTagihan: number;
  message?: string;
  activeLoans?: Array<{ pinjaman_id: number; nomor_pinjaman: string; status: string; jumlah_pinjaman: number }>;
  unpaidAngsurans?: Array<{ angsuran_id: number; angsuran_ke: number; total_angsuran: number; jumlah_dibayar: number; status: string }>;
}

export interface PengunduranListItem {
  id: number | string;
  pengunduran_diri_id?: number;
  anggota_id: number;
  alasan: string;
  status: 'diajukan' | 'ditinjau' | 'disetujui' | 'ditolak' | string;
  tahap?: 'diajukan' | 'ditinjau' | 'menunggu_transfer' | 'selesai' | 'ditolak' | string;
  bank_pengembalian?: string;
  no_rekening_pengembalian?: string;
  atas_nama?: string;
  bukti_transfer?: string | null;
  tanggal_pengajuan?: string;
  tanggal_persetujuan?: string | null;
  disetujui_oleh?: number | null;
  catatan?: string | null;
  tanda_tangan?: string | null;
  created_at: string;
  anggota?: AnggotaDetail;
  hak_pengembalian?: HakPengembalianDetail;
  kewajiban_status?: KewajibanDetail;
  kewajiban?: KewajibanDetail;
  total_simpanan_dikembalikan?: number;
}

const DaftarPengunduranPage: React.FC = () => {
  const { user } = useAuth();
  const isBendahara = user?.role === 'bendahara';

  const [data, setData] = useState<PengunduranListItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('semua');

  // Detail Modal State
  const [selectedDetail, setSelectedDetail] = useState<PengunduranListItem | null>(null);
  const [detailModalOpen, setDetailModalOpen] = useState<boolean>(false);
  const [detailLoading, setDetailLoading] = useState<boolean>(false);

  // Operational Action Modals
  const [approveModalOpen, setApproveModalOpen] = useState<boolean>(false);
  const [rejectModalOpen, setRejectModalOpen] = useState<boolean>(false);
  const [uploadModalOpen, setUploadModalOpen] = useState<boolean>(false);

  // Form inputs for modals
  const [approveNote, setApproveNote] = useState<string>('');
  const [rejectReason, setRejectReason] = useState<string>('');
  const [transferFile, setTransferFile] = useState<File | null>(null);
  const [submittingAction, setSubmittingAction] = useState<boolean>(false);

  useEffect(() => {
    fetchDaftar();
  }, [statusFilter]);

  const fetchDaftar = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (statusFilter !== 'semua') {
        params.status = statusFilter;
      }
      if (searchQuery.trim()) {
        params.search = searchQuery.trim();
      }

      const res = await pengunduranDiriService.getDaftar(params);
      setData(res.data.pengajuan || []);
    } catch (err: any) {
      console.error('Fetch error:', err);
      toast.error('Gagal memuat daftar pengunduran diri.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchDaftar();
  };

  const openDetail = async (item: PengunduranListItem) => {
    const id = item.pengunduran_diri_id || item.id;
    setDetailLoading(true);
    setDetailModalOpen(true);
    try {
      const res = await pengunduranDiriService.getById(id);
      setSelectedDetail(res.data.pengajuan);
    } catch (err: any) {
      console.error('Fetch detail error:', err);
      toast.error('Gagal memuat detail pengajuan.');
      setSelectedDetail(item);
    } finally {
      setDetailLoading(false);
    }
  };

  const refreshDetail = async (id: number | string) => {
    try {
      const res = await pengunduranDiriService.getById(id);
      setSelectedDetail(res.data.pengajuan);
    } catch (err) {
      console.error('Refresh detail error:', err);
    }
  };

  // 1. APPROVE ACTION
  const handleApproveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail) return;
    const id = selectedDetail.pengunduran_diri_id || selectedDetail.id;

    // Check if obligations exist
    const hasObligation = selectedDetail.kewajiban?.hasKewajiban || selectedDetail.kewajiban_status?.hasKewajiban;
    if (hasObligation) {
      toast.error('Persetujuan ditolak: Anggota masih memiliki kewajiban aktif pada database.');
      return;
    }

    setSubmittingAction(true);
    try {
      const res = await pengunduranDiriService.approve(
        id,
        approveNote.trim() || 'Pengajuan disetujui. Menunggu transfer pengembalian dana simpanan.'
      );
      toast.success(res.data.message || 'Pengajuan pengunduran diri berhasil disetujui.');
      setApproveModalOpen(false);
      setApproveNote('');
      await fetchDaftar();
      await refreshDetail(id);
    } catch (err: any) {
      console.error('Approve error:', err);
      toast.error(err.response?.data?.message || 'Gagal menyetujui pengajuan.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // 2. REJECT ACTION
  const handleRejectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail) return;
    if (!rejectReason.trim()) {
      toast.error('Alasan penolakan wajib diisi.');
      return;
    }

    const id = selectedDetail.pengunduran_diri_id || selectedDetail.id;
    setSubmittingAction(true);
    try {
      const res = await pengunduranDiriService.reject(id, rejectReason.trim());
      toast.success(res.data.message || 'Pengajuan pengunduran diri ditolak.');
      setRejectModalOpen(false);
      setRejectReason('');
      await fetchDaftar();
      await refreshDetail(id);
    } catch (err: any) {
      console.error('Reject error:', err);
      toast.error(err.response?.data?.message || 'Gagal menolak pengajuan.');
    } finally {
      setSubmittingAction(false);
    }
  };

  // 3. UPLOAD BUKTI TRANSFER ACTION
  const handleUploadTransferSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDetail || !transferFile) {
      toast.error('File bukti transfer wajib dipilih.');
      return;
    }

    const id = selectedDetail.pengunduran_diri_id || selectedDetail.id;
    setSubmittingAction(true);
    const formData = new FormData();
    formData.append('bukti_transfer', transferFile);

    try {
      const res = await pengunduranDiriService.uploadTransfer(id, formData);
      toast.success(res.data.message || 'Bukti transfer berhasil diunggah. Pengunduran diri selesai diproses.');
      setUploadModalOpen(false);
      setTransferFile(null);
      await fetchDaftar();
      await refreshDetail(id);
    } catch (err: any) {
      console.error('Upload transfer error:', err);
      toast.error(err.response?.data?.message || 'Gagal mengunggah bukti transfer.');
    } finally {
      setSubmittingAction(false);
    }
  };

  const formatRupiah = (val?: number | string | null): string => {
    const num = typeof val === 'string' ? parseFloat(val) : val;
    return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0 }).format(num || 0);
  };

  const formatDate = (dateStr?: string | null): string => {
    if (!dateStr) return '-';
    const d = new Date(dateStr);
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  // Statistics
  const totalCount = data.length;
  const diajukanCount = data.filter((p) => p.status === 'diajukan').length;
  const ditinjauCount = data.filter((p) => p.status === 'ditinjau').length;
  const menungguTransferCount = data.filter((p) => p.status === 'disetujui' && !p.bukti_transfer).length;
  const selesaiCount = data.filter((p) => p.status === 'disetujui' && !!p.bukti_transfer).length;
  const ditolakCount = data.filter((p) => p.status === 'ditolak').length;

  const renderStatusBadge = (item: PengunduranListItem) => {
    if (item.status === 'diajukan') {
      return <span className="badge badge-info">Diajukan</span>;
    }
    if (item.status === 'ditinjau') {
      return <span className="badge badge-warning">Ditinjau</span>;
    }
    if (item.status === 'disetujui') {
      if (item.bukti_transfer) {
        return <span className="badge badge-success">Selesai (Transfer)</span>;
      }
      return <span className="badge badge-warning" style={{ background: '#fef3c7', color: '#92400e' }}>Menunggu Transfer</span>;
    }
    if (item.status === 'ditolak') {
      return <span className="badge badge-danger">Ditolak</span>;
    }
    return <span className="badge badge-secondary">{item.status}</span>;
  };

  return (
    <div>
      {/* PAGE HEADER */}
      <div className="page-header flex justify-between items-center screen-only">
        <div>
          <h1 className="page-title">Monitoring Pengunduran Diri</h1>
          <p className="page-subtitle">
            Verifikasi permohonan, cek kewajiban, approval, dan pencatatan transfer pengembalian simpanan
          </p>
        </div>
        <button
          type="button"
          onClick={fetchDaftar}
          className="btn btn-secondary"
          style={{ display: 'flex', alignItems: 'center', gap: 6 }}
        >
          <HiOutlineRefresh /> Refresh Data
        </button>
      </div>

      {/* STATISTIC CARDS */}
      <div className="grid grid-4 screen-only" style={{ marginBottom: 24 }}>
        <div className="card stat-card">
          <span className="stat-label">Total Permohonan</span>
          <span className="stat-value">{totalCount}</span>
        </div>
        <div className="card stat-card" style={{ borderLeft: '4px solid #3b82f6' }}>
          <span className="stat-label">Menunggu Review</span>
          <span className="stat-value" style={{ color: '#2563eb' }}>{diajukanCount}</span>
        </div>
        <div className="card stat-card" style={{ borderLeft: '4px solid #f59e0b' }}>
          <span className="stat-label">Menunggu Transfer</span>
          <span className="stat-value" style={{ color: '#d97706' }}>{menungguTransferCount}</span>
        </div>
        <div className="card stat-card" style={{ borderLeft: '4px solid #10b981' }}>
          <span className="stat-label">Pengembalian Selesai</span>
          <span className="stat-value" style={{ color: '#059669' }}>{selesaiCount}</span>
        </div>
      </div>

      {/* FILTER TABS & SEARCH BAR */}
      <div className="card screen-only" style={{ marginBottom: 20 }}>
        <div className="flex justify-between items-center" style={{ flexWrap: 'wrap', gap: 16 }}>
          {/* Tab Filter Pills */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {[
              { key: 'semua', label: 'Semua' },
              { key: 'diajukan', label: `Diajukan (${diajukanCount})` },
              { key: 'ditinjau', label: `Ditinjau (${ditinjauCount})` },
              { key: 'disetujui', label: `Disetujui (${menungguTransferCount + selesaiCount})` },
              { key: 'ditolak', label: `Ditolak (${ditolakCount})` }
            ].map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`filter-tab-pill ${statusFilter === tab.key ? 'active' : ''}`}
                onClick={() => setStatusFilter(tab.key)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 8, minWidth: 280 }}>
            <div style={{ position: 'relative', width: '100%' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Cari nama, NIP, atau No. Anggota..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                style={{ paddingLeft: 34, fontSize: 13 }}
              />
              <HiOutlineSearch
                style={{
                  position: 'absolute',
                  left: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: '#94a3b8',
                  fontSize: 16
                }}
              />
            </div>
            <button type="submit" className="btn btn-primary btn-sm" style={{ padding: '0 14px' }}>
              Cari
            </button>
          </form>
        </div>
      </div>

      {/* TABLE DAFTAR PENGAJUAN */}
      <div className="card screen-only">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th style={{ width: 40, textAlign: 'center' }}>No</th>
                <th>Tanggal</th>
                <th>Nama Anggota</th>
                <th>No. Anggota / NIP</th>
                <th>Alasan</th>
                <th>Total Hak Pengembalian</th>
                <th>Status Kewajiban</th>
                <th>Tahap / Status</th>
                <th style={{ textAlign: 'center' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center" style={{ padding: 40 }}>
                    <div className="spinner" style={{ margin: '0 auto' }}></div>
                  </td>
                </tr>
              ) : data.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center text-muted" style={{ padding: 40 }}>
                    Tidak ada pengajuan pengunduran diri ditemukan.
                  </td>
                </tr>
              ) : (
                data.map((item, index) => {
                  const hasKewajiban = item.kewajiban_status?.hasKewajiban || item.kewajiban?.hasKewajiban;
                  const totalRefund = item.hak_pengembalian?.total_pengembalian || item.total_simpanan_dikembalikan || 0;

                  return (
                    <tr key={item.id || item.pengunduran_diri_id}>
                      <td style={{ textAlign: 'center', color: '#64748b' }}>{index + 1}</td>
                      <td style={{ fontSize: 13 }}>{formatDate(item.tanggal_pengajuan || item.created_at)}</td>
                      <td>
                        <strong style={{ color: '#0f172a' }}>{item.anggota?.nama_lengkap || item.atas_nama || '-'}</strong>
                        <div style={{ fontSize: 11, color: '#64748b' }}>{item.anggota?.unit_kerja || 'FT UNAND'}</div>
                      </td>
                      <td style={{ fontSize: 12.5 }}>
                        <div>{item.anggota?.no_anggota || '-'}</div>
                        <div style={{ color: '#64748b' }}>{item.anggota?.nip_nik}</div>
                      </td>
                      <td style={{ maxWidth: 200, fontSize: 12.5 }} className="truncate" title={item.alasan}>
                        {item.alasan}
                      </td>
                      <td style={{ fontWeight: 600, color: '#047857', fontSize: 13.5 }}>
                        Rp {formatRupiah(totalRefund)}
                      </td>
                      <td>
                        {hasKewajiban ? (
                          <span
                            className="badge badge-danger"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}
                            title="Masih memiliki pinjaman aktif / angsuran tertunggak"
                          >
                            <HiOutlineExclamationCircle /> Ada Kewajiban
                          </span>
                        ) : (
                          <span
                            className="badge badge-success"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 11 }}
                          >
                            <HiOutlineCheckCircle /> Bersih
                          </span>
                        )}
                      </td>
                      <td>{renderStatusBadge(item)}</td>
                      <td style={{ textAlign: 'center' }}>
                        <button
                          type="button"
                          onClick={() => openDetail(item)}
                          className="btn btn-outline btn-sm"
                          style={{ fontSize: 12, padding: '4px 10px' }}
                        >
                          Lihat Detail
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* MODAL 1: RICH DETAIL PENGAJUAN (SURAT DIGITAL + VERIFIKASI + AKSI) */}
      {/* ========================================================================= */}
      {detailModalOpen && selectedDetail && (
        <div className="pengunduran-modal-backdrop">
          <div className="pengunduran-detail-modal-card">
            {/* MODAL HEADER */}
            <div className="pengunduran-modal-header screen-only">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <HiOutlineDocumentText style={{ fontSize: 24, color: '#059669' }} />
                <div>
                  <h3 style={{ margin: 0, fontSize: 16, color: '#0f172a' }}>
                    Detail Surat Permohonan Pengunduran Diri
                  </h3>
                  <p style={{ margin: 0, fontSize: 12, color: '#64748b' }}>
                    {selectedDetail.anggota?.nama_lengkap} ({selectedDetail.anggota?.no_anggota || 'Anggota'})
                  </p>
                </div>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                {renderStatusBadge(selectedDetail)}
                <button
                  type="button"
                  onClick={() => setDetailModalOpen(false)}
                  style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748b' }}
                >
                  <HiOutlineX />
                </button>
              </div>
            </div>

            {/* MODAL BODY */}
            <div className="pengunduran-modal-body">
              {detailLoading ? (
                <div style={{ padding: 40, textAlign: 'center' }}>
                  <div className="spinner" style={{ margin: '0 auto' }}></div>
                </div>
              ) : (
                <>
                  {/* TOP SUMMARY 3-GRID CARDS */}
                  <div className="grid grid-3 screen-only" style={{ marginBottom: 20 }}>
                    {/* Card 1: Kewajiban Verification */}
                    <div
                      className="card"
                      style={{
                        padding: 14,
                        borderLeft: (selectedDetail.kewajiban?.hasKewajiban || selectedDetail.kewajiban_status?.hasKewajiban)
                          ? '4px solid #ef4444'
                          : '4px solid #10b981'
                      }}
                    >
                      <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>1. STATUS KEWAJIBAN</span>
                      {(selectedDetail.kewajiban?.hasKewajiban || selectedDetail.kewajiban_status?.hasKewajiban) ? (
                        <div style={{ marginTop: 4 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#dc2626', fontWeight: 'bold', fontSize: 13 }}>
                            <HiOutlineExclamationCircle /> Ada Kewajiban Aktif
                          </div>
                          <p style={{ fontSize: 11.5, color: '#7f1d1d', margin: '4px 0 0' }}>
                            {selectedDetail.kewajiban?.message || 'Anggota memiliki pinjaman/angsuran belum lunas.'}
                          </p>
                        </div>
                      ) : (
                        <div style={{ marginTop: 4 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#059669', fontWeight: 'bold', fontSize: 13 }}>
                            <HiOutlineCheckCircle /> Bersih dari Kewajiban
                          </div>
                          <p style={{ fontSize: 11.5, color: '#166534', margin: '4px 0 0' }}>
                            Terverifikasi bebas dari pinjaman aktif dan tunggakan angsuran.
                          </p>
                        </div>
                      )}
                    </div>

                    {/* Card 2: Rekening Tujuan */}
                    <div className="card" style={{ padding: 14, borderLeft: '4px solid #3b82f6' }}>
                      <span style={{ fontSize: 11, color: '#64748b', fontWeight: 600 }}>2. REKENING PENGEMBALIAN</span>
                      <div style={{ marginTop: 4 }}>
                        <div style={{ fontSize: 13, fontWeight: 'bold', color: '#1e3a8a' }}>
                          {selectedDetail.bank_pengembalian || '-'}
                        </div>
                        <div style={{ fontSize: 13.5, fontWeight: 600, color: '#0f172a' }}>
                          {selectedDetail.no_rekening_pengembalian || '-'}
                        </div>
                        <div style={{ fontSize: 11.5, color: '#64748b' }}>
                          a.n. {selectedDetail.atas_nama || selectedDetail.anggota?.nama_lengkap || '-'}
                        </div>
                      </div>
                    </div>

                    {/* Card 3: Rincian Hak Pengembalian */}
                    <div className="card" style={{ padding: 14, borderLeft: '4px solid #059669', background: '#f0fdf4' }}>
                      <span style={{ fontSize: 11, color: '#166534', fontWeight: 600 }}>3. TOTAL HAK PENGEMBALIAN</span>
                      <div style={{ marginTop: 4 }}>
                        <div style={{ fontSize: 17, fontWeight: 'bold', color: '#047857' }}>
                          Rp {formatRupiah(selectedDetail.hak_pengembalian?.total_pengembalian || selectedDetail.total_simpanan_dikembalikan)}
                        </div>
                        <div style={{ fontSize: 11, color: '#166534', marginTop: 2 }}>
                          Pokok: Rp {formatRupiah(selectedDetail.hak_pengembalian?.simpanan_pokok_lunas || 0)} | Wajib: Rp {formatRupiah(selectedDetail.hak_pengembalian?.simpanan_wajib_lunas || 0)}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* BANNER NOTIFIKASI TAHAP */}
                  {selectedDetail.status === 'disetujui' && !selectedDetail.bukti_transfer && (
                    <div className="card screen-only" style={{ marginBottom: 20, background: '#fffbeb', border: '1px solid #fde68a' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                        <HiOutlineInformationCircle style={{ fontSize: 24, color: '#d97706', flexShrink: 0, marginTop: 2 }} />
                        <div>
                          <h4 style={{ margin: '0 0 4px', fontSize: 14, color: '#92400e' }}>
                            {isBendahara
                              ? 'Instruksi Bendahara: Pengembalian Dana Simpanan'
                              : 'Status: Menunggu Transfer Pengembalian Simpanan'}
                          </h4>
                          <p style={{ margin: 0, fontSize: 12.5, color: '#78350f' }}>
                            {isBendahara ? (
                              <>
                                Permohonan telah disetujui. Silakan lakukan transfer dana sebesar{' '}
                                <strong>Rp {formatRupiah(selectedDetail.hak_pengembalian?.total_pengembalian || selectedDetail.total_simpanan_dikembalikan)}</strong>{' '}
                                ke rekening <strong>{selectedDetail.bank_pengembalian} ({selectedDetail.no_rekening_pengembalian}) a.n. {selectedDetail.atas_nama || selectedDetail.anggota?.nama_lengkap}</strong> di luar SIMKOP.
                                Setelah transfer berhasil, klik tombol <strong>"Upload Bukti Transfer"</strong> di bawah untuk menyelesaikan proses dan menonaktifkan status anggota.
                              </>
                            ) : (
                              <>
                                Permohonan telah disetujui oleh Bendahara. Menunggu proses transfer pengembalian dana simpanan sebesar{' '}
                                <strong>Rp {formatRupiah(selectedDetail.hak_pengembalian?.total_pengembalian || selectedDetail.total_simpanan_dikembalikan)}</strong>{' '}
                                ke rekening <strong>{selectedDetail.bank_pengembalian} ({selectedDetail.no_rekening_pengembalian}) a.n. {selectedDetail.atas_nama || selectedDetail.anggota?.nama_lengkap}</strong> beserta pengunggahan bukti transfer oleh Bendahara.
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {selectedDetail.status === 'disetujui' && selectedDetail.bukti_transfer && (
                    <div className="card screen-only" style={{ marginBottom: 20, background: '#f0fdf4', border: '1px solid #86efac' }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <HiOutlineCheckCircle style={{ fontSize: 24, color: '#059669' }} />
                          <div>
                            <div style={{ fontSize: 13.5, fontWeight: 'bold', color: '#065f46' }}>
                              Pengembalian Selesai (Bukti Transfer Telah Diunggah)
                            </div>
                            <div style={{ fontSize: 12, color: '#166534' }}>
                              Anggota telah dinonaktifkan pada tanggal {formatDate(selectedDetail.anggota?.tanggal_keluar || selectedDetail.tanggal_persetujuan)}.
                            </div>
                          </div>
                        </div>
                        <a
                          href={`${UPLOAD_BASE_URL}/lainnya/${selectedDetail.bukti_transfer}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-outline btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12 }}
                        >
                          <HiOutlineDownload /> Unduh / Lihat Bukti Transfer
                        </a>
                      </div>
                    </div>
                  )}

                  {selectedDetail.status === 'ditolak' && (
                    <div className="card screen-only" style={{ marginBottom: 20, background: '#fef2f2', border: '1px solid #fca5a5' }}>
                      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                        <HiOutlineXCircle style={{ fontSize: 24, color: '#dc2626', flexShrink: 0, marginTop: 2 }} />
                        <div>
                          <h4 style={{ margin: '0 0 4px', fontSize: 14, color: '#991b1b' }}>
                            Permohonan Ditolak
                          </h4>
                          <p style={{ margin: '0 0 4px', fontSize: 12.5, color: '#7f1d1d' }}>
                            <strong>Alasan Penolakan:</strong> "{selectedDetail.catatan || 'Tidak memenuhi syarat.'}"
                          </p>
                          <p style={{ margin: 0, fontSize: 11.5, color: '#7f1d1d' }}>
                            Ditinjau pada: {formatDate(selectedDetail.tanggal_persetujuan)}
                          </p>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* ================================================================= */}
                  {/* LEMBAR SURAT PERMOHONAN RESMI (READ-ONLY PAPER SHEET) */}
                  {/* ================================================================= */}
                  <div className="surat-permohonan-paper">
                    {/* KOP SURAT */}
                    <table className="kop-surat-table">
                      <tbody>
                        <tr>
                          <td style={{ width: 90, verticalAlign: 'middle', padding: 0 }}>
                            <img src="/logo.png" alt="Logo KPRI" className="kop-logo" />
                          </td>
                          <td className="kop-text-container">
                            <div className="kop-title-1">KOPERASI PEGAWAI NEGERI FAKULTAS TEKNIK</div>
                            <div className="kop-title-2">UNIVERSITAS ANDALAS</div>
                            <div className="kop-subtitle">Badan Hukum No. 1785/BH-XVII/1988, Tgl. 27 Oktober 1988</div>
                            <div className="kop-address">Kampus Limau Manih, Padang – Sumatera Barat, Kode Pos 25163</div>
                          </td>
                        </tr>
                      </tbody>
                    </table>

                    {/* DOUBLE DIVIDER */}
                    <div className="kop-divider-thick"></div>
                    <div className="kop-divider-thin"></div>

                    {/* TITLE */}
                    <div className="surat-title-block">
                      <div className="surat-title">SURAT PERMOHONAN</div>
                      <div className="surat-subtitle">PENGUNDURAN DIRI SEBAGAI ANGGOTA KOPERASI</div>
                    </div>

                    {/* BAGIAN 1 — IDENTITAS PEMOHON */}
                    <div className="surat-section-title">Yang bertanda tangan di bawah ini:</div>

                    <table className="surat-info-table">
                      <tbody>
                        <tr>
                          <td className="surat-label-col">Nama Lengkap</td>
                          <td className="surat-colon-col">:</td>
                          <td className="surat-value-col" style={{ fontWeight: 'bold' }}>
                            {selectedDetail.anggota?.nama_lengkap || selectedDetail.atas_nama || '-'}
                          </td>
                        </tr>
                        <tr>
                          <td className="surat-label-col">NIP / NIK</td>
                          <td className="surat-colon-col">:</td>
                          <td className="surat-value-col">{selectedDetail.anggota?.nip_nik || '-'}</td>
                        </tr>
                        <tr>
                          <td className="surat-label-col">No. Anggota</td>
                          <td className="surat-colon-col">:</td>
                          <td className="surat-value-col">{selectedDetail.anggota?.no_anggota || 'Anggota KPRI FT'}</td>
                        </tr>
                        <tr>
                          <td className="surat-label-col">Tempat / Tanggal Lahir</td>
                          <td className="surat-colon-col">:</td>
                          <td className="surat-value-col">
                            {selectedDetail.anggota?.tempat_lahir || '-'}
                            {selectedDetail.anggota?.tanggal_lahir ? `, ${formatDate(selectedDetail.anggota.tanggal_lahir)}` : ''}
                          </td>
                        </tr>
                        <tr>
                          <td className="surat-label-col">Jenis Kelamin</td>
                          <td className="surat-colon-col">:</td>
                          <td className="surat-value-col">
                            {selectedDetail.anggota?.jenis_kelamin === 'L' ? 'Laki-laki' : selectedDetail.anggota?.jenis_kelamin === 'P' ? 'Perempuan' : '-'}
                          </td>
                        </tr>
                        <tr>
                          <td className="surat-label-col">Pekerjaan / Jabatan</td>
                          <td className="surat-colon-col">:</td>
                          <td className="surat-value-col">
                            {selectedDetail.anggota?.jabatan || selectedDetail.anggota?.status_kepegawaian?.toUpperCase() || '-'}
                            {selectedDetail.anggota?.pangkat_golongan ? ` (${selectedDetail.anggota.pangkat_golongan})` : ''}
                          </td>
                        </tr>
                        <tr>
                          <td className="surat-label-col">Unit Kerja</td>
                          <td className="surat-colon-col">:</td>
                          <td className="surat-value-col">{selectedDetail.anggota?.unit_kerja || 'Fakultas Teknik Universitas Andalas'}</td>
                        </tr>
                        <tr>
                          <td className="surat-label-col">Alamat Rumah</td>
                          <td className="surat-colon-col">:</td>
                          <td className="surat-value-col">{selectedDetail.anggota?.alamat || '-'}</td>
                        </tr>
                      </tbody>
                    </table>

                    {/* BAGIAN 2 — ALASAN */}
                    <div style={{ fontSize: 13.5, marginBottom: 8, lineHeight: 1.5, textAlign: 'justify' }}>
                      Dengan ini saya mengajukan pengunduran diri sebagai anggota Koperasi Pegawai Republik Indonesia (KPRI) Fakultas Teknik Universitas Andalas karena:
                    </div>
                    <div style={{ background: '#f8fafc', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: 4, marginBottom: 14, fontSize: 13.5, fontStyle: 'italic' }}>
                      "{selectedDetail.alasan}"
                    </div>

                    {/* BAGIAN 3 — PERNYATAAN KEWAJIBAN */}
                    <div style={{ fontSize: 13.5, marginBottom: 8, lineHeight: 1.5, textAlign: 'justify' }}>
                      Pada saat surat permohonan ini ditandatangani, saya menyatakan bahwa saya{' '}
                      <strong>{(selectedDetail.kewajiban?.hasKewajiban || selectedDetail.kewajiban_status?.hasKewajiban) ? '[ MEMPUNYAI ]' : '[ TIDAK MEMPUNYAI ]'}</strong> kewajiban membayar sejumlah uang kepada Koperasi Fakultas Teknik Universitas Andalas.
                    </div>

                    {/* BAGIAN 4 — REKENING */}
                    <div style={{ fontSize: 13.5, margin: '14px 0 8px', lineHeight: 1.5 }}>
                      Untuk itu mohon uang simpanan saya ditransfer ke rekening:
                    </div>
                    <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 14, marginLeft: 15 }}>
                      <tbody>
                        <tr>
                          <td style={{ width: 140, padding: '2px 0', fontSize: 13.5 }}>Nama Bank</td>
                          <td style={{ width: 15, padding: '2px 0', fontSize: 13.5 }}>:</td>
                          <td style={{ fontWeight: 600, padding: '2px 0', fontSize: 13.5 }}>{selectedDetail.bank_pengembalian || '-'}</td>
                        </tr>
                        <tr>
                          <td style={{ padding: '2px 0', fontSize: 13.5 }}>Nomor Rekening</td>
                          <td style={{ padding: '2px 0', fontSize: 13.5 }}>:</td>
                          <td style={{ fontWeight: 600, padding: '2px 0', fontSize: 13.5 }}>{selectedDetail.no_rekening_pengembalian || '-'}</td>
                        </tr>
                        <tr>
                          <td style={{ padding: '2px 0', fontSize: 13.5 }}>Atas Nama</td>
                          <td style={{ padding: '2px 0', fontSize: 13.5 }}>:</td>
                          <td style={{ fontWeight: 600, padding: '2px 0', fontSize: 13.5 }}>{selectedDetail.atas_nama || selectedDetail.anggota?.nama_lengkap || '-'}</td>
                        </tr>
                      </tbody>
                    </table>

                    {/* BAGIAN 5 — RINCIAN SIMPANAN */}
                    <div className="refund-summary-card">
                      <div style={{ fontSize: 13.5, fontWeight: 'bold', marginBottom: 8, color: '#0f172a' }}>
                        Rincian Hak Pengembalian Simpanan
                      </div>
                      <table className="refund-table">
                        <tbody>
                          <tr>
                            <td style={{ width: '60%' }}>Simpanan Pokok (Lunas)</td>
                            <td style={{ width: '5%' }}>: Rp</td>
                            <td style={{ textAlign: 'right', fontWeight: 600 }}>
                              {formatRupiah(selectedDetail.hak_pengembalian?.simpanan_pokok_lunas || 0)}
                            </td>
                          </tr>
                          <tr>
                            <td>Simpanan Wajib (Lunas)</td>
                            <td>: Rp</td>
                            <td style={{ textAlign: 'right', fontWeight: 600 }}>
                              {formatRupiah(selectedDetail.hak_pengembalian?.simpanan_wajib_lunas || 0)}
                            </td>
                          </tr>
                          <tr style={{ borderTop: '1.5px solid #000', fontWeight: 'bold' }}>
                            <td style={{ paddingTop: 6, fontSize: 14 }}>Total Hak Pengembalian Simpanan</td>
                            <td style={{ paddingTop: 6, fontSize: 14 }}>: Rp</td>
                            <td style={{ paddingTop: 6, fontSize: 14, textAlign: 'right', color: '#047857' }}>
                              {formatRupiah(selectedDetail.hak_pengembalian?.total_pengembalian || selectedDetail.total_simpanan_dikembalikan)}
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>

                    <div style={{ fontSize: 13.5, margin: '14px 0 10px', lineHeight: 1.5 }}>
                      Demikian surat permohonan ini saya sampaikan dengan sebenar-benarnya agar dapat diproses sebagaimana mestinya.
                    </div>

                    {/* BAGIAN 6 & 7 — TANGGAL & TANDA TANGAN */}
                    <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 18, marginBottom: 20 }}>
                      <tbody>
                        <tr>
                          <td style={{ width: '55%' }}></td>
                          <td style={{ width: '45%', textAlign: 'center' }}>
                            <div style={{ fontSize: 13.5 }}>
                              Padang, {formatDate(selectedDetail.tanggal_pengajuan || selectedDetail.created_at)}
                            </div>
                            <div style={{ fontSize: 13.5, marginBottom: 6 }}>Yang mengajukan,</div>

                            <div style={{ height: 80, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {selectedDetail.tanda_tangan ? (
                                <img
                                  src={selectedDetail.tanda_tangan}
                                  alt="Tanda Tangan Pemohon"
                                  style={{ maxHeight: 75, maxWidth: 200, objectFit: 'contain' }}
                                />
                              ) : (
                                <div style={{ fontStyle: 'italic', color: '#94a3b8', fontSize: 12 }}>
                                  (Tanda Tangan Digital)
                                </div>
                              )}
                            </div>

                            <div style={{ fontWeight: 'bold', fontSize: 13.5, marginTop: 4 }}>
                              ( {selectedDetail.anggota?.nama_lengkap || selectedDetail.atas_nama || '...........................................'} )
                            </div>
                            <div style={{ fontSize: 12, color: '#475569' }}>
                              NIP/NIK: {selectedDetail.anggota?.nip_nik || '-'}
                            </div>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>

            {/* MODAL FOOTER WITH OPERATIONAL ACTIONS */}
            <div className="pengunduran-modal-footer screen-only">
              <button
                type="button"
                onClick={() => window.print()}
                className="btn btn-outline"
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <HiOutlinePrinter /> Cetak Surat
              </button>

              {/* MUTATION ACTIONS (BENDAHARA ONLY) */}
              {isBendahara && (selectedDetail.status === 'diajukan' || selectedDetail.status === 'ditinjau') && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setRejectReason('');
                      setRejectModalOpen(true);
                    }}
                    className="btn btn-danger"
                  >
                    Tolak Permohonan
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setApproveNote('');
                      setApproveModalOpen(true);
                    }}
                    className="btn btn-primary"
                    disabled={selectedDetail.kewajiban?.hasKewajiban || selectedDetail.kewajiban_status?.hasKewajiban}
                    title={
                      (selectedDetail.kewajiban?.hasKewajiban || selectedDetail.kewajiban_status?.hasKewajiban)
                        ? 'Tidak dapat disetujui karena masih ada kewajiban aktif'
                        : 'Setujui permohonan pengunduran diri'
                    }
                  >
                    Setujui Pengunduran Diri
                  </button>
                </>
              )}

              {isBendahara && selectedDetail.status === 'disetujui' && !selectedDetail.bukti_transfer && (
                <button
                  type="button"
                  onClick={() => {
                    setTransferFile(null);
                    setUploadModalOpen(true);
                  }}
                  className="btn btn-primary"
                  style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <HiOutlineUpload /> Upload Bukti Transfer
                </button>
              )}

              <button
                type="button"
                onClick={() => setDetailModalOpen(false)}
                className="btn btn-secondary"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: KONFIRMASI APPROVE */}
      {/* ========================================================================= */}
      {approveModalOpen && selectedDetail && (
        <div className="pengunduran-modal-backdrop">
          <div className="pengunduran-modal-card">
            <div className="pengunduran-modal-header">
              <h3 style={{ margin: 0, fontSize: 16, color: '#065f46' }}>
                Konfirmasi Persetujuan Pengunduran Diri
              </h3>
              <button
                type="button"
                onClick={() => setApproveModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748b' }}
              >
                <HiOutlineX />
              </button>
            </div>
            <form onSubmit={handleApproveSubmit}>
              <div className="pengunduran-modal-body">
                <p style={{ fontSize: 13.5, color: '#334155', margin: '0 0 14px' }}>
                  Apakah Anda yakin ingin menyetujui surat permohonan pengunduran diri dari anggota berikut?
                </p>

                <div style={{ background: '#f8fafc', padding: 14, borderRadius: 8, border: '1px solid #e2e8f0', marginBottom: 16 }}>
                  <div className="flex justify-between items-center" style={{ marginBottom: 6 }}>
                    <span style={{ fontSize: 12, color: '#64748b' }}>Nama Anggota:</span>
                    <strong style={{ fontSize: 13.5 }}>{selectedDetail.anggota?.nama_lengkap}</strong>
                  </div>
                  <div className="flex justify-between items-center" style={{ marginBottom: 6 }}>
                    <span style={{ fontSize: 12, color: '#64748b' }}>No. Anggota:</span>
                    <span style={{ fontSize: 13 }}>{selectedDetail.anggota?.no_anggota || '-'}</span>
                  </div>
                  <div className="flex justify-between items-center" style={{ marginBottom: 6 }}>
                    <span style={{ fontSize: 12, color: '#64748b' }}>Rekening Tujuan:</span>
                    <span style={{ fontSize: 13, fontWeight: 500 }}>
                      {selectedDetail.bank_pengembalian} ({selectedDetail.no_rekening_pengembalian})
                    </span>
                  </div>
                  <div className="flex justify-between items-center" style={{ borderTop: '1px solid #cbd5e1', paddingTop: 8, marginTop: 8 }}>
                    <span style={{ fontSize: 12.5, fontWeight: 600, color: '#065f46' }}>Total Dana Pengembalian:</span>
                    <strong style={{ fontSize: 15, color: '#047857' }}>
                      Rp {formatRupiah(selectedDetail.hak_pengembalian?.total_pengembalian || selectedDetail.total_simpanan_dikembalikan)}
                    </strong>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: 12.5 }}>
                    Catatan Persetujuan (Opsional)
                  </label>
                  <textarea
                    className="form-textarea"
                    placeholder="Contoh: Pengajuan disetujui. Menunggu transfer dana simpanan..."
                    value={approveNote}
                    onChange={(e) => setApproveNote(e.target.value)}
                    style={{ minHeight: 70, fontSize: 13 }}
                  ></textarea>
                </div>

                <div style={{ background: '#ecfdf5', padding: '10px 12px', borderRadius: 6, fontSize: 12, color: '#065f46' }}>
                  <HiOutlineInformationCircle style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Setelah disetujui, status anggota menjadi <em>'mengundurkan_diri'</em>. Lakukan transfer manual di luar sistem lalu unggah bukti transfer.
                </div>
              </div>
              <div className="pengunduran-modal-footer">
                <button
                  type="button"
                  onClick={() => setApproveModalOpen(false)}
                  className="btn btn-secondary"
                  disabled={submittingAction}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submittingAction}
                >
                  {submittingAction ? 'Memproses...' : 'Setujui Permohonan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: PENOLAKAN DENGAN ALASAN */}
      {/* ========================================================================= */}
      {rejectModalOpen && selectedDetail && (
        <div className="pengunduran-modal-backdrop">
          <div className="pengunduran-modal-card">
            <div className="pengunduran-modal-header">
              <h3 style={{ margin: 0, fontSize: 16, color: '#991b1b' }}>
                Tolak Permohonan Pengunduran Diri
              </h3>
              <button
                type="button"
                onClick={() => setRejectModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748b' }}
              >
                <HiOutlineX />
              </button>
            </div>
            <form onSubmit={handleRejectSubmit}>
              <div className="pengunduran-modal-body">
                <p style={{ fontSize: 13, color: '#475569', margin: '0 0 12px' }}>
                  Pemohon: <strong>{selectedDetail.anggota?.nama_lengkap}</strong> ({selectedDetail.anggota?.no_anggota || '-'})
                </p>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: 12.5 }}>
                    Alasan / Catatan Penolakan *
                  </label>
                  <textarea
                    className="form-textarea"
                    placeholder="Masukkan alasan penolakan secara jelas (Contoh: Masih terdapat pinjaman aktif yang belum diselesaikan)..."
                    value={rejectReason}
                    onChange={(e) => setRejectReason(e.target.value)}
                    required
                    style={{ minHeight: 90, fontSize: 13 }}
                  ></textarea>
                </div>

                <div style={{ background: '#fef2f2', padding: '10px 12px', borderRadius: 6, fontSize: 12, color: '#991b1b' }}>
                  Permohonan akan ditolak dan notifikasi akan dikirimkan kepada anggota. Status anggota akan tetap berstatus aktif.
                </div>
              </div>
              <div className="pengunduran-modal-footer">
                <button
                  type="button"
                  onClick={() => setRejectModalOpen(false)}
                  className="btn btn-secondary"
                  disabled={submittingAction}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-danger"
                  disabled={submittingAction || !rejectReason.trim()}
                >
                  {submittingAction ? 'Memproses...' : 'Tolak Permohonan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: UPLOAD BUKTI TRANSFER */}
      {/* ========================================================================= */}
      {uploadModalOpen && selectedDetail && (
        <div className="pengunduran-modal-backdrop">
          <div className="pengunduran-modal-card">
            <div className="pengunduran-modal-header">
              <h3 style={{ margin: 0, fontSize: 16, color: '#0f172a' }}>
                Unggah Bukti Transfer Pengembalian Simpanan
              </h3>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: '#64748b' }}
              >
                <HiOutlineX />
              </button>
            </div>
            <form onSubmit={handleUploadTransferSubmit}>
              <div className="pengunduran-modal-body">
                {/* REKENING & NOMINAL BOX */}
                <div style={{ background: '#f0fdf4', padding: 14, borderRadius: 8, border: '1px solid #86efac', marginBottom: 16 }}>
                  <div className="flex justify-between items-center" style={{ marginBottom: 6 }}>
                    <span style={{ fontSize: 12, color: '#166534' }}>Total Dana Ditransfer:</span>
                    <strong style={{ fontSize: 16, color: '#047857' }}>
                      Rp {formatRupiah(selectedDetail.hak_pengembalian?.total_pengembalian || selectedDetail.total_simpanan_dikembalikan)}
                    </strong>
                  </div>
                  <div className="flex justify-between items-center" style={{ marginBottom: 4 }}>
                    <span style={{ fontSize: 12, color: '#166534' }}>Bank & No. Rekening:</span>
                    <span style={{ fontSize: 13, fontWeight: 600 }}>
                      {selectedDetail.bank_pengembalian} - {selectedDetail.no_rekening_pengembalian}
                    </span>
                  </div>
                  <div className="flex justify-between items-center">
                    <span style={{ fontSize: 12, color: '#166534' }}>Atas Nama Rekening:</span>
                    <span style={{ fontSize: 12.5, fontWeight: 500 }}>
                      {selectedDetail.atas_nama || selectedDetail.anggota?.nama_lengkap}
                    </span>
                  </div>
                </div>

                <div className="form-group">
                  <label className="form-label" style={{ fontSize: 12.5 }}>
                    Pilih File Bukti Transfer (JPG / PNG / PDF - Maks. 5MB) *
                  </label>
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/jpg,application/pdf"
                    className="form-input"
                    required
                    onChange={(e) => setTransferFile(e.target.files ? e.target.files[0] : null)}
                    style={{ padding: '8px 10px', fontSize: 13 }}
                  />
                  {transferFile && (
                    <div style={{ marginTop: 6, fontSize: 12, color: '#059669', fontWeight: 500 }}>
                      File terpilih: {transferFile.name} ({(transferFile.size / 1024).toFixed(1)} KB)
                    </div>
                  )}
                </div>

                <div style={{ background: '#f8fafc', padding: '10px 12px', borderRadius: 6, fontSize: 12, color: '#475569', lineHeight: 1.4 }}>
                  <HiOutlineInformationCircle style={{ verticalAlign: 'middle', marginRight: 4 }} />
                  Setelah bukti transfer diunggah, proses pengunduran diri dianggap selesai. Anggota akan menjadi <strong>Nonaktif</strong> dan tanggal keluar akan dicatat secara otomatis.
                </div>
              </div>
              <div className="pengunduran-modal-footer">
                <button
                  type="button"
                  onClick={() => setUploadModalOpen(false)}
                  className="btn btn-secondary"
                  disabled={submittingAction}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={submittingAction || !transferFile}
                >
                  {submittingAction ? 'Mengunggah & Menyelesaikan...' : 'Upload & Selesaikan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DaftarPengunduranPage;
