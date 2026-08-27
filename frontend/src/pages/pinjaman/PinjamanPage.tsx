import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlinePlus, HiOutlineExclamationCircle } from 'react-icons/hi';

export interface PinjamanAnggota {
  nama_lengkap?: string;
}

export interface PinjamanSaya {
  id: number | string;
  nomor_pinjaman: string;
  jumlah_pinjaman: number;
  lama_angsuran: number;
  status: string;
  tanggal_pengajuan: string | null;
}

export interface FormPengajuan {
  jumlah_pinjaman: string;
  lama_angsuran: string;
  keperluan: string;
  bank: string;
  no_rekening: string;
  atas_nama: string;
}

const PinjamanPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [pinjaman, setPinjaman] = useState<PinjamanSaya[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState<FormPengajuan>({ jumlah_pinjaman: '', lama_angsuran: '', keperluan: '', bank: '', no_rekening: '', atas_nama: '' });
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { fetchData(); }, []);

  const fetchData = async () => {
    try {
      const res = await api.get('/pinjaman/saya');
      setPinjaman(res.data.pinjaman || []);
    } catch (err) { 
      toast.error('Gagal memuat data'); 
    } finally { 
      setLoading(false); 
    }
  };

  const formatRupiah = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/pinjaman/ajukan', {
        jumlah_pinjaman: parseFloat(form.jumlah_pinjaman),
        lama_angsuran: parseInt(form.lama_angsuran),
        keperluan: form.keperluan,
        bank: form.bank,
        no_rekening: form.no_rekening,
        atas_nama: form.atas_nama
      });
      toast.success('Pengajuan pinjaman berhasil!');
      setShowForm(false);
      setForm({ jumlah_pinjaman: '', lama_angsuran: '', keperluan: '', bank: '', no_rekening: '', atas_nama: '' });
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengajukan');
    } finally { 
      setSubmitting(false); 
    }
  };

  const statusBadge = (status: string) => {
    const map: Record<string, string> = {
      diajukan: 'badge-info', ditinjau_bendahara: 'badge-info', diteruskan_ke_ketua: 'badge-warning',
      disetujui: 'badge-success', ditolak: 'badge-danger', dicairkan: 'badge-success', lunas: 'badge-secondary'
    };
    return <span className={`badge ${map[status] || 'badge-secondary'}`}>{status.replace(/_/g, ' ')}</span>;
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  const hitungBulanKeanggotaan = (tanggal?: string | null) => {
    if (!tanggal) return 0;
    const tglBergabung = new Date(tanggal);
    const sekarang = new Date();
    let bulan = (sekarang.getFullYear() - tglBergabung.getFullYear()) * 12;
    bulan -= tglBergabung.getMonth();
    bulan += sekarang.getMonth();
    return bulan;
  };

  const lamaBulan = hitungBulanKeanggotaan(user?.anggota?.tanggal_bergabung);
  const isEligible = lamaBulan >= 6;

  return (
    <div>
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Pinjaman</h1>
          <p className="page-subtitle">Pengajuan dan status pinjaman</p>
        </div>
        <button 
          onClick={() => isEligible ? setShowForm(!showForm) : toast.error('Minimal keanggotaan 6 bulan untuk mengajukan pinjaman.')} 
          className="btn btn-primary"
          style={{ opacity: isEligible ? 1 : 0.5, cursor: isEligible ? 'pointer' : 'not-allowed' }}
          title={isEligible ? '' : 'Minimal keanggotaan 6 bulan'}
        >
          <HiOutlinePlus /> Ajukan Pinjaman
        </button>
      </div>

      {!isEligible && (
        <div className="card" style={{ marginBottom: 24, borderColor: 'var(--warning)', background: 'var(--warning-light)' }}>
          <div className="flex items-center gap-12">
            <HiOutlineExclamationCircle style={{ fontSize: 24, color: 'var(--warning)' }} />
            <div>
              <h4 style={{ color: 'var(--warning)', marginBottom: 4 }}>Belum Memenuhi Syarat Peminjaman</h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
                Anda baru menjadi anggota selama {lamaBulan} bulan. Syarat untuk mengajukan pinjaman adalah minimal telah menjadi anggota aktif selama 6 bulan.
              </p>
            </div>
          </div>
        </div>
      )}

      {showForm && isEligible && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header"><h3 className="card-title">Formulir Pengajuan Pinjaman</h3></div>
          <form onSubmit={handleSubmit}>
            <div className="grid grid-2">
              <div className="form-group">
                <label className="form-label">Jumlah Pinjaman (Rp) * (Maks Rp 5.000.000 untuk pinjaman pertama)</label>
                <input type="number" className="form-input" placeholder="Contoh: 5000000" max="50000000" value={form.jumlah_pinjaman} onChange={(e) => setForm({ ...form, jumlah_pinjaman: e.target.value })} required />
              </div>
              <div className="form-group">
                <label className="form-label">Lama Angsuran (Bulan) * (Maks 10 bulan untuk pinjaman pertama)</label>
                <input type="number" className="form-input" placeholder="Contoh: 10" min="1" max="36" value={form.lama_angsuran} onChange={(e) => setForm({ ...form, lama_angsuran: e.target.value })} required />
              </div>
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Keperluan *</label>
                <textarea className="form-textarea" placeholder="Jelaskan keperluan pinjaman..." value={form.keperluan} onChange={(e) => setForm({ ...form, keperluan: e.target.value })} required></textarea>
              </div>
              
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <h4 style={{ margin: '16px 0 8px', fontSize: 16 }}>Informasi Rekening Pencairan</h4>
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
            </div>
            <div className="flex gap-12">
              <button type="submit" className="btn btn-primary" disabled={submitting}>
                {submitting ? <span className="spinner spinner-sm"></span> : 'Ajukan'}
              </button>
              <button type="button" onClick={() => setShowForm(false)} className="btn btn-secondary">Batal</button>
            </div>
          </form>
        </div>
      )}

      <div className="card">
        <div className="table-container">
          <table>
            <thead>
              <tr><th>No. Pinjaman</th><th>Jumlah</th><th>Angsuran</th><th>Status</th><th>Tanggal</th><th>Aksi</th></tr>
            </thead>
            <tbody>
              {pinjaman.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-muted" style={{ padding: 32 }}>Belum ada pinjaman</td></tr>
              ) : (
                pinjaman.map((p) => (
                  <tr key={p.id}>
                    <td>{p.nomor_pinjaman}</td>
                    <td>{formatRupiah(p.jumlah_pinjaman)}</td>
                    <td>{p.lama_angsuran} bulan</td>
                    <td>{statusBadge(p.status)}</td>
                    <td>{p.tanggal_pengajuan ? new Date(p.tanggal_pengajuan).toLocaleDateString('id-ID') : '-'}</td>
                    <td>
                      <button onClick={() => navigate(`/pinjaman/${p.id}`)} className="btn btn-sm btn-secondary">Detail</button>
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
