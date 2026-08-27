import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlineSearch, HiOutlinePlus, HiX, HiOutlineDownload } from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport';

interface AnggotaUser {
  email?: string;
}

export interface Anggota {
  id: number | string;
  no_anggota?: string | null;
  nama_lengkap: string;
  nip_nik?: string | null;
  pekerjaan?: string | null;
  unit_kerja?: string | null;
  status_keanggotaan: string;
  user?: AnggotaUser;
  no_telepon?: string | null;
  no_hp?: string | null;
  tempat_lahir?: string | null;
  tanggal_lahir?: string | null;
  pangkat_golongan?: string | null;
  alamat?: string | null;
}

interface Pagination {
  totalItems?: number;
  totalPages: number;
  currentPage?: number;
}

const DaftarAnggotaPage = () => {
  const [anggota, setAnggota] = useState<Anggota[]>([]);
  const [pagination, setPagination] = useState<Pagination>({ totalPages: 0 });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [showModal, setShowModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [importFile, setImportFile] = useState<File | null>(null);
  const [formData, setFormData] = useState({ email: '', nip_nik: '', nama_lengkap: '' });
  const [submitting, setSubmitting] = useState(false);
  const [detailModal, setDetailModal] = useState(false);
  const [selectedAnggota, setSelectedAnggota] = useState<Anggota | null>(null);
  const [aktivasiToken, setAktivasiToken] = useState<string | null>(null);

  useEffect(() => { fetchData(); }, [page]);

  const fetchData = async () => {
    try {
      const res = await api.get('/anggota', { params: { search, page, limit: 10 } });
      setAnggota(res.data.anggota || []);
      setPagination(res.data.pagination || { totalPages: 0 });
    } catch (err) { toast.error('Gagal memuat data'); }
    finally { setLoading(false); }
  };

  const handleTambahLama = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/anggota/lama', formData);
      toast.success('Anggota lama berhasil ditambahkan. Email aktivasi telah dikirim.');
      setShowModal(false);
      setFormData({ email: '', nip_nik: '', nama_lengkap: '' });
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menambahkan anggota');
    } finally {
      setSubmitting(false);
    }
  };

  const handleImportExcel = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!importFile) return;
    setSubmitting(true);
    const formData = new FormData();
    formData.append('file', importFile);
    
    try {
      const res = await api.post('/anggota/import', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      toast.success(res.data.message || 'Import berhasil.');
      if (res.data.errors && res.data.errors.length > 0) {
        console.error('Import errors:', res.data.errors);
        toast.error(`Ada ${res.data.errors.length} baris gagal diimport. Cek console.`);
      }
      setShowImportModal(false);
      setImportFile(null);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengimport data.');
    } finally {
      setSubmitting(false);
    }
  };

  const loadDetailAnggota = async (anggota: Anggota) => {
    setSelectedAnggota(anggota);
    setDetailModal(true);
    setAktivasiToken(null);
    try {
      const res = await api.get(`/anggota/${anggota.id}`);
      if (res.data.aktivasi && res.data.aktivasi.token_hash) {
        setAktivasiToken(res.data.aktivasi.token_hash);
      }
    } catch (err) {
      console.error('Failed to load detail', err);
    }
  };

  const handleExport = () => {
    if (!anggota.length) {
      toast.error('Tidak ada data untuk diekspor');
      return;
    }
    const exportData = anggota.map((a, i) => ({
      'No': (page - 1) * 10 + i + 1,
      'No Anggota': a.no_anggota || '-',
      'Nama Lengkap': a.nama_lengkap || '-',
      'NIP/NIK': a.nip_nik || '-',
      'Email': a.user?.email || '-',
      'Pekerjaan': a.pekerjaan || '-',
      'Unit Kerja': a.unit_kerja || '-',
      'Status': a.status_keanggotaan
    }));
    exportToCSV(exportData, 'Data_Anggota');
  };

  const handleNonaktifkan = async (id: number | string) => {
    if (!window.confirm('Yakin ingin menonaktifkan akun anggota ini?')) return;
    try {
      await api.put(`/anggota/${id}/nonaktifkan`);
      toast.success('Akun berhasil dinonaktifkan');
      setDetailModal(false);
      fetchData();
    } catch (err) {
      toast.error('Gagal menonaktifkan akun');
    }
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Daftar Anggota</h1>
          <p className="page-subtitle">Kelola data anggota aktif koperasi</p>
        </div>
        <div className="flex gap-12">
          <button onClick={handleExport} className="btn btn-secondary flex items-center gap-8">
            <HiOutlineDownload /> Download Excel
          </button>
          <button onClick={() => setShowImportModal(true)} className="btn btn-secondary">
            Import Excel
          </button>
          <button onClick={() => setShowModal(true)} className="btn btn-primary">
            <HiOutlinePlus /> Tambah Anggota Lama
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); fetchData(); }} className="flex gap-8">
          <div style={{ position: 'relative', flex: 1 }}>
            <HiOutlineSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input type="text" className="form-input" style={{ paddingLeft: 42 }} placeholder="Cari nama, NIP/NIK, atau no anggota..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary">Cari</button>
        </form>
      </div>

      <div className="card">
        <div className="table-container">
          <table>
            <thead><tr><th style={{width:50}}>No</th><th>No. Anggota</th><th>Nama</th><th>NIP/NIK</th><th>Email</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>
              {anggota.map((a, idx) => (
                <tr key={a.id} onClick={() => loadDetailAnggota(a)} style={{ cursor: 'pointer' }} className="hover-row">
                  <td style={{textAlign: 'center'}}>{(page - 1) * 10 + idx + 1}</td>
                  <td>{a.no_anggota || '-'}</td>
                  <td>{a.nama_lengkap}</td>
                  <td>{a.nip_nik || '-'}</td>
                  <td>{a.user?.email || '-'}</td>

                  <td><span className={`badge ${a.status_keanggotaan === 'aktif' ? 'badge-success' : a.status_keanggotaan === 'non_aktif' ? 'badge-danger' : 'badge-secondary'}`}>{a.status_keanggotaan}</span></td>
                  <td>
                    <button className="btn btn-secondary" style={{ padding: '6px 12px' }} onClick={(e) => { e.stopPropagation(); loadDetailAnggota(a); }}>Detail</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {(pagination.totalPages || 0) > 1 && (
          <div className="pagination">
            <button onClick={() => setPage(page - 1)} disabled={page <= 1}>Prev</button>
            {Array.from({ length: pagination.totalPages || 0 }, (_, i) => (
              <button key={i + 1} onClick={() => setPage(i + 1)} className={page === i + 1 ? 'active' : ''}>{i + 1}</button>
            ))}
            <button onClick={() => setPage(page + 1)} disabled={page >= (pagination.totalPages || 0)}>Next</button>
          </div>
        )}
      </div>

      {showModal && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: 400 }}>
            <div className="flex justify-between items-center" style={{ marginBottom: 16 }}>
              <h3 className="card-title">Tambah Anggota Lama</h3>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>
            <form onSubmit={handleTambahLama}>
              <div className="form-group">
                <label className="form-label">Nama Lengkap</label>
                <input type="text" className="form-input" required value={formData.nama_lengkap} onChange={e => setFormData({...formData, nama_lengkap: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">NIP / NIK</label>
                <input type="text" className="form-input" required value={formData.nip_nik} onChange={e => setFormData({...formData, nip_nik: e.target.value})} />
              </div>
              <div className="form-group">
                <label className="form-label">Email</label>
                <input type="email" className="form-input" required value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} />
              </div>
              <div className="flex justify-end gap-12" style={{ marginTop: 24 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Batal</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>{submitting ? 'Menyimpan...' : 'Simpan'}</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {detailModal && selectedAnggota && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: 500, padding: 0, overflow: 'hidden' }}>
            <div className="flex justify-between items-center" style={{ padding: '20px 24px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
              <h3 className="card-title" style={{ margin: 0, fontSize: '1.125rem' }}>Detail Anggota</h3>
              <button onClick={() => setDetailModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>
            <div style={{ padding: '24px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Nama Lengkap</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedAnggota.nama_lengkap}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>No. Anggota</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedAnggota.no_anggota || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>NIP/NIK</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedAnggota.nip_nik || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Email</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedAnggota.user?.email || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>No Telepon</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedAnggota.no_telepon || '-'}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Tempat, Tgl Lahir</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedAnggota.tempat_lahir || '-'}, {selectedAnggota.tanggal_lahir ? new Date(selectedAnggota.tanggal_lahir).toLocaleDateString('id-ID') : '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Pangkat / Golongan</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedAnggota.pangkat_golongan || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Unit Kerja</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedAnggota.unit_kerja || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Status</p>
                  <div>
                    <span className={`badge ${selectedAnggota.status_keanggotaan === 'aktif' ? 'badge-success' : selectedAnggota.status_keanggotaan === 'non_aktif' ? 'badge-danger' : 'badge-secondary'}`}>{selectedAnggota.status_keanggotaan.replace(/_/g, ' ')}</span>
                  </div>
                </div>
                <div style={{ gridColumn: 'span 2', background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Alamat Lengkap</p>
                  <p style={{ fontWeight: 500, color: 'var(--text-primary)', fontSize: '0.95rem', lineHeight: '1.5' }}>{selectedAnggota.alamat || '-'}</p>
                </div>
              </div>
              <div className="flex justify-between items-center" style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border-color)' }}>
                <div>
                  {selectedAnggota.status_keanggotaan !== 'non_aktif' && (
                    <button type="button" className="btn btn-danger" style={{ marginRight: 12 }} onClick={() => handleNonaktifkan(selectedAnggota.id)}>Nonaktifkan Akun</button>
                  )}
                  {aktivasiToken && selectedAnggota.no_hp && (
                    <a 
                      href={`https://wa.me/${selectedAnggota.no_hp.startsWith('0') ? '62' + selectedAnggota.no_hp.slice(1) : selectedAnggota.no_hp}?text=Halo%20${selectedAnggota.nama_lengkap},%20Akun%20SIMKOP%20Anda%20telah%20dibuat.%20Klik%20link%20berikut%20untuk%20aktivasi:%20${window.location.origin}/aktivasi/${aktivasiToken}`}
                      target="_blank" 
                      rel="noreferrer"
                      className="btn btn-primary"
                      style={{ background: '#25D366', borderColor: '#25D366' }}
                    >
                      Kirim Link via WA
                    </a>
                  )}
                </div>
                <button type="button" className="btn btn-secondary" onClick={() => setDetailModal(false)}>Tutup</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showImportModal && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: 400 }}>
            <div className="flex justify-between items-center" style={{ marginBottom: 16 }}>
              <h3 className="card-title">Import Data Anggota (Excel)</h3>
              <button onClick={() => setShowImportModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>
            <form onSubmit={handleImportExcel}>
              <div className="form-group">
                <label className="form-label">Pilih File Excel (.xlsx, .xls)</label>
                <input 
                  type="file" 
                  accept=".xlsx, .xls"
                  className="form-input" 
                  required 
                  onChange={(e) => setImportFile(e.target.files ? e.target.files[0] : null)} 
                  style={{ padding: '8px' }}
                />
                <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: 8 }}>
                  Pastikan header kolom mengandung: nip_nik, nama_lengkap, email, status_kepegawaian, no_hp
                </p>
              </div>
              <div className="flex justify-end gap-12" style={{ marginTop: 24 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowImportModal(false)}>Batal</button>
                <button type="submit" className="btn btn-primary" disabled={submitting || !importFile}>
                  {submitting ? 'Mengimport...' : 'Import Sekarang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default DaftarAnggotaPage;
