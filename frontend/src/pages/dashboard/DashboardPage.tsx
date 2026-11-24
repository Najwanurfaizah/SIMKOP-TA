import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import { dashboardService, pendaftaranService, pembayaranService } from '../../services';
import toast from 'react-hot-toast';
import { 
  HiOutlineUserGroup, HiOutlineCash, HiOutlineCreditCard, HiOutlineCalendar, 
  HiOutlineClipboardCheck, HiOutlineArrowRight, HiOutlineExclamationCircle,
  HiOutlineShieldCheck, HiOutlineUserCircle, HiOutlineUserAdd 
} from 'react-icons/hi';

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

const DashboardPage = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [pendaftaran, setPendaftaran] = useState<PendaftaranStatusDashboard | null>(null);
  const [nominalPokok, setNominalPokok] = useState(100000);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const res = await dashboardService.getDashboard();
      setData(res.data.data);

      // For calon anggota, also fetch pendaftaran status
      if (user?.role === 'anggota') {
        try {
          const resPend = await pendaftaranService.getStatus();
          setPendaftaran(resPend.data.pendaftaran);
          if (resPend.data.nominal_simpanan_pokok) {
            setNominalPokok(resPend.data.nominal_simpanan_pokok);
          }
        } catch (e) { /* ignore if not calon */ }
      }
    } catch (err) {
      toast.error('Gagal memuat dashboard');
    } finally {
      setLoading(false);
    }
  };

  const formatRupiah = (num: number | undefined) => {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(num || 0);
  };

  const hitungLamaKeanggotaan = (tanggal?: string) => {
    if (!tanggal) return 'Baru bergabung';
    const tglBergabung = new Date(tanggal);
    const sekarang = new Date();
    
    let bulan = (sekarang.getFullYear() - tglBergabung.getFullYear()) * 12;
    bulan -= tglBergabung.getMonth();
    bulan += sekarang.getMonth();
    
    if (bulan <= 0) return 'Baru bergabung';
    if (bulan < 12) return `${bulan} Bulan`;
    const tahun = Math.floor(bulan / 12);
    const sisaBulan = bulan % 12;
    return sisaBulan > 0 ? `${tahun} Tahun ${sisaBulan} Bulan` : `${tahun} Tahun`;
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

  if (loading) {
    return <div className="loading-page"><div className="spinner"></div><p>Memuat dashboard...</p></div>;
  }

  const isCalon = user?.anggota?.status_keanggotaan === 'calon' || user?.status_keanggotaan === 'calon';
  const statusPend = pendaftaran?.status || 'draft';
  const needPayPokok = isCalon && (statusPend === 'draft' || statusPend === 'menunggu_pembayaran' || statusPend === 'perlu_perbaikan');

  // Dashboard Anggota
  if (user?.role === 'anggota') {
    return (
      <div>
        <div className="page-header">
          <h1 className="page-title">Dashboard</h1>
          <p className="page-subtitle">
            Selamat datang, {data?.namaLengkap || 'Calon Anggota'}! 
            {data?.noAnggota ? ` (No. Anggota: ${data.noAnggota})` : 'Selesaikan pendaftaran Anda untuk menjadi anggota aktif.'}
          </p>
        </div>

        {/* SIMPANAN POKOK NOTIFICATION BANNER */}
        {needPayPokok && (
          <div className="card" style={{ marginBottom: 24, border: '1px solid var(--warning)', background: 'linear-gradient(135deg, rgba(245,158,11,0.08), rgba(245,158,11,0.02))' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div style={{ background: 'var(--warning)', color: 'white', width: 48, height: 48, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <HiOutlineExclamationCircle size={28} />
                </div>
                <div>
                  <h4 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 16 }}>Pembayaran Simpanan Pokok</h4>
                  <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: 13 }}>
                    Silakan bayar Simpanan Pokok sebesar <strong style={{ color: 'var(--warning)' }}>{formatRupiah(nominalPokok)}</strong> untuk melanjutkan proses pendaftaran keanggotaan.
                  </p>
                </div>
              </div>
              <button 
                onClick={handleBayarSimpananPokok} 
                className="btn btn-primary" 
                disabled={submitting}
                style={{ flexShrink: 0 }}
              >
                {submitting ? <span className="spinner spinner-sm"></span> : 'Bayar Sekarang'}
              </button>
            </div>
          </div>
        )}

        {/* 4 STAT CARDS IN 1 ROW */}
        <div className="grid grid-4" style={{ marginBottom: 24 }}>
          <div className="stat-card hover-card" onClick={() => navigate('/simpanan')}>
            <div className="stat-icon" style={{ background: 'var(--success-light)', color: 'var(--success)' }}>
              <HiOutlineCash />
            </div>
            <div className="stat-value">{formatRupiah(data?.totalSimpanan)}</div>
            <div className="stat-label">Total Simpanan</div>
          </div>

          <div className="stat-card hover-card" onClick={() => navigate('/pinjaman')}>
            <div className="stat-icon" style={{ background: 'var(--info-light)', color: 'var(--info)' }}>
              <HiOutlineCreditCard />
            </div>
            <div className="stat-value">{data?.pinjamanAktif ? formatRupiah(data.pinjamanAktif.jumlah) : '-'}</div>
            <div className="stat-label">Pinjaman Aktif</div>
          </div>

          <div className="stat-card hover-card" onClick={() => navigate('/angsuran')}>
            <div className="stat-icon" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}>
              <HiOutlineCalendar />
            </div>
            <div className="stat-value">{data?.angsuranBelumBayar || 0}</div>
            <div className="stat-label">Angsuran Belum Bayar</div>
          </div>

          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'var(--primary-100)', color: 'var(--primary-600)' }}>
              <HiOutlineUserGroup />
            </div>
            <div className="stat-value" style={{ fontSize: 18 }}>{hitungLamaKeanggotaan(data?.tanggalBergabung)}</div>
            <div className="stat-label">Lama Keanggotaan</div>
          </div>
        </div>

        {/* TRANSAKSI TERAKHIR */}
        <div className="card" style={{ marginTop: '2rem' }}>
          <h3 style={{ marginBottom: 16, borderBottom: '1px solid var(--border)', paddingBottom: 12 }}>Transaksi Terakhir</h3>
          <div className="table-container">
            <table style={{ width: '100%', textAlign: 'left', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: 'var(--bg-secondary)', borderBottom: '2px solid var(--border)' }}>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Tanggal</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Jenis Transaksi</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Jumlah</th>
                  <th style={{ padding: '12px 16px', fontWeight: 600 }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {data?.transaksiTerbaru && data.transaksiTerbaru.length > 0 ? (
                  data.transaksiTerbaru.map((trx) => (
                    <tr key={trx.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td style={{ padding: '12px 16px' }}>{new Date(trx.created_at).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                      <td style={{ padding: '12px 16px', textTransform: 'capitalize' }}>{trx.tipe.replace('_', ' ')}</td>
                      <td style={{ padding: '12px 16px', fontWeight: 600, color: 'var(--primary-600)' }}>{formatRupiah(trx.jumlah)}</td>
                      <td style={{ padding: '12px 16px' }}>
                        <span className={`badge badge-${trx.status === 'settlement' ? 'success' : trx.status === 'pending' ? 'warning' : 'danger'}`}>
                          {trx.status === 'settlement' ? 'Berhasil' : trx.status === 'pending' ? 'Pending' : 'Gagal'}
                        </span>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={4} style={{ padding: '32px 16px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                      Belum ada histori transaksi
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // Dashboard Bendahara
  if (user?.role === 'bendahara') {
    return (
      <div>
        <div className="page-header">
          <h1 className="page-title">Dashboard Bendahara</h1>
          <p className="page-subtitle">Berikut adalah ringkasan operasional keuangan dan keanggotaan koperasi.</p>
        </div>

        <div className="grid grid-3" style={{ marginBottom: 24, rowGap: 24 }}>
          <div className="stat-card hover-card" onClick={() => navigate('/anggota')}>
            <div className="stat-icon" style={{ background: 'var(--success-light)', color: 'var(--success)' }}><HiOutlineUserGroup /></div>
            <div className="stat-value">{data?.totalAnggotaAktif || 0}</div>
            <div className="stat-label">Anggota Aktif</div>
          </div>
          <div className="stat-card hover-card" onClick={() => navigate('/calon-anggota')}>
            <div className="stat-icon" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}><HiOutlineClipboardCheck /></div>
            <div className="stat-value">{data?.calonAnggotaMenunggu || 0}</div>
            <div className="stat-label">Calon Anggota Menunggu</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'var(--info-light)', color: 'var(--info)' }}><HiOutlineCash /></div>
            <div className="stat-value">{formatRupiah(data?.totalSimpananMasuk)}</div>
            <div className="stat-label">Total Simpanan Masuk</div>
          </div>
          <div className="stat-card hover-card" onClick={() => navigate('/pinjaman/daftar')}>
            <div className="stat-icon" style={{ background: 'var(--danger-light)', color: 'var(--danger)' }}><HiOutlineCreditCard /></div>
            <div className="stat-value">{data?.pinjamanMenungguReview || 0}</div>
            <div className="stat-label">Pinjaman Perlu Review</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'var(--info-light)', color: 'var(--info)' }}><HiOutlineCreditCard /></div>
            <div className="stat-value">{formatRupiah(data?.totalPinjamanAktif)}</div>
            <div className="stat-label">Total Pinjaman Aktif</div>
          </div>
          <div className="stat-card hover-card" onClick={() => navigate('/pengunduran-diri/daftar')}>
            <div className="stat-icon" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}><HiOutlineArrowRight /></div>
            <div className="stat-value">{data?.pengunduranDiriMenunggu || 0}</div>
            <div className="stat-label">Pengunduran Diri</div>
          </div>
        </div>
      </div>
    );
  }

  // Dashboard Ketua
  if (user?.role === 'ketua') {
    const statusBadge = (status: string) => {
      const map: Record<string, { cls: string; label: string }> = {
        diajukan: { cls: 'badge-info', label: 'Diajukan' },
        ditinjau: { cls: 'badge-warning', label: 'Ditinjau' },
        disetujui_ketua: { cls: 'badge-info', label: 'Disetujui Ketua' },
        ditolak_bendahara: { cls: 'badge-danger', label: 'Ditolak Bendahara' },
        ditolak_ketua: { cls: 'badge-danger', label: 'Ditolak Ketua' },
        dicairkan: { cls: 'badge-success', label: 'Dicairkan' },
        selesai: { cls: 'badge-secondary', label: 'Selesai' }
      };
      const item = map[status] || { cls: 'badge-secondary', label: status ? status.replace(/_/g, ' ') : '-' };
      return <span className={`badge ${item.cls}`}>{item.label}</span>;
    };

    return (
      <div>
        <div className="page-header">
          <h1 className="page-title">Dashboard Ketua</h1>
          <p className="page-subtitle">Ringkasan aktivitas koperasi, persetujuan pengajuan pinjaman, dan riwayat persetujuan Anda.</p>
        </div>

        <div className="grid grid-3" style={{ marginBottom: 32, rowGap: 20 }}>
          <div className="stat-card hover-card" onClick={() => navigate('/pinjaman/approval')}>
            <div className="stat-icon" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}><HiOutlineClipboardCheck /></div>
            <div className="stat-value">{data?.totalMenunggu || 0}</div>
            <div className="stat-label">Menunggu Persetujuan</div>
          </div>
          <div className="stat-card">
            <div className="stat-icon" style={{ background: 'var(--success-light)', color: 'var(--success)' }}><HiOutlineCash /></div>
            <div className="stat-value">{data?.totalDisetujuiBulanIni || 0}</div>
            <div className="stat-label">Disetujui Bulan Ini</div>
          </div>
          <div className="stat-card hover-card" onClick={() => navigate('/laporan')}>
            <div className="stat-icon" style={{ background: 'var(--success-light)', color: 'var(--success)' }}><HiOutlineUserGroup /></div>
            <div className="stat-value">{data?.totalAnggotaAktif || 0}</div>
            <div className="stat-label">Anggota Aktif</div>
          </div>
          <div className="stat-card hover-card" onClick={() => navigate('/laporan')}>
            <div className="stat-icon" style={{ background: 'var(--info-light)', color: 'var(--info)' }}><HiOutlineCash /></div>
            <div className="stat-value">{formatRupiah(data?.totalSimpananMasuk)}</div>
            <div className="stat-label">Total Simpanan Masuk</div>
          </div>
          <div className="stat-card hover-card" onClick={() => navigate('/laporan')}>
            <div className="stat-icon" style={{ background: 'var(--info-light)', color: 'var(--info)' }}><HiOutlineCreditCard /></div>
            <div className="stat-value">{formatRupiah(data?.totalPinjamanAktif)}</div>
            <div className="stat-label">Total Pinjaman Aktif</div>
          </div>
          <div className="stat-card hover-card" onClick={() => navigate('/pengunduran-diri/daftar')}>
            <div className="stat-icon" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}><HiOutlineArrowRight /></div>
            <div className="stat-value">{data?.pengunduranDiriMenunggu || 0}</div>
            <div className="stat-label">Pengunduran Diri Menunggu</div>
          </div>
        </div>

        {/* SECTION 1: MENUNGGU PERSETUJUAN */}
        <div className="card" style={{ marginBottom: 28 }}>
          <div className="card-header flex justify-between items-center">
            <h3 className="card-title">Pinjaman Menunggu Persetujuan</h3>
            <span className="badge badge-warning">{data?.pinjamanMenungguApproval?.length || 0} Pengajuan</span>
          </div>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>No. Pinjaman</th>
                  <th>Nama Anggota</th>
                  <th>Jumlah</th>
                  <th>Tenor</th>
                  <th>Tanggal Pengajuan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {!data?.pinjamanMenungguApproval || data.pinjamanMenungguApproval.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="text-center text-muted" style={{ padding: 28 }}>
                      Tidak ada pinjaman yang menunggu persetujuan saat ini
                    </td>
                  </tr>
                ) : (
                  data.pinjamanMenungguApproval.map((p) => (
                    <tr key={p.pinjaman_id || p.id}>
                      <td style={{ fontWeight: 500 }}>{p.nomor_pinjaman}</td>
                      <td>{p.anggota?.nama_lengkap || '-'}</td>
                      <td style={{ fontWeight: 600 }}>{formatRupiah(p.jumlah_pinjaman)}</td>
                      <td>{p.tenor || p.lama_angsuran} bulan</td>
                      <td>{p.tanggal_pengajuan ? new Date(p.tanggal_pengajuan).toLocaleDateString('id-ID') : '-'}</td>
                      <td>
                        <button 
                          onClick={() => navigate(`/pinjaman/approval/${p.pinjaman_id || p.id}`)} 
                          className="btn btn-primary btn-sm flex items-center gap-4"
                        >
                          Review & Setujui
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* SECTION 2: RIWAYAT PERSETUJUAN PINJAMAN */}
        <div className="card">
          <div className="card-header flex justify-between items-center">
            <h3 className="card-title">Riwayat Persetujuan Pinjaman</h3>
            <span className="badge badge-info">{data?.riwayatApproval?.length || 0} Total Disetujui</span>
          </div>
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>No. Pinjaman</th>
                  <th>Nama Anggota</th>
                  <th>Jumlah Pinjaman</th>
                  <th>Tenor</th>
                  <th>Status</th>
                  <th>Tanggal Persetujuan</th>
                  <th>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {!data?.riwayatApproval || data.riwayatApproval.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="text-center text-muted" style={{ padding: 28 }}>
                      Belum ada riwayat persetujuan pinjaman
                    </td>
                  </tr>
                ) : (
                  data.riwayatApproval.map((p) => (
                    <tr key={p.pinjaman_id || p.id}>
                      <td style={{ fontWeight: 500 }}>{p.nomor_pinjaman}</td>
                      <td>{p.anggota?.nama_lengkap || '-'}</td>
                      <td style={{ fontWeight: 600 }}>{formatRupiah(p.jumlah_pinjaman)}</td>
                      <td>{p.tenor || p.lama_angsuran} bulan</td>
                      <td>{statusBadge(p.status)}</td>
                      <td>{p.tanggal_persetujuan ? new Date(p.tanggal_persetujuan).toLocaleDateString('id-ID') : '-'}</td>
                      <td>
                        <button 
                          onClick={() => navigate(`/pinjaman/${p.pinjaman_id || p.id}`)} 
                          className="btn btn-secondary btn-sm"
                        >
                          Detail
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
