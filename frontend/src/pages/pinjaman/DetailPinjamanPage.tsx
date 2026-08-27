import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import SignaturePad from 'react-signature-canvas';
import { useRef } from 'react';

export interface DetailAnggotaPinjaman {
  nama_lengkap?: string;
}

export interface DetailAngsuran {
  id: number | string;
  angsuran_ke: number;
  jumlah_pokok: number;
  jumlah_jasa: number;
  total_angsuran: number;
  jatuh_tempo: string;
  status: string;
}

export interface DetailPinjaman {
  id: number | string;
  nomor_pinjaman: string;
  jumlah_pinjaman: number;
  jenis_pinjaman: string;
  jasa_pinjaman_persen: number;
  total_jasa: number;
  total_bayar: number;
  lama_angsuran: number;
  keperluan: string;
  status: string;
  catatan_bendahara?: string | null;
  catatan_ketua?: string | null;
  tanda_tangan_ketua?: string | null;
  anggota?: DetailAnggotaPinjaman;
  angsuran?: DetailAngsuran[];
}

const DetailPinjamanPage = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [pinjaman, setPinjaman] = useState<DetailPinjaman | null>(null);
  const [loading, setLoading] = useState(true);
  const [catatan, setCatatan] = useState('');
  const sigCanvas = useRef<any>(null);

  useEffect(() => { fetchData(); }, [id]);

  const fetchData = async () => {
    try {
      const res = await api.get(`/pinjaman/${id}`);
      setPinjaman(res.data.pinjaman);
    } catch (err) { 
      toast.error('Gagal memuat data'); 
    } finally { 
      setLoading(false); 
    }
  };

  const formatRupiah = (n: number | undefined) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

  const handleAction = async (action: 'review' | 'kirim-ketua' | 'approve' | 'reject' | 'cairkan') => {
    try {
      const endpoint = action === 'review' ? `/pinjaman/${id}/review`
        : action === 'kirim-ketua' ? `/pinjaman/${id}/kirim-ketua`
        : action === 'approve' ? `/pinjaman/${id}/approve`
        : action === 'reject' ? `/pinjaman/${id}/reject`
        : action === 'cairkan' ? `/pinjaman/${id}/cairkan`
        : null;
      
      if (!endpoint) return;

      let tanda_tangan = null;
      if (action === 'approve' && sigCanvas.current) {
        if (sigCanvas.current.isEmpty()) {
          toast.error('Tanda tangan tidak boleh kosong');
          return;
        }
        tanda_tangan = sigCanvas.current.getTrimmedCanvas().toDataURL('image/png');
      }

      await api.put(endpoint, { catatan, tanda_tangan });
      toast.success('Berhasil!');
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal');
    }
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;
  if (!pinjaman) return <div className="empty-state"><h3>Data tidak ditemukan</h3></div>;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Detail Pinjaman {pinjaman.nomor_pinjaman}</h1>
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 20 }}>Informasi Pinjaman</h3>
          {[
            ['Nomor', pinjaman.nomor_pinjaman],
            ['Nama', pinjaman.anggota?.nama_lengkap],
            ['Jenis', pinjaman.jenis_pinjaman],
            ['Jumlah', formatRupiah(pinjaman.jumlah_pinjaman)],
            ['Jasa', `${pinjaman.jasa_pinjaman_persen}% /bulan`],
            ['Total Jasa', formatRupiah(pinjaman.total_jasa)],
            ['Total Bayar', formatRupiah(pinjaman.total_bayar)],
            ['Lama Angsuran', `${pinjaman.lama_angsuran} bulan`],
            ['Angsuran/bulan', formatRupiah(pinjaman.total_bayar / pinjaman.lama_angsuran)],
            ['Keperluan', pinjaman.keperluan],
            ['Status', pinjaman.status.replace(/_/g, ' ')],
          ].map(([label, value]) => (
            <div key={label} className="flex justify-between" style={{ padding: '8px 0', borderBottom: '1px solid var(--border-color)' }}>
              <span style={{ color: 'var(--text-secondary)', fontSize: 14 }}>{label}</span>
              <span style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 500 }}>{value}</span>
            </div>
          ))}
        </div>

        <div>
          {pinjaman.catatan_bendahara && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h4 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Catatan Bendahara</h4>
              <p style={{ color: 'var(--text-secondary)' }}>{pinjaman.catatan_bendahara}</p>
            </div>
          )}
          {pinjaman.catatan_ketua && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h4 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Catatan Ketua</h4>
              <p style={{ color: 'var(--text-secondary)' }}>{pinjaman.catatan_ketua}</p>
            </div>
          )}
          {pinjaman.tanda_tangan_ketua && (
            <div className="card" style={{ marginBottom: 16 }}>
              <h4 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Tanda Tangan Ketua</h4>
              <img src={pinjaman.tanda_tangan_ketua} alt="Tanda Tangan Ketua" style={{ maxWidth: '100%', border: '1px solid #ddd', borderRadius: 4 }} />
            </div>
          )}

          {/* Bendahara Actions */}
          {user?.role === 'bendahara' && ['diajukan', 'ditinjau_bendahara'].includes(pinjaman.status) && (
            <div className="card">
              <h4 style={{ color: 'var(--text-primary)', marginBottom: 16 }}>Aksi Bendahara</h4>
              <div className="form-group">
                <label className="form-label">Catatan</label>
                <textarea className="form-textarea" value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Catatan review..."></textarea>
              </div>
              <div className="flex gap-12">
                <button onClick={() => handleAction('kirim-ketua')} className="btn btn-primary">Kirim ke Ketua</button>
                <button onClick={() => handleAction('review')} className="btn btn-secondary">Simpan Review</button>
              </div>
            </div>
          )}

          {user?.role === 'bendahara' && pinjaman.status === 'disetujui' && (
            <div className="card">
              <h4 style={{ color: 'var(--text-primary)', marginBottom: 16 }}>Pencairan Dana</h4>
              <button onClick={() => handleAction('cairkan')} className="btn btn-primary btn-lg btn-block">Cairkan Pinjaman</button>
            </div>
          )}

          {/* Ketua Actions */}
          {user?.role === 'ketua' && pinjaman.status === 'ditinjau' && (
            <div className="card">
              <h4 style={{ color: 'var(--text-primary)', marginBottom: 16 }}>Keputusan Ketua</h4>
              <div className="form-group">
                <label className="form-label">Catatan</label>
                <textarea className="form-textarea" value={catatan} onChange={(e) => setCatatan(e.target.value)} placeholder="Catatan..."></textarea>
              </div>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label flex justify-between">
                  Tanda Tangan
                  <button type="button" onClick={() => sigCanvas.current?.clear()} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 12 }}>Bersihkan</button>
                </label>
                <div style={{ border: '1px solid var(--border-color)', borderRadius: 8, background: '#fff' }}>
                  <SignaturePad ref={sigCanvas} canvasProps={{ width: 400, height: 150, className: 'sigCanvas' }} />
                </div>
              </div>
              <div className="flex gap-12">
                <button onClick={() => handleAction('approve')} className="btn btn-primary">Setujui</button>
                <button onClick={() => handleAction('reject')} className="btn btn-danger">Tolak</button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Jadwal Angsuran */}
      {(pinjaman.angsuran?.length ?? 0) > 0 && (
        <div className="card mt-24">
          <div className="card-header"><h3 className="card-title">Jadwal Angsuran</h3></div>
          <div className="table-container">
            <table>
              <thead>
                <tr><th>Ke-</th><th>Pokok</th><th>Jasa</th><th>Total</th><th>Jatuh Tempo</th><th>Status</th></tr>
              </thead>
              <tbody>
                {pinjaman.angsuran?.map((a) => (
                  <tr key={a.id}>
                    <td>{a.angsuran_ke}</td>
                    <td>{formatRupiah(a.jumlah_pokok)}</td>
                    <td>{formatRupiah(a.jumlah_jasa)}</td>
                    <td>{formatRupiah(a.total_angsuran)}</td>
                    <td>{new Date(a.jatuh_tempo).toLocaleDateString('id-ID')}</td>
                    <td>
                      <span className={`badge ${a.status === 'lunas' ? 'badge-success' : a.status === 'terlambat' ? 'badge-danger' : 'badge-warning'}`}>
                        {a.status === 'lunas' ? 'Lunas' : a.status === 'terlambat' ? 'Terlambat' : 'Belum Bayar'}
                      </span>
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
};

export default DetailPinjamanPage;
