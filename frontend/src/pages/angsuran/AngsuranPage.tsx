import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';

export interface PinjamanInfo {
  nomor_pinjaman?: string;
}

export interface AngsuranRecord {
  id: number | string;
  angsuran_ke: number;
  jumlah_pokok: number;
  jumlah_jasa: number;
  total_angsuran: number;
  jumlah_dibayar: number;
  jatuh_tempo: string;
  status: string;
  pinjaman?: PinjamanInfo;
}

const AngsuranPage = () => {
  const [angsuran, setAngsuran] = useState<AngsuranRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const res = await api.get('/angsuran');
      setAngsuran(res.data.angsuran || []);
    } catch (err) { 
      toast.error('Gagal memuat data'); 
    } finally { 
      setLoading(false); 
    }
  };
  const formatRupiah = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Angsuran</h1>
        <p className="page-subtitle">Jadwal angsuran pinjaman. Pembayaran dipotong secara otomatis dari gaji (Payroll).</p>
      </div>

      <div className="card">
        <div className="table-container">
          <table>
            <thead>
              <tr><th>Pinjaman</th><th>Ke-</th><th>Pokok</th><th>Jasa</th><th>Total</th><th>Jatuh Tempo</th><th>Status</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {angsuran.length === 0 ? (
                <tr><td colSpan={8} className="text-center text-muted" style={{ padding: 32 }}>Tidak ada angsuran</td></tr>
              ) : (
                angsuran.map((a) => (
                  <tr key={a.id}>
                    <td>{a.pinjaman?.nomor_pinjaman}</td>
                    <td>{a.angsuran_ke}</td>
                    <td>{formatRupiah(a.jumlah_pokok)}</td>
                    <td>{formatRupiah(a.jumlah_jasa)}</td>
                    <td style={{ fontWeight: 600 }}>
                      {formatRupiah(a.total_angsuran)}
                      {a.jumlah_dibayar > 0 && <div style={{ fontSize: 12, color: 'var(--success)', fontWeight: 'normal' }}>Dibayar: {formatRupiah(a.jumlah_dibayar)}</div>}
                      {a.jumlah_dibayar > 0 && a.status !== 'lunas' && <div style={{ fontSize: 12, color: 'var(--danger)', fontWeight: 'normal' }}>Sisa: {formatRupiah(a.total_angsuran - a.jumlah_dibayar)}</div>}
                    </td>
                    <td>{new Date(a.jatuh_tempo).toLocaleDateString('id-ID')}</td>
                    <td>
                      <span className={`badge ${a.status === 'lunas' ? 'badge-success' : a.status === 'terlambat' ? 'badge-danger' : a.status === 'sebagian' ? 'badge-info' : 'badge-warning'}`}>
                        {a.status === 'lunas' ? 'Lunas' : a.status === 'terlambat' ? 'Terlambat' : a.status === 'sebagian' ? 'Sebagian' : 'Belum Bayar'}
                      </span>
                    </td>
                    <td>
                      {['belum_bayar', 'terlambat', 'sebagian'].includes(a.status) && (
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

export default AngsuranPage;
