import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlineCog, HiOutlineUserCircle, HiX, HiOutlineKey, HiOutlineEye, HiOutlineEyeOff } from 'react-icons/hi';

export interface SettingItem {
  kunci: string;
  nilai: string;
  deskripsi?: string;
}

export interface AkunKetua {
  id: number | string;
  user_id?: number | string;
  email: string;
  nama_lengkap?: string;
  no_hp?: string;
  is_active: boolean;
  created_at: string;
}

const PengaturanPage = () => {
  const [tab, setTab] = useState('parameter');
  const [pengaturan, setPengaturan] = useState<SettingItem[]>([]);
  const [ketua, setKetua] = useState<AkunKetua[]>([]);
  const [loading, setLoading] = useState(true);
  const [ketuaForm, setKetuaForm] = useState({ 
    nama_lengkap: '', email: '', password: '', no_telepon: '' 
  });
  const [detailModal, setDetailModal] = useState(false);
  const [selectedKetua, setSelectedKetua] = useState<AkunKetua | null>(null);

  // Reset password states
  const [resetModal, setResetModal] = useState(false);
  const [resetPassword, setResetPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showResetPassword, setShowResetPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);

  const formatRupiah = (n: string | number) => new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0 }).format(Number(n) || 0).replace(/,/g, '.');
  const parseRupiah = (str: string) => String(str).replace(/\./g, '');

  useEffect(() => { fetchData(); }, [tab]);

  const fetchData = async () => {
    setLoading(true);
    try {
      if (tab === 'parameter') {
        const res = await api.get('/pengaturan');
        setPengaturan(res.data.pengaturan || []);
      } else {
        const res = await api.get('/pengaturan/ketua');
        setKetua(res.data.ketua || []);
      }
    } catch (err) { 
      toast.error('Gagal memuat data'); 
    } finally { 
      setLoading(false); 
    }
  };

  const handleSettingChange = (kunci: string, value: string) => {
    let finalValue = value;
    if (kunci === 'simpanan_pokok' || kunci === 'simpanan_wajib') {
      finalValue = parseRupiah(value);
      if (isNaN(Number(finalValue))) finalValue = '';
    }
    setPengaturan(pengaturan.map(p => p.kunci === kunci ? { ...p, nilai: finalValue } : p));
  };

  const saveSettings = async () => {
    try {
      await api.put('/pengaturan', { settings: pengaturan.map(p => ({ kunci: p.kunci, nilai: p.nilai })) });
      toast.success('Pengaturan berhasil disimpan');
    } catch (err) { 
      toast.error('Gagal menyimpan'); 
    }
  };

  const createKetua = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!ketuaForm.password || ketuaForm.password.length < 6) {
      toast.error('Password minimal 6 karakter.');
      return;
    }
    try {
      await api.post('/pengaturan/ketua', ketuaForm);
      toast.success('Akun Ketua berhasil dibuat');
      setKetuaForm({ nama_lengkap: '', email: '', password: '', no_telepon: '' });
      fetchData();
    } catch (err: any) { 
      toast.error(err.response?.data?.message || 'Gagal membuat akun Ketua'); 
    }
  };

  const handleDeactivateKetua = async (id: number | string) => {
    if (!window.confirm('Yakin ingin menonaktifkan akun ketua ini?')) return;
    try {
      await api.put(`/pengaturan/ketua/${id}`, { is_active: false });
      toast.success('Akun Ketua dinonaktifkan');
      setDetailModal(false);
      fetchData();
    } catch (err) { 
      toast.error('Gagal menonaktifkan akun'); 
    }
  };

  const openResetModal = (k: AkunKetua) => {
    setSelectedKetua(k);
    setResetPassword('');
    setConfirmPassword('');
    setShowResetPassword(false);
    setShowConfirmPassword(false);
    setResetModal(true);
  };

  const handleResetPassword = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!selectedKetua) return;
    if (!resetPassword || resetPassword.length < 6) {
      toast.error('Password minimal 6 karakter.');
      return;
    }
    if (resetPassword !== confirmPassword) {
      toast.error('Konfirmasi password tidak cocok.');
      return;
    }

    setResetLoading(true);
    try {
      const ketuaId = selectedKetua.user_id || selectedKetua.id;
      await api.put(`/pengaturan/ketua/${ketuaId}`, { password: resetPassword });
      toast.success('Password akun Ketua berhasil direset.');
      setResetModal(false);
      setResetPassword('');
      setConfirmPassword('');
      fetchData();
    } catch (err: any) { 
      toast.error(err.response?.data?.message || 'Gagal mereset password Ketua'); 
    } finally { 
      setResetLoading(false); 
    }
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
      <div className="page-header"><h1 className="page-title"><HiOutlineCog style={{ marginRight: 8 }} /> Pengaturan</h1></div>

      <div className="flex gap-8" style={{ marginBottom: 24 }}>
        <button onClick={() => setTab('parameter')} className={`btn ${tab === 'parameter' ? 'btn-primary' : 'btn-secondary'}`}>
          <HiOutlineCog /> Parameter Sistem
        </button>
        <button onClick={() => setTab('ketua')} className={`btn ${tab === 'ketua' ? 'btn-primary' : 'btn-secondary'}`}>
          <HiOutlineUserCircle /> Kelola Akun Ketua
        </button>
      </div>

      {tab === 'parameter' && (
        <div className="card">
          <div className="card-header"><h3 className="card-title">Parameter Operasional</h3></div>
          <div style={{ display: 'grid', gap: 16 }}>
            {pengaturan.map((p) => {
              const isMoney = p.kunci === 'simpanan_pokok' || p.kunci === 'simpanan_wajib';
              const displayValue = isMoney ? formatRupiah(p.nilai) : p.nilai;
              return (
                <div key={p.kunci} className="flex items-center gap-16">
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{p.deskripsi || p.kunci}</div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.kunci}</div>
                  </div>
                  {isMoney && <span style={{fontWeight: 600}}>Rp</span>}
                  <input type="text" className="form-input" style={{ width: 300 }} value={displayValue} onChange={(e) => handleSettingChange(p.kunci, e.target.value)} />
                </div>
              );
            })}
          </div>
          <button onClick={saveSettings} className="btn btn-primary mt-24">Simpan Pengaturan</button>
        </div>
      )}

      {tab === 'ketua' && (
        <>
          <div className="card" style={{ marginBottom: 24 }}>
            <div className="card-header"><h3 className="card-title">Buat Akun Ketua Baru</h3></div>
            <form onSubmit={createKetua} style={{ padding: '0 16px' }}>
              <div className="grid grid-2" style={{ gap: 16 }}>
                <div className="form-group">
                  <label className="form-label">Nama Lengkap *</label>
                  <input type="text" className="form-input" required value={ketuaForm.nama_lengkap} onChange={e => setKetuaForm({...ketuaForm, nama_lengkap: e.target.value})} placeholder="Nama lengkap Ketua" />
                </div>
                <div className="form-group">
                  <label className="form-label">Email *</label>
                  <input type="email" className="form-input" required value={ketuaForm.email} onChange={e => setKetuaForm({...ketuaForm, email: e.target.value})} placeholder="email@contoh.com" />
                </div>
                <div className="form-group">
                  <label className="form-label">Password *</label>
                  <input 
                    type="password" 
                    className="form-input" 
                    required 
                    minLength={6}
                    value={ketuaForm.password} 
                    onChange={e => setKetuaForm({...ketuaForm, password: e.target.value})} 
                    placeholder="Minimal 6 karakter" 
                  />
                  {ketuaForm.password.length > 0 && ketuaForm.password.length < 6 ? (
                    <small style={{ color: 'var(--danger-color, #ef4444)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                      Password minimal 6 karakter.
                    </small>
                  ) : (
                    <small style={{ color: 'var(--text-muted)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                      Minimal 6 karakter
                    </small>
                  )}
                </div>
                <div className="form-group">
                  <label className="form-label">No Telepon / WhatsApp</label>
                  <input type="text" className="form-input" value={ketuaForm.no_telepon} onChange={e => setKetuaForm({...ketuaForm, no_telepon: e.target.value})} placeholder="08xxxxxxxxxx" />
                </div>
                <div className="form-group flex items-end" style={{ gridColumn: 'span 2' }}>
                  <button 
                    type="submit" 
                    className="btn btn-primary" 
                    disabled={!ketuaForm.nama_lengkap || !ketuaForm.email || ketuaForm.password.length < 6}
                    style={{ width: '100%', height: 42 }}
                  >
                    Buat Akun Ketua
                  </button>
                </div>
              </div>
            </form>
          </div>
          <div className="card">
            <div className="card-header"><h3 className="card-title">Daftar Akun Ketua</h3></div>
            <div className="table-container">
              <table>
                <thead>
                  <tr>
                    <th style={{width: 50, textAlign:'center'}}>No</th>
                    <th>Nama Lengkap</th>
                    <th>Email</th>
                    <th>No Telepon</th>
                    <th>Status</th>
                    <th>Dibuat</th>
                    <th style={{textAlign: 'center'}}>Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {ketua.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>Belum ada akun Ketua.</td>
                    </tr>
                  ) : (
                    ketua.map((k, idx) => (
                      <tr key={k.user_id || k.id} onClick={() => { setSelectedKetua(k); setDetailModal(true); }} style={{ cursor: 'pointer' }} className="hover-row">
                        <td style={{textAlign: 'center'}}>{idx + 1}</td>
                        <td style={{fontWeight: 600, color: 'var(--text-primary)'}}>{k.nama_lengkap || '-'}</td>
                        <td>{k.email}</td>
                        <td>{k.no_hp || '-'}</td>
                        <td><span className={`badge ${k.is_active ? 'badge-success' : 'badge-danger'}`}>{k.is_active ? 'Aktif' : 'Nonaktif'}</span></td>
                        <td>{new Date(k.created_at).toLocaleDateString('id-ID')}</td>
                        <td style={{textAlign: 'center'}}>
                          <button 
                            className="btn btn-sm btn-secondary" 
                            onClick={(e) => { 
                              e.stopPropagation(); 
                              setSelectedKetua(k); 
                              setDetailModal(true); 
                            }}
                          >
                            Detail
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* Detail Akun Ketua Modal */}
      {detailModal && selectedKetua && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: 480, padding: 0, overflow: 'hidden' }}>
            <div className="flex justify-between items-center" style={{ padding: '20px 24px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
              <h3 className="card-title" style={{ margin: 0, fontSize: '1.125rem' }}>Detail Akun Ketua</h3>
              <button onClick={() => setDetailModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>
            <div style={{ padding: '24px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div style={{ gridColumn: 'span 2', background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Nama Lengkap</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '1rem' }}>{selectedKetua.nama_lengkap || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Email</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedKetua.email}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>No Telepon / HP</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedKetua.no_hp || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Status Akun</p>
                  <div>
                    <span className={`badge ${selectedKetua.is_active ? 'badge-success' : 'badge-danger'}`}>{selectedKetua.is_active ? 'Aktif' : 'Nonaktif'}</span>
                  </div>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Tanggal Dibuat</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{new Date(selectedKetua.created_at).toLocaleDateString('id-ID')}</p>
                </div>
              </div>
              <div className="flex justify-between items-center" style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border-color)', gap: 8 }}>
                <div className="flex gap-8" style={{ flexWrap: 'wrap' }}>
                  <button 
                    type="button" 
                    className="btn btn-primary"
                    onClick={() => openResetModal(selectedKetua)}
                    style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                  >
                    <HiOutlineKey /> Reset Password
                  </button>
                  {selectedKetua.is_active && (
                    <button type="button" className="btn btn-danger" onClick={() => handleDeactivateKetua(selectedKetua.user_id || selectedKetua.id)}>
                      Nonaktifkan Akun
                    </button>
                  )}
                </div>
                <button type="button" className="btn btn-secondary" onClick={() => setDetailModal(false)}>
                  Tutup
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Reset Password Ketua */}
      {resetModal && selectedKetua && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 110, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div className="card" style={{ width: 480, maxWidth: '100%', padding: 0, overflow: 'hidden' }}>
            <div className="flex justify-between items-center" style={{ padding: '20px 24px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
              <h3 className="card-title" style={{ margin: 0, fontSize: '1.125rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <HiOutlineKey style={{ color: 'var(--accent-primary)' }} /> Reset Password Ketua
              </h3>
              <button 
                type="button" 
                onClick={() => { setResetModal(false); setResetPassword(''); setConfirmPassword(''); }} 
                style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <HiX />
              </button>
            </div>

            <form onSubmit={handleResetPassword} style={{ padding: '24px' }}>
              <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px', marginBottom: 20, border: '1px solid var(--border-color)' }}>
                <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>
                  Akun Ketua yang Direset
                </p>
                <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '1rem', margin: 0 }}>
                  {selectedKetua.nama_lengkap || 'Ketua Koperasi'}
                </p>
                <p style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', margin: '4px 0 0 0' }}>
                  {selectedKetua.email}
                </p>
              </div>

              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label" style={{ fontWeight: 600 }}>Password Baru *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showResetPassword ? 'text' : 'password'}
                    className="form-input"
                    style={{ paddingRight: '42px', width: '100%' }}
                    placeholder="Masukkan password baru (min. 6 karakter)"
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowResetPassword(!showResetPassword)}
                    style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px', display: 'flex', alignItems: 'center' }}
                    aria-label={showResetPassword ? "Sembunyikan password" : "Tampilkan password"}
                  >
                    {showResetPassword ? <HiOutlineEyeOff /> : <HiOutlineEye />}
                  </button>
                </div>
                {resetPassword.length > 0 && resetPassword.length < 6 ? (
                  <small style={{ color: 'var(--danger-color, #ef4444)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                    Password minimal 6 karakter.
                  </small>
                ) : (
                  <small style={{ color: 'var(--text-muted)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                    Minimal 6 karakter
                  </small>
                )}
              </div>

              <div className="form-group" style={{ marginBottom: 24 }}>
                <label className="form-label" style={{ fontWeight: 600 }}>Konfirmasi Password *</label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    className="form-input"
                    style={{ paddingRight: '42px', width: '100%' }}
                    placeholder="Ulangi password baru"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    minLength={6}
                    autoComplete="new-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px', display: 'flex', alignItems: 'center' }}
                    aria-label={showConfirmPassword ? "Sembunyikan konfirmasi password" : "Tampilkan konfirmasi password"}
                  >
                    {showConfirmPassword ? <HiOutlineEyeOff /> : <HiOutlineEye />}
                  </button>
                </div>
                {confirmPassword.length > 0 && confirmPassword !== resetPassword && (
                  <small style={{ color: 'var(--danger-color, #ef4444)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                    Konfirmasi password tidak sama dengan password baru.
                  </small>
                )}
                {confirmPassword.length >= 6 && confirmPassword === resetPassword && (
                  <small style={{ color: 'var(--success-color, #10b981)', fontSize: '12px', marginTop: '4px', display: 'block' }}>
                    Password cocok.
                  </small>
                )}
              </div>

              <div className="flex justify-between items-center" style={{ paddingTop: 16, borderTop: '1px solid var(--border-color)', gap: 12 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => { setResetModal(false); setResetPassword(''); setConfirmPassword(''); }}
                  disabled={resetLoading}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={resetLoading || resetPassword.length < 6 || resetPassword !== confirmPassword}
                  style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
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

export default PengaturanPage;

