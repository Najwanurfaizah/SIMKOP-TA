import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlineCash, HiOutlineExclamationCircle } from 'react-icons/hi';


export interface SimpananRecord {
  id: number | string;
  jumlah: number;
  periode?: string | null;
  status: string;
  tanggal_bayar?: string | null;
}

export interface SimpananData {
  simpananPokok: SimpananRecord | null;
  simpananWajib: SimpananRecord[];
  totalSimpanan: number;
  totalSimpananWajib: number;
}

const SimpananPage = () => {
  const [data, setData] = useState<SimpananData>({ simpananPokok: null, simpananWajib: [], totalSimpanan: 0, totalSimpananWajib: 0 });
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const res = await api.get('/simpanan');
      setData(res.data);
    } catch (err) { 
      toast.error('Gagal memuat data'); 
    } finally { 
      setLoading(false); 
    }
  };

  const formatRupiah = (n: number | null | undefined) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);
  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  const pendingCount = data.simpananWajib?.filter(s => s.status === 'pending').length || 0;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Simpanan Saya</h1>
        <p className="page-subtitle">Informasi simpanan Anda. Tagihan simpanan wajib dipotong otomatis dari gaji bulanan (Payroll).</p>
      </div>
      <div className="grid grid-3" style={{ marginBottom: 32 }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--success-light)', color: 'var(--success)' }}><HiOutlineCash /></div>
          <div className="stat-value">{formatRupiah(data.totalSimpanan)}</div>
          <div className="stat-label">Total Simpanan</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--info-light)', color: 'var(--info)' }}><HiOutlineCash /></div>
          <div className="stat-value">{formatRupiah(data.simpananPokok?.jumlah)}</div>
          <div className="stat-label">Simpanan Pokok</div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}><HiOutlineCash /></div>
          <div className="stat-value">{formatRupiah(data.totalSimpananWajib)}</div>
          <div className="stat-label">Total Simpanan Wajib</div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Riwayat Simpanan Wajib</h3>
        </div>
        <div className="table-container">
          <table>
            <thead>
              <tr><th>Periode</th><th>Jumlah</th><th>Status</th><th>Tgl Bayar</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {data.simpananWajib?.length === 0 ? (
                <tr><td colSpan={5} className="text-center text-muted" style={{ padding: 32 }}>Belum ada tagihan simpanan wajib</td></tr>
              ) : (
                data.simpananWajib?.map((s) => (
                  <tr key={s.id}>
                    <td>{s.periode}</td>
                    <td>{formatRupiah(s.jumlah)}</td>
                    <td>
                      <span className={`badge ${s.status === 'lunas' ? 'badge-success' : s.status === 'pending' ? 'badge-warning' : 'badge-danger'}`}>
                        {s.status === 'lunas' ? 'Lunas' : s.status === 'pending' ? 'Belum Bayar' : 'Gagal'}
                      </span>
                    </td>
                    <td>{s.tanggal_bayar ? new Date(s.tanggal_bayar).toLocaleDateString('id-ID') : '-'}</td>
                    <td>
                      {s.status === 'pending' && (
                        <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>Menunggu Potong Gaji</span>
                      )}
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

export default SimpananPage;
