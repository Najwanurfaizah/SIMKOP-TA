import React, { useState, useEffect } from 'react';
import { anggotaService, pengunduranDiriService, getAuthUploadUrl } from '../../services';
import toast from 'react-hot-toast';
import ApprovalStamp from '../../components/ApprovalStamp';
import ConfirmDialog from '../../components/ConfirmDialog';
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
  HiOutlineRefresh,
  HiOutlineInformationCircle
} from 'react-icons/hi';
import './PengunduranDiri.css';

export interface ProfilAnggota {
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

export interface HakPengembalian {
  simpanan_pokok_lunas?: number;
  simpanan_wajib_lunas?: number;
  simpanan_pokok?: number;
  simpanan_wajib?: number;
  total_pengembalian?: number;
}

export interface KewajibanInfo {
  hasKewajiban: boolean;
  activeLoansCount: number;
  unpaidAngsuransCount: number;
  sisaTagihan: number;
  message?: string;
  activeLoans?: Array<{ pinjaman_id: number; nomor_pinjaman: string; status: string; jumlah_pinjaman: number }>;
  unpaidAngsurans?: Array<{ angsuran_id: number; angsuran_ke: number; total_angsuran: number; jumlah_dibayar: number; status: string }>;
}

export interface PengajuanRecord {
  id: number | string;
  pengunduran_diri_id?: number;
  anggota_id?: number;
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
  created_at?: string;
  hak_pengembalian?: HakPengembalian;
  kewajiban?: KewajibanInfo;
  total_simpanan_dikembalikan?: number;
}

export interface FormPengajuan {
  alasan: string;
  bank_pengembalian: string;
  no_rekening_pengembalian: string;
  atas_nama: string;
  pernyataan_konfirmasi: boolean;
}

const PengunduranDiriPage: React.FC = () => {
  const { user } = useAuth();
  const [loading, setLoading] = useState<boolean>(true);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [showConfirmSubmit, setShowConfirmSubmit] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'form' | 'status' | 'surat_view'>('form');

  // Data states
  const [anggota, setAnggota] = useState<ProfilAnggota | null>(null);
  const [pengajuanList, setPengajuanList] = useState<PengajuanRecord[]>([]);
  const [hakPengembalian, setHakPengembalian] = useState<HakPengembalian | null>(null);
  const [kewajiban, setKewajiban] = useState<KewajibanInfo | null>(null);

  // Form state
  const [form, setForm] = useState<FormPengajuan>({
    alasan: '',
    bank_pengembalian: '',
    no_rekening_pengembalian: '',
    atas_nama: '',
    pernyataan_konfirmasi: false
  });

  useEffect(() => {
    fetchInitialData();
  }, []);

  const fetchInitialData = async () => {
    setLoading(true);
    try {
      // 1. Fetch Profile
      const resProfil = await anggotaService.getProfil();
      const profilData: ProfilAnggota = resProfil.data.anggota || {};
      setAnggota(profilData);

      // 2. Fetch Resignation Status & Calculations
      const resStatus = await pengunduranDiriService.getStatus();
      const list: PengajuanRecord[] = resStatus.data.pengajuan || [];
      setPengajuanList(list);
      setHakPengembalian(resStatus.data.hak_pengembalian || null);
      setKewajiban(resStatus.data.kewajiban || null);

      // Pre-fill form
      setForm((prev) => ({
        ...prev,
        bank_pengembalian: prev.bank_pengembalian || profilData.bank || 'Bank Nagari',
        no_rekening_pengembalian: prev.no_rekening_pengembalian || profilData.no_rekening || '',
        atas_nama: prev.atas_nama || profilData.nama_lengkap || ''
      }));

      // Set active tab based on active submission
      const hasActive = list.some(
        (p) => p.status === 'diajukan' || p.status === 'ditinjau' || p.status === 'disetujui'
      );
      if (hasActive) {
        setActiveTab('status');
      } else {
        setActiveTab('form');
      }
    } catch (err: any) {
      console.error('Fetch error:', err);
      toast.error('Gagal memuat data pengunduran diri');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // 1. Validasi Anggota Aktif
    if (anggota?.status_keanggotaan !== 'aktif') {
      toast.error('Hanya anggota berstatus aktif yang dapat mengajukan pengunduran diri.');
      return;
    }

    // 2. Validasi Kewajiban
    if (kewajiban?.hasKewajiban) {
      toast.error('Pengajuan tidak dapat diproses karena Anda masih memiliki kewajiban pinjaman/angsuran aktif.');
      return;
    }

    // 3. Validasi Form
    if (!form.alasan.trim()) {
      toast.error('Mohon isi alasan pengunduran diri.');
      return;
    }
    if (!form.bank_pengembalian.trim()) {
      toast.error('Mohon isi nama bank tujuan pengembalian.');
      return;
    }
    if (!form.no_rekening_pengembalian.trim()) {
      toast.error('Mohon isi nomor rekening pengembalian.');
      return;
    }
    if (!form.atas_nama.trim()) {
      toast.error('Mohon isi atas nama pemilik rekening.');
      return;
    }
    if (!form.pernyataan_konfirmasi) {
      toast.error('Mohon konfirmasi persetujuan elektronik pernyataan pengunduran diri.');
      return;
    }

    setShowConfirmSubmit(true);
  };

  const executeSubmit = async () => {
    setSubmitting(true);
    try {
      const payload = {
        alasan: form.alasan.trim(),
        bank_pengembalian: form.bank_pengembalian.trim(),
        no_rekening_pengembalian: form.no_rekening_pengembalian.trim(),
        atas_nama: form.atas_nama.trim(),
        persetujuan_pemohon: true
      };

      const res = await pengunduranDiriService.ajukan(payload);
      toast.success(res.data.message || 'Surat permohonan pengunduran diri berhasil dikirim.');
      setShowConfirmSubmit(false);

      // Refresh data and switch to status view
      await fetchInitialData();
      setActiveTab('status');
    } catch (err: any) {
      console.error('Submit error:', err);
      const errMsg = err.response?.data?.message || 'Gagal mengirim permohonan pengunduran diri.';
      toast.error(errMsg);
    } finally {
      setSubmitting(false);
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

  const formatTodayDate = (): string => {
    const d = new Date();
    const months = [
      'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
      'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
    ];
    return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const activePengajuan = pengajuanList.find(
    (p) => p.status === 'diajukan' || p.status === 'ditinjau' || p.status === 'disetujui'
  ) || pengajuanList[0] || null;

  const hasActiveSubmission = !!activePengajuan && (activePengajuan.status === 'diajukan' || activePengajuan.status === 'ditinjau' || activePengajuan.status === 'disetujui');

  if (loading) {
    return (
      <div className="loading-page">
        <div className="spinner"></div>
      </div>
    );
  }

  return (
    <div className="pengunduran-container">
      {/* PAGE HEADER */}
      <div className="page-header flex justify-between items-center screen-only">
        <div>
          <h1 className="page-title">Pengunduran Diri Anggota</h1>
          <p className="page-subtitle">
            Surat Permohonan Pengunduran Diri resmi KPRI Fakultas Teknik Universitas Andalas
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          {hasActiveSubmission && (
            <>
              <button
                type="button"
                onClick={() => setActiveTab('status')}
                className={`btn ${activeTab === 'status' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <HiOutlineClock /> Status Permohonan
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('surat_view')}
                className={`btn ${activeTab === 'surat_view' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ display: 'flex', alignItems: 'center', gap: 6 }}
              >
                <HiOutlineDocumentText /> Lihat Surat Permohonan
              </button>
            </>
          )}
          {activeTab === 'surat_view' && (
            <button
              type="button"
              onClick={() => window.print()}
              className="btn btn-outline"
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <HiOutlinePrinter /> Cetak Surat
            </button>
          )}
          {!hasActiveSubmission && (
            <button
              type="button"
              onClick={() => fetchInitialData()}
              className="btn btn-secondary"
              style={{ display: 'flex', alignItems: 'center', gap: 6 }}
            >
              <HiOutlineRefresh /> Refresh Data
            </button>
          )}
        </div>
      </div>

      {/* ========================================================================= */}
      {/* VIEW 1: STATUS TRACKING (JIKA SUDAH PERNAH SUBMIT / MEMILIKI PENGAJUAN) */}
      {/* ========================================================================= */}
      {activeTab === 'status' && activePengajuan && (
        <div className="screen-only">
          {/* BANNER STATUS */}
          {activePengajuan.status === 'diajukan' && (
            <div className="card" style={{ marginBottom: 24, borderLeft: '4px solid #3b82f6' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <HiOutlineClock style={{ fontSize: 28, color: '#3b82f6', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <h3 style={{ fontSize: 16, color: '#1e3a8a', margin: '0 0 4px' }}>
                    Permohonan Telah Diajukan (Menunggu Review Bendahara)
                  </h3>
                  <p style={{ color: '#475569', fontSize: 13.5, margin: 0 }}>
                    Surat permohonan pengunduran diri Anda telah berhasil dikirim pada tanggal{' '}
                    <strong>{formatDate(activePengajuan.tanggal_pengajuan || activePengajuan.created_at)}</strong>.
                    Bendahara koperasi akan melakukan verifikasi berkas dan pengecekan kewajiban sistem.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activePengajuan.status === 'ditinjau' && (
            <div className="card" style={{ marginBottom: 24, borderLeft: '4px solid #f59e0b' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <HiOutlineClock style={{ fontSize: 28, color: '#f59e0b', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <h3 style={{ fontSize: 16, color: '#92400e', margin: '0 0 4px' }}>
                    Permohonan Sedang Ditinjau oleh Bendahara
                  </h3>
                  <p style={{ color: '#475569', fontSize: 13.5, margin: 0 }}>
                    Bendahara sedang memverifikasi data dan memeriksa rekapitulasi simpanan pokok serta wajib Anda.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activePengajuan.status === 'disetujui' && !activePengajuan.bukti_transfer && (
            <div className="card" style={{ marginBottom: 24, borderLeft: '4px solid #10b981' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <HiOutlineCheckCircle style={{ fontSize: 28, color: '#10b981', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <h3 style={{ fontSize: 16, color: '#065f46', margin: '0 0 4px' }}>
                    Permohonan Disetujui — Menunggu Transfer Pengembalian Dana
                  </h3>
                  <p style={{ color: '#475569', fontSize: 13.5, margin: 0 }}>
                    Permohonan pengunduran diri Anda telah <strong>DISETUJUI</strong> oleh Bendahara pada tanggal{' '}
                    <strong>{formatDate(activePengajuan.tanggal_persetujuan)}</strong>.
                    Saat ini proses pengembalian dana simpanan sebesar{' '}
                    <strong style={{ color: '#059669' }}>
                      Rp {formatRupiah(activePengajuan.hak_pengembalian?.total_pengembalian || activePengajuan.total_simpanan_dikembalikan || hakPengembalian?.total_pengembalian)}
                    </strong>{' '}
                    sedang dipersiapkan untuk ditransfer ke rekening{' '}
                    <strong>{activePengajuan.bank_pengembalian} ({activePengajuan.no_rekening_pengembalian})</strong> oleh Bendahara di luar sistem.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activePengajuan.status === 'disetujui' && activePengajuan.bukti_transfer && (
            <div className="card" style={{ marginBottom: 24, borderLeft: '4px solid #059669', background: '#f0fdf4' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <HiOutlineCheckCircle style={{ fontSize: 32, color: '#059669', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <h3 style={{ fontSize: 16, color: '#064e3b', margin: '0 0 4px' }}>
                    Proses Pengunduran Diri Selesai
                  </h3>
                  <p style={{ color: '#166534', fontSize: 13.5, margin: '0 0 8px' }}>
                    Pengembalian dana simpanan telah berhasil ditransfer oleh Bendahara dan bukti transfer telah diunggah ke sistem.
                    Terima kasih atas dedikasi dan kebersamaan Anda selama menjadi anggota KPRI Fakultas Teknik Universitas Andalas.
                  </p>
                  <a
                    href={getAuthUploadUrl(`lainnya/${activePengajuan.bukti_transfer}`)}
                    target="_blank"
                    rel="noreferrer"
                    className="btn btn-outline btn-sm"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, marginTop: 4 }}
                  >
                    <HiOutlineDownload /> Unduh / Lihat Bukti Transfer
                  </a>
                </div>
              </div>
            </div>
          )}

          {activePengajuan.status === 'ditolak' && (
            <div className="card" style={{ marginBottom: 24, borderLeft: '4px solid #ef4444', background: '#fef2f2' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <HiOutlineXCircle style={{ fontSize: 30, color: '#dc2626', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <h3 style={{ fontSize: 16, color: '#991b1b', margin: '0 0 4px' }}>
                    Permohonan Pengunduran Diri Ditolak
                  </h3>
                  <p style={{ color: '#7f1d1d', fontSize: 13.5, margin: '0 0 6px' }}>
                    <strong>Catatan Penolakan Bendahara:</strong> {activePengajuan.catatan || 'Tidak memenuhi persyaratan pengunduran diri.'}
                  </p>
                  <p style={{ color: '#7f1d1d', fontSize: 12, margin: '0 0 12px' }}>
                    Ditinjau pada: {formatDate(activePengajuan.tanggal_persetujuan)}
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('form')}
                    className="btn btn-danger btn-sm"
                    style={{ fontSize: 12 }}
                  >
                    Ajukan Permohonan Baru
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* STEPPER PROGRESS */}
          <div className="card" style={{ marginBottom: 24 }}>
            <h3 className="card-title" style={{ fontSize: 15, marginBottom: 16 }}>
              Tahapan Proses Pengunduran Diri
            </h3>

            <div className="stepper-container">
              {/* Step 1 */}
              <div className={`stepper-step ${activePengajuan ? 'completed' : ''}`}>
                <div className="stepper-circle">✓</div>
                <div className="stepper-label">
                  <strong>1. Diajukan</strong>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>{formatDate(activePengajuan.tanggal_pengajuan || activePengajuan.created_at)}</div>
                </div>
              </div>

              {/* Step 2 */}
              <div
                className={`stepper-step ${
                  activePengajuan.status === 'ditinjau'
                    ? 'active'
                    : activePengajuan.status === 'disetujui'
                    ? 'completed'
                    : activePengajuan.status === 'ditolak'
                    ? 'completed'
                    : ''
                }`}
              >
                <div className="stepper-circle">
                  {activePengajuan.status === 'disetujui' ? '✓' : activePengajuan.status === 'ditolak' ? '✕' : '2'}
                </div>
                <div className="stepper-label">
                  <strong>2. Review Bendahara</strong>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>
                    {activePengajuan.status === 'ditinjau' ? 'Sedang Ditinjau' : activePengajuan.status === 'diajukan' ? 'Menunggu' : 'Selesai'}
                  </div>
                </div>
              </div>

              {/* Step 3 */}
              <div
                className={`stepper-step ${
                  activePengajuan.status === 'disetujui' && !activePengajuan.bukti_transfer
                    ? 'active'
                    : activePengajuan.status === 'disetujui' && activePengajuan.bukti_transfer
                    ? 'completed'
                    : ''
                }`}
              >
                <div className="stepper-circle">
                  {activePengajuan.status === 'disetujui' && activePengajuan.bukti_transfer ? '✓' : '3'}
                </div>
                <div className="stepper-label">
                  <strong>3. Persetujuan</strong>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>
                    {activePengajuan.status === 'disetujui' ? formatDate(activePengajuan.tanggal_persetujuan) : '-'}
                  </div>
                </div>
              </div>

              {/* Step 4 */}
              <div className={`stepper-step ${activePengajuan.bukti_transfer ? 'completed active' : ''}`}>
                <div className="stepper-circle">
                  {activePengajuan.bukti_transfer ? '✓' : '4'}
                </div>
                <div className="stepper-label">
                  <strong>4. Transfer Simpanan</strong>
                  <div style={{ fontSize: 11, color: '#94a3b8' }}>
                    {activePengajuan.bukti_transfer ? 'Dana Ditransfer' : 'Menunggu Transfer'}
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* DETAIL RINGKASAN PENGAJUAN CARD */}
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="flex justify-between items-center" style={{ marginBottom: 16 }}>
              <h3 className="card-title" style={{ fontSize: 15, margin: 0 }}>
                Rincian Surat Permohonan yang Dikirim
              </h3>
              <button
                type="button"
                onClick={() => setActiveTab('surat_view')}
                className="btn btn-outline btn-sm"
                style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12 }}
              >
                <HiOutlineDocumentText /> Lihat Format Surat Resmi
              </button>
            </div>

            <div className="grid grid-2" style={{ rowGap: 14 }}>
              <div>
                <span style={{ fontSize: 12, color: '#64748b' }}>Nama Pemohon</span>
                <div style={{ fontSize: 14, fontWeight: 600 }}>{anggota?.nama_lengkap}</div>
              </div>
              <div>
                <span style={{ fontSize: 12, color: '#64748b' }}>No. Anggota / NIP</span>
                <div style={{ fontSize: 14 }}>{anggota?.no_anggota || '-'} / {anggota?.nip_nik}</div>
              </div>

              <div style={{ gridColumn: 'span 2' }}>
                <span style={{ fontSize: 12, color: '#64748b' }}>Alasan Pengunduran Diri</span>
                <div style={{ fontSize: 13.5, background: '#f8fafc', padding: '10px 12px', borderRadius: 6, marginTop: 4 }}>
                  {activePengajuan.alasan}
                </div>
              </div>

              <div>
                <span style={{ fontSize: 12, color: '#64748b' }}>Bank Tujuan Pengembalian</span>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{activePengajuan.bank_pengembalian || '-'}</div>
              </div>
              <div>
                <span style={{ fontSize: 12, color: '#64748b' }}>Nomor Rekening Pengembalian</span>
                <div style={{ fontSize: 14, fontWeight: 500 }}>{activePengajuan.no_rekening_pengembalian || '-'}</div>
              </div>

              <div>
                <span style={{ fontSize: 12, color: '#64748b' }}>Hak Pengembalian Simpanan Pokok</span>
                <div style={{ fontSize: 14, fontWeight: 600 }}>
                  Rp {formatRupiah(activePengajuan.hak_pengembalian?.simpanan_pokok_lunas || hakPengembalian?.simpanan_pokok_lunas)}
                </div>
              </div>
              <div>
                <span style={{ fontSize: 12, color: '#64748b' }}>Hak Pengembalian Simpanan Wajib</span>
                <div style={{ fontSize: 14, fontWeight: 600 }}>
                  Rp {formatRupiah(activePengajuan.hak_pengembalian?.simpanan_wajib_lunas || hakPengembalian?.simpanan_wajib_lunas)}
                </div>
              </div>

              <div style={{ gridColumn: 'span 2', background: '#ecfdf5', padding: '12px 16px', borderRadius: 8, border: '1px solid #a7f3d0' }}>
                <div className="flex justify-between items-center">
                  <span style={{ fontSize: 13.5, fontWeight: 600, color: '#065f46' }}>Total Dana yang Dikembalikan:</span>
                  <span style={{ fontSize: 16, fontWeight: 'bold', color: '#047857' }}>
                    Rp {formatRupiah(activePengajuan.hak_pengembalian?.total_pengembalian || activePengajuan.total_simpanan_dikembalikan || hakPengembalian?.total_pengembalian)}
                  </span>
                </div>
              </div>

              {activePengajuan.catatan && (
                <div style={{ gridColumn: 'span 2' }}>
                  <span style={{ fontSize: 12, color: '#64748b' }}>Catatan Bendahara</span>
                  <div style={{ fontSize: 13, background: '#f1f5f9', padding: '8px 12px', borderRadius: 6, marginTop: 4, fontStyle: 'italic' }}>
                    "{activePengajuan.catatan}"
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* VIEW 2: DIGITAL OFFICIAL LETTER (FORMULIR RESMI KPRI FT UNAND) */}
      {/* ========================================================================= */}
      {(activeTab === 'form' || activeTab === 'surat_view') && (
        <div>
          {/* NOTICE BANNER JIKA DALAM MODE EDIT FORM & MEMILIKI KEWAJIBAN */}
          {activeTab === 'form' && kewajiban?.hasKewajiban && (
            <div className="card screen-only" style={{ marginBottom: 20, borderLeft: '4px solid #ef4444', background: '#fef2f2' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
                <HiOutlineExclamationCircle style={{ fontSize: 26, color: '#dc2626', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <h4 style={{ color: '#991b1b', margin: '0 0 4px', fontSize: 15 }}>
                    Perhatian: Pengunduran Diri Belum Dapat Diajukan
                  </h4>
                  <p style={{ color: '#7f1d1d', fontSize: 13, margin: '0 0 6px' }}>
                    {kewajiban.message}
                  </p>
                  <p style={{ color: '#7f1d1d', fontSize: 12, margin: 0 }}>
                    Sesuai dengan Anggaran Dasar & Rumah Tangga KPRI FT UNAND, anggota wajib menyelesaikan seluruh pinjaman aktif dan melunasi tagihan angsuran sebelum surat permohonan pengunduran diri dapat diajukan.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* SURAT PERMOHONAN PAPER SHEET */}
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

            {/* FORM CONTAINER */}
            <form onSubmit={handleSubmit}>
              {/* BAGIAN 1 — IDENTITAS PEMOHON */}
              <div className="surat-section-title">Yang bertanda tangan di bawah ini:</div>

              <table className="surat-info-table">
                <tbody>
                  <tr>
                    <td className="surat-label-col">Nama Lengkap</td>
                    <td className="surat-colon-col">:</td>
                    <td className="surat-value-col" style={{ fontWeight: 'bold' }}>
                      {anggota?.nama_lengkap || '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="surat-label-col">NIP / NIK</td>
                    <td className="surat-colon-col">:</td>
                    <td className="surat-value-col">{anggota?.nip_nik || '-'}</td>
                  </tr>
                  <tr>
                    <td className="surat-label-col">No. Anggota</td>
                    <td className="surat-colon-col">:</td>
                    <td className="surat-value-col">{anggota?.no_anggota || 'Anggota KPRI FT'}</td>
                  </tr>
                  <tr>
                    <td className="surat-label-col">Tempat / Tanggal Lahir</td>
                    <td className="surat-colon-col">:</td>
                    <td className="surat-value-col">
                      {anggota?.tempat_lahir || '-'}
                      {anggota?.tanggal_lahir ? `, ${formatDate(anggota.tanggal_lahir)}` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td className="surat-label-col">Jenis Kelamin</td>
                    <td className="surat-colon-col">:</td>
                    <td className="surat-value-col">
                      {anggota?.jenis_kelamin === 'L' ? 'Laki-laki' : anggota?.jenis_kelamin === 'P' ? 'Perempuan' : '-'}
                    </td>
                  </tr>
                  <tr>
                    <td className="surat-label-col">Pekerjaan / Jabatan</td>
                    <td className="surat-colon-col">:</td>
                    <td className="surat-value-col">
                      {anggota?.jabatan || anggota?.status_kepegawaian?.toUpperCase() || '-'}
                      {anggota?.pangkat_golongan ? ` (${anggota.pangkat_golongan})` : ''}
                    </td>
                  </tr>
                  <tr>
                    <td className="surat-label-col">Unit Kerja</td>
                    <td className="surat-colon-col">:</td>
                    <td className="surat-value-col">{anggota?.unit_kerja || 'Fakultas Teknik Universitas Andalas'}</td>
                  </tr>
                  <tr>
                    <td className="surat-label-col">Alamat Rumah</td>
                    <td className="surat-colon-col">:</td>
                    <td className="surat-value-col">{anggota?.alamat || '-'}</td>
                  </tr>
                </tbody>
              </table>

              {/* BAGIAN 2 — PERNYATAAN PENGUNDURAN DIRI */}
              <div style={{ fontSize: 13.5, marginBottom: 8, lineHeight: 1.5, textAlign: 'justify' }}>
                Dengan ini saya mengajukan pengunduran diri sebagai anggota Koperasi Pegawai Republik Indonesia (KPRI) Fakultas Teknik Universitas Andalas karena:
              </div>

              {activeTab === 'form' ? (
                <div style={{ marginBottom: 14 }}>
                  <textarea
                    name="alasan"
                    className="surat-textarea-input"
                    value={form.alasan}
                    onChange={(e) => setForm({ ...form, alasan: e.target.value })}
                    placeholder="Tuliskan alasan pengunduran diri Anda secara lengkap dan jelas (Contoh: Pensiun, Pindah instansi kerja, Keperluan pribadi)..."
                    required
                  ></textarea>
                </div>
              ) : (
                <div style={{ background: '#f8fafc', padding: '10px 14px', border: '1px solid #cbd5e1', borderRadius: 4, marginBottom: 14, fontSize: 13.5, fontStyle: 'italic' }}>
                  "{activePengajuan?.alasan || '-'}"
                </div>
              )}

              {/* BAGIAN 3 — PERNYATAAN KEWAJIBAN */}
              <div style={{ fontSize: 13.5, marginBottom: 8, lineHeight: 1.5, textAlign: 'justify' }}>
                Pada saat surat permohonan ini ditandatangani, saya menyatakan bahwa saya{' '}
                <strong>{kewajiban?.hasKewajiban ? '[ MEMPUNYAI ]' : '[ TIDAK MEMPUNYAI ]'}</strong> kewajiban membayar sejumlah uang kepada Koperasi Fakultas Teknik Universitas Andalas.
              </div>

              {/* STATUS KEWAJIBAN LIVE BOX */}
              <div className={`kewajiban-box ${kewajiban?.hasKewajiban ? 'kewajiban-box-warning' : 'kewajiban-box-clean'}`}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 'bold', marginBottom: 4 }}>
                  {kewajiban?.hasKewajiban ? (
                    <>
                      <HiOutlineExclamationCircle style={{ fontSize: 18 }} /> Status Kewajiban: Masih Memiliki Kewajiban Aktif
                    </>
                  ) : (
                    <>
                      <HiOutlineShieldCheck style={{ fontSize: 18 }} /> Status Kewajiban: Bersih / Bebas Kewajiban
                    </>
                  )}
                </div>
                <div style={{ fontSize: 12.5 }}>
                  {kewajiban?.hasKewajiban
                    ? kewajiban.message
                    : 'Berdasarkan data sistem koperasi, Anda tidak memiliki pinjaman aktif, pinjaman dalam proses, maupun tagihan angsuran yang tertunggak.'}
                </div>
              </div>

              {/* BAGIAN 4 — REKENING PENGEMBALIAN */}
              <div style={{ fontSize: 13.5, margin: '14px 0 8px', lineHeight: 1.5 }}>
                Untuk itu mohon uang simpanan saya ditransfer ke rekening:
              </div>

              {activeTab === 'form' ? (
                <div style={{ background: '#f8fafc', border: '1px solid #cbd5e1', borderRadius: 6, padding: '14px 16px', marginBottom: 16 }}>
                  <div className="grid grid-2" style={{ gap: 12 }}>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                        Nama Bank Tujuan *
                      </label>
                      <input
                        type="text"
                        className="surat-field-input"
                        placeholder="Contoh: Bank Nagari / BNI / Mandiri"
                        value={form.bank_pengembalian}
                        onChange={(e) => setForm({ ...form, bank_pengembalian: e.target.value })}
                        required
                      />
                    </div>
                    <div>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                        Nomor Rekening *
                      </label>
                      <input
                        type="text"
                        className="surat-field-input"
                        placeholder="Contoh: 11000210054321"
                        value={form.no_rekening_pengembalian}
                        onChange={(e) => setForm({ ...form, no_rekening_pengembalian: e.target.value })}
                        required
                      />
                    </div>
                    <div style={{ gridColumn: 'span 2' }}>
                      <label style={{ display: 'block', fontSize: 12, fontWeight: 600, color: '#334155', marginBottom: 4 }}>
                        Atas Nama Rekening *
                      </label>
                      <input
                        type="text"
                        className="surat-field-input"
                        placeholder="Sesuai nama pada buku tabungan"
                        value={form.atas_nama}
                        onChange={(e) => setForm({ ...form, atas_nama: e.target.value })}
                        required
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse', marginBottom: 14, marginLeft: 15 }}>
                  <tbody>
                    <tr>
                      <td style={{ width: 140, padding: '2px 0', fontSize: 13.5 }}>Nama Bank</td>
                      <td style={{ width: 15, padding: '2px 0', fontSize: 13.5 }}>:</td>
                      <td style={{ fontWeight: 600, padding: '2px 0', fontSize: 13.5 }}>{activePengajuan?.bank_pengembalian || '-'}</td>
                    </tr>
                    <tr>
                      <td style={{ padding: '2px 0', fontSize: 13.5 }}>Nomor Rekening</td>
                      <td style={{ padding: '2px 0', fontSize: 13.5 }}>:</td>
                      <td style={{ fontWeight: 600, padding: '2px 0', fontSize: 13.5 }}>{activePengajuan?.no_rekening_pengembalian || '-'}</td>
                    </tr>
                    <tr>
                      <td style={{ padding: '2px 0', fontSize: 13.5 }}>Atas Nama</td>
                      <td style={{ padding: '2px 0', fontSize: 13.5 }}>:</td>
                      <td style={{ fontWeight: 600, padding: '2px 0', fontSize: 13.5 }}>{activePengajuan?.atas_nama || anggota?.nama_lengkap || '-'}</td>
                    </tr>
                  </tbody>
                </table>
              )}

              {/* BAGIAN 5 — RINGKASAN HAK PENGEMBALIAN */}
              <div className="refund-summary-card">
                <div style={{ fontSize: 13.5, fontWeight: 'bold', marginBottom: 8, color: '#0f172a' }}>
                  Ringkasan Hak Pengembalian Simpanan
                </div>
                <table className="refund-table">
                  <tbody>
                    <tr>
                      <td style={{ width: '60%' }}>Simpanan Pokok (Lunas)</td>
                      <td style={{ width: '5%' }}>: Rp</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatRupiah(hakPengembalian?.simpanan_pokok_lunas || activePengajuan?.hak_pengembalian?.simpanan_pokok_lunas)}
                      </td>
                    </tr>
                    <tr>
                      <td>Simpanan Wajib (Lunas)</td>
                      <td>: Rp</td>
                      <td style={{ textAlign: 'right', fontWeight: 600 }}>
                        {formatRupiah(hakPengembalian?.simpanan_wajib_lunas || activePengajuan?.hak_pengembalian?.simpanan_wajib_lunas)}
                      </td>
                    </tr>
                    <tr style={{ borderTop: '1.5px solid #000', fontWeight: 'bold' }}>
                      <td style={{ paddingTop: 6, fontSize: 14 }}>Total Hak Pengembalian Simpanan</td>
                      <td style={{ paddingTop: 6, fontSize: 14 }}>: Rp</td>
                      <td style={{ paddingTop: 6, fontSize: 14, textAlign: 'right', color: '#047857' }}>
                        {formatRupiah(hakPengembalian?.total_pengembalian || activePengajuan?.hak_pengembalian?.total_pengembalian || activePengajuan?.total_simpanan_dikembalikan)}
                      </td>
                    </tr>
                  </tbody>
                </table>
                <div style={{ fontSize: 11, color: '#64748b', marginTop: 8, fontStyle: 'italic' }}>
                  * Total pengembalian dihitung otomatis oleh sistem koperasi dari simpanan pokok dan wajib yang telah berstatus lunas.
                </div>
              </div>

              <div style={{ fontSize: 13.5, margin: '14px 0 10px', lineHeight: 1.5 }}>
                Demikian surat permohonan ini saya sampaikan dengan sebenar-benarnya agar dapat diproses sebagaimana mestinya.
              </div>

              {/* CHECKBOX KONFIRMASI PEMOHON (MODE FORM) */}
              {activeTab === 'form' && (
                <div style={{ background: '#f1f5f9', border: '1px solid #cbd5e1', borderRadius: 6, padding: '10px 14px', margin: '14px 0' }}>
                  <label style={{ display: 'flex', alignItems: 'flex-start', gap: 10, cursor: 'pointer', fontSize: 13 }}>
                    <input
                      type="checkbox"
                      checked={form.pernyataan_konfirmasi}
                      onChange={(e) => setForm({ ...form, pernyataan_konfirmasi: e.target.checked })}
                      style={{ marginTop: 2 }}
                    />
                    <span>
                      Saya menyatakan bahwa data dan informasi yang saya cantumkan dalam surat permohonan ini adalah benar dan saya menyetujui proses penutupan keanggotaan setelah seluruh simpanan dikembalikan.
                    </span>
                  </label>
                </div>
              )}

              {/* BAGIAN 6 & 7 — TANGGAL & PERSETUJUAN ELEKTRONIK */}
              <table style={{ width: '100%', borderCollapse: 'collapse', marginTop: 18, marginBottom: 20 }}>
                <tbody>
                  <tr>
                    <td style={{ width: '55%' }}></td>
                    <td style={{ width: '45%', textAlign: 'center' }}>
                      <div style={{ fontSize: 13.5 }}>
                        Padang, {activeTab === 'form' ? formatTodayDate() : formatDate(activePengajuan?.tanggal_pengajuan || activePengajuan?.created_at)}
                      </div>
                      <div style={{ fontSize: 13.5, marginBottom: 8 }}>Yang mengajukan,</div>

                      {activeTab === 'form' ? (
                        <div style={{ margin: '10px 0' }}>
                          {form.pernyataan_konfirmasi ? (
                            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                              <ApprovalStamp label="Disetujui secara elektronik" date={new Date()} />
                              <button
                                type="button"
                                onClick={() => setForm({ ...form, pernyataan_konfirmasi: false })}
                                className="btn btn-secondary btn-sm screen-only"
                                style={{ fontSize: 11, padding: '3px 8px' }}
                              >
                                Batalkan Persetujuan
                              </button>
                            </div>
                          ) : (
                            <div className="screen-only">
                              <button
                                type="button"
                                onClick={() => setForm({ ...form, pernyataan_konfirmasi: true })}
                                className="btn btn-primary btn-sm"
                                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12.5 }}
                              >
                                <HiOutlineCheckCircle size={16} /> Disetujui (Konfirmasi Pemohon)
                              </button>
                              <div style={{ fontSize: 11, color: '#64748b', marginTop: 4 }}>
                                Klik tombol di atas atau centang pernyataan untuk menyetujui secara elektronik.
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        <div style={{ margin: '10px 0', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <ApprovalStamp
                            label="Disetujui secara elektronik"
                            date={activePengajuan?.tanggal_pengajuan || activePengajuan?.created_at}
                          />
                        </div>
                      )}

                      <div style={{ fontWeight: 'bold', fontSize: 13.5, marginTop: 6 }}>
                        ( {anggota?.nama_lengkap || '...........................................'} )
                      </div>
                      <div style={{ fontSize: 12, color: '#475569' }}>
                        NIP/NIK: {anggota?.nip_nik || '-'}
                      </div>
                    </td>
                  </tr>
                </tbody>
              </table>

              <div style={{ fontSize: 11, color: '#64748b', fontStyle: 'italic', textAlign: 'center', borderTop: '1px dashed #cbd5e1', paddingTop: 8 }}>
                Dokumen ini disetujui secara elektronik melalui sistem SIMKOP FT UNAND dan sah tanpa tanda tangan basah.
              </div>

              {/* SUBMIT BUTTON (HANYA MUNCUL PADA MODE FORM) */}
              {activeTab === 'form' && (
                <div className="screen-only" style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid #e2e8f0' }}>
                  <div className="flex gap-12 items-center">
                    <button
                      type="submit"
                      className="btn btn-danger"
                      disabled={submitting || (kewajiban?.hasKewajiban ?? false)}
                      style={{ padding: '10px 24px', fontSize: 14, fontWeight: 600 }}
                    >
                      {submitting ? (
                        <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                          <span className="spinner spinner-sm"></span> Mengirim Permohonan...
                        </span>
                      ) : (
                        'Kirim Surat Permohonan Pengunduran Diri'
                      )}
                    </button>
                    {hasActiveSubmission && (
                      <button
                        type="button"
                        onClick={() => setActiveTab('status')}
                        className="btn btn-secondary"
                      >
                        Batal
                      </button>
                    )}
                  </div>
                </div>
              )}
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={showConfirmSubmit}
        variant="danger"
        title="Kirim Permohonan Pengunduran Diri?"
        description="Apakah Anda yakin ingin mengirim surat permohonan pengunduran diri ini? Tindakan ini akan diproses secara resmi oleh Pengurus/Bendahara Koperasi."
        confirmText="Ya, Kirim Permohonan"
        cancelText="Batal"
        loading={submitting}
        onConfirm={executeSubmit}
        onCancel={() => setShowConfirmSubmit(false)}
      />
    </div>
  );
};

export default PengunduranDiriPage;
