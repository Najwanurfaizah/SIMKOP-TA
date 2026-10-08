import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { 
  HiOutlineSearch, 
  HiOutlinePlus, 
  HiX, 
  HiOutlineDownload, 
  HiOutlineClipboardCopy, 
  HiOutlineRefresh,
  HiOutlineDocumentDownload
} from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport';

interface AnggotaUser {
  email?: string;
  is_active?: boolean;
  last_login?: string;
}

export interface Anggota {
  id: number | string;
  anggota_id?: number | string;
  no_anggota?: string | null;
  nama_lengkap: string;
  nip_nik?: string | null;
  pekerjaan?: string | null;
  status_kepegawaian?: string | null;
  jabatan?: string | null;
  unit_kerja?: string | null;
  status_keanggotaan: string;
  user?: AnggotaUser | null;
  no_telepon?: string | null;
  no_hp?: string | null;
  tempat_lahir?: string | null;
  tanggal_lahir?: string | null;
  pangkat_golongan?: string | null;
  alamat?: string | null;
  tanggal_bergabung?: string | null;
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
  
  // State form tambah anggota lama
  // no_anggota dan tanggal_bergabung WAJIB dari data historis
  const [formData, setFormData] = useState({
    nama_lengkap: '',
    nip_nik: '',
    no_anggota: '',          // WAJIB — dari nomor anggota historis
    tanggal_bergabung: '',   // WAJIB — dari tanggal historis
    no_hp: '',
    status_kepegawaian: 'pns',
    unit_kerja: '',
    jabatan: '',
    pangkat_golongan: '',
    alamat: ''
  });
  
