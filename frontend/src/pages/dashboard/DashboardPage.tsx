import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlineUserGroup, HiOutlineCash, HiOutlineCreditCard, HiOutlineCalendar, HiOutlineClipboardCheck, HiOutlineArrowRight, HiOutlineExclamationCircle } from 'react-icons/hi';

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
  id: number | string;
  nomor_pinjaman: string;
  jumlah_pinjaman: number;
  lama_angsuran: number;
  anggota?: { nama_lengkap?: string };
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
  const [nominalPokok, setNominalPokok] = useState(500000);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetchDashboard();
  }, []);

  const fetchDashboard = async () => {
    try {
      const res = await api.get('/dashboard');
      setData(res.data.data);

      // For calon anggota, also fetch pendaftaran status
      if (user?.role === 'anggota') {
        try {
          const resPend = await api.get('/pendaftaran/status');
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
      const res = await api.post('/pendaftaran/bayar-pokok');
      const { snapToken, orderId } = res.data;
      
      if (window.snap) {
        window.snap.pay(snapToken, {
          onSuccess: async () => { 
            toast.success('Pembayaran berhasil!'); 
            // Manual sync since webhook might not reach localhost
            if (orderId) {
              try {
                await api.post('/pembayaran/sync', { order_id: orderId });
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
    return (
      <div>
        <div className="page-header">
          <h1 className="page-title">Dashboard Ketua</h1>
          <p className="page-subtitle">Berikut adalah status pinjaman dan aktivitas operasional yang menunggu persetujuan Anda.</p>
        </div>

        <div className="grid grid-3" style={{ marginBottom: 32 }}>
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
        </div>

        {data?.pinjamanMenungguApproval && data.pinjamanMenungguApproval.length > 0 && (
          <div className="card">
            <div className="card-header">
              <h3 className="card-title">Pinjaman Menunggu Persetujuan</h3>
            </div>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th>No. Pinjaman</th>
                    <th>Nama Anggota</th>
                    <th>Jumlah</th>
                    <th>Lama Angsuran</th>
                    <th>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {data.pinjamanMenungguApproval.map((p) => (
                    <tr key={p.id}>
                      <td>{p.nomor_pinjaman}</td>
                      <td>{p.anggota?.nama_lengkap}</td>
                      <td>{formatRupiah(p.jumlah_pinjaman)}</td>
                      <td>{p.lama_angsuran} bulan</td>
                      <td>
                        <button onClick={() => navigate(`/pinjaman/approval/${p.id}`)} className="btn btn-primary btn-sm">
                          Review
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  }

  return null;
};

export default DashboardPage;
