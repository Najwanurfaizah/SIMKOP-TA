import React, { useState, useEffect, useCallback } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import {
  dashboardService,
  pendaftaranService,
  pembayaranService,
  simpananService,
  angsuranService,
  pengaturanService,
  pinjamanService,
} from '../../services';
import type { PengumumanItem } from '../../services/pengaturanService';
import toast from 'react-hot-toast';
import {
  HiOutlineUserGroup, HiOutlineCash, HiOutlineCreditCard, HiOutlineCalendar,
  HiOutlineClipboardCheck, HiOutlineArrowRight, HiOutlineExclamationCircle,
  HiOutlineShieldCheck, HiOutlineUserCircle, HiOutlineClock, HiOutlineRefresh,
  HiOutlineUserAdd, HiOutlineChartBar, HiOutlineArrowCircleRight
} from 'react-icons/hi';
import StatCard from '../../components/dashboard/StatCard';
import QuickActions, { type QuickActionItem } from '../../components/dashboard/QuickActions';
import TransactionTable from '../../components/dashboard/TransactionTable';
import SavingsChartCard, { type SavingsChartPoint } from '../../components/dashboard/SavingsChartCard';
import AnnouncementsCard from '../../components/dashboard/AnnouncementsCard';
import ActionCard from '../../components/dashboard/ActionCard';
import ActivityList, { type ActivityItem } from '../../components/dashboard/ActivityList';
import DueInstallmentsTable, { type DueInstallmentItem } from '../../components/dashboard/DueInstallmentsTable';
import MonthlySavingsBarChart, { type MonthlySavingsBarPoint } from '../../components/dashboard/MonthlySavingsBarChart';

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        options: {
          onSuccess?: (result: any) => void;
          onPending?: (result: any) => void;
          onError?: (result: any) => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

export interface TransaksiDashboard {
  id: number | string;
  created_at: string;
  tipe: string;
  jumlah: number;
  status: string;
}

export interface PinjamanDashboardKetua {
  pinjaman_id?: number | string;
  id?: number | string;
  nomor_pinjaman: string;
  jumlah_pinjaman: number;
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

export interface DashboardData {
  // Anggota
  namaLengkap?: string;
  noAnggota?: string;
  totalSimpanan?: number;
  pinjamanAktif?: { jumlah: number };
  angsuranBelumBayar?: number;
  tanggalBergabung?: string;
  transaksiTerbaru?: TransaksiDashboard[];
  
  // Bendahara
  totalAnggotaAktif?: number;
  calonAnggotaMenunggu?: number;
  totalSimpananMasuk?: number;
  pinjamanMenungguReview?: number;
  totalPinjamanAktif?: number;
  pengunduranDiriMenunggu?: number;

  // Ketua
  totalMenunggu?: number;
  totalDisetujuiBulanIni?: number;
  pinjamanMenungguApproval?: PinjamanDashboardKetua[];
  riwayatApproval?: PinjamanDashboardKetua[];
  [key: string]: any;
}

export interface PendaftaranStatusDashboard {
  status: string;
  nominal_simpanan_pokok?: number;
}

interface SimpananBreakdown {
  pokok: number;
  wajib: number;
  sukarela: number; // TODO: Ganti dengan data dari API jika Simpanan Sukarela sudah tersedia di backend
}

interface NextAngsuranInfo {
  nominal: number;
  jatuhTempo: string;
  angsuranKe?: number;
}

// TODO: Data dummy fallback untuk grafik pertumbuhan simpanan apabila anggota belum memiliki riwayat >= 2 bulan
const DUMMY_SAVINGS_CHART: SavingsChartPoint[] = [
  { bulan: 'Jul', total: 200000 },
  { bulan: 'Agu', total: 300000 },
  { bulan: 'Sep', total: 400000 },
  { bulan: 'Okt', total: 500000 },
  { bulan: 'Nov', total: 600000 },
  { bulan: 'Des', total: 700000 },
];

// TODO: Data dummy fallback untuk grafik batang simpanan masuk Bendahara bila belum ada data lunas 6 bulan terakhir
const DUMMY_MONTHLY_SAVINGS_BARS: MonthlySavingsBarPoint[] = [
  { bulan: 'Jul', total: 400000 },
  { bulan: 'Agu', total: 650000 },
  { bulan: 'Sep', total: 550000 },
  { bulan: 'Okt', total: 800000 },
  { bulan: 'Nov', total: 950000 },
  { bulan: 'Des', total: 1100000 },
];

const BENDAHARA_QUICK_ACTIONS: QuickActionItem[] = [
  {
    label: 'Catat Simpanan',
    description: 'Catat hasil potongan gaji & monitoring simpanan',
    to: '/simpanan/monitoring',
    icon: <HiOutlineCash size={22} />,
    toneBg: '#DCFCE7',
    toneColor: '#065F46',
  },
  {
    label: 'Verifikasi Calon Anggota',
    description: 'Tinjau berkas & setujui pendaftaran baru',
    to: '/calon-anggota',
    icon: <HiOutlineUserAdd size={22} />,
    toneBg: '#FEF3C7',
    toneColor: '#B45309',
  },
  {
    label: 'Lihat Laporan',
    description: 'Rekap anggota, simpanan, pinjaman & angsuran',
    to: '/laporan',
    icon: <HiOutlineChartBar size={22} />,
    toneBg: '#DBEAFE',
    toneColor: '#1D4ED8',
  },
];

const KETUA_QUICK_ACTIONS: QuickActionItem[] = [
  {
    label: 'Approval Pinjaman',
    description: 'Tinjau dan putuskan pengajuan pinjaman anggota',
    to: '/pinjaman/approval',
    icon: <HiOutlineClipboardCheck size={22} />,
    toneBg: '#FEF3C7',
    toneColor: '#B45309',
  },
  {
    label: 'Monitoring Angsuran',
    description: 'Pantau ketepatan pembayaran & tunggakan angsuran',
    to: '/angsuran/monitoring',
    icon: <HiOutlineCalendar size={22} />,
    toneBg: '#DCFCE7',
    toneColor: '#065F46',
  },
  {
    label: 'Lihat Laporan',
    description: 'Rekap anggota, simpanan, pinjaman & angsuran',
    to: '/laporan',
    icon: <HiOutlineChartBar size={22} />,
    toneBg: '#DBEAFE',
    toneColor: '#1D4ED8',
  },
];

const DashboardPage = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<boolean>(false);
  const [pendaftaran, setPendaftaran] = useState<PendaftaranStatusDashboard | null>(null);
  const [nominalPokok, setNominalPokok] = useState(100000);
  const [submitting, setSubmitting] = useState(false);
  const [simpananBreakdown, setSimpananBreakdown] = useState<SimpananBreakdown>({
    pokok: 0,
    wajib: 0,
    sukarela: 0,
  });
  const [nextAngsuran, setNextAngsuran] = useState<NextAngsuranInfo | null>(null);
  const [savingsChart, setSavingsChart] = useState<{ points: SavingsChartPoint[]; isDummy: boolean }>({
    points: DUMMY_SAVINGS_CHART,
    isDummy: true,
  });
  const [announcements, setAnnouncements] = useState<PengumumanItem[]>([]);
  // State khusus Dashboard Bendahara
  const [activeLoansCount, setActiveLoansCount] = useState<number>(0);
  const [bendaharaActivities, setBendaharaActivities] = useState<ActivityItem[]>([]);
  const [dueInstallments, setDueInstallments] = useState<DueInstallmentItem[]>([]);
  const [monthlySavingsBars, setMonthlySavingsBars] = useState<{
    points: MonthlySavingsBarPoint[];
    isDummy: boolean;
  }>({ points: DUMMY_MONTHLY_SAVINGS_BARS, isDummy: true });

  const buildSavingsChart = (
    totalPokok: number,
    simpananWajibList: Array<{ periode?: string; jumlah?: number | string; status?: string }>
  ): { points: SavingsChartPoint[]; isDummy: boolean } => {
    const lunasWajib = (simpananWajibList || [])
      .filter((s) => s.status === 'lunas' && s.periode)
      .sort((a, b) => String(a.periode).localeCompare(String(b.periode)));

    if (lunasWajib.length < 2) {
      return { points: DUMMY_SAVINGS_CHART, isDummy: true };
    }

    let running = totalPokok || 0;
    const allPoints: SavingsChartPoint[] = lunasWajib.map((s) => {
      running += Number(s.jumlah || 0);
      const [year, month] = String(s.periode).split('-');
      const d = new Date(Number(year), Number(month) - 1, 1);
      const label = d.toLocaleDateString('id-ID', { month: 'short' });
      return { bulan: label, total: running };
    });

    return { points: allPoints.slice(-6), isDummy: false };
  };

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(false);
    try {
      const res = await dashboardService.getDashboard();
      setData(res.data.data);

      // Untuk anggota: ambil rincian simpanan, jadwal angsuran berikutnya, pengumuman, dan status pendaftaran secara paralel
      if (user?.role === 'anggota') {
        const [pendRes, simpRes, angsRes, annRes] = await Promise.allSettled([
          pendaftaranService.getStatus(),
          simpananService.getSimpananSaya(),
          angsuranService.getAngsuranSaya(),
          pengaturanService.getPengumuman(),
        ]);

        if (annRes.status === 'fulfilled') {
          setAnnouncements(annRes.value.data?.pengumuman || []);
        }

        if (pendRes.status === 'fulfilled') {
          setPendaftaran(pendRes.value.data.pendaftaran);
          if (pendRes.value.data.nominal_simpanan_pokok) {
            setNominalPokok(pendRes.value.data.nominal_simpanan_pokok);
          }
        }

        if (simpRes.status === 'fulfilled') {
          const sData = simpRes.value.data;
          const pokok = Number(sData.totalSimpananPokok || 0);
          const wajib = Number(sData.totalSimpananWajib || 0);
          // TODO: Ambil totalSimpananSukarela dari API apabila jenis simpanan sukarela ditambahkan di backend
          const sukarela = 0;
          setSimpananBreakdown({ pokok, wajib, sukarela });
          setSavingsChart(buildSavingsChart(pokok, sData.simpananWajib || []));
        }

        if (angsRes.status === 'fulfilled') {
          const list = Array.isArray(angsRes.value.data?.angsuran) ? angsRes.value.data.angsuran : [];
          const upcoming = list
            .filter((a: any) => a.status !== 'lunas')
            .sort((a: any, b: any) => {
              const tA = a.jatuh_tempo ? new Date(a.jatuh_tempo).getTime() : Number.MAX_SAFE_INTEGER;
              const tB = b.jatuh_tempo ? new Date(b.jatuh_tempo).getTime() : Number.MAX_SAFE_INTEGER;
              return tA - tB;
            })[0];

          if (upcoming) {
            const sisa = Math.max(
              0,
              Number(upcoming.total_angsuran || 0) - Number(upcoming.jumlah_dibayar || 0)
            );
            setNextAngsuran({
              nominal: sisa > 0 ? sisa : Number(upcoming.total_angsuran || 0),
              jatuhTempo: upcoming.jatuh_tempo,
              angsuranKe: upcoming.angsuran_ke,
            });
          } else {
            setNextAngsuran(null);
          }
        }
      }

      // Untuk Bendahara: muat data aktivitas terbaru, angsuran jatuh tempo, jumlah pinjaman aktif, dan grafik simpanan 6 bulan
      if (user?.role === 'bendahara') {
        const [simpRes, pinjRes, angsRes, calonRes] = await Promise.allSettled([
          simpananService.getMonitoring({ status: 'lunas', limit: 200 }),
          pinjamanService.getDaftar(),
          angsuranService.getMonitoring({ limit: 100 }),
          pendaftaranService.getCalonAnggota(),
        ]);

        const mergedActivities: ActivityItem[] = [];

        // 1. Simpanan masuk (aktivitas + grafik batang 6 bulan)
        if (simpRes.status === 'fulfilled') {
          const rows: any[] = simpRes.value.data?.simpanan || [];
          rows.slice(0, 6).forEach((s) => {
            const nama = s.anggota?.nama_lengkap || 'Anggota';
            const jenisLabel = s.jenis === 'pokok' ? 'Simpanan Pokok' : 'Simpanan Wajib';
            mergedActivities.push({
              id: `simp-${s.simpanan_id || s.id}`,
              kind: 'simpanan',
              description: `${nama} membayar ${jenisLabel}`,
              amount: Number(s.jumlah || 0),
              timestamp: s.tanggal_pembayaran || s.updated_at || s.created_at,
            });
          });

          // Agregasi 6 bulan terakhir kalender
          const now = new Date();
          const buckets: Array<{ key: string; bulan: string; total: number }> = [];
          for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const bulan = d.toLocaleDateString('id-ID', { month: 'short' });
            buckets.push({ key, bulan, total: 0 });
          }

          let hasAnySavings = false;
          rows.forEach((s) => {
            const dateSrc = s.tanggal_pembayaran || s.created_at;
            if (!dateSrc) return;
            const d = new Date(dateSrc);
            if (isNaN(d.getTime())) return;
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            const target = buckets.find((b) => b.key === key);
            if (target) {
              target.total += Number(s.jumlah || 0);
              if (Number(s.jumlah || 0) > 0) hasAnySavings = true;
            }
          });

          if (hasAnySavings) {
            setMonthlySavingsBars({
              points: buckets.map(({ bulan, total }) => ({ bulan, total })),
              isDummy: false,
            });
          } else {
            setMonthlySavingsBars({ points: DUMMY_MONTHLY_SAVINGS_BARS, isDummy: true });
          }
        }

        // 2. Pinjaman (jumlah aktif + pengajuan terbaru)
        if (pinjRes.status === 'fulfilled') {
          const loans: any[] = pinjRes.value.data?.pinjaman || [];
          const aktifCount = loans.filter(
            (p) => p.status === 'dicairkan' || p.status === 'disetujui_ketua'
          ).length;
          setActiveLoansCount(aktifCount);

          loans.slice(0, 6).forEach((p) => {
            const nama = p.anggota?.nama_lengkap || 'Anggota';
            mergedActivities.push({
              id: `pinj-${p.pinjaman_id || p.id}`,
              kind: 'pinjaman',
              description: `${nama} mengajukan pinjaman ${p.nomor_pinjaman || ''}`.trim(),
              amount: Number(p.jumlah_pinjaman || 0),
              timestamp: p.tanggal_pengajuan || p.created_at,
            });
          });
        }

        // 3. Angsuran (jatuh tempo <= 7 hari / menunggak + pelunasan terbaru)
        if (angsRes.status === 'fulfilled') {
          const angList: any[] = angsRes.value.data?.angsuran || [];
          const todayStart = new Date();
          todayStart.setHours(0, 0, 0, 0);
          const sevenDaysLater = new Date(todayStart);
          sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);

          const dueRows: DueInstallmentItem[] = angList
            .filter((a) => {
              if (a.status === 'lunas') return false;
              if (a.status === 'terlambat') return true;
              if (!a.jatuh_tempo) return false;
              const jt = new Date(a.jatuh_tempo);
              jt.setHours(0, 0, 0, 0);
              return jt <= sevenDaysLater;
            })
            .sort((a, b) => {
              const tA = a.jatuh_tempo ? new Date(a.jatuh_tempo).getTime() : Number.MAX_SAFE_INTEGER;
              const tB = b.jatuh_tempo ? new Date(b.jatuh_tempo).getTime() : Number.MAX_SAFE_INTEGER;
              return tA - tB;
            })
            .slice(0, 6)
            .map((a) => {
              const jt = a.jatuh_tempo ? new Date(a.jatuh_tempo) : null;
              if (jt) jt.setHours(0, 0, 0, 0);
              const isOverdue = a.status === 'terlambat' || Boolean(jt && jt < todayStart);
              const sisa = Math.max(
                0,
                Number(a.total_angsuran || 0) - Number(a.jumlah_dibayar || 0)
              );
              return {
                id: a.angsuran_id || a.id,
                namaAnggota: a.anggota_angsuran?.nama_lengkap || a.anggota?.nama_lengkap || 'Anggota',
                nominal: sisa > 0 ? sisa : Number(a.total_angsuran || 0),
                jatuhTempo: a.jatuh_tempo,
                isOverdue,
              };
            });

          setDueInstallments(dueRows);

          angList
            .filter((a) => a.status === 'lunas' && a.tanggal_bayar)
            .slice(0, 5)
            .forEach((a) => {
              const nama = a.anggota_angsuran?.nama_lengkap || a.anggota?.nama_lengkap || 'Anggota';
              mergedActivities.push({
                id: `angs-${a.angsuran_id || a.id}`,
                kind: 'angsuran',
                description: `${nama} melunasi angsuran ke-${a.angsuran_ke || ''}`.trim(),
                amount: Number(a.jumlah_dibayar || a.total_angsuran || 0),
                timestamp: a.tanggal_bayar,
              });
            });
        }

        // 4. Calon anggota baru
        if (calonRes.status === 'fulfilled') {
          const calonList: any[] = calonRes.value.data?.pendaftaran || [];
          calonList.slice(0, 5).forEach((c) => {
            const nama = c.anggota?.nama_lengkap || c.nama_lengkap || 'Calon Anggota';
            mergedActivities.push({
              id: `calon-${c.pendaftaran_id || c.id}`,
              kind: 'calon_anggota',
              description: `${nama} mendaftar sebagai calon anggota baru`,
              amount: null,
              timestamp: c.submitted_at || c.created_at,
            });
          });
        }

        mergedActivities.sort(
          (a, b) => new Date(b.timestamp || 0).getTime() - new Date(a.timestamp || 0).getTime()
        );
        setBendaharaActivities(mergedActivities.slice(0, 5));
      }

      // Untuk Ketua: muat juga daftar angsuran jatuh tempo / menunggak
      if (user?.role === 'ketua') {
        try {
          const angsRes = await angsuranService.getMonitoring({ limit: 100 });
          const angList: any[] = angsRes.data?.angsuran || [];
          const todayStart = new Date();
          todayStart.setHours(0, 0, 0, 0);
          const sevenDaysLater = new Date(todayStart);
          sevenDaysLater.setDate(sevenDaysLater.getDate() + 7);

          const dueRows: DueInstallmentItem[] = angList
            .filter((a) => {
              if (a.status === 'lunas') return false;
              if (a.status === 'terlambat') return true;
              if (!a.jatuh_tempo) return false;
              const jt = new Date(a.jatuh_tempo);
              jt.setHours(0, 0, 0, 0);
              return jt <= sevenDaysLater;
            })
            .sort((a, b) => {
              const tA = a.jatuh_tempo ? new Date(a.jatuh_tempo).getTime() : Number.MAX_SAFE_INTEGER;
              const tB = b.jatuh_tempo ? new Date(b.jatuh_tempo).getTime() : Number.MAX_SAFE_INTEGER;
              return tA - tB;
            })
            .slice(0, 6)
            .map((a) => {
              const jt = a.jatuh_tempo ? new Date(a.jatuh_tempo) : null;
              if (jt) jt.setHours(0, 0, 0, 0);
              const isOverdue = a.status === 'terlambat' || Boolean(jt && jt < todayStart);
              const sisa = Math.max(
                0,
                Number(a.total_angsuran || 0) - Number(a.jumlah_dibayar || 0)
              );
              return {
                id: a.angsuran_id || a.id,
                namaAnggota: a.anggota_angsuran?.nama_lengkap || a.anggota?.nama_lengkap || 'Anggota',
                nominal: sisa > 0 ? sisa : Number(a.total_angsuran || 0),
                jatuhTempo: a.jatuh_tempo,
                isOverdue,
              };
            });

          setDueInstallments(dueRows);
        } catch {
          setDueInstallments([]);
        }
      }
    } catch (err) {
      setError(true);
      toast.error('Gagal memuat dashboard');
    } finally {
      setLoading(false);
    }
  }, [user?.role]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const formatRupiah = (num: number | undefined) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(num || 0);
  };

  const formatTanggalPendek = (tanggal?: string) => {
    if (!tanggal) return '-';
    return new Date(tanggal).toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const handleBayarSimpananPokok = async () => {
    setSubmitting(true);
    try {
      const res = await pendaftaranService.bayarPokok();
      const { snapToken, orderId } = res.data;
      
      if (window.snap) {
        window.snap.pay(snapToken, {
          onSuccess: async () => { 
            toast.success('Pembayaran berhasil!'); 
            // Manual sync since webhook might not reach localhost
            if (orderId) {
              try {
                await pembayaranService.syncPayment(orderId);
              } catch(e) { console.error('Sync failed', e); }
            }
            fetchDashboard(); 
            refreshUser(); 
          },
          onPending: () => { 
            toast.success('Pembayaran pending. Silakan selesaikan pembayaran.'); 
            fetchDashboard(); 
          },
          onError: () => { toast.error('Pembayaran gagal'); },
          onClose: () => { toast.error('Pembayaran dibatalkan'); }
        });
      } else {
        toast.error('Midtrans belum siap. Coba reload halaman.');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal membuat pembayaran');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading && user?.role !== 'anggota' && user?.role !== 'bendahara' && user?.role !== 'ketua') {
    return <div className="loading-page"><div className="spinner"></div><p>Memuat dashboard...</p></div>;
  }

  const isCalon = user?.anggota?.status_keanggotaan === 'calon' || user?.status_keanggotaan === 'calon';
  const statusPend = pendaftaran?.status || 'draft';
  const needPayPokok = isCalon && (statusPend === 'draft' || statusPend === 'menunggu_pembayaran' || statusPend === 'perlu_perbaikan');

  // Dashboard Anggota
  if (user?.role === 'anggota') {
    const pinjamanAktifJumlah = Number(data?.pinjamanAktif?.jumlah || 0);
    const hasPinjamanAktif = pinjamanAktifJumlah > 0;
    const angsuranCount = Number(data?.angsuranBelumBayar || 0);

    if (error && !loading) {
      return (
        <div className="card dashboard-error-card" role="alert">
          <div className="dashboard-error-icon" aria-hidden="true">
            <HiOutlineExclamationCircle size={32} />
          </div>
          <h2 className="dashboard-error-title">Gagal memuat data</h2>
          <p className="dashboard-error-desc">
            Terjadi gangguan saat mengambil ringkasan akun Anda. Periksa koneksi internet lalu coba lagi.
          </p>
          <button
            type="button"
            onClick={fetchDashboard}
            className="btn btn-primary"
            style={{ minHeight: 44, padding: '0 24px' }}
          >
            <HiOutlineRefresh size={18} /> Coba Lagi
          </button>
        </div>
      );
    }

    return (
      <div className="anggota-dashboard">
        <div className="page-header dashboard-greeting-header">
          <h1 className="page-title">
            Halo, {data?.namaLengkap || user?.anggota?.nama_lengkap || user?.nama_lengkap || 'Anggota'}
          </h1>
          <p className="page-subtitle">
            {data?.noAnggota
              ? `No. Anggota: ${data.noAnggota} · Ringkasan simpanan dan pinjaman Anda di KPRI FT UNAND`
              : 'Selesaikan pendaftaran Anda untuk menjadi anggota aktif KPRI FT UNAND.'}
          </p>
        </div>

        {/* SIMPANAN POKOK NOTIFICATION BANNER */}
        {!loading && needPayPokok && (
          <div className="card" style={{ marginBottom: 24, border: '1px solid var(--warning)', background: 'linear-gradient(135deg, rgba(245,158,11,0.08), rgba(245,158,11,0.02))' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ background: 'var(--warning)', color: 'white', width: 48, height: 48, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <HiOutlineExclamationCircle size={28} />
                </div>
                <div>
                  <h4 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 16 }}>Pembayaran Simpanan Pokok</h4>
                  <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
                    Silakan bayar Simpanan Pokok sebesar <strong style={{ color: 'var(--warning-text)' }}>{formatRupiah(nominalPokok)}</strong> untuk melanjutkan proses pendaftaran keanggotaan.
                  </p>
                </div>
              </div>
              <button
                onClick={handleBayarSimpananPokok}
                className="btn btn-primary"
                disabled={submitting}
                style={{ flexShrink: 0, minHeight: 44 }}
              >
                {submitting ? <span className="spinner spinner-sm"></span> : 'Bayar Sekarang'}
              </button>
            </div>
          </div>
        )}

        {/* 4 KARTU RINGKASAN */}
        <div className="dashboard-stat-grid">
          <StatCard
            loading={loading}
            tone="emerald"
            icon={<HiOutlineCash size={22} />}
            label="Total Simpanan"
            value={formatRupiah(data?.totalSimpanan)}
            onClick={() => navigate('/simpanan')}
            footer={
              <div className="simpanan-breakdown" title="Rincian Simpanan Pokok, Wajib, dan Sukarela">
                <span>Pokok: <strong>{formatRupiah(simpananBreakdown.pokok)}</strong></span>
                <span>Wajib: <strong>{formatRupiah(simpananBreakdown.wajib)}</strong></span>
                <span>Sukarela: <strong>{formatRupiah(simpananBreakdown.sukarela)}</strong></span>
              </div>
            }
          />

          <StatCard
            loading={loading}
            tone="blue"
            icon={<HiOutlineCreditCard size={22} />}
            label="Pinjaman Aktif"
            value={hasPinjamanAktif ? formatRupiah(pinjamanAktifJumlah) : 'Rp 0'}
            subtitle={
              hasPinjamanAktif
                ? 'Sedang berjalan · Lihat rincian pinjaman'
                : 'Anda belum memiliki pinjaman'
            }
            onClick={() => navigate('/pinjaman')}
          />

          <StatCard
            loading={loading}
            tone="amber"
            icon={<HiOutlineCalendar size={22} />}
            label="Angsuran Belum Bayar"
            value={`${angsuranCount} Tagihan`}
            subtitle={
              angsuranCount > 0
                ? 'Periksa jadwal angsuran Anda'
                : 'Semua angsuran sudah lunas'
            }
            onClick={() => navigate('/angsuran')}
          />

          <StatCard
            loading={loading}
            tone="teal"
            icon={<HiOutlineClock size={22} />}
            label="Angsuran Berikutnya"
            value={nextAngsuran ? formatRupiah(nextAngsuran.nominal) : 'Tidak ada tagihan'}
            subtitle={
              nextAngsuran
                ? `Jatuh tempo: ${formatTanggalPendek(nextAngsuran.jatuhTempo)}`
                : 'Tidak ada jadwal jatuh tempo aktif'
            }
            onClick={() => navigate('/angsuran')}
          />
        </div>

        {/* AKSI CEPAT */}
        <QuickActions />

        {/* TRANSAKSI TERAKHIR */}
        <TransactionTable
          transactions={data?.transaksiTerbaru || []}
          loading={loading}
          viewAllPath="/buku-anggota"
        />

        {/* BAGIAN TAMBAHAN: GRAFIK PERTUMBUHAN SIMPANAN & PENGUMUMAN KOPERASI */}
        <div className="dashboard-secondary-grid">
          <SavingsChartCard
            data={savingsChart.points}
            isDummy={savingsChart.isDummy}
            loading={loading}
          />
          <AnnouncementsCard announcements={announcements} loading={loading} />
        </div>
      </div>
    );
  }

  // Dashboard Bendahara
  if (user?.role === 'bendahara') {
    const todayLabel = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    if (error && !loading) {
      return (
        <div className="card dashboard-error-card" role="alert">
          <div className="dashboard-error-icon" aria-hidden="true">
            <HiOutlineExclamationCircle size={32} />
          </div>
          <h2 className="dashboard-error-title">Gagal memuat data</h2>
          <p className="dashboard-error-desc">
            Terjadi gangguan saat mengambil ringkasan operasional koperasi. Silakan coba lagi.
          </p>
          <button
            type="button"
            onClick={fetchDashboard}
            className="btn btn-primary"
            style={{ minHeight: 44, padding: '0 24px' }}
          >
            <HiOutlineRefresh size={18} /> Coba Lagi
          </button>
        </div>
      );
    }

    const totalPinjamanAktifVal = Number(data?.totalPinjamanAktif || 0);

    return (
      <div className="anggota-dashboard">
        <div className="page-header dashboard-greeting-header">
          <h1 className="page-title">Dashboard Bendahara</h1>
          <p className="page-subtitle">
            Pantau antrean verifikasi hari ini serta ringkasan operasional keuangan dan keanggotaan KPRI FT UNAND.
          </p>
        </div>

        {/* KELOMPOK 1: PERLU TINDAKAN */}
        <section aria-label="Perlu Tindakan">
          <h2 className="dashboard-section-title" style={{ margin: 0 }}>Perlu Tindakan</h2>
          <p className="bendahara-section-subtitle">
            Antrean verifikasi dan persetujuan yang memerlukan tindak lanjut Bendahara
          </p>
          <div className="bendahara-cards-grid">
            <ActionCard
              loading={loading}
              icon={<HiOutlineClipboardCheck size={22} />}
              label="Calon Anggota Menunggu"
              count={Number(data?.calonAnggotaMenunggu || 0)}
              to="/calon-anggota"
            />
            <ActionCard
              loading={loading}
              icon={<HiOutlineCreditCard size={22} />}
              label="Pinjaman Perlu Review"
              count={Number(data?.pinjamanMenungguReview || 0)}
              to="/pinjaman/daftar?status=diajukan"
            />
            <ActionCard
              loading={loading}
              icon={<HiOutlineArrowCircleRight size={22} />}
              label="Pengunduran Diri Menunggu"
              count={Number(data?.pengunduranDiriMenunggu || 0)}
              to="/pengunduran-diri/daftar"
            />
          </div>
        </section>

        {/* KELOMPOK 2: RINGKASAN */}
        <section aria-label="Ringkasan">
          <h2 className="dashboard-section-title" style={{ margin: 0 }}>Ringkasan</h2>
          <p className="bendahara-section-subtitle">
            Kondisi keanggotaan dan keuangan koperasi terkini
          </p>
          <div className="bendahara-cards-grid">
            <StatCard
              loading={loading}
              tone="emerald"
              icon={<HiOutlineUserGroup size={22} />}
              label="Anggota Aktif"
              value={Number(data?.totalAnggotaAktif || 0)}
              subtitle={`per ${todayLabel}`}
              to="/anggota"
            />
            <StatCard
              loading={loading}
              tone="emerald"
              icon={<HiOutlineCash size={22} />}
              label="Total Simpanan Masuk"
              value={formatRupiah(Number(data?.totalSimpananMasuk || 0))}
              subtitle={`per ${todayLabel}`}
              to="/simpanan/monitoring"
            />
            <StatCard
              loading={loading}
              tone={totalPinjamanAktifVal > 0 ? 'emerald' : 'neutral'}
              icon={<HiOutlineCreditCard size={22} />}
              label="Total Pinjaman Aktif"
              value={formatRupiah(totalPinjamanAktifVal)}
              subtitle={
                activeLoansCount > 0
                  ? `dari ${activeLoansCount} pinjaman aktif`
                  : 'Belum ada pinjaman aktif'
              }
              to="/pinjaman/daftar"
            />
          </div>
        </section>

        {/* AKSI CEPAT */}
        <QuickActions actions={BENDAHARA_QUICK_ACTIONS} />

        {/* AKTIVITAS TERBARU & ANGSURAN JATUH TEMPO */}
        <div className="bendahara-main-grid">
          <ActivityList
            items={bendaharaActivities}
            loading={loading}
            viewAllPath="/laporan"
          />
          <DueInstallmentsTable
            items={dueInstallments}
            loading={loading}
            viewAllPath="/angsuran/monitoring"
          />
        </div>

        {/* GRAFIK BATANG SIMPANAN MASUK PER BULAN */}
        <MonthlySavingsBarChart
          data={monthlySavingsBars.points}
          isDummy={monthlySavingsBars.isDummy}
          loading={loading}
        />
      </div>
    );
  }

  // Dashboard Ketua
  if (user?.role === 'ketua') {
    const todayLabel = new Date().toLocaleDateString('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });

    if (error && !loading) {
      return (
        <div className="card dashboard-error-card" role="alert">
          <div className="dashboard-error-icon" aria-hidden="true">
            <HiOutlineExclamationCircle size={32} />
          </div>
          <h2 className="dashboard-error-title">Gagal memuat data</h2>
          <p className="dashboard-error-desc">
            Terjadi gangguan saat mengambil ringkasan dashboard Ketua. Silakan coba lagi.
          </p>
          <button
            type="button"
            onClick={fetchDashboard}
            className="btn btn-primary"
            style={{ minHeight: 44, padding: '0 24px' }}
          >
            <HiOutlineRefresh size={18} /> Coba Lagi
          </button>
        </div>
      );
    }

    const pendingApprovalPreview = (data?.pinjamanMenungguApproval || []).slice(0, 5);
    const totalPinjamanAktifVal = Number(data?.totalPinjamanAktif || 0);

    return (
      <div className="anggota-dashboard">
        <div className="page-header dashboard-greeting-header">
          <h1 className="page-title">Dashboard Ketua</h1>
          <p className="page-subtitle">
            Ringkasan eksekutif koperasi, antrean persetujuan pinjaman, dan pemantauan angsuran KPRI FT UNAND.
          </p>
        </div>

        {/* KELOMPOK 1: PERLU TINDAKAN */}
        <section aria-label="Perlu Tindakan">
          <h2 className="dashboard-section-title" style={{ margin: 0 }}>Perlu Tindakan</h2>
          <p className="bendahara-section-subtitle">
            Antrean persetujuan dan pemantauan prioritas Ketua
          </p>
          <div className="grid grid-2" style={{ gap: 16 }}>
            <ActionCard
              loading={loading}
              icon={<HiOutlineClipboardCheck size={22} />}
              label="Pinjaman Menunggu Persetujuan"
              count={Number(data?.totalMenunggu || 0)}
              to="/pinjaman/approval"
            />
            <ActionCard
              loading={loading}
              icon={<HiOutlineArrowCircleRight size={22} />}
              label="Pengunduran Diri Menunggu"
              count={Number(data?.pengunduranDiriMenunggu || 0)}
              to="/pengunduran-diri/daftar"
            />
          </div>
        </section>

        {/* KELOMPOK 2: RINGKASAN KOPERASI */}
        <section aria-label="Ringkasan Koperasi">
          <h2 className="dashboard-section-title" style={{ margin: 0 }}>Ringkasan Koperasi</h2>
          <p className="bendahara-section-subtitle">
            Gambaran keanggotaan dan kinerja keuangan per {todayLabel}
          </p>
          <div className="dashboard-stat-grid">
            <StatCard
              loading={loading}
              tone="emerald"
              icon={<HiOutlineClipboardCheck size={22} />}
              label="Disetujui Bulan Ini"
              value={`${Number(data?.totalDisetujuiBulanIni || 0)} Pinjaman`}
              subtitle="Persetujuan Anda bulan ini"
              to="/pinjaman/approval"
            />
            <StatCard
              loading={loading}
              tone="emerald"
              icon={<HiOutlineUserGroup size={22} />}
              label="Anggota Aktif"
              value={Number(data?.totalAnggotaAktif || 0)}
              subtitle={`per ${todayLabel}`}
              to="/laporan"
            />
            <StatCard
              loading={loading}
              tone="blue"
              icon={<HiOutlineCash size={22} />}
              label="Total Simpanan Masuk"
              value={formatRupiah(Number(data?.totalSimpananMasuk || 0))}
              subtitle={`per ${todayLabel}`}
              to="/laporan"
            />
            <StatCard
              loading={loading}
              tone={totalPinjamanAktifVal > 0 ? 'teal' : 'neutral'}
              icon={<HiOutlineCreditCard size={22} />}
              label="Total Pinjaman Aktif"
              value={formatRupiah(totalPinjamanAktifVal)}
              subtitle={totalPinjamanAktifVal > 0 ? 'Pinjaman sedang berjalan' : 'Belum ada pinjaman aktif'}
              to="/laporan"
            />
          </div>
        </section>

        {/* AKSI CEPAT KETUA */}
        <QuickActions actions={KETUA_QUICK_ACTIONS} />

        {/* ANTREAN PERSETUJUAN RINGKAS & ANGSURAN JATUH TEMPO */}
        <div className="bendahara-main-grid">
          <section className="card" aria-label="Antrean Persetujuan Pinjaman">
            <div className="dashboard-card-header">
              <div>
                <h2 className="dashboard-section-title" style={{ margin: 0 }}>
                  Antrean Persetujuan Pinjaman
                </h2>
                <p className="dashboard-card-subtitle">
                  Pengajuan yang telah diverifikasi Bendahara
                </p>
              </div>
              <Link to="/pinjaman/approval" className="dashboard-view-all-link">
                Lihat Semua <HiOutlineArrowRight size={16} aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {[1, 2, 3].map((i) => (
                  <div key={i} className="skeleton" style={{ height: 48, borderRadius: 8 }} />
                ))}
              </div>
            ) : pendingApprovalPreview.length === 0 ? (
              <div className="dashboard-empty-state" style={{ padding: '24px 12px' }}>
                <div className="dashboard-empty-icon" aria-hidden="true">
                  <HiOutlineClipboardCheck size={28} />
                </div>
                <p className="dashboard-empty-title">Tidak ada pinjaman menunggu</p>
                <p className="dashboard-empty-desc" style={{ marginBottom: 0 }}>
                  Semua pengajuan pinjaman yang diteruskan Bendahara sudah Anda proses.
                </p>
              </div>
            ) : (
              <div className="table-container">
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                  <thead>
                    <tr>
                      <th>Anggota</th>
                      <th style={{ textAlign: 'right' }}>Jumlah</th>
                      <th style={{ textAlign: 'center' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pendingApprovalPreview.map((p) => (
                      <tr key={p.pinjaman_id || p.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{p.anggota?.nama_lengkap || '-'}</div>
                          <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                            {p.nomor_pinjaman} · {p.tenor || p.lama_angsuran} bln
                          </div>
                        </td>
                        <td className="trx-amount" style={{ textAlign: 'right', color: 'var(--text-primary)' }}>
                          {formatRupiah(p.jumlah_pinjaman)}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => navigate(`/pinjaman/approval/${p.pinjaman_id || p.id}`)}
                            className="btn btn-primary btn-sm"
                          >
                            Tinjau
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <DueInstallmentsTable
            items={dueInstallments}
            loading={loading}
            viewAllPath="/angsuran/monitoring"
          />
        </div>
      </div>
    );
  }

  // Dashboard Admin
  if (user?.role === 'admin') {
    return (
      <div>
        <div className="page-header" style={{ marginBottom: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 6 }}>
            <span style={{ fontSize: 28 }}>🛡️</span>
            <div>
              <h1 className="page-title" style={{ margin: 0 }}>Dashboard Administrator</h1>
              <p className="page-subtitle" style={{ margin: 0 }}>
                Pusat pengelolaan akun anggota, bendahara, dan ketua koperasi SIMKOP FT UNAND
              </p>
            </div>
          </div>
        </div>

        {/* STATISTIK UTAMA AKUN */}
        <div className="grid grid-4" style={{ marginBottom: 28, gap: 16 }}>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: '#ede9fe', color: '#6d28d9' }}>
              <HiOutlineShieldCheck />
            </div>
            <div className="stat-value">{data?.totalSemuaAkun || 0}</div>
            <div className="stat-label">Total Semua Akun</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              Terdaftar di SIMKOP
            </div>
          </div>

          <div className="stat-card hover-card" onClick={() => navigate('/kelola-akun/anggota')} style={{ cursor: 'pointer' }}>
            <div className="stat-icon" style={{ background: 'var(--success-light, #dcfce7)', color: 'var(--success, #16a34a)' }}>
              <HiOutlineUserGroup />
            </div>
            <div className="stat-value">{data?.totalAnggota || 0}</div>
            <div className="stat-label">Akun Anggota</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              <span style={{ color: '#16a34a', fontWeight: 600 }}>{data?.totalAnggotaAktif || 0} aktif</span> · {data?.totalAnggotaBelumAktivasi || 0} belum aktivasi
            </div>
          </div>

          <div className="stat-card hover-card" onClick={() => navigate('/kelola-akun/bendahara')} style={{ cursor: 'pointer' }}>
            <div className="stat-icon" style={{ background: '#e0f2fe', color: '#0284c7' }}>
              <HiOutlineCash />
            </div>
            <div className="stat-value">{data?.totalBendahara || 0}</div>
            <div className="stat-label">Akun Bendahara</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              <span style={{ color: '#0284c7', fontWeight: 600 }}>{data?.totalBendaharaAktif || 0} aktif</span>
            </div>
          </div>

          <div className="stat-card hover-card" onClick={() => navigate('/kelola-akun/ketua')} style={{ cursor: 'pointer' }}>
            <div className="stat-icon" style={{ background: '#fef3c7', color: '#d97706' }}>
              <HiOutlineUserCircle />
            </div>
            <div className="stat-value">{data?.totalKetua || 0}</div>
            <div className="stat-label">Akun Ketua</div>
            <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>
              <span style={{ color: '#d97706', fontWeight: 600 }}>{data?.totalKetuaAktif || 0} aktif</span>
            </div>
          </div>
        </div>

        {/* PINTASAN MANAJEMEN AKUN */}
        <div style={{ marginBottom: 28 }}>
          <h3 style={{ fontSize: 16, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 14 }}>
            Menu Pengelolaan Akun
          </h3>
          <div className="grid grid-3" style={{ gap: 16 }}>
            <div 
              className="card hover-card" 
              onClick={() => navigate('/kelola-akun/anggota')}
              style={{ cursor: 'pointer', padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: '#dcfce7', color: '#16a34a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                    <HiOutlineUserGroup />
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>Kelola Akun Anggota</h4>
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>Status aktivasi, token & reset password</p>
                  </div>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                  Pantau aktivasi akun anggota baru/lama, buat tautan aktivasi WhatsApp, serta reset password anggota koperasi.
                </p>
              </div>
              <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 6, color: 'var(--primary-600)', fontSize: 13, fontWeight: 600 }}>
                Buka Akun Anggota <HiOutlineArrowRight />
              </div>
            </div>

            <div 
              className="card hover-card" 
              onClick={() => navigate('/kelola-akun/bendahara')}
              style={{ cursor: 'pointer', padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: '#e0f2fe', color: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                    <HiOutlineCash />
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>Kelola Akun Bendahara</h4>
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>Akun operasional keuangan</p>
                  </div>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                  Buat akun Bendahara baru, atur kredensial login, reset password, dan kelola status akses operasional.
                </p>
              </div>
              <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 6, color: 'var(--primary-600)', fontSize: 13, fontWeight: 600 }}>
                Buka Akun Bendahara <HiOutlineArrowRight />
              </div>
            </div>

            <div 
              className="card hover-card" 
              onClick={() => navigate('/kelola-akun/ketua')}
              style={{ cursor: 'pointer', padding: 20, display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 10, background: '#fef3c7', color: '#d97706', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20 }}>
                    <HiOutlineUserCircle />
                  </div>
                  <div>
                    <h4 style={{ margin: 0, fontSize: 15, fontWeight: 700, color: 'var(--text-primary)' }}>Kelola Akun Ketua</h4>
                    <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>Akun pimpinan & approval</p>
                  </div>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', lineHeight: 1.5, margin: 0 }}>
                  Buat akun Ketua baru, ubah data kontak, reset password login, dan atur status keaktifan akun pimpinan.
                </p>
              </div>
              <div style={{ marginTop: 16, display: 'flex', alignItems: 'center', gap: 6, color: 'var(--primary-600)', fontSize: 13, fontWeight: 600 }}>
                Buka Akun Ketua <HiOutlineArrowRight />
              </div>
            </div>
          </div>
        </div>

        {/* TABEL PENGGUNA TERBARU */}
        <div className="card">
          <div className="card-header flex justify-between items-center">
            <h3 className="card-title">Pengguna Terdaftar Terbaru</h3>
            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>8 Akun Terakhir</span>
          </div>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 50, textAlign: 'center' }}>No</th>
                  <th>Nama Lengkap</th>
                  <th>Email</th>
                  <th>Peran (Role)</th>
                  <th style={{ textAlign: 'center' }}>Status</th>
                  <th>Terdaftar</th>
                  <th style={{ textAlign: 'center' }}>Kelola</th>
                </tr>
              </thead>
              <tbody>
                {!data?.penggunaTerbaru || data.penggunaTerbaru.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                      Belum ada data pengguna.
                    </td>
                  </tr>
                ) : (
                  data.penggunaTerbaru.map((u: any, idx: number) => {
                    const roleName = u.userRole?.nama_role?.toLowerCase() || (u.role_id === 1 ? 'anggota' : u.role_id === 2 ? 'bendahara' : u.role_id === 3 ? 'ketua' : 'admin');
                    const targetTab = roleName === 'bendahara' ? 'bendahara' : roleName === 'ketua' ? 'ketua' : 'anggota';

                    return (
                      <tr key={u.user_id} className="hover-row">
                        <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                          {u.nama_lengkap || '-'}
                        </td>
                        <td>{u.email}</td>
                        <td>
                          <span className={`badge ${roleName === 'admin' ? 'badge-dark' : roleName === 'bendahara' ? 'badge-primary' : roleName === 'ketua' ? 'badge-warning' : 'badge-success'}`}>
                            {roleName.toUpperCase()}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span className={`badge ${u.is_active ? 'badge-success' : 'badge-danger'}`}>
                            {u.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td>{new Date(u.created_at).toLocaleDateString('id-ID')}</td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            onClick={() => navigate(`/kelola-akun/${targetTab}`)}
                            className="btn btn-sm btn-secondary"
                            style={{ fontSize: 12 }}
                          >
                            Kelola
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
      </div>
    );
  }

  return null;
};

export default DashboardPage;
