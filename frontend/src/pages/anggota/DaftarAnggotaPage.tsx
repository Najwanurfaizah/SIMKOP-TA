import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { anggotaService } from '../../services';
import toast from 'react-hot-toast';
import { 
  HiOutlineSearch, 
  HiOutlinePlus, 
  HiX, 
  HiOutlineDownload, 
  HiOutlineClipboardCopy, 
  HiOutlineRefresh,
  HiOutlineDocumentDownload,
  HiOutlineBookOpen,
  HiOutlineDocumentText,
  HiOutlinePrinter,
  HiOutlineUser
} from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport';
import FormulirPrintable from '../../components/FormulirPrintable';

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
  jenis_kelamin?: string | null;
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
  tanggal_daftar?: string | null;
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
  const [detailTab, setDetailTab] = useState<'profil' | 'formulir'>('profil');
  const [selectedAnggota, setSelectedAnggota] = useState<Anggota | null>(null);
  const [aktivasiToken, setAktivasiToken] = useState<string | null>(null);
  const [isActivated, setIsActivated] = useState<boolean>(false);
  const [regenerating, setRegenerating] = useState(false);

  useEffect(() => { 
    fetchData(); 
  }, [page]);

  const fetchData = async () => {
    try {
      const res = await anggotaService.getAll({ search, page, limit: 10 });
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
      const res = await anggotaService.createAnggotaLama(formData);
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


  const loadDetailAnggota = async (item: Anggota, initialTab: 'profil' | 'formulir' = 'profil') => {
    setSelectedAnggota(item);
    setDetailTab(initialTab);
    setDetailModal(true);
    setAktivasiToken(null);
    setIsActivated(!!item.user);
    try {
      const res = await anggotaService.getById(item.id || item.anggota_id || '');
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
      const res = await anggotaService.regenerateAktivasi(selectedAnggota.id || selectedAnggota.anggota_id || '');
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
      await anggotaService.nonaktifkan(id);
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
      <div className="screen-only">
      <div className="page-header flex justify-between items-center">
        <div>
          <h1 className="page-title">Daftar Anggota</h1>
          <p className="page-subtitle">Daftar data anggota aktif dan informasi kepegawaian koperasi</p>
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
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                        <button className="btn btn-secondary" style={{ padding: '4px 10px', fontSize: 12 }} onClick={(e) => { e.stopPropagation(); loadDetailAnggota(a); }}>
                          Detail
                        </button>
                        <button 
                          className="btn btn-outline" 
                          style={{ padding: '4px 10px', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }} 
                          onClick={(e) => { 
                            e.stopPropagation(); 
                            const targetId = a.anggota_id || a.id;
                            navigate(`/anggota/${targetId}/buku`); 
                          }}
                          title="Buka Buku Anggota Digital"
                        >
                          <HiOutlineBookOpen size={14} /> Buku
                        </button>
                      </div>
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
          <div className="card" style={{ width: '100%', maxWidth: detailTab === 'formulir' ? 780 : 650, padding: 0, overflow: 'hidden', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}>
            <div className="flex justify-between items-center" style={{ padding: '16px 24px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
              <div>
                <h3 className="card-title" style={{ margin: 0, fontSize: '1.125rem' }}>Detail Anggota</h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                  No. Anggota: <strong>{selectedAnggota.no_anggota || '-'}</strong>
                </span>
              </div>
              <button onClick={() => setDetailModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>

            <div className="flex gap-8" style={{ padding: '10px 24px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-primary)' }}>
              <button
                type="button"
                onClick={() => setDetailTab('profil')}
                className={`btn btn-sm ${detailTab === 'profil' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <HiOutlineUser size={15} /> Detail Profil
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('formulir')}
                className={`btn btn-sm ${detailTab === 'formulir' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <HiOutlineDocumentText size={15} /> Formulir Pendaftaran
              </button>
            </div>
            
            <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
              {detailTab === 'formulir' ? (
                <FormulirPrintable
                  form={selectedAnggota}
                  isApproved={true}
                  approvedAt={selectedAnggota.tanggal_daftar || selectedAnggota.tanggal_bergabung}
                  mode="screen-preview"
                />
              ) : (
              /* GRID INFORMASI LENGKAP */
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
              )}

              <div className="flex justify-between items-center flex-wrap gap-8" style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border-color)' }}>
                <div className="flex gap-8 flex-wrap">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => window.print()}
                    style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                  >
                    <HiOutlinePrinter size={16} /> Cetak Formulir
                  </button>
                  <button 
                    type="button" 
                    className="btn btn-primary"
                    onClick={() => {
                      const targetId = selectedAnggota.anggota_id || selectedAnggota.id;
                      navigate(`/anggota/${targetId}/buku`);
                    }}
                    style={{ display: 'flex', alignItems: 'center', gap: 6 }}
                  >
                    <HiOutlineBookOpen size={16} /> Buka Buku Anggota Digital
                  </button>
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

      {/* PRINTABLE FORMULIR PENDAFTARAN ANGGOTA */}
      {selectedAnggota && (
        <FormulirPrintable
          form={selectedAnggota}
          isApproved={true}
          approvedAt={selectedAnggota.tanggal_daftar || selectedAnggota.tanggal_bergabung}
          mode="print-only"
        />
      )}
    </div>
  );
};

export default DaftarAnggotaPage;

