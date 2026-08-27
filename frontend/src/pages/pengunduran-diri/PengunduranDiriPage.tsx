import React, { useState, useEffect, useRef } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import SignatureCanvas from 'react-signature-canvas';

export interface PengajuanPengunduran {
  id: number | string;
  alasan: string;
  status: string;
  catatan_bendahara?: string | null;
  created_at: string;
}

export interface FormPengajuanPengunduran {
  alasan: string;
  bank: string;
  no_rekening: string;
  atas_nama: string;
}

const PengunduranDiriPage = () => {
  const [pengajuan, setPengajuan] = useState<PengajuanPengunduran[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormPengajuanPengunduran>({ alasan: '', bank: '', no_rekening: '', atas_nama: '' });
  const [submitting, setSubmitting] = useState(false);
  const sigCanvas = useRef<any>(null);

  const clearSignature = () => {
    if (sigCanvas.current) {
      sigCanvas.current.clear();
    }
  };

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const res = await api.get('/pengunduran-diri/status');
      setPengajuan(res.data.pengajuan || []);
    } catch (err) { 
      /* silent */ 
    } finally { 
      setLoading(false); 
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (sigCanvas.current && sigCanvas.current.isEmpty()) {
      return toast.error('Silakan isi tanda tangan terlebih dahulu');
    }
    if (!window.confirm('Apakah Anda yakin ingin mengajukan pengunduran diri?')) return;
    
    setSubmitting(true);
    const signatureData = sigCanvas.current ? sigCanvas.current.getTrimmedCanvas().toDataURL('image/png') : '';
    
    try {
      await api.post('/pengunduran-diri/ajukan', { ...form, tanda_tangan: signatureData });
      toast.success('Pengajuan berhasil dikirim');
      setShowForm(false);
      setForm({ alasan: '', bank: '', no_rekening: '', atas_nama: '' });
      clearSignature();
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal');
    } finally { 
      setSubmitting(false); 
    }
  };

  const statusBadge = (s: string) => {
    const map: Record<string, string> = { 
      diajukan: 'badge-info', 
      ditinjau: 'badge-warning', 
      disetujui: 'badge-success', 
      ditolak: 'badge-danger' 
    };
    return <span className={`badge ${map[s] || 'badge-secondary'}`}>{s}</span>;
  };

  const hasActivePengajuan = pengajuan.some(p => p.status === 'diajukan' || p.status === 'ditinjau');

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Pengunduran Diri</h1>
          <p className="page-subtitle">Pengajuan pengunduran diri dari keanggotaan</p>
        </div>
      </div>

      {!hasActivePengajuan ? (
        <div className="card" style={{ marginBottom: 24 }}>
          <form onSubmit={handleSubmit}>
            <div className="grid grid-2">
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Alasan Pengunduran Diri *</label>
                <textarea className="form-textarea" value={form.alasan} onChange={(e) => setForm({ ...form, alasan: e.target.value })} placeholder="Contoh: Pensiun, Pindah Instansi, dll..." required style={{ minHeight: 80 }}></textarea>
              </div>

              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <h4 style={{ margin: '16px 0 8px', fontSize: 16 }}>Informasi Rekening Pengembalian Simpanan</h4>
                <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />
              </div>

              <div className="form-group">
                <label className="form-label">Nama Bank *</label>
                <input type="text" className="form-input" placeholder="Contoh: BNI / Nagari" value={form.bank} onChange={(e) => setForm({ ...form, bank: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Nomor Rekening *</label>
                <input type="text" className="form-input" placeholder="Contoh: 0123456789" value={form.no_rekening} onChange={(e) => setForm({ ...form, no_rekening: e.target.value })} required />
              </div>
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Atas Nama Rekening *</label>
                <input type="text" className="form-input" placeholder="Sesuai nama di buku tabungan" value={form.atas_nama} onChange={(e) => setForm({ ...form, atas_nama: e.target.value })} required />
              </div>
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <h4 style={{ margin: '16px 0 8px', fontSize: 16 }}>Tanda Tangan Pengajuan</h4>
                <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />
                <div style={{ border: '1px solid var(--border-color)', borderRadius: 'var(--radius-md)', background: '#fff' }}>
                  <SignatureCanvas 
                    ref={sigCanvas} 
                    penColor="black"
                    canvasProps={{ width: 500, height: 200, className: 'sigCanvas' }} 
                  />
                </div>
                <button type="button" onClick={clearSignature} className="btn btn-secondary btn-sm mt-8">Hapus Tanda Tangan</button>
              </div>
            </div>
            <div className="flex gap-12 mt-24">
              <button type="submit" className="btn btn-danger" disabled={submitting}>
                {submitting ? <span className="spinner spinner-sm"></span> : 'Kirim Pengajuan'}
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="alert alert-warning mb-24">
          Anda memiliki pengajuan pengunduran diri yang sedang diproses. Anda tidak dapat membuat pengajuan baru.
        </div>
      )}

      <div className="card">
        <div className="table-container">
          <table>
            <thead><tr><th>Tanggal</th><th>Alasan</th><th>Status</th><th>Catatan</th></tr></thead>
            <tbody>
              {pengajuan.length === 0 ? (
                <tr><td colSpan={4} className="text-center text-muted" style={{ padding: 32 }}>Belum ada pengajuan</td></tr>
              ) : (
                pengajuan.map((p) => (
                  <tr key={p.id}>
                    <td>{new Date(p.created_at).toLocaleDateString('id-ID')}</td>
                    <td>{p.alasan}</td>
                    <td>{statusBadge(p.status)}</td>
                    <td>{p.catatan_bendahara || '-'}</td>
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

export default PengunduranDiriPage;
