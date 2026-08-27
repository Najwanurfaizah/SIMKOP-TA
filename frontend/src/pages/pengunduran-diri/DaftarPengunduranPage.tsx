import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiX } from 'react-icons/hi';

export interface AnggotaPengunduran {
  nama_lengkap?: string;
  no_anggota?: string;
}

export interface DaftarPengunduran {
  id: number | string;
  alasan: string;
  status: string;
  created_at: string;
  total_simpanan_dikembalikan?: number;
  anggota?: AnggotaPengunduran;
}

const DaftarPengunduranPage = () => {
  const [data, setData] = useState<DaftarPengunduran[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadModal, setUploadModal] = useState(false);
  const [selectedPengunduranId, setSelectedPengunduranId] = useState<number | string | null>(null);
  const [transferFile, setTransferFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try { 
      const res = await api.get('/pengunduran-diri/daftar'); 
      setData(res.data.pengajuan || []); 
    } catch (err) { 
      toast.error('Gagal memuat data'); 
    } finally { 
      setLoading(false); 
    }
  };

  const handleApprove = async (id: number | string) => {
    const catatan = window.prompt('Catatan (opsional):');
    if (catatan === null) return; // Prompt cancelled
    try { 
      await api.put(`/pengunduran-diri/${id}/approve`, { catatan }); 
      toast.success('Disetujui'); 
      fetchData(); 
    } catch (err: any) { 
      toast.error(err.response?.data?.message || 'Gagal'); 
    }
  };

  const handleReject = async (id: number | string) => {
    const catatan = window.prompt('Alasan penolakan:');
    if (!catatan) return;
    try { 
      await api.put(`/pengunduran-diri/${id}/reject`, { catatan }); 
      toast.success('Ditolak'); 
      fetchData(); 
    } catch (err) { 
      toast.error('Gagal'); 
    }
  };

  const handleUploadTransfer = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedPengunduranId || !transferFile) return;
    
    setUploading(true);
    const formData = new FormData();
    formData.append('bukti_transfer', transferFile);

    try {
      await api.put(`/pengunduran-diri/${selectedPengunduranId}/transfer`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success('Bukti transfer berhasil diunggah.');
      setUploadModal(false);
      setTransferFile(null);
      setSelectedPengunduranId(null);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengunggah bukti transfer.');
    } finally {
      setUploading(false);
    }
  };

  const formatRupiah = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
      <div className="page-header"><h1 className="page-title">Pengajuan Pengunduran Diri</h1></div>
      <div className="card">
        <div className="table-container">
          <table>
            <thead><tr><th>Nama</th><th>No. Anggota</th><th>Alasan</th><th>Status</th><th>Tanggal</th><th>Aksi</th></tr></thead>
            <tbody>
              {data.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-muted" style={{ padding: 32 }}>Tidak ada pengajuan</td></tr>
              ) : (
                data.map((p) => (
                  <tr key={p.id}>
                    <td>{p.anggota?.nama_lengkap}</td>
                    <td>{p.anggota?.no_anggota}</td>
                    <td>{p.alasan}</td>
                    <td><span className={`badge ${p.status === 'diajukan' ? 'badge-info' : p.status === 'disetujui' ? 'badge-success' : 'badge-danger'}`}>{p.status}</span></td>
                    <td>{new Date(p.created_at).toLocaleDateString('id-ID')}</td>
                    <td>
                      {p.status === 'diajukan' && (
                        <div className="flex gap-8">
                          <button onClick={() => handleApprove(p.id)} className="btn btn-sm btn-primary">Setujui</button>
                          <button onClick={() => handleReject(p.id)} className="btn btn-sm btn-danger">Tolak</button>
                        </div>
                      )}
                      {p.status === 'disetujui' && (
                        <div className="flex flex-col gap-4">
                          <span className="text-sm font-medium">{formatRupiah(p.total_simpanan_dikembalikan || 0)}</span>
                          <button onClick={() => { setSelectedPengunduranId(p.id); setUploadModal(true); }} className="btn btn-sm btn-primary" style={{ padding: '4px 8px', fontSize: 12 }}>Upload Bukti</button>
                        </div>
                      )}
                      {p.status === 'selesai' && (
                        <div className="flex flex-col gap-4">
                          <span className="text-sm font-medium">{formatRupiah(p.total_simpanan_dikembalikan || 0)}</span>
                          <span className="badge badge-success">Selesai (Bukti Terkirim)</span>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {uploadModal && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: 400 }}>
            <div className="flex justify-between items-center" style={{ marginBottom: 16 }}>
              <h3 className="card-title">Upload Bukti Transfer</h3>
              <button onClick={() => { setUploadModal(false); setTransferFile(null); }} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>
            <form onSubmit={handleUploadTransfer}>
              <div className="form-group">
                <label className="form-label">Pilih File Bukti Transfer (Gambar/PDF)</label>
                <input 
                  type="file" 
                  accept="image/*, .pdf"
                  className="form-input" 
                  required 
                  onChange={(e) => setTransferFile(e.target.files ? e.target.files[0] : null)} 
                  style={{ padding: '8px' }}
                />
              </div>
              <div className="flex justify-end gap-12" style={{ marginTop: 24 }}>
                <button type="button" className="btn btn-secondary" onClick={() => { setUploadModal(false); setTransferFile(null); }}>Batal</button>
                <button type="submit" className="btn btn-primary" disabled={uploading || !transferFile}>
                  {uploading ? 'Mengunggah...' : 'Upload'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DaftarPengunduranPage;
