import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { adminService } from '../../services';
import toast from 'react-hot-toast';
import { 
  HiOutlineUserGroup, HiOutlineShieldCheck, HiOutlineUserCircle,
  HiOutlineSearch, HiOutlineRefresh, HiOutlineClipboardCopy,
  HiOutlineKey, HiOutlineEye, HiOutlineEyeOff, HiX, HiOutlinePlus,
  HiOutlineCheckCircle, HiOutlineExclamationCircle, HiOutlinePhone
} from 'react-icons/hi';

interface AnggotaItem {
  anggota_id: number | string;
  id: number | string;
  user_id?: number | string | null;
  no_anggota?: string;
  nip_nik?: string;
  nama_lengkap: string;
  email?: string | null;
  no_hp?: string | null;
  unit_kerja?: string;
  jabatan?: string;
  pangkat_golongan?: string;
  status_keanggotaan: string;
  account_status: 'aktif' | 'belum_aktivasi' | 'nonaktif';
  aktivasi_token?: string | null;
  aktivasi_expires_at?: string | null;
  created_at: string;
}

interface UserOfficialItem {
  user_id: number | string;
  email: string;
  nama_lengkap: string;
  no_hp?: string | null;
  is_active: boolean;
  created_at: string;
  last_login?: string | null;
}

