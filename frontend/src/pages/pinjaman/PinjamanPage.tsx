import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { pinjamanService, simpananService } from '../../services';
import toast from 'react-hot-toast';
import SignaturePad from 'react-signature-canvas';
import { 
  HiOutlinePlus, 
  HiOutlineExclamationCircle, 
  HiOutlineCheckCircle, 
  HiOutlineXCircle, 
  HiOutlineInformationCircle,
  HiOutlineRefresh,
  HiOutlineCalculator,
  HiOutlineArrowNarrowRight
} from 'react-icons/hi';
import type { PinjamanSaya, DetailAngsuran } from '../../types';

export interface FormPengajuan {
  jumlah_pinjaman: string;
  tenor: string;
  tujuan: string;
}

const PinjamanPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [pinjaman, setPinjaman] = useState<PinjamanSaya[]>([]);
  const [activeLoanAngsuran, setActiveLoanAngsuran] = useState<DetailAngsuran[]>([]);
  const [simpananWajibLunasCount, setSimpananWajibLunasCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormPengajuan>({ jumlah_pinjaman: '', tenor: '', tujuan: '' });
  const [submitting, setSubmitting] = useState(false);
  const sigCanvas = useRef<SignaturePad | null>(null);

  useEffect(() => { 
    fetchData(); 
  }, []);

  const fetchData = async () => {
    try {
      const [resPinjaman, resSimpanan] = await Promise.all([
        pinjamanService.getPinjamanSaya<{ pinjaman: PinjamanSaya[] }>(),
        simpananService.getSimpananSaya().catch(() => ({ data: { simpananWajib: [] } }))
      ]);
      const loanList = resPinjaman.data.pinjaman || [];
      setPinjaman(loanList);

      const wajibList = (resSimpanan.data?.simpananWajib || []) as Array<{ status: string }>;
      const countLunas = wajibList.filter(s => s.status === 'lunas').length;
      setSimpananWajibLunasCount(countLunas);

      // If there is an active loan, fetch its installments to ensure accurate counts
      const activeLoan = loanList.find(p => p.status === 'dicairkan');
      if (activeLoan) {
        if (activeLoan.angsuran && activeLoan.angsuran.length > 0) {
          setActiveLoanAngsuran(activeLoan.angsuran);
        } else {
          try {
            const loanId = activeLoan.pinjaman_id || activeLoan.id;
            const resDetail = await pinjamanService.getById<{ pinjaman: { angsuran?: DetailAngsuran[] } }>(loanId || '');
            setActiveLoanAngsuran(resDetail.data.pinjaman?.angsuran || []);
          } catch {
            setActiveLoanAngsuran([]);
          }
        }
      } else {
        setActiveLoanAngsuran([]);
      }
    } catch { 
      toast.error('Gagal memuat data pinjaman'); 
    } finally { 
      setLoading(false); 
    }
  };

  const formatRupiah = (n: number | string | null | undefined): string => {
    const val = typeof n === 'string' ? parseFloat(n) : n;
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val || 0);
  };

  const hitungBulanKeanggotaan = (tanggal?: string | null): number => {
    if (!tanggal) return 0;
    const tglBergabung = new Date(tanggal);
    const sekarang = new Date();
    let bulan = (sekarang.getFullYear() - tglBergabung.getFullYear()) * 12;
    bulan -= tglBergabung.getMonth();
    bulan += sekarang.getMonth();
    return Math.max(0, bulan);
  };

  // 1. Membership & Simpanan eligibility
  const tglBergabung = user?.anggota?.tanggal_bergabung || user?.tanggal_bergabung;
  const statusKeanggotaan = user?.anggota?.status_keanggotaan || user?.status_keanggotaan;
  const isMemberActive = statusKeanggotaan === 'aktif';
  const lamaBulan = hitungBulanKeanggotaan(tglBergabung);
  const isTenureEligible = lamaBulan >= 6;
  const isSimpananEligible = simpananWajibLunasCount >= 6;
  const isBasicEligible = isMemberActive && isTenureEligible && isSimpananEligible;

  // 2. Employment status (PNS vs Non-PNS)
  const statusKepegawaian = user?.anggota?.status_kepegawaian || user?.status_kepegawaian;
  const isPns = statusKepegawaian === 'pns';
  const labelKepegawaian = isPns ? 'PNS' : 'Non-PNS';

  // 3. Loans status classification
  const pendingLoan = pinjaman.find(p => ['diajukan', 'ditinjau', 'disetujui_ketua'].includes(p.status));
  const activeLoan = pinjaman.find(p => p.status === 'dicairkan');
  const completedLoans = pinjaman.filter(p => p.status === 'selesai');
  const completedCount = completedLoans.length;

  // 4. Active loan calculations for Perpanjangan
  const angsuranList = (activeLoan?.angsuran && activeLoan.angsuran.length > 0) ? activeLoan.angsuran : activeLoanAngsuran;
  const lunasAngsuranList = angsuranList.filter(a => a.status === 'lunas');
  const countLunasAngsuran = lunasAngsuranList.length;
  const totalTenorActive = activeLoan?.tenor || angsuranList.length || 1;
  const unpaidAngsuranList = angsuranList.filter(a => a.status !== 'lunas');
  const sisaPinjamanLama = unpaidAngsuranList.reduce((sum, a) => sum + parseFloat(String(a.jumlah_pokok || 0)), 0);

  // 5. Determine Loan Category & Application Eligibility
  let jenisPengajuan: 'pertama' | 'berikutnya' | 'perpanjangan' = 'pertama';
  let isPerpanjanganEligible = false;
  let maxPlafon = 5000000;
  let maxTenor = 10;
  let kategoriTitle = 'Pinjaman Pertama';
  let kategoriBadge = 'Pinjaman Pertama';
  let canApply = false;
  let applyBlockReason = '';

  if (pendingLoan) {
    canApply = false;
    applyBlockReason = `Anda memiliki pengajuan pinjaman (${pendingLoan.nomor_pinjaman}) yang sedang dalam proses verifikasi.`;
  } else if (activeLoan) {
    if (activeLoan.jenis_pinjaman === 'pertama' || completedCount === 0) {
      jenisPengajuan = 'pertama';
      kategoriTitle = 'Pinjaman Pertama Sedang Berjalan';
      kategoriBadge = 'Pinjaman Pertama';
      canApply = false;
      applyBlockReason = 'Sesuai ketentuan KPRI FT UNAND, pinjaman pertama tidak dapat diperbaharui/diperpanjang sebelum pinjaman lunas.';
    } else {
      jenisPengajuan = 'perpanjangan';
      kategoriTitle = 'Perpanjangan Pinjaman';
      kategoriBadge = 'Perpanjangan';
      maxPlafon = isPns ? 40000000 : 20000000;
      maxTenor = isPns ? 40 : 30;

      if (countLunasAngsuran >= 3) {
        isPerpanjanganEligible = true;
        canApply = isBasicEligible;
      } else {
        isPerpanjanganEligible = false;
        canApply = false;
        applyBlockReason = `Perpanjangan pinjaman hanya dapat diajukan setelah melunasi minimal 3 angsuran (saat ini ${countLunasAngsuran}/${totalTenorActive} angsuran lunas).`;
      }
    }
  } else if (completedCount === 0) {
    jenisPengajuan = 'pertama';
    kategoriTitle = 'Pinjaman Pertama (Anggota Baru)';
    kategoriBadge = 'Pinjaman Pertama';
    maxPlafon = 5000000;
    maxTenor = 10;
    canApply = isBasicEligible;
  } else if (completedCount === 1) {
    jenisPengajuan = 'berikutnya';
    kategoriTitle = 'Pinjaman Berikutnya (Ke-2)';
    kategoriBadge = 'Pinjaman Ke-2';
    maxPlafon = 10000000;
    maxTenor = 10;
    canApply = isBasicEligible;
  } else {
    jenisPengajuan = 'berikutnya';
    kategoriTitle = `Pinjaman Berikutnya (Ke-${completedCount + 1})`;
    kategoriBadge = `Pinjaman Ke-${completedCount + 1}`;
    maxPlafon = isPns ? 40000000 : 20000000;
    maxTenor = isPns ? 40 : 30;
    canApply = isBasicEligible;
  }

  // 6. Real-time Calculations for Perpanjangan Preview
  const inputNominal = parseFloat(form.jumlah_pinjaman) || 0;
  const danaRisiko = jenisPengajuan === 'perpanjangan' ? Math.round(inputNominal * 0.01 * 100) / 100 : 0;
  const jumlahDitransfer = jenisPengajuan === 'perpanjangan' 
    ? Math.round((inputNominal - sisaPinjamanLama - danaRisiko) * 100) / 100 
    : inputNominal;
  const isTransferPositive = jenisPengajuan !== 'perpanjangan' || jumlahDitransfer > 0;

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!canApply) {
      toast.error(applyBlockReason || 'Pengajuan pinjaman belum dapat dilakukan.');
      return;
    }

    if (!sigCanvas.current || sigCanvas.current.isEmpty()) {
      toast.error('Tanda tangan digital pemohon wajib dibubuhkan.');
      return;
    }

    const nominalNumber = parseFloat(form.jumlah_pinjaman);
    const tenorNumber = parseInt(form.tenor, 10);

    if (isNaN(nominalNumber) || nominalNumber <= 0) {
      toast.error('Jumlah pinjaman harus lebih besar dari 0.');
      return;
    }

    if (nominalNumber > maxPlafon) {
      toast.error(`Jumlah pinjaman maksimal untuk kategori ini adalah ${formatRupiah(maxPlafon)}.`);
      return;
    }

    if (isNaN(tenorNumber) || tenorNumber <= 0 || tenorNumber > maxTenor) {
      toast.error(`Tenor pinjaman maksimal untuk kategori ini adalah ${maxTenor} bulan.`);
      return;
    }

    if (jenisPengajuan === 'perpanjangan' && jumlahDitransfer <= 0) {
      toast.error(`Nominal pinjaman baru (${formatRupiah(nominalNumber)}) harus lebih besar dari sisa pinjaman lama (${formatRupiah(sisaPinjamanLama)}) ditambah dana risiko (${formatRupiah(danaRisiko)}).`);
      return;
    }

    const tanda_tangan_pemohon = sigCanvas.current.toDataURL('image/png');

    setSubmitting(true);
    try {
      const res = await pinjamanService.ajukan({
        jumlah_pinjaman: nominalNumber,
        tenor: tenorNumber,
        tujuan: form.tujuan,
        tanda_tangan_pemohon
      });
      toast.success(res.data?.message || 'Pengajuan pinjaman berhasil diajukan!');
      setShowForm(false);
      setForm({ jumlah_pinjaman: '', tenor: '', tujuan: '' });
      sigCanvas.current?.clear();
      fetchData();
    } catch (err: unknown) {
      const errorMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Gagal mengajukan pinjaman';
      toast.error(errorMsg);
    } finally { 
      setSubmitting(false); 
    }
  };

  const statusBadge = (status: string) => {
    const map: Record<string, { cls: string; label: string }> = {
      diajukan: { cls: 'badge-info', label: 'Menunggu Review Bendahara' },
      ditinjau: { cls: 'badge-warning', label: 'Menunggu Persetujuan Ketua' },
      disetujui_ketua: { cls: 'badge-info', label: 'Disetujui Ketua' },
      ditolak_bendahara: { cls: 'badge-danger', label: 'Ditolak Bendahara' },
      ditolak_ketua: { cls: 'badge-danger', label: 'Ditolak Ketua' },
      dicairkan: { cls: 'badge-success', label: 'Pinjaman Aktif' },
      selesai: { cls: 'badge-secondary', label: 'Selesai (Lunas)' }
    };
    const item = map[status] || { cls: 'badge-secondary', label: status ? status.replace(/_/g, ' ') : '-' };
    return <span className={`badge ${item.cls}`}>{item.label}</span>;
  };

  const jenisBadge = (jenis?: string) => {
    if (jenis === 'pertama') return <span className="badge badge-primary">Pinjaman Pertama</span>;
    if (jenis === 'perpanjangan') return <span className="badge badge-warning">Perpanjangan</span>;
    return <span className="badge badge-secondary">Pinjaman Berikutnya</span>;
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
      {/* PAGE HEADER */}
      <div className="page-header flex justify-between items-center flex-wrap gap-12">
        <div>
          <h1 className="page-title">Pinjaman</h1>
          <p className="page-subtitle">Pengajuan, monitoring status, dan riwayat pinjaman anggota koperasi</p>
        </div>
        <button 
          onClick={() => {
            if (!isMemberActive) {
              toast.error('Status keanggotaan Anda belum aktif.');
              return;
            }
            if (!isTenureEligible) {
              toast.error(`Minimal masa keanggotaan 6 bulan untuk mengajukan pinjaman (saat ini ${lamaBulan} bulan).`);
              return;
            }
            if (!isSimpananEligible) {
              toast.error(`Minimal 6 bulan Simpanan Wajib lunas untuk mengajukan pinjaman (saat ini baru ${simpananWajibLunasCount}/6 bulan).`);
              return;
            }
            if (pendingLoan) {
              toast.error(`Anda masih memiliki pengajuan pinjaman (${pendingLoan.nomor_pinjaman}) yang sedang diproses.`);
              return;
            }
            if (activeLoan && !isPerpanjanganEligible) {
              toast.error(`Perpanjangan pinjaman hanya dapat diajukan setelah melunasi minimal 3 angsuran (saat ini ${countLunasAngsuran}/${totalTenorActive} angsuran).`);
              return;
            }
            setShowForm(!showForm);
          }} 
          className="btn btn-primary"
          style={{ opacity: canApply ? 1 : 0.65, cursor: canApply ? 'pointer' : 'not-allowed' }}
          title={
            !isMemberActive ? 'Keanggotaan belum aktif' : 
            !isTenureEligible ? 'Minimal masa keanggotaan 6 bulan' : 
            !isSimpananEligible ? 'Minimal 6 bulan Simpanan Wajib lunas' : 
            pendingLoan ? 'Pengajuan sebelumnya sedang diproses' :
            (activeLoan && !isPerpanjanganEligible) ? 'Minimal 3 angsuran lunas untuk perpanjangan' : ''
          }
        >
          <HiOutlinePlus /> {activeLoan ? 'Ajukan Perpanjangan' : 'Ajukan Pinjaman'}
        </button>
      </div>

      {/* SYARAT KELAYAKAN DASAR KEANGGOTAAN */}
      <div className="card" style={{ marginBottom: 20, padding: 16 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <HiOutlineInformationCircle size={20} style={{ color: 'var(--primary-600)' }} />
            <h4 style={{ margin: 0, fontSize: 15, fontWeight: 600, color: 'var(--text-primary)' }}>
              Syarat Kelayakan Pengajuan Pinjaman
            </h4>
          </div>
          <span className="badge badge-secondary" style={{ fontSize: 12 }}>
            Status Kepegawaian: <strong>{labelKepegawaian}</strong>
          </span>
        </div>

        <div className="grid grid-3" style={{ gap: 12 }}>
          {/* SYARAT 1: STATUS KEANGGOTAAN */}
          <div style={{ 
            border: `1px solid ${isMemberActive ? 'var(--success)' : 'var(--danger)'}`, 
            borderRadius: 8, 
            padding: '12px 14px', 
            background: isMemberActive ? 'rgba(34,197,94,0.06)' : 'rgba(239,68,68,0.06)',
            display: 'flex',
            alignItems: 'center',
            gap: 10
          }}>
            {isMemberActive ? (
              <HiOutlineCheckCircle size={22} style={{ color: 'var(--success)', flexShrink: 0 }} />
            ) : (
              <HiOutlineXCircle size={22} style={{ color: 'var(--danger)', flexShrink: 0 }} />
            )}
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Status Keanggotaan</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: isMemberActive ? 'var(--success)' : 'var(--danger)' }}>
                {isMemberActive ? 'Anggota Aktif' : 'Belum Aktif'}
              </div>
            </div>
          </div>

          {/* SYARAT 2: MASA KEANGGOTAAN */}
          <div style={{ 
            border: `1px solid ${isTenureEligible ? 'var(--success)' : 'var(--warning)'}`, 
            borderRadius: 8, 
            padding: '12px 14px', 
            background: isTenureEligible ? 'rgba(34,197,94,0.06)' : 'rgba(245,158,11,0.06)',
            display: 'flex',
            alignItems: 'center',
            gap: 10
          }}>
            {isTenureEligible ? (
              <HiOutlineCheckCircle size={22} style={{ color: 'var(--success)', flexShrink: 0 }} />
            ) : (
              <HiOutlineExclamationCircle size={22} style={{ color: 'var(--warning)', flexShrink: 0 }} />
            )}
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Masa Keanggotaan (Min. 6 Bln)</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: isTenureEligible ? 'var(--success)' : 'var(--warning)' }}>
                {lamaBulan} / 6 Bulan {isTenureEligible ? '(Terpenuhi)' : '(Belum Cukup)'}
              </div>
            </div>
          </div>

          {/* SYARAT 3: SIMPANAN WAJIB LUNAS */}
          <div style={{ 
            border: `1px solid ${isSimpananEligible ? 'var(--success)' : 'var(--warning)'}`, 
            borderRadius: 8, 
            padding: '12px 14px', 
            background: isSimpananEligible ? 'rgba(34,197,94,0.06)' : 'rgba(245,158,11,0.06)',
            display: 'flex',
            alignItems: 'center',
            gap: 10
          }}>
            {isSimpananEligible ? (
              <HiOutlineCheckCircle size={22} style={{ color: 'var(--success)', flexShrink: 0 }} />
            ) : (
              <HiOutlineExclamationCircle size={22} style={{ color: 'var(--warning)', flexShrink: 0 }} />
            )}
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>Simpanan Wajib Lunas (Min. 6 Bln)</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: isSimpananEligible ? 'var(--success)' : 'var(--warning)' }}>
                {simpananWajibLunasCount} / 6 Bulan {isSimpananEligible ? '(Terpenuhi)' : '(Belum Cukup)'}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ALERT PENGAJUAN SEDANG DIPROSES */}
      {pendingLoan && (
        <div className="card" style={{ marginBottom: 20, borderColor: '#60a5fa', background: '#eff6ff' }}>
          <div className="flex items-start justify-between flex-wrap gap-12">
            <div className="flex items-start gap-12">
              <HiOutlineInformationCircle style={{ fontSize: 26, color: '#2563eb', flexShrink: 0, marginTop: 2 }} />
              <div>
                <h4 style={{ color: '#1d4ed8', margin: '0 0 4px', fontSize: 15 }}>Pengajuan Pinjaman Sedang Diproses</h4>
                <p style={{ color: 'var(--text-secondary)', fontSize: 13, margin: '0 0 6px' }}>
                  Anda memiliki pengajuan pinjaman <strong>{pendingLoan.nomor_pinjaman}</strong> ({formatRupiah(pendingLoan.jumlah_pinjaman)}) yang saat ini berstatus {statusBadge(pendingLoan.status)}.
                </p>
                <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                  Pengajuan pinjaman baru dapat dilakukan setelah pengajuan saat ini selesai diproses atau disetujui.
                </div>
              </div>
            </div>
            <button 
              onClick={() => navigate(`/pinjaman/${pendingLoan.pinjaman_id || pendingLoan.id}`)} 
              className="btn btn-sm btn-secondary"
            >
              Lihat Detail Pengajuan
            </button>
          </div>
        </div>
      )}

      {/* KONDISI C: PINJAMAN AKTIF ADA TAPI BELUM MEMENUHI SYARAT PERPANJANGAN (< 3 ANGSURAN LUNAS) */}
      {activeLoan && !isPerpanjanganEligible && !pendingLoan && (
        <div className="card" style={{ marginBottom: 20, borderColor: 'var(--warning)', background: 'rgba(245,158,11,0.06)' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
            <HiOutlineExclamationCircle size={28} style={{ color: 'var(--warning)', flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <div className="flex justify-between items-center flex-wrap gap-8">
                <h4 style={{ color: 'var(--warning)', margin: 0, fontSize: 15, fontWeight: 600 }}>
                  Perpanjangan Belum Memenuhi Syarat
                </h4>
                <span className="badge badge-warning">Pinjaman Aktif Sedang Berjalan</span>
              </div>
              <p style={{ color: 'var(--text-primary)', fontSize: 13, margin: '8px 0 12px' }}>
                Anda saat ini memiliki pinjaman aktif <strong>{activeLoan.nomor_pinjaman}</strong>. Sesuai ketentuan koperasi, perpanjangan pinjaman hanya dapat diajukan setelah minimal <strong>3 angsuran berstatus lunas</strong>.
              </p>

              <div className="grid grid-3" style={{ gap: 10, marginTop: 10 }}>
                <div style={{ background: '#fff', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Nomor Pinjaman Aktif</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{activeLoan.nomor_pinjaman}</div>
                </div>
                <div style={{ background: '#fff', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Angsuran Terbayar Lunas</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--warning)', marginTop: 2 }}>
                    {countLunasAngsuran} dari {totalTenorActive} Angsuran (Kurang {Math.max(0, 3 - countLunasAngsuran)})
                  </div>
                </div>
                <div style={{ background: '#fff', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Sisa Pinjaman Pokok Lama</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--danger)', marginTop: 2 }}>{formatRupiah(sisaPinjamanLama)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* KONDISI D: PINJAMAN AKTIF ADA & MEMENUHI SYARAT PERPANJANGAN (>= 3 ANGSURAN LUNAS) */}
      {activeLoan && isPerpanjanganEligible && !pendingLoan && (
        <div className="card" style={{ marginBottom: 20, borderColor: '#3b82f6', background: 'linear-gradient(135deg, rgba(59,130,246,0.04), rgba(34,197,94,0.04))' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 14 }}>
            <HiOutlineRefresh size={28} style={{ color: 'var(--primary-600)', flexShrink: 0, marginTop: 2 }} />
            <div style={{ flex: 1 }}>
              <div className="flex justify-between items-center flex-wrap gap-8">
                <h4 style={{ color: 'var(--primary-700, #1d4ed8)', margin: 0, fontSize: 16, fontWeight: 600 }}>
                  Perpanjangan Pinjaman (Memenuhi Syarat)
                </h4>
                <span className="badge badge-success">Boleh Mengajukan Perpanjangan</span>
              </div>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13, margin: '6px 0 12px' }}>
                Anda memenuhi syarat untuk mengajukan perpanjangan pinjaman karena telah melunasi minimal 3 angsuran pada pinjaman aktif <strong>{activeLoan.nomor_pinjaman}</strong>.
              </p>

              <div className="grid grid-3" style={{ gap: 10, marginTop: 10 }}>
                <div style={{ background: 'var(--bg-card)', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Nomor Pinjaman Aktif</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>{activeLoan.nomor_pinjaman}</div>
                </div>
                <div style={{ background: 'var(--bg-card)', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Angsuran Lunas (Min. 3 Bln)</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--success)', marginTop: 2 }}>
                    {countLunasAngsuran} dari {totalTenorActive} Angsuran (Terpenuhi)
                  </div>
                </div>
                <div style={{ background: 'var(--bg-card)', padding: '10px 12px', borderRadius: 6, border: '1px solid var(--border-color)' }}>
                  <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Sisa Pinjaman Lama</div>
                  <div style={{ fontSize: 13, fontWeight: 600, color: 'var(--danger)', marginTop: 2 }}>{formatRupiah(sisaPinjamanLama)}</div>
                </div>
              </div>

              <div style={{ marginTop: 12, padding: '8px 12px', background: 'rgba(59,130,246,0.06)', borderRadius: 6, fontSize: 12, color: 'var(--text-secondary)' }}>
                <strong>Ketentuan Perpanjangan:</strong> Jasa koperasi <strong>0,8%</strong> / bulan • Dana Risiko <strong>1%</strong> dari total pinjaman baru • Plafon maksimal pegawai <strong>{labelKepegawaian}</strong>: <strong>{formatRupiah(maxPlafon)}</strong> (Tenor maks. <strong>{maxTenor} bulan</strong>).
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FORM PENGAJUAN PINJAMAN */}
      {showForm && canApply && (
        <div className="card" style={{ marginBottom: 24, border: '1.5px solid var(--primary-400, #60a5fa)' }}>
          <div className="card-header flex justify-between items-center flex-wrap gap-8">
            <div>
              <h3 className="card-title" style={{ margin: 0 }}>Formulir Permohonan {kategoriTitle}</h3>
              <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--text-secondary)' }}>
                Plafon maksimal pegawai {labelKepegawaian}: <strong>{formatRupiah(maxPlafon)}</strong> • Tenor maks: <strong>{maxTenor} bulan</strong>
              </p>
            </div>
            <span className="badge badge-info">{kategoriBadge}</span>
          </div>

          <form onSubmit={handleSubmit} style={{ marginTop: 12 }}>
            <div className="grid grid-2" style={{ gap: 16 }}>
              {/* JUMLAH PINJAMAN */}
              <div className="form-group">
                <label className="form-label">
                  Jumlah Pinjaman Baru (Rp) * (Maks. {formatRupiah(maxPlafon)})
                </label>
                <input 
                  type="number" 
                  className="form-input" 
                  placeholder={`Contoh: ${jenisPengajuan === 'pertama' ? '5000000' : '10000000'}`} 
                  min="100000"
                  max={maxPlafon} 
                  value={form.jumlah_pinjaman} 
                  onChange={(e) => setForm({ ...form, jumlah_pinjaman: e.target.value })} 
                  required 
                />
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  * Kategori: {kategoriBadge} (Status: {labelKepegawaian})
                </div>
              </div>

              {/* TENOR */}
              <div className="form-group">
                <label className="form-label">
                  Tenor (Bulan) * (Maks. {maxTenor} bulan)
                </label>
                <input 
                  type="number" 
                  className="form-input" 
                  placeholder={`Contoh: ${Math.min(10, maxTenor)}`} 
                  min="1" 
                  max={maxTenor} 
                  value={form.tenor} 
                  onChange={(e) => setForm({ ...form, tenor: e.target.value })} 
                  required 
                />
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  * Jasa flat/anuitas KPRI 0,8% per bulan
                </div>
              </div>

              {/* TUJUAN PINJAMAN */}
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Tujuan / Keperluan Pinjaman *</label>
                <textarea 
                  className="form-textarea" 
                  placeholder="Jelaskan secara singkat keperluan permohonan pinjaman..." 
                  value={form.tujuan} 
                  onChange={(e) => setForm({ ...form, tujuan: e.target.value })} 
                  required
                ></textarea>
              </div>

              {/* PREVIEW PERHITUNGAN REAL-TIME KHUSUS PERPANJANGAN */}
              {jenisPengajuan === 'perpanjangan' && (
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <div style={{ 
                    border: '1.5px solid var(--primary-300, #93c5fd)', 
                    borderRadius: 8, 
                    padding: 16, 
                    background: 'linear-gradient(135deg, #f8fafc, #eff6ff)' 
                  }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                      <HiOutlineCalculator size={20} style={{ color: 'var(--primary-600)' }} />
                      <h4 style={{ margin: 0, fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                        Preview Real-Time Perhitungan Perpanjangan
                      </h4>
                    </div>

                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, fontSize: 13 }}>
                      <div className="flex justify-between items-center" style={{ padding: '3px 0' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Pinjaman Baru yang Diajukan:</span>
                        <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {formatRupiah(inputNominal)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center" style={{ padding: '3px 0' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Pelunasan Sisa Pinjaman Lama ({activeLoan?.nomor_pinjaman}):</span>
                        <span style={{ fontWeight: 600, color: 'var(--danger)' }}>
                          - {formatRupiah(sisaPinjamanLama)}
                        </span>
                      </div>
                      <div className="flex justify-between items-center" style={{ padding: '3px 0' }}>
                        <span style={{ color: 'var(--text-secondary)' }}>Dana Risiko (1% dari Pinjaman Baru):</span>
                        <span style={{ fontWeight: 600, color: 'var(--warning)' }}>
                          - {formatRupiah(danaRisiko)}
                        </span>
                      </div>
                      <div style={{ borderTop: '1.5px dashed var(--border-color)', margin: '4px 0' }}></div>
                      <div className="flex justify-between items-center" style={{ padding: '4px 0', fontSize: 15 }}>
                        <span style={{ fontWeight: 700, color: 'var(--text-primary)' }}>Jumlah yang Ditransfer (Pencairan Bersih):</span>
                        <span style={{ fontWeight: 800, color: isTransferPositive ? 'var(--success)' : 'var(--danger)', fontSize: 16 }}>
                          {formatRupiah(jumlahDitransfer)}
                        </span>
                      </div>
                    </div>

                    {inputNominal > 0 && !isTransferPositive && (
                      <div style={{ marginTop: 10, padding: '8px 10px', background: 'rgba(239,68,68,0.1)', color: 'var(--danger)', borderRadius: 6, fontSize: 12 }}>
                        ⚠️ <strong>Peringatan:</strong> Nominal pinjaman baru belum menghasilkan dana transfer positif. Silakan naikkan nominal pinjaman baru agar melebihi sisa pinjaman lama ({formatRupiah(sisaPinjamanLama)}) + dana risiko ({formatRupiah(danaRisiko)}).
                      </div>
                    )}

                    <div style={{ marginTop: 8, fontSize: 11, color: 'var(--text-muted)', fontStyle: 'italic' }}>
                      * Catatan: Jadwal angsuran dihitung berdasarkan total pinjaman baru ({formatRupiah(inputNominal)}), bukan jumlah dana yang ditransfer.
                    </div>
                  </div>
                </div>
              )}

              {/* TANDA TANGAN DIGITAL PEMOHON */}
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <div className="flex justify-between items-center mb-8">
                  <label className="form-label" style={{ margin: 0 }}>Tanda Tangan Digital Pemohon *</label>
                  <button
                    type="button"
                    onClick={() => sigCanvas.current?.clear()}
                    style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 13 }}
                  >
                    Bersihkan
                  </button>
                </div>
                <div style={{ border: '1.5px solid var(--border-color)', borderRadius: 8, background: '#fff', overflow: 'hidden', maxWidth: 460 }}>
                  <SignaturePad ref={sigCanvas} canvasProps={{ width: 460, height: 160, className: 'sigCanvas' }} />
                </div>
                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 6 }}>
                  * Bubuhkan tanda tangan Anda pada kotak di atas sebagai pemohon pinjaman resmi.
                </div>
              </div>
            </div>

            <div className="flex gap-12 mt-16">
              <button 
                type="submit" 
                className="btn btn-primary" 
                disabled={submitting || (jenisPengajuan === 'perpanjangan' && !isTransferPositive)}
              >
                {submitting ? <span className="spinner spinner-sm"></span> : (jenisPengajuan === 'perpanjangan' ? 'Ajukan Perpanjangan Pinjaman' : 'Ajukan Pinjaman')}
              </button>
              <button 
                type="button" 
                onClick={() => { setShowForm(false); sigCanvas.current?.clear(); }} 
                className="btn btn-secondary"
              >
                Batal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* RIWAYAT PINJAMAN */}
      <div className="card">
        <div className="card-header flex justify-between items-center flex-wrap gap-8">
          <h3 className="card-title" style={{ margin: 0 }}>Riwayat Pinjaman Saya</h3>
          <span className="badge badge-secondary">{pinjaman.length} Total Pengajuan</span>
        </div>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th>No. Pinjaman</th>
                <th>Jenis Pinjaman</th>
                <th>Jumlah Pinjaman</th>
                <th>Tenor</th>
                <th>Status</th>
                <th>Tanggal Pengajuan</th>
                <th style={{ textAlign: 'center' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {pinjaman.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center text-muted" style={{ padding: 32 }}>
                    Belum ada riwayat pengajuan pinjaman
                  </td>
                </tr>
              ) : (
                pinjaman.map((p) => (
                  <tr key={p.pinjaman_id || p.id}>
                    <td style={{ fontWeight: 600 }}>{p.nomor_pinjaman}</td>
                    <td>{jenisBadge(p.jenis_pinjaman)}</td>
                    <td style={{ fontWeight: 600 }}>{formatRupiah(p.jumlah_pinjaman)}</td>
                    <td>{p.tenor} bulan</td>
                    <td>{statusBadge(p.status)}</td>
                    <td>{p.tanggal_pengajuan ? new Date(p.tanggal_pengajuan).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}</td>
                    <td style={{ textAlign: 'center' }}>
                      <button 
                        onClick={() => navigate(`/pinjaman/${p.pinjaman_id || p.id}`)} 
                        className="btn btn-sm btn-secondary flex items-center gap-4"
                        style={{ margin: '0 auto' }}
                      >
                        Detail <HiOutlineArrowNarrowRight size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default PinjamanPage;
