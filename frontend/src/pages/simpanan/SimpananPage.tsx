import React, { useState, useEffect } from 'react';
import { simpananService } from '../../services';
import toast from 'react-hot-toast';
import { HiOutlineCash, HiOutlineCheckCircle, HiOutlineInformationCircle } from 'react-icons/hi';

export interface SimpananRecord {
  id?: number | string;
  simpanan_id?: number | string;
  jumlah: number;
  periode?: string | null;
  status: string;
  tanggal_pembayaran?: string | null;
  tanggal_bayar?: string | null;
  keterangan?: string | null;
  transaksi?: Array<{
    transaksi_id?: number | string;
    order_id?: string;
    payment_type?: string;
    status?: string;
  }>;
}

export interface SimpananData {
  simpananPokok: SimpananRecord | null;
  simpananWajib: SimpananRecord[];
  totalSimpanan: number;
  totalSimpananPokok?: number;
  totalSimpananWajib: number;
  kewajibanPendingCount?: number;
}

const SimpananPage = () => {
  const [data, setData] = useState<SimpananData>({ 
    simpananPokok: null, 
    simpananWajib: [], 
    totalSimpanan: 0, 
    totalSimpananWajib: 0,
    totalSimpananPokok: 0,
    kewajibanPendingCount: 0
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => { 
    fetchData(); 
  }, []);

  const fetchData = async () => {
    try {
      const res = await simpananService.getSimpananSaya();
      setData(res.data);
    } catch (err: any) { 
      toast.error(err.response?.data?.message || 'Gagal memuat data simpanan.'); 
    } finally { 
      setLoading(false); 
    }
  };

  const formatRupiah = (n: number | null | undefined) => 
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Simpanan Saya</h1>
        <p className="page-subtitle">Simpanan wajib dipotong dari gaji oleh instansi/bendahara di luar sistem, kemudian dicatat di SIMKOP.</p>
      </div>

      {/* Info Alert Box */}
      <div 
        className="card" 
        style={{ 
          marginBottom: 20, 
          background: 'rgba(59, 130, 246, 0.05)', 
          borderColor: 'rgba(59, 130, 246, 0.25)', 
          padding: '14px 18px' 
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <HiOutlineInformationCircle size={22} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: 1 }} />
          <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            <strong style={{ color: 'var(--text-primary)' }}>Mekanisme Simpanan:</strong> Simpanan Pokok dibayarkan satu kali saat pendaftaran. Simpanan Wajib dipotong dari gaji bulanan Anda oleh instansi/bendahara di luar sistem, kemudian status pembayarannya dicatat oleh Bendahara di SIMKOP.
          </div>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-3" style={{ marginBottom: 28 }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}>
            <HiOutlineCash size={22} />
          </div>
          <div className="stat-value">{formatRupiah(data.totalSimpanan)}</div>
          <div className="stat-label">Total Saldo Simpanan</div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--info-light)', color: 'var(--info)' }}>
            <HiOutlineCheckCircle size={22} />
          </div>
          <div className="stat-value">{formatRupiah(data.simpananPokok?.jumlah || data.totalSimpananPokok)}</div>
          <div className="stat-label">Simpanan Pokok (Lunas)</div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--success-light)', color: 'var(--success)' }}>
            <HiOutlineCheckCircle size={22} />
          </div>
          <div className="stat-value">{formatRupiah(data.totalSimpananWajib)}</div>
          <div className="stat-label">Total Simpanan Wajib (Lunas)</div>
        </div>
      </div>

      {/* Table Riwayat Simpanan Wajib */}
      <div className="card">
        <div className="card-header flex justify-between items-center">
          <h3 className="card-title">Riwayat & Kewajiban Simpanan Wajib</h3>
          {(data.kewajibanPendingCount || 0) > 0 && (
            <span className="badge badge-warning">
              {data.kewajibanPendingCount} Menunggu Pencatatan Potongan Gaji
            </span>
          )}
        </div>
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th style={{ width: 60, textAlign: 'center' }}>No</th>
                <th style={{ textAlign: 'center' }}>Periode</th>
                <th>Nominal</th>
                <th>Status</th>
                <th>Tgl Pencatatan</th>
                <th>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {data.simpananWajib?.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center text-muted" style={{ padding: 32 }}>
                    Belum ada riwayat kewajiban Simpanan Wajib.
                  </td>
                </tr>
              ) : (
                data.simpananWajib?.map((s, idx) => {
                  const isLunas = s.status === 'lunas';
                  const recordDate = s.tanggal_pembayaran || s.tanggal_bayar;

                  return (
                    <tr key={s.simpanan_id || s.id || idx}>
                      <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td style={{ textAlign: 'center', fontWeight: 600 }}>{s.periode || '-'}</td>
                      <td style={{ fontWeight: 600 }}>{formatRupiah(s.jumlah)}</td>
                      <td>
                        <span className={`badge ${isLunas ? 'badge-success' : 'badge-warning'}`}>
                          {isLunas ? 'Lunas' : 'Menunggu Pencatatan Potongan Gaji'}
                        </span>
                      </td>
                      <td>
                        {recordDate 
                          ? new Date(recordDate).toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' }) 
                          : '-'}
                      </td>
                      <td>
                        <span style={{ fontSize: 13, color: isLunas ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                          {s.keterangan && String(s.keterangan).trim() !== ''
                            ? s.keterangan.trim()
                            : (s.transaksi?.find(t => t.status === 'settlement')
                                ? `Pembayaran Midtrans${s.transaksi.find(t => t.status === 'settlement')?.payment_type ? ` (${String(s.transaksi.find(t => t.status === 'settlement')?.payment_type).replace(/_/g, ' ').toUpperCase()})` : ''}`
                                : (isLunas ? '-' : 'Menunggu pencatatan potongan gaji'))}
                        </span>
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
};

export default SimpananPage;
