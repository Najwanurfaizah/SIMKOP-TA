import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { angsuranService, pinjamanService, getAuthUploadUrl } from '../../services';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { 
  HiOutlinePrinter, 
  HiOutlineDocumentText, 
  HiOutlineUpload, 
  HiOutlineTrash,
  HiOutlineArrowLeft,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineClock,
  HiOutlineCash,
  HiOutlineX,
  HiOutlineRefresh
} from 'react-icons/hi';
import FormulirPinjamanPrintable from '../../components/FormulirPinjamanPrintable';
import ApprovalStamp from '../../components/ApprovalStamp';
import { getPaymentTypeLabel } from '../angsuran/MonitoringAngsuranPage';
import type { 
  DetailPinjaman, 
  DetailAngsuran, 
  DetailPencairan, 
  DetailApprover, 
  DetailAnggotaPinjaman,
  DetailTransaksi,
  DetailTransaksiUser,
  PreviewPencairanPerpanjangan
} from '../../types';

export type { 
  DetailPinjaman, 
  DetailAngsuran, 
  DetailPencairan, 
  DetailApprover, 
  DetailAnggotaPinjaman,
  DetailTransaksi,
  DetailTransaksiUser
};

const DetailPinjamanPage = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [pinjaman, setPinjaman] = useState<DetailPinjaman | null>(null);
  const [previewPencairan, setPreviewPencairan] = useState<PreviewPencairanPerpanjangan | null>(null);
  const [refreshingPreview, setRefreshingPreview] = useState(false);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [activeTab, setActiveTab] = useState<'ringkasan' | 'formulir'>('ringkasan');
  
  // Bendahara form states
  const [catatan, setCatatan] = useState('');
  const [bankTujuan, setBankTujuan] = useState('');
  const [noRekeningTujuan, setNoRekeningTujuan] = useState('');
  const [keteranganPencairan, setKeteranganPencairan] = useState('');
  const [buktiFile, setBuktiFile] = useState<File | null>(null);
  const [buktiPreview, setBuktiPreview] = useState<string | null>(null);
  const buktiInputRef = useRef<HTMLInputElement>(null);

  // Payment Modal State for Bendahara
  const [payModalAngsuran, setPayModalAngsuran] = useState<DetailAngsuran | null>(null);
  const [payAmount, setPayAmount] = useState<number | ''>('');
  const [payType, setPayType] = useState<'potongan_gaji' | 'manual_tunai' | 'transfer_manual'>('potongan_gaji');
  const [payDate, setPayDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [payKeterangan, setPayKeterangan] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);

  // Early Payoff (Pelunasan Dipercepat) Modal State for Bendahara
  const [showEarlyPayoffModal, setShowEarlyPayoffModal] = useState(false);
  const [earlyPayoffType, setEarlyPayoffType] = useState<'transfer_manual' | 'setoran_tunai' | 'potongan_gaji'>('transfer_manual');
  const [earlyPayoffDate, setEarlyPayoffDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [earlyPayoffKeterangan, setEarlyPayoffKeterangan] = useState('');
  const [submittingEarlyPayoff, setSubmittingEarlyPayoff] = useState(false);

  const handleEarlyPayoffSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pinjaman) return;
    setSubmittingEarlyPayoff(true);
    try {
      const res = await pinjamanService.pelunasanDipercepat(pinjaman.pinjaman_id || id || '', {
        payment_type: earlyPayoffType,
        tanggal_bayar: earlyPayoffDate,
        keterangan: earlyPayoffKeterangan
      });
      toast.success(res.data?.message || 'Pelunasan dipercepat berhasil dicatat.');
      setShowEarlyPayoffModal(false);
      setEarlyPayoffKeterangan('');
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mencatat pelunasan dipercepat.');
    } finally {
      setSubmittingEarlyPayoff(false);
    }
  };

  const openPayModal = (ang: DetailAngsuran) => {
    const sisa = Math.max(0, Math.round((parseFloat(String(ang.total_angsuran)) - parseFloat(String(ang.jumlah_dibayar || 0))) * 100) / 100);
    setPayModalAngsuran(ang);
    setPayAmount(sisa);
    setPayType('potongan_gaji');
    setPayDate(new Date().toISOString().split('T')[0]);
    setPayKeterangan('');
  };

  const handlePaySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalAngsuran) return;
    const angId = payModalAngsuran.angsuran_id || payModalAngsuran.id;
    const sisa = Math.max(0, Math.round((parseFloat(String(payModalAngsuran.total_angsuran)) - parseFloat(String(payModalAngsuran.jumlah_dibayar || 0))) * 100) / 100);
    const nominal = typeof payAmount === 'number' ? payAmount : parseFloat(String(payAmount));

    if (isNaN(nominal) || nominal <= 0) {
      toast.error('Jumlah pembayaran harus lebih besar dari 0');
      return;
    }
    if (nominal > sisa) {
      toast.error(`Jumlah pembayaran tidak boleh melebihi sisa tagihan (${formatRupiah(sisa)})`);
      return;
    }

    setSubmittingPay(true);
    try {
      const res = await angsuranService.catatBayar(angId || '', {
        jumlah: nominal,
        payment_type: payType,
        tanggal_bayar: payDate,
        keterangan: payKeterangan
      });
      toast.success(res.data?.message || 'Pembayaran angsuran berhasil dicatat.');
      setPayModalAngsuran(null);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mencatat pembayaran angsuran.');
    } finally {
      setSubmittingPay(false);
    }
  };

  useEffect(() => { 
    fetchData(); 
  }, [id]);

  const fetchData = async () => {
    try {
      const res = await pinjamanService.getById(id || '');
      const data: DetailPinjaman = res.data.pinjaman;
      setPinjaman(data);
      setPreviewPencairan(res.data.preview_pencairan || null);
      if (data?.anggota) {
        if (data.anggota.bank) setBankTujuan(data.anggota.bank);
        if (data.anggota.no_rekening) setNoRekeningTujuan(data.anggota.no_rekening);
      }
    } catch (err) { 
      toast.error('Gagal memuat data pinjaman'); 
    } finally { 
      setLoading(false); 
    }
  };

  const handleRefreshPreview = async () => {
    if (!id) return;
    setRefreshingPreview(true);
    try {
      const res = await pinjamanService.getPreviewPencairan(id);
      if (res.data?.preview_pencairan) {
        setPreviewPencairan(res.data.preview_pencairan);
        toast.success('Kalkulasi pencairan diperbarui dari kondisi angsuran terbaru.');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui kalkulasi pencairan.');
    } finally {
      setRefreshingPreview(false);
    }
  };

  const formatRupiah = (n: number | string | null | undefined): string => {
    const val = typeof n === 'string' ? parseFloat(n) : n;
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val || 0);
  };

  const getStatusBadge = (status: string) => {
    const map: Record<string, { cls: string; label: string; desc: string }> = {
      diajukan: { cls: 'badge-info', label: 'Menunggu Review Bendahara', desc: 'Pengajuan sedang menunggu verifikasi awal dari Bendahara' },
      ditinjau: { cls: 'badge-warning', label: 'Menunggu Persetujuan Ketua', desc: 'Telah diverifikasi Bendahara, menunggu persetujuan akhir dari Ketua' },
      disetujui_ketua: { cls: 'badge-info', label: 'Disetujui Ketua', desc: 'Disetujui Ketua, menunggu proses transfer pencairan dana oleh Bendahara' },
      ditolak_bendahara: { cls: 'badge-danger', label: 'Ditolak Bendahara', desc: 'Pengajuan tidak disetujui pada tahap verifikasi Bendahara' },
      ditolak_ketua: { cls: 'badge-danger', label: 'Ditolak Ketua', desc: 'Pengajuan tidak disetujui pada tahap persetujuan Ketua' },
      dicairkan: { cls: 'badge-success', label: 'Pinjaman Aktif (Dicairkan)', desc: 'Dana telah dicairkan dan kewajiban angsuran bulanan sedang berjalan' },
      selesai: { cls: 'badge-secondary', label: 'Selesai (Lunas)', desc: 'Seluruh angsuran pinjaman telah lunas dicatat' }
    };
    const item = map[status] || { cls: 'badge-secondary', label: status ? status.replace(/_/g, ' ') : '-', desc: '' };
    return (
      <div style={{ textAlign: 'right' }}>
        <span className={`badge ${item.cls}`} style={{ fontSize: 13, padding: '6px 12px' }}>{item.label}</span>
      </div>
    );
  };

  const handleBendaharaReview = async (actionType: 'teruskan' | 'tolak') => {
    if (actionType === 'tolak' && !catatan.trim()) {
      toast.error('Catatan alasan penolakan wajib diisi');
      return;
    }
    setActionLoading(true);
    try {
      const res = await pinjamanService.review(id || '', {
        catatan,
        action: actionType
      });
      toast.success(res.data?.message || (actionType === 'tolak' ? 'Pinjaman ditolak' : 'Pinjaman berhasil diteruskan ke Ketua'));
      setCatatan('');
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memproses review');
    } finally {
      setActionLoading(false);
    }
  };

  const handleKetuaDecision = async (decision: 'approve' | 'reject') => {
    if (decision === 'reject' && !catatan.trim()) {
      toast.error('Catatan alasan penolakan wajib diisi');
      return;
    }

    if (decision === 'approve') {
      const ok = window.confirm('Apakah Anda yakin menyetujui pengajuan pinjaman ini secara elektronik?');
      if (!ok) return;
    }

    setActionLoading(true);
    try {
      const res = decision === 'approve'
        ? await pinjamanService.approve(id || '', { catatan })
        : await pinjamanService.reject(id || '', { catatan });
      toast.success(res.data?.message || (decision === 'approve' ? 'Pinjaman berhasil disetujui' : 'Pinjaman ditolak'));
      setCatatan('');
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memproses keputusan');
    } finally {
      setActionLoading(false);
    }
  };

  const handleBuktiChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 5 * 1024 * 1024) {
        toast.error('Ukuran file maksimal 5MB');
        return;
      }
      setBuktiFile(file);
      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (ev) => {
          setBuktiPreview(ev.target?.result as string);
        };
        reader.readAsDataURL(file);
      } else {
        setBuktiPreview(null);
      }
    }
  };

  const handleCairkan = async () => {
    if (!bankTujuan.trim() || !noRekeningTujuan.trim()) {
      toast.error('Bank tujuan dan nomor rekening tujuan harus diisi');
      return;
    }
    if (!buktiFile) {
      toast.error('Bukti transfer wajib diunggah sebelum pencairan');
      return;
    }
    setActionLoading(true);
    try {
      const formData = new FormData();
      formData.append('bank_tujuan', bankTujuan);
      formData.append('no_rekening_tujuan', noRekeningTujuan);
      if (keteranganPencairan) formData.append('keterangan', keteranganPencairan);
      formData.append('bukti_pencairan', buktiFile);

      const res = await pinjamanService.cairkan(id || '', formData);
      const ringkasan = res.data?.ringkasan_pencairan;
      if (ringkasan && ringkasan.jumlah_pencairan !== undefined) {
        const nominalAktualFmt = formatRupiah(ringkasan.jumlah_pencairan);
        const berubahDariPreview =
          previewPencairan &&
          Math.round(Number(ringkasan.jumlah_pencairan)) !== Math.round(Number(previewPencairan.jumlah_ditransfer_aktual));
        if (berubahDariPreview) {
          toast.success(
            `Pinjaman berhasil dicairkan dengan nominal aktual terbaru dari server: ${nominalAktualFmt} (sisa pokok lama berubah sebelum konfirmasi).`
          );
        } else {
          toast.success(`Pinjaman berhasil dicairkan sebesar ${nominalAktualFmt}.`);
        }
      } else {
        toast.success(res.data?.message || 'Pinjaman berhasil dicairkan!');
      }
      setBuktiFile(null);
      setBuktiPreview(null);
      setPreviewPencairan(null);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mencairkan pinjaman');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;
  if (!pinjaman) return <div className="empty-state"><h3>Data tidak ditemukan</h3></div>;

  // Preview nama Ketua aktif hanya untuk pinjaman yang sedang menunggu persetujuan ('ditinjau')
  const isWaitingKetuaApproval = pinjaman.status === 'ditinjau';
  const activeKetuaNamePreview =
    user?.role === 'ketua' && isWaitingKetuaApproval
      ? (user?.anggota?.nama_lengkap || user?.nama_lengkap)
      : undefined;
  const activeKetuaNipPreview =
    user?.role === 'ketua' && isWaitingKetuaApproval
      ? (user?.anggota?.nip_nik || user?.nip_nik)
      : undefined;

  // Installment Calculations
  const angsuranList = pinjaman.angsuran || [];
  const totalTenor = pinjaman.tenor || angsuranList.length || 1;
  const lunasAngsurans = angsuranList.filter(a => a.status === 'lunas');
  const unpaidAngsurans = angsuranList.filter(a => a.status !== 'lunas');
  const hasPartialAngsuran = unpaidAngsurans.some(a => a.status === 'sebagian' || parseFloat(String(a.jumlah_dibayar || 0)) > 0);
  const lunasCount = lunasAngsurans.length;
  const sisaBulan = Math.max(0, totalTenor - lunasCount);
  const totalDibayar = angsuranList.reduce((sum, a) => sum + parseFloat(String(a.jumlah_dibayar || 0)), 0);
  const totalKewajiban = angsuranList.reduce((sum, a) => sum + parseFloat(String(a.total_angsuran || 0)), 0);
  const sisaKewajiban = Math.max(0, totalKewajiban - totalDibayar);
  const sisaPokok = Math.round(unpaidAngsurans.reduce((sum, a) => sum + parseFloat(String(a.jumlah_pokok || 0)), 0) * 100) / 100;
  const sisaJasaBelumBerjalan = Math.round(unpaidAngsurans.reduce((sum, a) => sum + parseFloat(String(a.jumlah_jasa || 0)), 0) * 100) / 100;
  const pokokTerbayar = Math.round(lunasAngsurans.reduce((sum, a) => sum + parseFloat(String(a.jumlah_pokok || 0)), 0) * 100) / 100;
  const jasaTerbayar = Math.round(lunasAngsurans.reduce((sum, a) => sum + parseFloat(String(a.jumlah_jasa || 0)), 0) * 100) / 100;
  const progressPercent = totalTenor > 0 ? Math.min(100, Math.round((lunasCount / totalTenor) * 100)) : 0;

  // Stages for Visual Lifecycle Stepper
  const isRejected = pinjaman.status === 'ditolak_bendahara' || pinjaman.status === 'ditolak_ketua';
  const steps = [
    {
      label: '1. Pengajuan',
      desc: pinjaman.tanggal_pengajuan ? new Date(pinjaman.tanggal_pengajuan).toLocaleDateString('id-ID') : 'Diajukan',
      active: true,
      completed: true,
      failed: false
    },
    {
      label: '2. Review Bendahara',
      desc: pinjaman.tanggal_review ? new Date(pinjaman.tanggal_review).toLocaleDateString('id-ID') : (pinjaman.status === 'diajukan' ? 'Sedang Diproses' : '-'),
      active: ['ditinjau', 'disetujui_ketua', 'dicairkan', 'selesai', 'ditolak_bendahara', 'ditolak_ketua'].includes(pinjaman.status),
      completed: ['ditinjau', 'disetujui_ketua', 'dicairkan', 'selesai', 'ditolak_ketua'].includes(pinjaman.status),
      failed: pinjaman.status === 'ditolak_bendahara'
    },
    {
      label: '3. Persetujuan Ketua',
      desc: pinjaman.tanggal_persetujuan ? new Date(pinjaman.tanggal_persetujuan).toLocaleDateString('id-ID') : (pinjaman.status === 'ditinjau' ? 'Menunggu Ketua' : '-'),
      active: ['disetujui_ketua', 'dicairkan', 'selesai', 'ditolak_ketua'].includes(pinjaman.status),
      completed: ['disetujui_ketua', 'dicairkan', 'selesai'].includes(pinjaman.status),
      failed: pinjaman.status === 'ditolak_ketua'
    },
    {
      label: '4. Pencairan Dana',
      desc: pinjaman.pencairan?.tanggal_pencairan ? new Date(pinjaman.pencairan.tanggal_pencairan).toLocaleDateString('id-ID') : (pinjaman.status === 'disetujui_ketua' ? 'Menunggu Transfer' : '-'),
      active: ['dicairkan', 'selesai'].includes(pinjaman.status),
      completed: ['dicairkan', 'selesai'].includes(pinjaman.status),
      failed: false
    },
    {
      label: '5. Pelunasan',
      desc: pinjaman.status === 'selesai' ? 'Lunas Selesai' : (pinjaman.status === 'dicairkan' ? `${lunasCount}/${totalTenor} Bln` : '-'),
      active: pinjaman.status === 'selesai',
      completed: pinjaman.status === 'selesai',
      failed: false
    }
  ];

  return (
    <div>
      {/* HEADER WITH PRINT ACTION */}
      <div className="page-header flex justify-between items-center flex-wrap gap-12 screen-only">
        <div className="flex items-center gap-12">
          <button 
            type="button" 
            onClick={() => navigate(-1)} 
            className="btn btn-secondary btn-sm flex items-center gap-6"
            title="Kembali"
          >
            <HiOutlineArrowLeft /> Kembali
          </button>
          <div>
            <h1 className="page-title" style={{ margin: 0 }}>Detail Pinjaman {pinjaman.nomor_pinjaman}</h1>
            <p className="page-subtitle" style={{ margin: '4px 0 0' }}>Formulir, histori persetujuan, dan pengelolaan pinjaman anggota</p>
          </div>
        </div>
        <div className="flex items-center gap-10">
          <button 
            type="button" 
            onClick={handlePrint} 
            className="btn btn-secondary flex items-center gap-8"
            style={{ fontWeight: 600 }}
          >
            <HiOutlinePrinter size={18} /> Cetak Formulir (PDF)
          </button>
        </div>
      </div>

      {/* VIEW TOGGLE TABS */}
      <div className="view-toggle-bar flex gap-8 mb-20 screen-only" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: 12 }}>
        <button
          type="button"
          onClick={() => setActiveTab('ringkasan')}
          className={`btn btn-sm ${activeTab === 'ringkasan' ? 'btn-primary' : 'btn-secondary'} flex items-center gap-6`}
        >
          <HiOutlineDocumentText size={16} /> Ringkasan Informasi & Aksi
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('formulir')}
          className={`btn btn-sm ${activeTab === 'formulir' ? 'btn-primary' : 'btn-secondary'} flex items-center gap-6`}
        >
          <HiOutlinePrinter size={16} /> Preview Formulir Fisik (KPRI)
        </button>
      </div>

      {/* TAB 1: RINGKASAN & AKSI */}
      {activeTab === 'ringkasan' && (
        <div className="screen-only">
          
          {/* STAGE TIMELINE / LIFECYCLE STEPPER */}
          <div className="card mb-20" style={{ padding: '18px 20px' }}>
            <h4 style={{ margin: '0 0 16px', fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
              Alur & Status Pengajuan Pinjaman
            </h4>
            <div className="grid grid-5" style={{ gap: 10 }}>
              {steps.map((st, sIdx) => {
                let borderCol = 'var(--border-color)';
                let bgCol = 'var(--bg-secondary)';
                let textCol = 'var(--text-muted)';
                let icon = <HiOutlineClock size={20} />;

                if (st.failed) {
                  borderCol = 'var(--danger)';
                  bgCol = 'rgba(239,68,68,0.08)';
                  textCol = 'var(--danger)';
                  icon = <HiOutlineXCircle size={20} style={{ color: 'var(--danger)' }} />;
                } else if (st.completed) {
                  borderCol = 'var(--success)';
                  bgCol = 'rgba(34,197,94,0.08)';
                  textCol = 'var(--success)';
                  icon = <HiOutlineCheckCircle size={20} style={{ color: 'var(--success)' }} />;
                } else if (st.active) {
                  borderCol = 'var(--primary-600)';
                  bgCol = 'rgba(59,130,246,0.08)';
                  textCol = 'var(--primary-600)';
                  icon = <HiOutlineClock size={20} style={{ color: 'var(--primary-600)' }} />;
                }

                return (
                  <div key={sIdx} style={{ 
                    border: `1.5px solid ${borderCol}`, 
                    background: bgCol, 
                    borderRadius: 8, 
                    padding: '10px 12px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    minHeight: 80
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <span style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)' }}>{st.label}</span>
                      {icon}
                    </div>
                    <div style={{ fontSize: 11, color: textCol, fontWeight: 500, marginTop: 4 }}>
                      {st.desc}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* REJECTION ALERT CARD (IF REJECTED) */}
          {isRejected && (
            <div className="card mb-20" style={{ borderColor: 'var(--danger)', background: 'rgba(239,68,68,0.06)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
                <HiOutlineXCircle size={32} style={{ color: 'var(--danger)', flexShrink: 0, marginTop: 2 }} />
                <div>
                  <h4 style={{ margin: '0 0 6px', color: 'var(--danger)', fontSize: 16, fontWeight: 600 }}>
                    {pinjaman.status === 'ditolak_bendahara' ? 'Pengajuan Ditolak oleh Bendahara' : 'Pengajuan Ditolak oleh Ketua'}
                  </h4>
                  <p style={{ margin: '0 0 10px', color: 'var(--text-primary)', fontSize: 14 }}>
                    <strong>Alasan Penolakan:</strong> {pinjaman.catatan_penolakan || pinjaman.catatan_bendahara || pinjaman.catatan_ketua || 'Tidak ada catatan penolakan.'}
                  </p>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                    Ditolak pada: {pinjaman.status === 'ditolak_bendahara'
                      ? (pinjaman.tanggal_review ? new Date(pinjaman.tanggal_review).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-')
                      : (pinjaman.tanggal_persetujuan ? new Date(pinjaman.tanggal_persetujuan).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : (pinjaman.tanggal_review ? new Date(pinjaman.tanggal_review).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-'))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* INSTALLMENT PROGRESS DASHBOARD (IF ACTIVE/DICAIKAN OR SELESAI) */}
          {['dicairkan', 'selesai'].includes(pinjaman.status) && (
            <div className="card mb-20" style={{ padding: '18px 20px', background: 'linear-gradient(135deg, rgba(34,197,94,0.04), rgba(59,130,246,0.04))', border: '1px solid var(--border-color)' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, flexWrap: 'wrap', gap: 8 }}>
                <h4 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: 'var(--text-primary)' }}>
                  Progress & Ringkasan Angsuran Pinjaman
                </h4>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  {user?.role === 'bendahara' && pinjaman.status === 'dicairkan' && unpaidAngsurans.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setEarlyPayoffType('transfer_manual');
                        setEarlyPayoffDate(new Date().toISOString().split('T')[0]);
                        setEarlyPayoffKeterangan('');
                        setShowEarlyPayoffModal(true);
                      }}
                      className="btn btn-primary btn-sm flex items-center gap-6"
                      disabled={hasPartialAngsuran}
                      title={hasPartialAngsuran ? 'Selesaikan angsuran berstatus sebagian terlebih dahulu sebelum pelunasan dipercepat' : 'Catat Pelunasan Dipercepat (hanya sisa pokok, tanpa jasa bulan belum berjalan)'}
                    >
                      <HiOutlineCheckCircle size={16} /> Catat Pelunasan Dipercepat
                    </button>
                  )}
                  <span className={`badge ${pinjaman.status === 'selesai' ? 'badge-secondary' : 'badge-success'}`}>
                    {pinjaman.status === 'selesai' ? 'Lunas Selesai' : 'Pinjaman Aktif Sedang Berjalan'}
                  </span>
                </div>
              </div>

              {/* PROGRESS BAR */}
              <div style={{ marginBottom: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, marginBottom: 6, fontWeight: 500 }}>
                  <span style={{ color: 'var(--text-secondary)' }}>Status Angsuran Terbayar</span>
                  <span style={{ color: 'var(--primary-600)', fontWeight: 600 }}>{lunasCount} dari {totalTenor} Bulan ({progressPercent}%)</span>
                </div>
                <div style={{ width: '100%', height: 10, background: 'var(--border-color)', borderRadius: 5, overflow: 'hidden' }}>
                  <div style={{ width: `${progressPercent}%`, height: '100%', background: pinjaman.status === 'selesai' ? 'var(--primary-600)' : 'var(--success)', borderRadius: 5, transition: 'width 0.4s ease' }}></div>
                </div>
              </div>

              <div className="grid grid-4" style={{ gap: 12 }}>
                <div style={{ background: 'var(--bg-card)', padding: '12px 14px', borderRadius: 8, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Total Pinjaman</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>{formatRupiah(pinjaman.jumlah_pinjaman)}</div>
                </div>
                <div style={{ background: 'var(--bg-card)', padding: '12px 14px', borderRadius: 8, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Total Sudah Dibayar</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--success)', marginTop: 4 }}>{formatRupiah(totalDibayar)}</div>
                </div>
                <div style={{ background: 'var(--bg-card)', padding: '12px 14px', borderRadius: 8, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Sisa Pokok (Pelunasan Dipercepat)</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: sisaPokok > 0 ? 'var(--primary-600)' : 'var(--text-muted)', marginTop: 4 }}>{formatRupiah(sisaPokok)}</div>
                  {sisaKewajiban > sisaPokok && (
                    <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      Total dgn jasa berjalan: {formatRupiah(sisaKewajiban)}
                    </div>
                  )}
                </div>
                <div style={{ background: 'var(--bg-card)', padding: '12px 14px', borderRadius: 8, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Sisa Masa Angsuran</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>{sisaBulan} Bulan</div>
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-2">
            {/* SISI KIRI: INFORMASI PINJAMAN */}
            <div className="card">
              <div className="card-header flex justify-between items-center">
                <h3 className="card-title">Informasi Pinjaman</h3>
                {getStatusBadge(pinjaman.status)}
              </div>

              {/* Rincian Khusus jika Perpanjangan */}
              {pinjaman.jenis_pinjaman === 'perpanjangan' && (() => {
                const isAlreadyDisbursed = ['dicairkan', 'selesai'].includes(pinjaman.status);
                const useLivePreview = !isAlreadyDisbursed && Boolean(previewPencairan);
                const displayPinjamanBaru = useLivePreview ? previewPencairan!.jumlah_pinjaman_baru : pinjaman.jumlah_pinjaman;
                const displaySisaLama = useLivePreview ? previewPencairan!.sisa_pokok_lama_aktual : pinjaman.sisa_pinjaman_lama;
                const displayDanaRisiko = useLivePreview ? previewPencairan!.dana_risiko : pinjaman.dana_risiko;
                const displayTransfer = useLivePreview
                  ? previewPencairan!.jumlah_ditransfer_aktual
                  : (pinjaman.jumlah_ditransfer !== undefined && pinjaman.jumlah_ditransfer !== null ? pinjaman.jumlah_ditransfer : pinjaman.jumlah_pinjaman);

                return (
                  <div style={{ 
                    background: 'linear-gradient(135deg, rgba(245,158,11,0.06), rgba(59,130,246,0.06))', 
                    border: '1px solid #fde68a', 
                    borderRadius: 8, 
                    padding: '12px 14px', 
                    marginBottom: 14 
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 8, fontSize: 13 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                        <HiOutlineRefresh style={{ color: 'var(--warning)' }} size={16} />
                        <span>
                          {isAlreadyDisbursed
                            ? 'Rincian Aktual Perpanjangan Pinjaman'
                            : (useLivePreview ? 'Estimasi Terbaru Perpanjangan (Kalkulasi Server)' : 'Estimasi Awal Saat Pengajuan')}
                        </span>
                      </span>
                    </div>
                    <div className="flex justify-between items-center" style={{ padding: '3px 0', fontSize: 13 }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Pinjaman Sebelumnya:</span>
                      <span style={{ fontWeight: 600 }}>
                        {pinjaman.pinjaman_sebelumnya?.nomor_pinjaman || (pinjaman.pinjaman_sebelumnya_id ? `ID #${pinjaman.pinjaman_sebelumnya_id}` : '-')}
                      </span>
                    </div>
                    <div className="flex justify-between items-center" style={{ padding: '3px 0', fontSize: 13 }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Pinjaman Baru:</span>
                      <span style={{ fontWeight: 600 }}>{formatRupiah(displayPinjamanBaru)}</span>
                    </div>
                    <div className="flex justify-between items-center" style={{ padding: '3px 0', fontSize: 13 }}>
                      <span style={{ color: 'var(--text-secondary)' }}>
                        {isAlreadyDisbursed ? 'Sisa Pokok Pinjaman Lama:' : 'Sisa Pokok Pinjaman Lama Terbaru:'}
                      </span>
                      <span style={{ fontWeight: 600, color: 'var(--danger)' }}>- {formatRupiah(displaySisaLama)}</span>
                    </div>
                    <div className="flex justify-between items-center" style={{ padding: '3px 0', fontSize: 13 }}>
                      <span style={{ color: 'var(--text-secondary)' }}>Dana Risiko (1%):</span>
                      <span style={{ fontWeight: 600, color: 'var(--warning)' }}>- {formatRupiah(displayDanaRisiko)}</span>
                    </div>
                    <div className="flex justify-between items-center" style={{ padding: '6px 0', borderTop: '1px dashed var(--border-color)', marginTop: 4, fontSize: 14, fontWeight: 700 }}>
                      <span style={{ color: 'var(--text-primary)' }}>
                        {isAlreadyDisbursed ? 'Jumlah Ditransfer (Aktual):' : 'Estimasi Jumlah Transfer Bersih:'}
                      </span>
                      <span style={{ color: 'var(--success)', fontSize: 15 }}>
                        {formatRupiah(displayTransfer)}
                      </span>
                    </div>
                    {!isAlreadyDisbursed && (
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                        * Nilai final akan dihitung ulang secara otomatis oleh server dari kondisi angsuran terbaru saat pencairan.
                      </div>
                    )}
                  </div>
                );
              })()}

              {[
                ['Nomor Pinjaman', pinjaman.nomor_pinjaman],
                ['Nama Anggota', pinjaman.anggota?.nama_lengkap || '-'],
                ['No. Anggota', pinjaman.anggota?.no_anggota || '-'],
                ['NIP / NIK', pinjaman.anggota?.nip_nik || '-'],
                ['Pangkat / Golongan', pinjaman.anggota?.pangkat_golongan || '-'],
                ['Unit Kerja', pinjaman.anggota?.unit_kerja || '-'],
                ['Jenis Pinjaman', pinjaman.jenis_pinjaman === 'pertama' ? 'Pinjaman Pertama' : (pinjaman.jenis_pinjaman === 'perpanjangan' ? 'Perpanjangan' : 'Pinjaman Berikutnya')],
                ['Jumlah Pinjaman (Baru)', formatRupiah(pinjaman.jumlah_pinjaman)],
                ...(pinjaman.jenis_pinjaman === 'perpanjangan' ? [
                  ['Jumlah yang Ditransfer', formatRupiah(pinjaman.jumlah_ditransfer !== undefined && pinjaman.jumlah_ditransfer !== null ? pinjaman.jumlah_ditransfer : pinjaman.jumlah_pinjaman)]
                ] : []),
                ['Tenor', `${pinjaman.tenor} Bulan`],
                ['Jasa Koperasi', '0,8% / bulan (Flat/Anuitas KPRI)'],
                ['Tujuan Pinjaman', pinjaman.tujuan || '-'],
                ['Tanggal Pengajuan', pinjaman.tanggal_pengajuan ? new Date(pinjaman.tanggal_pengajuan).toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }) : '-'],
              ].map(([label, value]) => (
                <div key={label as string} className="flex justify-between items-center" style={{ padding: '9px 0', borderBottom: '1px solid var(--border-color)' }}>
                  <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>{label}</span>
                  <span style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 500 }}>{value}</span>
                </div>
              ))}
            </div>

            {/* SISI KANAN: REVIEW, APPROVAL, PENCAIRAN, DAN AKSI ROLE */}
            <div>
              {/* Catatan Review Bendahara */}
              {pinjaman.catatan_bendahara && (
                <div className="card" style={{ marginBottom: 16 }}>
                  <h4 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Catatan Review Bendahara</h4>
                  <p style={{ color: 'var(--text-secondary)', margin: '0 0 6px' }}>{pinjaman.catatan_bendahara}</p>
                  {pinjaman.reviewer && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Diverifikasi oleh: {pinjaman.reviewer.anggota?.nama_lengkap || pinjaman.reviewer.nama_lengkap || 'Bendahara'} 
                      {pinjaman.tanggal_review && ` pada ${new Date(pinjaman.tanggal_review).toLocaleDateString('id-ID')}`}
                    </div>
                  )}
                </div>
              )}

              {/* Persetujuan Elektronik Ketua */}
              {(pinjaman.catatan_ketua || ['disetujui_ketua', 'dicairkan', 'selesai'].includes(pinjaman.status)) && (
                <div className="card" style={{ marginBottom: 16 }}>
                  <h4 style={{ color: 'var(--text-primary)', marginBottom: 10 }}>Persetujuan Ketua Koperasi</h4>
                  {['disetujui_ketua', 'dicairkan', 'selesai'].includes(pinjaman.status) && (
                    <div style={{ marginBottom: 10 }}>
                      <ApprovalStamp
                        label="Disetujui secara elektronik oleh Ketua"
                        date={pinjaman.tanggal_persetujuan}
                      />
                    </div>
                  )}
                  {pinjaman.catatan_ketua && (
                    <p style={{ color: 'var(--text-secondary)', margin: '0 0 10px' }}>
                      <strong>Catatan:</strong> {pinjaman.catatan_ketua}
                    </p>
                  )}
                  {pinjaman.approver && (
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      Disetujui oleh: <strong>{pinjaman.approver.anggota?.nama_lengkap || pinjaman.approver.nama_lengkap || 'Ketua'}</strong>
                      {pinjaman.approver.anggota?.nip_nik && ` (NIP: ${pinjaman.approver.anggota.nip_nik})`}
                      {pinjaman.tanggal_persetujuan && ` pada ${new Date(pinjaman.tanggal_persetujuan).toLocaleDateString('id-ID')}`}
                    </div>
                  )}
                </div>
              )}

              {/* Informasi Pencairan jika sudah dicairkan */}
              {pinjaman.pencairan && (
                <div className="card" style={{ marginBottom: 16 }}>
                  <h4 style={{ color: 'var(--text-primary)', marginBottom: 12 }}>Informasi Pencairan Dana</h4>
                  <div className="flex justify-between" style={{ padding: '6px 0', borderBottom: '1px solid var(--border-color)', fontSize: 14 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Status Pencairan</span>
                    <span className="badge badge-success">Dana Berhasil Dicairkan</span>
                  </div>
                  <div className="flex justify-between" style={{ padding: '6px 0', borderBottom: '1px solid var(--border-color)', fontSize: 14 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Bank Tujuan</span>
                    <span style={{ fontWeight: 500 }}>{pinjaman.pencairan.bank_tujuan || '-'}</span>
                  </div>
                  <div className="flex justify-between" style={{ padding: '6px 0', borderBottom: '1px solid var(--border-color)', fontSize: 14 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>No. Rekening Tujuan</span>
                    <span style={{ fontWeight: 500 }}>{pinjaman.pencairan.no_rekening_tujuan || '-'}</span>
                  </div>
                  <div className="flex justify-between" style={{ padding: '6px 0', borderBottom: '1px solid var(--border-color)', fontSize: 14 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Tanggal Pencairan</span>
                    <span style={{ fontWeight: 500 }}>{pinjaman.pencairan.tanggal_pencairan ? new Date(pinjaman.pencairan.tanggal_pencairan).toLocaleDateString('id-ID') : '-'}</span>
                  </div>
                  <div className="flex justify-between" style={{ padding: '6px 0', borderBottom: '1px solid var(--border-color)', fontSize: 14 }}>
                    <span style={{ color: 'var(--text-secondary)' }}>Jumlah Pencairan</span>
                    <span style={{ fontWeight: 600 }}>{formatRupiah(pinjaman.pencairan.jumlah_pencairan)}</span>
                  </div>
                  {pinjaman.pencairan.keterangan && (
                    <div style={{ padding: '6px 0', borderBottom: '1px solid var(--border-color)', fontSize: 13, color: 'var(--text-muted)' }}>
                      <strong>Keterangan:</strong> {pinjaman.pencairan.keterangan}
                    </div>
                  )}
                  <div style={{ paddingTop: 10 }}>
                    <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 8, color: 'var(--text-secondary)' }}>Bukti Transfer Pencairan:</div>
                    {pinjaman.pencairan.bukti_pencairan ? (
                      pinjaman.pencairan.bukti_pencairan.toLowerCase().endsWith('.pdf') ? (
                        <a
                          href={getAuthUploadUrl(pinjaman.pencairan.bukti_pencairan)}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-secondary btn-sm flex items-center gap-6"
                          style={{ display: 'inline-flex' }}
                        >
                          <HiOutlineDocumentText /> Lihat Bukti Transfer (PDF)
                        </a>
                      ) : (
                        <div>
                          <a
                            href={getAuthUploadUrl(pinjaman.pencairan.bukti_pencairan)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <img
                              src={getAuthUploadUrl(pinjaman.pencairan.bukti_pencairan)}
                              alt="Bukti Transfer"
                              style={{ maxHeight: 180, maxWidth: '100%', objectFit: 'contain', borderRadius: 6, border: '1px solid var(--border-color)' }}
                            />
                          </a>
                          <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>* Klik gambar untuk melihat ukuran penuh</div>
                        </div>
                      )
                    ) : (
                      <div style={{ fontSize: 13, color: 'var(--text-muted)', fontStyle: 'italic' }}>Bukti transfer tidak tersedia.</div>
                    )}
                  </div>
                </div>
              )}

              {/* Bendahara Actions: Status 'diajukan' -> Review / Teruskan ke Ketua */}
              {user?.role === 'bendahara' && pinjaman.status === 'diajukan' && (
                <div className="card" style={{ marginBottom: 16 }}>
                  <h4 style={{ color: 'var(--text-primary)', marginBottom: 16 }}>Verifikasi & Review Bendahara</h4>
                  <div className="form-group">
                    <label className="form-label">Catatan Review (Wajib diisi jika menolak)</label>
                    <textarea className="form-textarea" value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Tulis catatan verifikasi atau alasan penolakan..."></textarea>
                  </div>
                  <div className="flex gap-12">
                    <button type="button" onClick={() => handleBendaharaReview('teruskan')} className="btn btn-primary" disabled={actionLoading}>
                      {actionLoading ? <span className="spinner spinner-sm"></span> : 'Verifikasi & Teruskan ke Ketua'}
                    </button>
                    <button type="button" onClick={() => handleBendaharaReview('tolak')} className="btn btn-danger" disabled={actionLoading}>
                      Tolak Pinjaman
                    </button>
                  </div>
                </div>
              )}

              {/* Bendahara Actions: Status 'disetujui_ketua' -> Pencairan */}
              {user?.role === 'bendahara' && pinjaman.status === 'disetujui_ketua' && (
                <div className="card" style={{ marginBottom: 16 }}>
                  <h4 style={{ color: 'var(--text-primary)', marginBottom: 16 }}>Pencairan Dana</h4>

                  {pinjaman.jenis_pinjaman === 'perpanjangan' && (() => {
                    const livePinjamanBaru = previewPencairan ? previewPencairan.jumlah_pinjaman_baru : pinjaman.jumlah_pinjaman;
                    const liveSisaLama = previewPencairan ? previewPencairan.sisa_pokok_lama_aktual : pinjaman.sisa_pinjaman_lama;
                    const liveDanaRisiko = previewPencairan ? previewPencairan.dana_risiko : pinjaman.dana_risiko;
                    const liveTransfer = previewPencairan
                      ? previewPencairan.jumlah_ditransfer_aktual
                      : (pinjaman.jumlah_ditransfer !== undefined && pinjaman.jumlah_ditransfer !== null ? pinjaman.jumlah_ditransfer : pinjaman.jumlah_pinjaman);

                    return (
                      <div style={{ background: '#eff6ff', padding: '12px 14px', borderRadius: 8, border: '1px solid #bfdbfe', marginBottom: 14 }}>
                        <div className="flex justify-between items-center" style={{ marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
                          <div style={{ fontSize: 13, fontWeight: 600, color: '#1d4ed8' }}>
                            Preview Kalkulasi Pencairan Terbaru (Server)
                          </div>
                          <button
                            type="button"
                            onClick={handleRefreshPreview}
                            disabled={refreshingPreview || actionLoading}
                            className="btn btn-secondary btn-xs flex items-center gap-4"
                            style={{ fontSize: 11, padding: '4px 8px' }}
                          >
                            <HiOutlineRefresh size={13} /> {refreshingPreview ? 'Memuat...' : 'Perbarui Kalkulasi'}
                          </button>
                        </div>

                        {previewPencairan?.snapshot_berubah && (
                          <div style={{ background: '#fef3c7', border: '1px solid #f59e0b', color: '#92400e', borderRadius: 6, padding: '8px 10px', fontSize: 12, marginBottom: 8 }}>
                            Sisa pokok pinjaman lama telah berubah sejak pengajuan awal (snapshot pengajuan: {formatRupiah(pinjaman.sisa_pinjaman_lama)}). Preview di bawah menampilkan kalkulasi terbaru dari server.
                          </div>
                        )}

                        {previewPencairan?.has_partial_angsuran && (
                          <div style={{ background: '#fee2e2', border: '1px solid #ef4444', color: '#991b1b', borderRadius: 6, padding: '8px 10px', fontSize: 12, marginBottom: 8 }}>
                            Pencairan perpanjangan diblokir karena angsuran ke-{previewPencairan.partial_angsuran_ke || ''} pada pinjaman lama masih berstatus <strong>sebagian</strong>. Harap selesaikan atau klarifikasi angsuran parsial terlebih dahulu.
                          </div>
                        )}

                        <div className="flex justify-between" style={{ fontSize: 12, padding: '2px 0' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>Nominal Pinjaman Baru:</span>
                          <span style={{ fontWeight: 500 }}>{formatRupiah(livePinjamanBaru)}</span>
                        </div>
                        <div className="flex justify-between" style={{ fontSize: 12, padding: '2px 0' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>Sisa Pokok Pinjaman Lama Terbaru:</span>
                          <span style={{ color: 'var(--danger)', fontWeight: 500 }}>- {formatRupiah(liveSisaLama)}</span>
                        </div>
                        <div className="flex justify-between" style={{ fontSize: 12, padding: '2px 0' }}>
                          <span style={{ color: 'var(--text-secondary)' }}>Dana Risiko ({previewPencairan?.dana_risiko_persen ?? 1}%):</span>
                          <span style={{ color: 'var(--warning)', fontWeight: 500 }}>- {formatRupiah(liveDanaRisiko)}</span>
                        </div>
                        <div className="flex justify-between" style={{ fontSize: 13, padding: '6px 0', borderTop: '1px solid #bfdbfe', marginTop: 4, fontWeight: 700 }}>
                          <span style={{ color: '#1d4ed8' }}>Jumlah Transfer Bersih (Preview Terbaru):</span>
                          <span style={{ color: Number(liveTransfer) > 0 ? 'var(--success)' : 'var(--danger)' }}>
                            {formatRupiah(liveTransfer)}
                          </span>
                        </div>
                        <div style={{ fontSize: 11, color: '#475569', marginTop: 4 }}>
                          * Saat tombol konfirmasi ditekan, backend tetap menghitung ulang nilai aktual dalam transaksi database.
                        </div>
                      </div>
                    );
                  })()}

                  <div className="form-group">
                    <label className="form-label">
                      {pinjaman.jenis_pinjaman === 'perpanjangan' ? 'Estimasi Jumlah Transfer Bersih (Dihitung Server)' : 'Jumlah Pencairan (Sesuai Pinjaman Disetujui)'}
                    </label>
                    <input 
                      type="text" 
                      className="form-input" 
                      value={formatRupiah(
                        pinjaman.jenis_pinjaman === 'perpanjangan'
                          ? (previewPencairan ? previewPencairan.jumlah_ditransfer_aktual : (pinjaman.jumlah_ditransfer ?? pinjaman.jumlah_pinjaman))
                          : pinjaman.jumlah_pinjaman
                      )} 
                      disabled 
                      style={{ background: 'var(--bg-secondary, #f1f5f9)', fontWeight: 600 }} 
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Bank Tujuan *</label>
                    <input type="text" className="form-input" placeholder="Contoh: Bank Nagari / BNI" value={bankTujuan} onChange={(e) => setBankTujuan(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Nomor Rekening Tujuan *</label>
                    <input type="text" className="form-input" placeholder="Nomor rekening anggota" value={noRekeningTujuan} onChange={(e) => setNoRekeningTujuan(e.target.value)} required />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Keterangan Pencairan (Opsional)</label>
                    <textarea className="form-textarea" value={keteranganPencairan} onChange={(e) => setKeteranganPencairan(e.target.value)} placeholder="Catatan pencairan dana..."></textarea>
                  </div>
                  <div className="form-group">
                    <label className="form-label">Bukti Transfer / Pembayaran * (Wajib, JPG/PNG/PDF, Maks. 5MB)</label>
                    <input
                      type="file"
                      ref={buktiInputRef}
                      accept="image/png, image/jpeg, image/jpg, application/pdf"
                      onChange={handleBuktiChange}
                      style={{ display: 'none' }}
                    />
                    {buktiFile ? (
                      <div style={{ border: '1.5px solid var(--border-color)', borderRadius: 8, padding: 16, background: '#fff', textAlign: 'center' }}>
                        {buktiPreview ? (
                          <img src={buktiPreview} alt="Preview Bukti Transfer" style={{ maxHeight: 160, maxWidth: '100%', objectFit: 'contain', marginBottom: 12, borderRadius: 4 }} />
                        ) : (
                          <div style={{ padding: '16px 0', fontWeight: 500, color: 'var(--text-primary)' }}>
                            File: {buktiFile.name} ({(buktiFile.size / 1024).toFixed(1)} KB)
                          </div>
                        )}
                        <div className="flex justify-center gap-8">
                          <button
                            type="button"
                            onClick={() => buktiInputRef.current?.click()}
                            className="btn btn-secondary btn-sm flex items-center gap-4"
                          >
                            <HiOutlineUpload /> Ganti File
                          </button>
                          <button
                            type="button"
                            onClick={() => { setBuktiFile(null); setBuktiPreview(null); }}
                            className="btn btn-danger btn-sm flex items-center gap-4"
                          >
                            <HiOutlineTrash /> Hapus
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        onClick={() => buktiInputRef.current?.click()}
                        style={{
                          border: '2px dashed var(--border-color)',
                          borderRadius: 8,
                          padding: 24,
                          textAlign: 'center',
                          cursor: 'pointer',
                          background: 'var(--bg-card)'
                        }}
                      >
                        <HiOutlineUpload size={32} style={{ color: 'var(--primary)', marginBottom: 8 }} />
                        <div style={{ fontWeight: 500, fontSize: 14, color: 'var(--text-primary)' }}>Klik untuk upload bukti transfer</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Format JPG, PNG, atau PDF (Wajib diunggah)</div>
                      </div>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={handleCairkan}
                    className="btn btn-primary btn-lg btn-block"
                    disabled={
                      actionLoading ||
                      refreshingPreview ||
                      Boolean(pinjaman.jenis_pinjaman === 'perpanjangan' && previewPencairan?.has_partial_angsuran) ||
                      Boolean(pinjaman.jenis_pinjaman === 'perpanjangan' && previewPencairan && previewPencairan.jumlah_ditransfer_aktual <= 0)
                    }
                  >
                    {actionLoading ? <span className="spinner spinner-sm"></span> : 'Cairkan Dana & Bentuk Jadwal Angsuran'}
                  </button>
                </div>
              )}

              {/* Ketua Actions: Status 'ditinjau' -> Setujui / Tolak */}
              {user?.role === 'ketua' && pinjaman.status === 'ditinjau' && (
                <div className="card" style={{ marginBottom: 16, borderColor: 'var(--primary-300, #93c5fd)' }}>
                  <h4 style={{ color: 'var(--text-primary)', marginBottom: 12 }}>Persetujuan Elektronik Ketua</h4>
                  <div className="form-group">
                    <label className="form-label">Catatan Ketua (Wajib diisi jika menolak)</label>
                    <textarea className="form-textarea" value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Catatan persetujuan atau alasan penolakan..."></textarea>
                  </div>

                  <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '10px 12px', fontSize: 12.5, color: '#166534', marginBottom: 14 }}>
                    Dengan menekan tombol <strong>Disetujui</strong>, persetujuan elektronik beserta nama, jabatan, dan waktu persetujuan Anda akan tercatat secara resmi pada sistem dan dokumen formulir pinjaman.
                  </div>

                  <div className="flex gap-12 mt-16">
                    <button
                      type="button"
                      onClick={() => handleKetuaDecision('approve')}
                      className="btn btn-primary flex items-center gap-6"
                      disabled={actionLoading}
                    >
                      {actionLoading ? <span className="spinner spinner-sm"></span> : <><HiOutlineCheckCircle size={18} /> Disetujui</>}
                    </button>
                    <button type="button" onClick={() => handleKetuaDecision('reject')} className="btn btn-danger" disabled={actionLoading}>
                      Tolak Pengajuan
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PREVIEW FORMULIR FISIK (TEMPLATE RESMI KPRI) */}
      {activeTab === 'formulir' && (
        <div className="screen-only">
          <div className="flex justify-between items-center mb-16">
            <div>
              <h3 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>Formulir Permohonan Pinjaman (Format Cetak KPRI)</h3>
              <p style={{ margin: '4px 0 0', fontSize: 13, color: 'var(--text-secondary)' }}>
                Template resmi Koperasi Pegawai Negeri Fakultas Teknik Universitas Andalas
              </p>
            </div>
            <button 
              type="button" 
              onClick={handlePrint} 
              className="btn btn-primary flex items-center gap-6"
            >
              <HiOutlinePrinter size={18} /> Cetak Dokumen
            </button>
          </div>

          <FormulirPinjamanPrintable
            pinjaman={pinjaman}
            ketuaNamePreview={activeKetuaNamePreview}
            ketuaNipPreview={activeKetuaNipPreview}
            mode="screen-preview"
          />
        </div>
      )}

      {/* JADWAL ANGSURAN TABLE (TAB 1) */}
      {activeTab === 'ringkasan' && angsuranList.length > 0 && (
        <div className="card mt-24 screen-only">
          <div className="card-header flex justify-between items-center">
            <h3 className="card-title">Jadwal & Riwayat Angsuran Bulanan</h3>
            <span className="badge badge-secondary">{angsuranList.length} Bulan Angsuran</span>
          </div>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 50, textAlign: 'center' }}>Ke-</th>
                  <th>Jatuh Tempo</th>
                  <th>Pokok</th>
                  <th>Jasa (0,8%)</th>
                  <th>Total Tagihan</th>
                  <th>Jumlah Dibayar</th>
                  <th>Sisa Tagihan</th>
                  <th>Status</th>
                  <th>Tanggal Bayar</th>
                  <th>Metode & Keterangan</th>
                  {user?.role === 'bendahara' && <th style={{ textAlign: 'center', minWidth: 120 }}>Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {angsuranList.map((a) => {
                  const isLunas = a.status === 'lunas';
                  const total = parseFloat(String(a.total_angsuran || 0));
                  const dibayar = parseFloat(String(a.jumlah_dibayar || 0));
                  const sisa = Math.max(0, total - dibayar);
                  const txList = a.transaksi || [];

                  return (
                    <tr key={a.angsuran_id || a.id || a.angsuran_ke}>
                      <td style={{ textAlign: 'center', fontWeight: 600 }}>{a.angsuran_ke}</td>
                      <td>{a.jatuh_tempo ? new Date(a.jatuh_tempo).toLocaleDateString('id-ID') : '-'}</td>
                      <td>{formatRupiah(a.jumlah_pokok)}</td>
                      <td>{formatRupiah(a.jumlah_jasa)}</td>
                      <td style={{ fontWeight: 600 }}>{formatRupiah(total)}</td>
                      <td style={{ color: dibayar > 0 ? 'var(--success)' : 'inherit', fontWeight: dibayar > 0 ? 500 : 'normal' }}>
                        {dibayar > 0 ? formatRupiah(dibayar) : '-'}
                      </td>
                      <td style={{ color: sisa > 0 ? 'var(--danger)' : 'var(--text-muted)', fontWeight: sisa > 0 ? 600 : 'normal' }}>
                        {sisa > 0 ? formatRupiah(sisa) : 'Rp 0'}
                      </td>
                      <td>
                        <span className={`badge ${a.status === 'lunas' ? 'badge-success' : a.status === 'terlambat' ? 'badge-danger' : a.status === 'sebagian' ? 'badge-info' : 'badge-warning'}`}>
                          {a.status === 'lunas' ? 'Lunas' : a.status === 'terlambat' ? 'Terlambat' : a.status === 'sebagian' ? 'Sebagian' : 'Belum Bayar'}
                        </span>
                      </td>
                      <td>{a.tanggal_bayar ? new Date(a.tanggal_bayar).toLocaleDateString('id-ID') : '-'}</td>
                      <td style={{ maxWidth: 320 }}>
                        {(() => {
                          const settledTx = txList.find((t) => t.status === 'settlement') || txList[txList.length - 1];
                          const methodKey = a.metode_pembayaran || settledTx?.payment_type;
                          const methodLabel = methodKey ? getPaymentTypeLabel(methodKey) : null;
                          const descText = a.keterangan || (methodLabel && isLunas ? `Lunas melalui ${methodLabel.toLowerCase()}` : null);

                          if (!isLunas && dibayar <= 0 && !descText) {
                            return <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>-</span>;
                          }

                          return (
                            <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                              {methodLabel && (
                                <span style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-primary)' }}>
                                  {methodLabel}
                                </span>
                              )}
                              {descText && (
                                <span style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                                  {descText}
                                </span>
                              )}
                            </div>
                          );
                        })()}
                      </td>
                      {user?.role === 'bendahara' && (
                        <td style={{ textAlign: 'center' }}>
                          {!isLunas && (
                            <button
                              type="button"
                              onClick={() => openPayModal(a)}
                              className="btn btn-primary btn-xs flex items-center gap-4"
                              style={{ margin: '0 auto' }}
                              title="Catat Pembayaran Angsuran"
                            >
                              <HiOutlineCash /> Catat Bayar
                            </button>
                          )}
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* MODAL CATAT PEMBAYARAN (BENDAHARA) */}
      {payModalAngsuran && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 24, maxWidth: 500, width: '100%', boxShadow: 'var(--shadow-modal)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="flex justify-between items-center mb-16" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: 12 }}>
              <div className="flex items-center gap-8">
                <div style={{ background: 'rgba(34,197,94,0.1)', color: 'var(--success)', padding: 8, borderRadius: 8, display: 'flex' }}>
                  <HiOutlineCash size={22} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>Catat Pembayaran Angsuran</h3>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>Pencatatan hasil potongan gaji atau pembayaran langsung</p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setPayModalAngsuran(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <HiOutlineX size={20} />
              </button>
            </div>

            {/* RINGKASAN TAGIHAN */}
            <div style={{ background: 'var(--bg-secondary)', padding: '12px 14px', borderRadius: 8, marginBottom: 16, border: '1px solid var(--border-color)' }}>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Anggota:</span>
                <span style={{ fontWeight: 600 }}>{pinjaman.anggota?.nama_lengkap || '-'}</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Pinjaman & Angsuran:</span>
                <span style={{ fontWeight: 500 }}>{pinjaman.nomor_pinjaman} (Ke-{payModalAngsuran.angsuran_ke})</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Total Tagihan:</span>
                <span style={{ fontWeight: 600 }}>{formatRupiah(payModalAngsuran.total_angsuran)}</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Sudah Dibayar:</span>
                <span style={{ color: 'var(--success)', fontWeight: 500 }}>{formatRupiah(payModalAngsuran.jumlah_dibayar || 0)}</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0', borderTop: '1px solid var(--border-color)', marginTop: 4, paddingTop: 6 }}>
                <span style={{ color: 'var(--danger)', fontWeight: 600 }}>Sisa Tagihan Saat Ini:</span>
                <span style={{ color: 'var(--danger)', fontWeight: 700 }}>
                  {formatRupiah(Math.max(0, parseFloat(String(payModalAngsuran.total_angsuran)) - parseFloat(String(payModalAngsuran.jumlah_dibayar || 0))))}
                </span>
              </div>
            </div>

            <form onSubmit={handlePaySubmit}>
              {/* METODE PEMBAYARAN */}
              <div className="form-group mb-12">
                <label className="form-label">Metode Pembayaran *</label>
                <select 
                  className="form-select" 
                  value={payType} 
                  onChange={(e) => setPayType(e.target.value as any)}
                  required
                >
                  <option value="potongan_gaji">Potongan Gaji (Dicatat dari Payroll Instansi)</option>
                  <option value="manual_tunai">Pembayaran Langsung (Setoran Tunai)</option>
                  <option value="transfer_manual">Transfer Manual (Bank Koperasi)</option>
                </select>
              </div>

              {/* JUMLAH PEMBAYARAN */}
              <div className="form-group mb-12">
                <div className="flex justify-between items-center mb-4">
                  <label className="form-label" style={{ margin: 0 }}>Jumlah Pembayaran (Rp) *</label>
                  <button
                    type="button"
                    onClick={() => {
                      const sisa = Math.max(0, parseFloat(String(payModalAngsuran.total_angsuran)) - parseFloat(String(payModalAngsuran.jumlah_dibayar || 0)));
                      setPayAmount(sisa);
                    }}
                    style={{ background: 'none', border: 'none', color: 'var(--primary-600)', fontSize: 12, cursor: 'pointer', fontWeight: 500 }}
                  >
                    Bayar Penuh Sisa
                  </button>
                </div>
                <input 
                  type="number" 
                  className="form-input" 
                  value={payAmount} 
                  onChange={(e) => setPayAmount(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  min={1}
                  max={Math.max(0, parseFloat(String(payModalAngsuran.total_angsuran)) - parseFloat(String(payModalAngsuran.jumlah_dibayar || 0)))}
                  placeholder="Masukkan nominal..."
                  required
                />
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  * Anda dapat memasukkan nominal sebagian/parsial jika anggota mencicil.
                </div>
              </div>

              {/* TANGGAL PEMBAYARAN */}
              <div className="form-group mb-12">
                <label className="form-label">Tanggal Pembayaran *</label>
                <input 
                  type="date" 
                  className="form-input" 
                  value={payDate} 
                  onChange={(e) => setPayDate(e.target.value)}
                  required
                />
              </div>

              {/* KETERANGAN OPSIONAL */}
              <div className="form-group mb-16">
                <label className="form-label">Keterangan / Catatan (Opsional)</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={payKeterangan} 
                  onChange={(e) => setPayKeterangan(e.target.value)}
                  placeholder={`Contoh: Pembayaran melalui ${payType === 'potongan_gaji' ? 'potongan gaji' : payType.replace(/_/g, ' ')}`}
                />
              </div>

              <div className="flex justify-end gap-10 mt-20" style={{ borderTop: '1px solid var(--border-color)', paddingTop: 14 }}>
                <button 
                  type="button" 
                  onClick={() => setPayModalAngsuran(null)} 
                  className="btn btn-secondary"
                  disabled={submittingPay}
                >
                  Batal
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary flex items-center gap-6"
                  disabled={submittingPay}
                >
                  {submittingPay ? <span className="spinner spinner-sm"></span> : <HiOutlineCheckCircle size={16} />}
                  {submittingPay ? 'Menyimpan...' : 'Catat Pembayaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL PELUNASAN DIPERCEPAT (BENDAHARA) */}
      {showEarlyPayoffModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 24, maxWidth: 520, width: '100%', boxShadow: 'var(--shadow-modal)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="flex justify-between items-center mb-16" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: 12 }}>
              <div className="flex items-center gap-8">
                <div style={{ background: 'rgba(59,130,246,0.1)', color: 'var(--primary-600)', padding: 8, borderRadius: 8, display: 'flex' }}>
                  <HiOutlineCheckCircle size={22} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>Pelunasan Dipercepat Pinjaman</h3>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>Hanya membayar sisa pokok; jasa periode belum berjalan Rp 0</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowEarlyPayoffModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <HiOutlineX size={20} />
              </button>
            </div>

            <div style={{ background: 'var(--bg-secondary)', padding: '12px 14px', borderRadius: 8, marginBottom: 16, border: '1px solid var(--border-color)' }}>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Anggota / No. Pinjaman:</span>
                <span style={{ fontWeight: 600 }}>{pinjaman.anggota?.nama_lengkap || '-'} ({pinjaman.nomor_pinjaman})</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Pokok Sudah Terbayar ({lunasCount} bln):</span>
                <span style={{ fontWeight: 500, color: 'var(--success)' }}>{formatRupiah(pokokTerbayar)}</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Jasa Sudah Terbayar:</span>
                <span style={{ fontWeight: 500 }}>{formatRupiah(jasaTerbayar)}</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Jasa Periode Belum Berjalan ({unpaidAngsurans.length} bln):</span>
                <span style={{ fontWeight: 500, color: 'var(--text-muted)' }}>Rp 0 (dihapus dari {formatRupiah(sisaJasaBelumBerjalan)})</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: 14, padding: '8px 0 2px', borderTop: '1px dashed var(--border-color)', marginTop: 6 }}>
                <span style={{ color: 'var(--text-primary)', fontWeight: 700 }}>Total Pelunasan (Sisa Pokok):</span>
                <span style={{ color: 'var(--primary-600)', fontWeight: 800, fontSize: 16 }}>{formatRupiah(sisaPokok)}</span>
              </div>
            </div>

            <form onSubmit={handleEarlyPayoffSubmit}>
              <div className="form-group mb-12">
                <label className="form-label">Metode Pembayaran *</label>
                <select
                  className="form-select"
                  value={earlyPayoffType}
                  onChange={(e) => setEarlyPayoffType(e.target.value as any)}
                  required
                >
                  <option value="transfer_manual">Transfer Manual (Bank Koperasi)</option>
                  <option value="setoran_tunai">Pembayaran Langsung (Setoran Tunai)</option>
                  <option value="potongan_gaji">Potongan Gaji</option>
                </select>
              </div>

              <div className="form-group mb-12">
                <label className="form-label">Tanggal Pelunasan *</label>
                <input
                  type="date"
                  className="form-input"
                  value={earlyPayoffDate}
                  onChange={(e) => setEarlyPayoffDate(e.target.value)}
                  required
                />
              </div>

              <div className="form-group mb-16">
                <label className="form-label">Keterangan / Catatan (Opsional)</label>
                <input
                  type="text"
                  className="form-input"
                  value={earlyPayoffKeterangan}
                  onChange={(e) => setEarlyPayoffKeterangan(e.target.value)}
                  placeholder="Contoh: Pelunasan dipercepat sebelum tenor berakhir"
                />
              </div>

              <div className="flex justify-end gap-10 mt-20" style={{ borderTop: '1px solid var(--border-color)', paddingTop: 14 }}>
                <button
                  type="button"
                  onClick={() => setShowEarlyPayoffModal(false)}
                  className="btn btn-secondary"
                  disabled={submittingEarlyPayoff}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary flex items-center gap-6"
                  disabled={submittingEarlyPayoff}
                >
                  {submittingEarlyPayoff ? <span className="spinner spinner-sm"></span> : <HiOutlineCheckCircle size={16} />}
                  {submittingEarlyPayoff ? 'Memproses...' : `Konfirmasi Lunas (${formatRupiah(sisaPokok)})`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* INVISIBLE PRINT-ONLY ELEMENT (FIRED ON WINDOW.PRINT) */}
      <FormulirPinjamanPrintable
        pinjaman={pinjaman}
        ketuaNamePreview={activeKetuaNamePreview}
        ketuaNipPreview={activeKetuaNipPreview}
        mode="print-only"
      />
    </div>
  );
};

export default DetailPinjamanPage;