  const [submitting, setSubmitting] = useState(false);
  const [detailModal, setDetailModal] = useState(false);
  const [selectedAnggota, setSelectedAnggota] = useState<Anggota | null>(null);
  const [aktivasiToken, setAktivasiToken] = useState<string | null>(null);
  const [isActivated, setIsActivated] = useState<boolean>(false);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => { 
    fetchData(); 
  }, [page]);

  const fetchData = async () => {
    try {
      const res = await api.get('/anggota', { params: { search, page, limit: 10 } });
      setAnggota(res.data.anggota || []);
      setPagination(res.data.pagination || { totalPages: 0 });
    } catch (err) { 
      toast.error('Gagal memuat data anggota'); 
    } finally { 
      setLoading(false); 
    }
  };

  const navigate = useNavigate();

  const handleTambahLama = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!formData.nama_lengkap || !formData.nip_nik) {
      toast.error('NIP/NIK dan Nama Lengkap wajib diisi');
      return;
    }
    if (!formData.no_anggota) {
      toast.error('Nomor Anggota wajib diisi (sesuai nomor historis anggota)');
      return;
    }
    if (!formData.tanggal_bergabung) {
      toast.error('Tanggal Bergabung wajib diisi (sesuai data historis koperasi)');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.post('/anggota/lama', formData);
      toast.success(res.data.message || 'Anggota lama berhasil ditambahkan.');
      setShowModal(false);
      setFormData({
        nama_lengkap: '',
        nip_nik: '',
        no_anggota: '',
        tanggal_bergabung: '',
        no_hp: '',
        status_kepegawaian: 'pns',
        unit_kerja: '',
        jabatan: '',
        pangkat_golongan: '',
        alamat: ''
      });
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menambahkan anggota');
    } finally {
      setSubmitting(false);
    }
  };

  // Import Excel sudah dipindah ke halaman MigrasiAnggotaPage
  // Fungsi ini tidak lagi digunakan
  const handleImportExcel = () => {
    navigate('/migrasi-anggota');
  };


  const loadDetailAnggota = async (item: Anggota) => {
    setSelectedAnggota(item);
    setDetailModal(true);
    setAktivasiToken(null);
    setIsActivated(!!item.user);
    try {
      const res = await api.get(`/anggota/${item.id || item.anggota_id}`);
      if (res.data.anggota) {
        setSelectedAnggota(res.data.anggota);
      }
      setIsActivated(!!res.data.is_activated || !!res.data.anggota?.user_id);
      if (res.data.aktivasi && res.data.aktivasi.token_hash) {
        setAktivasiToken(res.data.aktivasi.token_hash);
      }
    } catch (err) {
      console.error('Failed to load detail', err);
    }
  };

  const handleRegenerateToken = async () => {
    if (!selectedAnggota) return;
    setRegenerating(true);
    try {
      const res = await api.post(`/anggota/${selectedAnggota.id || selectedAnggota.anggota_id}/regenerate-aktivasi`);
      setAktivasiToken(res.data.token);
      toast.success('Token aktivasi baru berhasil dibuat!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal membuat token aktivasi baru');
    } finally {
      setRegenerating(false);
    }
  };

  const copyActivationLink = (token: string) => {
    const link = `${window.location.origin}/aktivasi/${token}`;
    navigator.clipboard.writeText(link);
    toast.success('Tautan aktivasi berhasil disalin ke clipboard!');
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
      'No. HP/WA': a.no_hp || a.no_telepon || '-',
      'Unit Kerja': a.unit_kerja || '-',
      'Status Keanggotaan': a.status_keanggotaan,
      'Status Akun': a.user ? 'Aktif' : 'Belum Aktivasi'
    }));
    exportToCSV(exportData, 'Data_Anggota_Koperasi');
  };

  const handleDownloadTemplate = () => {
    const templateData = [
      {
        'nip_nik': '198501012010011001',
        'nama_lengkap': 'Dr. Ir. Contoh Anggota, M.T.',
        'no_hp': '081234567890',
        'status_kepegawaian': 'pns',
        'unit_kerja': 'Fakultas Teknik',
        'jabatan': 'Dosen',
        'pangkat_golongan': 'Penata / IIIc',
        'alamat': 'Jl. Kampus Unand Limau Manis, Padang'
      }
    ];
    exportToCSV(templateData, 'Template_Import_Anggota_Lama');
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
          <p className="page-subtitle">Kelola data anggota aktif dan aktivasi akun SIMKOP</p>
        </div>
        <div className="flex gap-12">
          <button onClick={handleExport} className="btn btn-secondary flex items-center gap-8">
            <HiOutlineDownload /> Unduh Data
          </button>
          <button onClick={() => setShowImportModal(true)} className="btn btn-secondary flex items-center gap-8">
            <HiOutlineDocumentDownload /> Import Excel
          </button>
          <button onClick={() => setShowModal(true)} className="btn btn-primary flex items-center gap-8">
            <HiOutlinePlus /> Tambah Anggota Lama
          </button>
        </div>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <form onSubmit={(e) => { e.preventDefault(); setPage(1); fetchData(); }} className="flex gap-8">
          <div style={{ position: 'relative', flex: 1 }}>
            <HiOutlineSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
            <input type="text" className="form-input" style={{ paddingLeft: 42 }} placeholder="Cari nama, NIP/NIK, no telepon, atau no anggota..." value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary">Cari</button>
        </form>
      </div>

      <div className="card">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th style={{ width: 40, textAlign: 'center' }}>No</th>
                <th>No. Anggota</th>
                <th>Nama Lengkap</th>
                <th>NIP / NIK</th>
                <th>No. HP / WA</th>
                <th>Unit Kerja</th>
                <th style={{ textAlign: 'center' }}>Keanggotaan</th>
                <th style={{ textAlign: 'center' }}>Status Akun</th>
                <th style={{ textAlign: 'center' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {anggota.map((a, idx) => {
                const phone = a.no_hp || a.no_telepon;
                const hasAccount = !!a.user;

                return (
                  <tr key={a.id || a.anggota_id} onClick={() => loadDetailAnggota(a)} style={{ cursor: 'pointer' }} className="hover-row">
                    <td style={{ textAlign: 'center' }}>{(page - 1) * 10 + idx + 1}</td>
                    <td style={{ fontWeight: 600 }}>{a.no_anggota || '-'}</td>
                    <td>{a.nama_lengkap}</td>
                    <td>{a.nip_nik || '-'}</td>
                    <td>{phone || '-'}</td>
                    <td>{a.unit_kerja || '-'}</td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`badge ${a.status_keanggotaan === 'aktif' ? 'badge-success' : 'badge-danger'}`}>
                        {a.status_keanggotaan}
                      </span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {hasAccount ? (
                        <span className="badge badge-success" style={{ background: '#dcfce7', color: '#15803d', border: '1px solid #bbf7d0' }}>
                          🟢 Aktif
                        </span>
                      ) : (
                        <span className="badge" style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a', fontSize: '11px' }}>
                          🟡 Belum Aktivasi
                        </span>
                      )}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={(e) => { e.stopPropagation(); loadDetailAnggota(a); }}>
                        Detail
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {(pagination.totalPages || 0) > 1 && (
          <div className="pagination" style={{ marginTop: 16 }}>
            <button onClick={() => setPage(page - 1)} disabled={page <= 1}>Prev</button>
            {Array.from({ length: pagination.totalPages || 0 }, (_, i) => (
              <button key={i + 1} onClick={() => setPage(i + 1)} className={page === i + 1 ? 'active' : ''}>{i + 1}</button>
            ))}
            <button onClick={() => setPage(page + 1)} disabled={page >= (pagination.totalPages || 0)}>Next</button>
          </div>
        )}
      </div>

      {/* MODAL TAMBAH ANGGOTA LAMA */}
      {showModal && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card" style={{ width: '100%', maxWidth: 600, maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="flex justify-between items-center" style={{ marginBottom: 16, borderBottom: '1px solid var(--border-color)', paddingBottom: 12 }}>
              <div>
                <h3 className="card-title" style={{ margin: 0 }}>Tambah Anggota Lama</h3>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '4px 0 0' }}>
                  Masukkan data anggota koperasi terdahulu untuk dibuatkan tautan aktivasi WhatsApp
                </p>
              </div>
              <button onClick={() => setShowModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>
            
            <form onSubmit={handleTambahLama}>
              <div className="grid grid-2" style={{ gap: 12 }}>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Nama Lengkap (dengan Gelar) *</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Contoh: Dr. Ir. Budi Santoso, M.T." 
                    required 
                    value={formData.nama_lengkap} 
                    onChange={e => setFormData({ ...formData, nama_lengkap: e.target.value })} 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">NIP / NIK *</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Masukkan NIP atau NIK" 
                    required 
                    value={formData.nip_nik} 
                    onChange={e => setFormData({ ...formData, nip_nik: e.target.value })} 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Nomor Anggota * <span style={{ fontSize: 11, color: 'var(--warning)', fontWeight: 400 }}>(wajib sesuai data historis)</span></label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Contoh: 00452" 
                    required 
                    value={formData.no_anggota} 
                    onChange={e => setFormData({ ...formData, no_anggota: e.target.value })} 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Tanggal Bergabung * <span style={{ fontSize: 11, color: 'var(--warning)', fontWeight: 400 }}>(wajib sesuai data historis)</span></label>
                  <input 
                    type="date" 
                    className="form-input" 
                    required 
                    value={formData.tanggal_bergabung} 
                    onChange={e => setFormData({ ...formData, tanggal_bergabung: e.target.value })} 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">No. HP / WhatsApp</label>
                  <input 
                    type="tel" 
                    className="form-input" 
                    placeholder="Contoh: 081234567890" 
                    value={formData.no_hp} 
                    onChange={e => setFormData({ ...formData, no_hp: e.target.value })} 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Status Kepegawaian *</label>
                  <select 
                    className="form-input" 
                    value={formData.status_kepegawaian} 
                    onChange={e => setFormData({ ...formData, status_kepegawaian: e.target.value })}
                  >
                    <option value="pns">PNS</option>
                    <option value="non_pns">Non-PNS</option>
                  </select>
                </div>

                <div className="form-group">
                  <label className="form-label">Pangkat / Golongan</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Contoh: Penata / IIIc" 
                    value={formData.pangkat_golongan} 
                    onChange={e => setFormData({ ...formData, pangkat_golongan: e.target.value })} 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Unit Kerja</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Fakultas / Departemen" 
                    value={formData.unit_kerja} 
                    onChange={e => setFormData({ ...formData, unit_kerja: e.target.value })} 
                  />
                </div>

                <div className="form-group">
                  <label className="form-label">Jabatan</label>
                  <input 
                    type="text" 
                    className="form-input" 
                    placeholder="Jabatan saat ini" 
                    value={formData.jabatan} 
                    onChange={e => setFormData({ ...formData, jabatan: e.target.value })} 
                  />
                </div>

                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Alamat Lengkap</label>
                  <textarea 
                    className="form-textarea" 
                    placeholder="Alamat domisili saat ini" 
                    rows={2} 
                    value={formData.alamat} 
                    onChange={e => setFormData({ ...formData, alamat: e.target.value })}
                  ></textarea>
                </div>
              </div>

              <div className="flex justify-end gap-12" style={{ marginTop: 20, paddingTop: 12, borderTop: '1px solid var(--border-color)' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Batal</button>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting ? 'Menyimpan...' : 'Simpan & Siapkan Aktivasi'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL DETAIL ANGGOTA & AKTIVASI */}
      {detailModal && selectedAnggota && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card" style={{ width: '100%', maxWidth: 650, padding: 0, overflow: 'hidden', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="flex justify-between items-center" style={{ padding: '16px 24px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
              <div>
                <h3 className="card-title" style={{ margin: 0, fontSize: '1.125rem' }}>Detail Anggota</h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  No. Anggota: <strong>{selectedAnggota.no_anggota || '-'}</strong>
                </span>
              </div>
              <button onClick={() => setDetailModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>
            
            <div style={{ padding: '24px' }}>
              {/* STATUS AKUN BANNER */}
              {!isActivated ? (
                <div style={{ padding: 16, background: '#fef3c7', borderRadius: 8, border: '1px solid #fde68a', marginBottom: 20 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#92400e', fontWeight: 600, fontSize: '0.95rem' }}>
                    <span>🟡</span> Akun Login SIMKOP Belum Diaktivasi
                  </div>
                  <p style={{ color: '#78350f', fontSize: '0.85rem', margin: '6px 0 12px', lineHeight: 1.5 }}>
                    Anggota ini belum membuat password login. Silakan kirimkan tautan aktivasi berikut melalui WhatsApp.
                  </p>
                  
                  {aktivasiToken ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {selectedAnggota.no_hp && (
                        <a 
                          href={`https://wa.me/${selectedAnggota.no_hp.startsWith('0') ? '62' + selectedAnggota.no_hp.slice(1) : selectedAnggota.no_hp}?text=Halo%20${encodeURIComponent(selectedAnggota.nama_lengkap)},%20Akun%20SIMKOP%20Anda%20telah%20disiapkan.%20Silakan%20buka%20tautan%20berikut%20untuk%20membuat%20password%20dan%20mengaktifkan%20akun%20Anda:%20${window.location.origin}/aktivasi/${aktivasiToken}`}
                          target="_blank" 
                          rel="noreferrer"
                          className="btn btn-primary"
                          style={{ background: '#25D366', borderColor: '#25D366', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
                        >
                          📲 Kirim Link via WhatsApp
                        </a>
                      )}
                      <button 
                        type="button" 
                        onClick={() => copyActivationLink(aktivasiToken)} 
                        className="btn btn-secondary"
                        style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
                      >
                        <HiOutlineClipboardCopy /> Salin Link Aktivasi
                      </button>
                      <button 
                        type="button" 
                        onClick={handleRegenerateToken} 
                        disabled={regenerating} 
                        className="btn btn-outline"
                        style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
                      >
                        <HiOutlineRefresh /> {regenerating ? 'Memproses...' : 'Buat Ulang Token'}
                      </button>
                    </div>
                  ) : (
                    <div>
                      <button 
                        type="button" 
                        onClick={handleRegenerateToken} 
                        disabled={regenerating} 
                        className="btn btn-primary"
                        style={{ fontSize: 13 }}
                      >
                        <HiOutlineRefresh /> {regenerating ? 'Membuat...' : 'Generate Token Aktivasi Baru'}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div style={{ padding: 16, background: '#dcfce7', borderRadius: 8, border: '1px solid #bbf7d0', marginBottom: 20 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#15803d', fontWeight: 600, fontSize: '0.95rem' }}>
                    <span>🟢</span> Akun Login SIMKOP Aktif
                  </div>
                  <p style={{ color: '#166534', fontSize: '0.85rem', margin: '4px 0 0' }}>
                    Anggota dapat login langsung ke sistem SIMKOP menggunakan <strong>NIP/NIK</strong> ({selectedAnggota.nip_nik}) dan password yang telah dibuat.
                  </p>
                </div>
              )}

              {/* GRID INFORMASI LENGKAP */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Nama Lengkap</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.nama_lengkap}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>NIP / NIK</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.nip_nik || '-'}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>No. HP / WhatsApp</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.no_hp || selectedAnggota.no_telepon || '-'}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Status Kepegawaian</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.status_kepegawaian?.toUpperCase() || 'PNS'}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Unit Kerja</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.unit_kerja || '-'}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Jabatan</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.jabatan || '-'}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Pangkat / Golongan</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.pangkat_golongan || '-'}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Keanggotaan Koperasi</p>
                  <div>
                    <span className={`badge ${selectedAnggota.status_keanggotaan === 'aktif' ? 'badge-success' : 'badge-danger'}`}>
                      {selectedAnggota.status_keanggotaan.toUpperCase()}
                    </span>
                  </div>
                </div>

                <div style={{ gridColumn: 'span 2', background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Alamat Lengkap</p>
                  <p style={{ fontWeight: 500, color: 'var(--text-primary)', margin: 0, fontSize: '0.9rem' }}>{selectedAnggota.alamat || '-'}</p>
                </div>
              </div>

              <div className="flex justify-between items-center" style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border-color)' }}>
                <div>
                  {selectedAnggota.status_keanggotaan === 'aktif' && (
                    <button 
                      type="button" 
                      className="btn btn-danger" 
                      style={{ padding: '6px 14px', fontSize: 13 }} 
                      onClick={() => handleNonaktifkan(selectedAnggota.id || selectedAnggota.anggota_id || '')}
                    >
                      Nonaktifkan Akun
                    </button>
                  )}
                </div>
                <button type="button" className="btn btn-secondary" onClick={() => setDetailModal(false)}>Tutup</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL IMPORT EXCEL */}
      {showImportModal && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card" style={{ width: '100%', maxWidth: 480 }}>
            <div className="flex justify-between items-center" style={{ marginBottom: 16, borderBottom: '1px solid var(--border-color)', paddingBottom: 12 }}>
              <h3 className="card-title" style={{ margin: 0 }}>Import Data Anggota (Excel)</h3>
              <button onClick={() => setShowImportModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>

            <div style={{ marginBottom: 16, padding: 12, background: 'var(--bg-secondary)', borderRadius: 8 }}>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-primary)', margin: '0 0 8px', fontWeight: 500 }}>
                💡 Petunjuk Format File:
              </p>
              <p style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', margin: '0 0 12px', lineHeight: 1.4 }}>
                Pastikan file Excel (.xlsx / .xls / .csv) memiliki kolom: <code>nip_nik</code>, <code>nama_lengkap</code>, <code>no_hp</code>, <code>status_kepegawaian</code>, <code>unit_kerja</code>, <code>jabatan</code>, <code>pangkat_golongan</code>, <code>alamat</code>.
              </p>
              <button 
                type="button" 
                onClick={handleDownloadTemplate} 
                className="btn btn-secondary"
                style={{ width: '100%', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              >
                <HiOutlineDownload /> Unduh Contoh Template Excel
              </button>
            </div>

            <form onSubmit={handleImportExcel}>
              <div className="form-group">
                <label className="form-label">Pilih File Excel</label>
                <input 
                  type="file" 
                  accept=".xlsx, .xls, .csv"
                  className="form-input" 
                  required 
                  onChange={(e) => setImportFile(e.target.files ? e.target.files[0] : null)} 
                  style={{ padding: '8px' }}
                />
              </div>
              <div className="flex justify-end gap-12" style={{ marginTop: 20, paddingTop: 12, borderTop: '1px solid var(--border-color)' }}>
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