const KelolaAkunPage: React.FC = () => {
  const { tab = 'anggota' } = useParams<{ tab?: string }>();
  const navigate = useNavigate();

  const currentTab = ['anggota', 'bendahara', 'ketua'].includes(tab) ? tab : 'anggota';

  // State data
  const [loading, setLoading] = useState(true);
  const [anggotaList, setAnggotaList] = useState<AnggotaItem[]>([]);
  const [bendaharaList, setBendaharaList] = useState<UserOfficialItem[]>([]);
  const [ketuaList, setKetuaList] = useState<UserOfficialItem[]>([]);

  // Search & filter
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Selected item for detail / modal
  const [selectedAnggota, setSelectedAnggota] = useState<AnggotaItem | null>(null);
  const [detailAnggotaModal, setDetailAnggotaModal] = useState(false);

  const [selectedOfficial, setSelectedOfficial] = useState<UserOfficialItem | null>(null);
  const [detailOfficialModal, setDetailOfficialModal] = useState(false);

  // Create official account modal
  const [createModal, setCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState({
    nama_lengkap: '',
    email: '',
    password: '',
    no_telepon: ''
  });
  const [createLoading, setCreateLoading] = useState(false);

  // Reset password modal
  const [resetModal, setResetModal] = useState(false);
  const [resetTarget, setResetTarget] = useState<{
    id: number | string;
    nama: string;
    email: string;
    type: 'anggota' | 'bendahara' | 'ketua';
  } | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  // Regenerate token loading
  const [regeneratingToken, setRegeneratingToken] = useState(false);

  useEffect(() => {
    fetchData();
  }, [currentTab, statusFilter]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (currentTab === 'anggota') {
        const res = await adminService.getAnggota({
          search: search || undefined,
          status: statusFilter !== 'all' ? statusFilter : undefined
        });
        setAnggotaList(res.data.anggota || []);
      } else if (currentTab === 'bendahara') {
        const res = await adminService.getBendahara();
        setBendaharaList(res.data.bendahara || []);
      } else if (currentTab === 'ketua') {
        const res = await adminService.getKetua();
        setKetuaList(res.data.ketua || []);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memuat data akun');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    fetchData();
  };

  // Switch Tab
  const handleTabChange = (newTab: string) => {
    navigate(`/kelola-akun/${newTab}`);
    setSearch('');
    setStatusFilter('all');
  };

  // Copy activation link
  const copyActivationLink = (token: string) => {
    const link = `${window.location.origin}/aktivasi/${token}`;
    navigator.clipboard.writeText(link);
    toast.success('Tautan aktivasi berhasil disalin ke clipboard!');
  };

  // Regenerate activation token for Anggota
  const handleRegenerateToken = async (anggotaId: number | string) => {
    setRegeneratingToken(true);
    try {
      const res = await adminService.regenerateAktivasi(anggotaId);
      toast.success('Token aktivasi baru berhasil dibuat.');
      if (selectedAnggota) {
        setSelectedAnggota({
          ...selectedAnggota,
          aktivasi_token: res.data.token,
          aktivasi_expires_at: res.data.expires_at,
          account_status: 'belum_aktivasi'
        });
      }
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal membuat ulang token aktivasi');
    } finally {
      setRegeneratingToken(false);
    }
  };

  // Toggle status Anggota
  const handleToggleAnggotaStatus = async (item: AnggotaItem) => {
    const isCurrentlyActive = item.account_status === 'aktif';
    const actionText = isCurrentlyActive ? 'menonaktifkan' : 'mengaktifkan kembali';
    if (!window.confirm(`Yakin ingin ${actionText} akun anggota ${item.nama_lengkap}?`)) return;

    try {
      const res = await adminService.toggleAnggotaStatus(item.anggota_id, !isCurrentlyActive);
      toast.success(res.data.message || `Status akun berhasil diperbarui.`);
      if (detailAnggotaModal) setDetailAnggotaModal(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengubah status akun anggota');
    }
  };

  // Toggle status Official (Bendahara / Ketua)
  const handleToggleOfficialStatus = async (item: UserOfficialItem, roleType: 'bendahara' | 'ketua') => {
    const actionText = item.is_active ? 'menonaktifkan' : 'mengaktifkan kembali';
    if (!window.confirm(`Yakin ingin ${actionText} akun ${roleType} ${item.nama_lengkap}?`)) return;

    try {
      const res = await adminService.toggleOfficialStatus(roleType, item.user_id, !item.is_active);
      toast.success(res.data.message || `Status akun berhasil diubah.`);
      if (detailOfficialModal) setDetailOfficialModal(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengubah status akun');
    }
  };

  // Open reset password modal
  const openResetPasswordModal = (
    id: number | string,
    nama: string,
    email: string,
    type: 'anggota' | 'bendahara' | 'ketua'
  ) => {
    setResetTarget({ id, nama, email, type });
    setNewPassword('');
    setConfirmPassword('');
    setShowNewPassword(false);
    setShowConfirmPassword(false);
    setResetModal(true);
  };

  // Submit reset password
  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;

    if (newPassword.length < 6) {
      toast.error('Password minimal 6 karakter.');
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error('Konfirmasi password tidak cocok.');
      return;
    }

    setResetLoading(true);
    try {
      const res = await adminService.resetPassword(resetTarget.type, resetTarget.id, newPassword);
      toast.success(res.data.message || 'Password berhasil direset.');
      setResetModal(false);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mereset password.');
    } finally {
      setResetLoading(false);
    }
  };

  // Submit create official (Bendahara / Ketua)
  const handleCreateOfficialSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (createForm.password.length < 6) {
      toast.error('Password minimal 6 karakter.');
      return;
    }

    setCreateLoading(true);
    try {
      const roleType = currentTab === 'bendahara' ? 'bendahara' : 'ketua';
      const res = await adminService.createOfficial(roleType, createForm);
      toast.success(res.data.message || `Akun ${currentTab} berhasil dibuat.`);
      setCreateModal(false);
      setCreateForm({ nama_lengkap: '', email: '', password: '', no_telepon: '' });
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || `Gagal membuat akun ${currentTab}.`);
    } finally {
      setCreateLoading(false);
    }
  };

  return (
    <div>
      {/* PAGE HEADER */}
      <div className="page-header flex justify-between items-center" style={{ marginBottom: 24 }}>
        <div>
          <h1 className="page-title flex items-center gap-8">
            <HiOutlineShieldCheck style={{ color: 'var(--primary-600)' }} /> Kelola Akun Pengguna
          </h1>
          <p className="page-subtitle">
            Pusat administrasi akun untuk Anggota, Bendahara, dan Ketua Koperasi SIMKOP FT UNAND
          </p>
        </div>

        {(currentTab === 'bendahara' || currentTab === 'ketua') && (
          <button 
            onClick={() => setCreateModal(true)} 
            className="btn btn-primary flex items-center gap-6"
            style={{ padding: '9px 18px', fontWeight: 600 }}
          >
            <HiOutlinePlus /> Tambah Akun {currentTab === 'bendahara' ? 'Bendahara' : 'Ketua'} Baru
          </button>
        )}
      </div>

      {/* TABS HEADER */}
      <div 
        style={{ 
          display: 'flex', 
          gap: 12, 
          marginBottom: 24, 
          borderBottom: '1px solid var(--border-color)', 
          paddingBottom: 12 
        }}
      >
        <button
          onClick={() => handleTabChange('anggota')}
          className={`btn ${currentTab === 'anggota' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 20px', borderRadius: 8, fontWeight: 600 }}
        >
          <HiOutlineUserGroup style={{ fontSize: 18 }} />
          Akun Anggota
        </button>

        <button
          onClick={() => handleTabChange('bendahara')}
          className={`btn ${currentTab === 'bendahara' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 20px', borderRadius: 8, fontWeight: 600 }}
        >
          <HiOutlineShieldCheck style={{ fontSize: 18 }} />
          Akun Bendahara
        </button>

        <button
          onClick={() => handleTabChange('ketua')}
          className={`btn ${currentTab === 'ketua' ? 'btn-primary' : 'btn-secondary'}`}
          style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '10px 20px', borderRadius: 8, fontWeight: 600 }}
        >
          <HiOutlineUserCircle style={{ fontSize: 18 }} />
          Akun Ketua
        </button>
      </div>

      {/* ==================================================== */}
      {/* TAB 1: KELOLA AKUN ANGGOTA                          */}
      {/* ==================================================== */}
      {currentTab === 'anggota' && (
        <>
          {/* SEARCH & FILTER BAR */}
          <div className="card" style={{ marginBottom: 20, padding: 16 }}>
            <form onSubmit={handleSearchSubmit} style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
                <input
                  type="text"
                  className="form-input"
                  style={{ width: '100%', paddingLeft: 38 }}
                  placeholder="Cari berdasarkan nama lengkap, NIP/NIK, atau No. Anggota..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
                <HiOutlineSearch style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: 18 }} />
              </div>

              <select
                className="form-input"
                style={{ width: 180 }}
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
              >
                <option value="all">Semua Status Akun</option>
                <option value="aktif">🟢 Aktif</option>
                <option value="belum_aktivasi">🟡 Belum Diaktivasi</option>
                <option value="nonaktif">🔴 Nonaktif</option>
              </select>

              <button type="submit" className="btn btn-primary" style={{ padding: '9px 18px' }}>
                Cari
              </button>

              {(search || statusFilter !== 'all') && (
                <button 
                  type="button" 
                  onClick={() => { setSearch(''); setStatusFilter('all'); }} 
                  className="btn btn-secondary"
                  style={{ padding: '9px 14px' }}
                >
                  Reset
                </button>
              )}
            </form>
          </div>

          {/* TABEL AKUN ANGGOTA */}
          <div className="card">
            <div className="card-header flex justify-between items-center">
              <h3 className="card-title">Daftar Akun Anggota Koperasi</h3>
              <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                Total: <strong>{anggotaList.length}</strong> akun
              </span>
            </div>

            {loading ? (
              <div style={{ padding: 48, textAlign: 'center' }}>
                <span className="spinner"></span>
              </div>
            ) : (
              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th style={{ width: 50, textAlign: 'center' }}>No</th>
                      <th>No. Anggota</th>
                      <th>Nama Lengkap</th>
                      <th>NIP / NIK</th>
                      <th>Email</th>
                      <th>No. Telepon / WA</th>
                      <th style={{ textAlign: 'center' }}>Status Akun</th>
                      <th style={{ textAlign: 'center' }}>Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {anggotaList.length === 0 ? (
                      <tr>
                        <td colSpan={8} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                          Tidak ada data akun anggota yang sesuai kriteria pencarian.
                        </td>
                      </tr>
                    ) : (
                      anggotaList.map((a, idx) => (
                        <tr key={a.anggota_id} className="hover-row">
                          <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                          <td style={{ fontWeight: 600 }}>{a.no_anggota || '-'}</td>
                          <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{a.nama_lengkap}</td>
                          <td>{a.nip_nik || '-'}</td>
                          <td>{a.email || <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Belum terdaftar</span>}</td>
                          <td>{a.no_hp || '-'}</td>
                          <td style={{ textAlign: 'center' }}>
                            {a.account_status === 'aktif' && (
                              <span className="badge badge-success">Aktif</span>
                            )}
                            {a.account_status === 'belum_aktivasi' && (
                              <span className="badge badge-warning">Belum Aktivasi</span>
                            )}
                            {a.account_status === 'nonaktif' && (
                              <span className="badge badge-danger">Nonaktif</span>
                            )}
                          </td>
                          <td style={{ textAlign: 'center' }}>
                            <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                              <button
                                onClick={() => { setSelectedAnggota(a); setDetailAnggotaModal(true); }}
                                className="btn btn-sm btn-secondary"
                                style={{ fontSize: 12 }}
                              >
                                Detail
                              </button>
                              {a.account_status === 'aktif' && (
                                <button
                                  onClick={() => openResetPasswordModal(a.anggota_id, a.nama_lengkap, a.email || a.nip_nik || '', 'anggota')}
                                  className="btn btn-sm btn-outline"
                                  style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                                  title="Reset Password Anggota"
                                >
                                  <HiOutlineKey /> Reset
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      {/* ==================================================== */}
      {/* TAB 2 & 3: KELOLA AKUN BENDAHARA / KETUA            */}
      {/* ==================================================== */}
      {(currentTab === 'bendahara' || currentTab === 'ketua') && (
        <div className="card">
          <div className="card-header flex justify-between items-center">
            <h3 className="card-title">
              Daftar Akun {currentTab === 'bendahara' ? 'Bendahara' : 'Ketua'} Koperasi
            </h3>
            <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
              Total: <strong>{currentTab === 'bendahara' ? bendaharaList.length : ketuaList.length}</strong> akun
            </span>
          </div>

          {loading ? (
            <div style={{ padding: 48, textAlign: 'center' }}>
              <span className="spinner"></span>
            </div>
          ) : (
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 50, textAlign: 'center' }}>No</th>
                    <th>Nama Lengkap</th>
                    <th>Email</th>
                    <th>No. Telepon / WA</th>
                    <th style={{ textAlign: 'center' }}>Status</th>
                    <th>Terdaftar</th>
                    <th style={{ textAlign: 'center' }}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {(currentTab === 'bendahara' ? bendaharaList : ketuaList).length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: 32, color: 'var(--text-muted)' }}>
                        Belum ada akun {currentTab === 'bendahara' ? 'Bendahara' : 'Ketua'}. Silakan klik tombol di atas untuk membuat akun baru.
                      </td>
                    </tr>
                  ) : (
                    (currentTab === 'bendahara' ? bendaharaList : ketuaList).map((u, idx) => (
                      <tr key={u.user_id} className="hover-row">
                        <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600, color: 'var(--text-primary)' }}>{u.nama_lengkap}</td>
                        <td>{u.email}</td>
                        <td>{u.no_hp || '-'}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span className={`badge ${u.is_active ? 'badge-success' : 'badge-danger'}`}>
                            {u.is_active ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td>{new Date(u.created_at).toLocaleDateString('id-ID')}</td>
                        <td style={{ textAlign: 'center' }}>
                          <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                            <button
                              onClick={() => { setSelectedOfficial(u); setDetailOfficialModal(true); }}
                              className="btn btn-sm btn-secondary"
                              style={{ fontSize: 12 }}
                            >
                              Detail
                            </button>
                            <button
                              onClick={() => openResetPasswordModal(u.user_id, u.nama_lengkap, u.email, currentTab as any)}
                              className="btn btn-sm btn-outline"
                              style={{ fontSize: 12, display: 'inline-flex', alignItems: 'center', gap: 4 }}
                            >
                              <HiOutlineKey /> Reset
                            </button>
                            <button
                              onClick={() => handleToggleOfficialStatus(u, currentTab as any)}
                              className={`btn btn-sm ${u.is_active ? 'btn-danger' : 'btn-primary'}`}
                              style={{ fontSize: 12 }}
                            >
                              {u.is_active ? 'Nonaktifkan' : 'Aktifkan'}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: DETAIL AKUN ANGGOTA                          */}
      {/* ==================================================== */}
      {detailAnggotaModal && selectedAnggota && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card" style={{ width: 560, maxWidth: '100%', padding: 0, overflow: 'hidden' }}>
            <div className="flex justify-between items-center" style={{ padding: '20px 24px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
              <div>
                <h3 className="card-title" style={{ margin: 0, fontSize: '1.125rem' }}>Detail Akun Anggota</h3>
                <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>No. Anggota: <strong>{selectedAnggota.no_anggota || '-'}</strong></span>
              </div>
              <button onClick={() => setDetailAnggotaModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>

            <div style={{ padding: 24, maxHeight: '80vh', overflowY: 'auto' }}>
              {/* STATUS AKUN BANNER */}
              {selectedAnggota.account_status === 'belum_aktivasi' && (
                <div style={{ padding: 16, background: '#fef3c7', borderRadius: 10, border: '1px solid #fde68a', marginBottom: 20 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#92400e', fontWeight: 600, fontSize: '0.95rem' }}>
                    <span>🟡</span> Akun Belum Diaktivasi oleh Anggota
                  </div>
                  <p style={{ color: '#78350f', fontSize: '0.85rem', margin: '6px 0 14px', lineHeight: 1.5 }}>
                    Anggota belum memiliki password login. Bagikan tautan aktivasi berikut agar anggota dapat membuat password dan mengaktifkan akunnya.
                  </p>

                  {selectedAnggota.aktivasi_token ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {selectedAnggota.no_hp && (
                        <a
                          href={`https://wa.me/${selectedAnggota.no_hp.startsWith('0') ? '62' + selectedAnggota.no_hp.slice(1) : selectedAnggota.no_hp}?text=Halo%20${encodeURIComponent(selectedAnggota.nama_lengkap)},%20Akun%20SIMKOP%20Anda%20telah%20disiapkan%20oleh%20Administrator.%20Silakan%20buka%20tautan%20berikut%20untuk%20membuat%20password%20dan%20mengaktifkan%20akun%20Anda:%20${window.location.origin}/aktivasi/${selectedAnggota.aktivasi_token}`}
                          target="_blank"
                          rel="noreferrer"
                          className="btn btn-primary"
                          style={{ background: '#25D366', borderColor: '#25D366', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
                        >
                          📲 Kirim via WhatsApp
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => copyActivationLink(selectedAnggota.aktivasi_token!)}
                        className="btn btn-secondary"
                        style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
                      >
                        <HiOutlineClipboardCopy /> Salin Link Aktivasi
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRegenerateToken(selectedAnggota.anggota_id)}
                        disabled={regeneratingToken}
                        className="btn btn-outline"
                        style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}
                      >
                        <HiOutlineRefresh /> {regeneratingToken ? 'Memproses...' : 'Buat Ulang Token'}
                      </button>
                    </div>
                  ) : (
                    <div>
                      <button
                        type="button"
                        onClick={() => handleRegenerateToken(selectedAnggota.anggota_id)}
                        disabled={regeneratingToken}
                        className="btn btn-primary"
                        style={{ fontSize: 13 }}
                      >
                        <HiOutlineRefresh /> {regeneratingToken ? 'Membuat...' : 'Generate Token Aktivasi Baru'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {selectedAnggota.account_status === 'aktif' && (
                <div style={{ padding: 16, background: '#dcfce7', borderRadius: 10, border: '1px solid #bbf7d0', marginBottom: 20 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#15803d', fontWeight: 600, fontSize: '0.95rem' }}>
                    <span>🟢</span> Akun Login SIMKOP Aktif
                  </div>
                  <p style={{ color: '#166534', fontSize: '0.85rem', margin: '4px 0 0' }}>
                    Anggota dapat login ke sistem SIMKOP menggunakan <strong>NIP/NIK</strong> ({selectedAnggota.nip_nik}) atau email terdaftar.
                  </p>
                </div>
              )}

              {selectedAnggota.account_status === 'nonaktif' && (
                <div style={{ padding: 16, background: '#fee2e2', borderRadius: 10, border: '1px solid #fca5a5', marginBottom: 20 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: '#991b1b', fontWeight: 600, fontSize: '0.95rem' }}>
                    <span>🔴</span> Akun Login SIMKOP Nonaktif
                  </div>
                  <p style={{ color: '#b91c1c', fontSize: '0.85rem', margin: '4px 0 0' }}>
                    Akun ini telah dinonaktifkan sehingga anggota tidak dapat login ke aplikasi.
                  </p>
                </div>
              )}

              {/* GRID DATA INFORMASI ANGGOTA */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: 8 }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Nama Lengkap</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.nama_lengkap}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: 8 }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>NIP / NIK</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.nip_nik || '-'}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: 8 }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Email</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.email || '-'}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: 8 }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>No. HP / WhatsApp</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.no_hp || '-'}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: 8 }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Unit Kerja</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.unit_kerja || '-'}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: 8 }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Jabatan / Golongan</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>{selectedAnggota.jabatan || selectedAnggota.pangkat_golongan || '-'}</p>
                </div>
              </div>

              {/* ACTION BUTTONS IN MODAL FOOTER */}
              <div className="flex justify-between items-center" style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border-color)', gap: 8, flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  {selectedAnggota.account_status === 'aktif' && (
                    <button
                      type="button"
                      className="btn btn-primary"
                      style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      onClick={() => {
                        setDetailAnggotaModal(false);
                        openResetPasswordModal(selectedAnggota.anggota_id, selectedAnggota.nama_lengkap, selectedAnggota.email || selectedAnggota.nip_nik || '', 'anggota');
                      }}
                    >
                      <HiOutlineKey /> Reset Password
                    </button>
                  )}

                  <button
                    type="button"
                    className={`btn ${selectedAnggota.account_status === 'aktif' ? 'btn-danger' : 'btn-success'}`}
                    style={{ fontSize: 13 }}
                    onClick={() => handleToggleAnggotaStatus(selectedAnggota)}
                  >
                    {selectedAnggota.account_status === 'aktif' ? 'Nonaktifkan Akun' : 'Aktifkan Kembali Akun'}
                  </button>
                </div>

                <button type="button" className="btn btn-secondary" onClick={() => setDetailAnggotaModal(false)}>
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: DETAIL AKUN BENDAHARA / KETUA                */}
      {/* ==================================================== */}
      {detailOfficialModal && selectedOfficial && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card" style={{ width: 480, maxWidth: '100%', padding: 0, overflow: 'hidden' }}>
            <div className="flex justify-between items-center" style={{ padding: '20px 24px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
              <h3 className="card-title" style={{ margin: 0, fontSize: '1.125rem' }}>
                Detail Akun {currentTab === 'bendahara' ? 'Bendahara' : 'Ketua'}
              </h3>
              <button onClick={() => setDetailOfficialModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>

            <div style={{ padding: 24 }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                <div style={{ gridColumn: 'span 2', background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: 8 }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Nama Lengkap</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0, fontSize: '1rem' }}>{selectedOfficial.nama_lengkap}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: 8 }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Email</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0, fontSize: '0.9rem' }}>{selectedOfficial.email}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: 8 }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>No. Telepon / WA</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0, fontSize: '0.9rem' }}>{selectedOfficial.no_hp || '-'}</p>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: 8 }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Status Akun</p>
                  <div>
                    <span className={`badge ${selectedOfficial.is_active ? 'badge-success' : 'badge-danger'}`}>
                      {selectedOfficial.is_active ? 'Aktif' : 'Nonaktif'}
                    </span>
                  </div>
                </div>

                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: 8 }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Terdaftar Sejak</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0, fontSize: '0.9rem' }}>
                    {new Date(selectedOfficial.created_at).toLocaleDateString('id-ID')}
                  </p>
                </div>
              </div>

              <div className="flex justify-between items-center" style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border-color)', gap: 8 }}>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{ fontSize: 13, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                    onClick={() => {
                      setDetailOfficialModal(false);
                      openResetPasswordModal(selectedOfficial.user_id, selectedOfficial.nama_lengkap, selectedOfficial.email, currentTab as any);
                    }}
                  >
                    <HiOutlineKey /> Reset Password
                  </button>

                  <button
                    type="button"
                    className={`btn ${selectedOfficial.is_active ? 'btn-danger' : 'btn-success'}`}
                    style={{ fontSize: 13 }}
                    onClick={() => handleToggleOfficialStatus(selectedOfficial, currentTab as any)}
                  >
                    {selectedOfficial.is_active ? 'Nonaktifkan Akun' : 'Aktifkan Akun'}
                  </button>
                </div>

                <button type="button" className="btn btn-secondary" onClick={() => setDetailOfficialModal(false)}>
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: BUAT AKUN BENDAHARA / KETUA BARU             */}
      {/* ==================================================== */}
      {createModal && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card" style={{ width: 480, maxWidth: '100%', padding: 0, overflow: 'hidden' }}>
            <div className="flex justify-between items-center" style={{ padding: '20px 24px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
              <h3 className="card-title" style={{ margin: 0, fontSize: '1.125rem' }}>
                Buat Akun {currentTab === 'bendahara' ? 'Bendahara' : 'Ketua'} Baru
              </h3>
              <button onClick={() => setCreateModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>

            <form onSubmit={handleCreateOfficialSubmit} style={{ padding: 24 }}>
              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">Nama Lengkap *</label>
                <input
                  type="text"
                  className="form-input"
                  required
                  placeholder={`Contoh: Budi Santoso, M.Kom`}
                  value={createForm.nama_lengkap}
                  onChange={(e) => setCreateForm({ ...createForm, nama_lengkap: e.target.value })}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">Email *</label>
                <input
                  type="email"
                  className="form-input"
                  required
                  placeholder={`email@simkop.com`}
                  value={createForm.email}
                  onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label">Password * (Minimal 6 Karakter)</label>
                <input
                  type="password"
                  className="form-input"
                  required
                  minLength={6}
                  placeholder="Masukkan password awal"
                  value={createForm.password}
                  onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 24 }}>
                <label className="form-label">No. Telepon / WhatsApp</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="08xxxxxxxxxx"
                  value={createForm.no_telepon}
                  onChange={(e) => setCreateForm({ ...createForm, no_telepon: e.target.value })}
                />
              </div>

              <div className="flex justify-between items-center" style={{ paddingTop: 16, borderTop: '1px solid var(--border-color)', gap: 12 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setCreateModal(false)}>
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={createLoading || !createForm.nama_lengkap || !createForm.email || createForm.password.length < 6}
                  className="btn btn-primary"
                >
                  {createLoading ? <span className="spinner spinner-sm"></span> : `Buat Akun ${currentTab === 'bendahara' ? 'Bendahara' : 'Ketua'}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: RESET PASSWORD                              */}
      {/* ==================================================== */}
      {resetModal && resetTarget && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 110, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div className="card" style={{ width: 480, maxWidth: '100%', padding: 0, overflow: 'hidden' }}>
            <div className="flex justify-between items-center" style={{ padding: '20px 24px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
              <h3 className="card-title" style={{ margin: 0, fontSize: '1.125rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <HiOutlineKey style={{ color: 'var(--primary-600)' }} /> Reset Password Akun
              </h3>
              <button 
                type="button" 
                onClick={() => setResetModal(false)} 
                style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}
              >
                <HiX />
              </button>
            </div>

            <form onSubmit={handleResetPasswordSubmit} style={{ padding: 24 }}>
              <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: 8, marginBottom: 20, border: '1px solid var(--border-color)' }}>
                <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', marginBottom: 2 }}>Akun yang Direset</p>
                <p style={{ fontWeight: 600, color: 'var(--text-primary)', margin: 0, fontSize: '1rem' }}>{resetTarget.nama}</p>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', margin: '2px 0 0' }}>{resetTarget.email} · Role: <strong>{resetTarget.type.toUpperCase()}</strong></p>
              </div>

              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label" style={{ fontWeight: 600 }}>Password Baru *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    className="form-input"
                    style={{ paddingRight: 42, width: '100%' }}
                    placeholder="Masukkan password baru (min. 6 karakter)"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword(!showNewPassword)}
                    style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 18 }}
                  >
                    {showNewPassword ? <HiOutlineEyeOff /> : <HiOutlineEye />}
                  </button>
                </div>
                {newPassword.length > 0 && newPassword.length < 6 && (
                  <small style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4, display: 'block' }}>Password minimal 6 karakter.</small>
                )}
              </div>

              <div className="form-group" style={{ marginBottom: 24 }}>
                <label className="form-label" style={{ fontWeight: 600 }}>Konfirmasi Password Baru *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    className="form-input"
                    style={{ paddingRight: 42, width: '100%' }}
                    placeholder="Ketik ulang password baru"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: 18 }}
                  >
                    {showConfirmPassword ? <HiOutlineEyeOff /> : <HiOutlineEye />}
                  </button>
                </div>
                {confirmPassword.length > 0 && confirmPassword !== newPassword && (
                  <small style={{ color: 'var(--danger)', fontSize: 12, marginTop: 4, display: 'block' }}>Konfirmasi password tidak cocok.</small>
                )}
                {confirmPassword.length >= 6 && confirmPassword === newPassword && (
                  <small style={{ color: 'var(--success)', fontSize: 12, marginTop: 4, display: 'block' }}>Password cocok.</small>
                )}
              </div>

              <div className="flex justify-between items-center" style={{ paddingTop: 16, borderTop: '1px solid var(--border-color)', gap: 12 }}>
                <button type="button" className="btn btn-secondary" onClick={() => setResetModal(false)} disabled={resetLoading}>
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={resetLoading || newPassword.length < 6 || newPassword !== confirmPassword}
                >
                  {resetLoading ? <span className="spinner spinner-sm"></span> : 'Simpan Password Baru'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default KelolaAkunPage;
