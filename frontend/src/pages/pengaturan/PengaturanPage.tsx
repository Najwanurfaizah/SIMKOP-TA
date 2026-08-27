import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlineCog, HiOutlineUserCircle, HiX } from 'react-icons/hi';

export interface SettingItem {
  kunci: string;
  nilai: string;
  deskripsi?: string;
}

export interface KetuaAnggota {
  nama_lengkap?: string;
  nip_nik?: string;
  no_telepon?: string;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  pangkat_golongan?: string;
  unit_kerja?: string;
  alamat?: string;
}

export interface AkunKetua {
  id: number | string;
  email: string;
  is_active: boolean;
  created_at: string;
  anggota?: KetuaAnggota;
}

const PengaturanPage = () => {
  const [tab, setTab] = useState('parameter');
  const [pengaturan, setPengaturan] = useState<SettingItem[]>([]);
  const [ketua, setKetua] = useState<AkunKetua[]>([]);
  const [loading, setLoading] = useState(true);
  const [ketuaForm, setKetuaForm] = useState({ 
    email: '', password: '', nip_nik: '', nama_lengkap: '', tempat_lahir: '', tanggal_lahir: '', pangkat_golongan: '', unit_kerja: '', alamat: '', no_telepon: '' 
  });
  const [detailModal, setDetailModal] = useState(false);
  const [selectedKetua, setSelectedKetua] = useState<AkunKetua | null>(null);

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
    try {
      await api.post('/pengaturan/ketua', ketuaForm);
      toast.success('Akun Ketua berhasil dibuat');
      setKetuaForm({ email: '', password: '', nip_nik: '', nama_lengkap: '', tempat_lahir: '', tanggal_lahir: '', pangkat_golongan: '', unit_kerja: '', alamat: '', no_telepon: '' });
      fetchData();
    } catch (err: any) { 
      toast.error(err.response?.data?.message || 'Gagal'); 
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
                  <label className="form-label">Nama Lengkap</label>
                  <input type="text" className="form-input" required value={ketuaForm.nama_lengkap} onChange={e => setKetuaForm({...ketuaForm, nama_lengkap: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">NIP / NIK</label>
                  <input type="text" className="form-input" required value={ketuaForm.nip_nik} onChange={e => setKetuaForm({...ketuaForm, nip_nik: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">Email</label>
                  <input type="email" className="form-input" required value={ketuaForm.email} onChange={e => setKetuaForm({...ketuaForm, email: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">Password</label>
                  <input type="password" className="form-input" required value={ketuaForm.password} onChange={e => setKetuaForm({...ketuaForm, password: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">Tempat Lahir</label>
                  <input type="text" className="form-input" value={ketuaForm.tempat_lahir} onChange={e => setKetuaForm({...ketuaForm, tempat_lahir: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">Tanggal Lahir</label>
                  <input type="date" className="form-input" value={ketuaForm.tanggal_lahir} onChange={e => setKetuaForm({...ketuaForm, tanggal_lahir: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">Pangkat / Golongan</label>
                  <input type="text" className="form-input" value={ketuaForm.pangkat_golongan} onChange={e => setKetuaForm({...ketuaForm, pangkat_golongan: e.target.value})} />
                </div>
                <div className="form-group">
                  <label className="form-label">Unit Kerja</label>
                  <input type="text" className="form-input" value={ketuaForm.unit_kerja} onChange={e => setKetuaForm({...ketuaForm, unit_kerja: e.target.value})} />
                </div>
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Alamat Lengkap</label>
                  <textarea className="form-input" rows={2} value={ketuaForm.alamat} onChange={e => setKetuaForm({...ketuaForm, alamat: e.target.value})}></textarea>
                </div>
                <div className="form-group">
                  <label className="form-label">No Telepon</label>
                  <input type="text" className="form-input" value={ketuaForm.no_telepon} onChange={e => setKetuaForm({...ketuaForm, no_telepon: e.target.value})} />
                </div>
                <div className="form-group flex items-end">
                  <button type="submit" className="btn btn-primary" style={{ width: '100%', height: 42 }}>Buat Akun</button>
                </div>
              </div>
            </form>
          </div>
          <div className="card">
            <div className="card-header"><h3 className="card-title">Daftar Akun Ketua</h3></div>
            <div className="table-container">
              <table>
                <thead><tr><th style={{width: 50, textAlign:'center'}}>No</th><th>Email</th><th>Status</th><th>Dibuat</th><th>Aksi</th></tr></thead>
                <tbody>
                  {ketua.map((k, idx) => (
                    <tr key={k.id} onClick={() => { setSelectedKetua(k); setDetailModal(true); }} style={{ cursor: 'pointer' }} className="hover-row">
                      <td style={{textAlign: 'center'}}>{idx + 1}</td>
                      <td>{k.email}</td>
                      <td><span className={`badge ${k.is_active ? 'badge-success' : 'badge-danger'}`}>{k.is_active ? 'Aktif' : 'Nonaktif'}</span></td>
                      <td>{new Date(k.created_at).toLocaleDateString('id-ID')}</td>
                      <td><button className="btn btn-sm btn-secondary" onClick={(e) => { e.stopPropagation(); setSelectedKetua(k); setDetailModal(true); }}>Detail</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      {detailModal && selectedKetua && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: 500, padding: 0, overflow: 'hidden' }}>
            <div className="flex justify-between items-center" style={{ padding: '20px 24px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
              <h3 className="card-title" style={{ margin: 0, fontSize: '1.125rem' }}>Detail Akun Ketua</h3>
              <button onClick={() => setDetailModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}><HiX /></button>
            </div>
            <div style={{ padding: '24px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Nama Lengkap</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedKetua.anggota?.nama_lengkap || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>NIP/NIK</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedKetua.anggota?.nip_nik || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Email</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedKetua.email}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>No Telepon</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedKetua.anggota?.no_telepon || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Tempat, Tgl Lahir</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedKetua.anggota?.tempat_lahir || '-'}, {selectedKetua.anggota?.tanggal_lahir ? new Date(selectedKetua.anggota.tanggal_lahir).toLocaleDateString('id-ID') : '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Pangkat / Golongan</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedKetua.anggota?.pangkat_golongan || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Unit Kerja</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedKetua.anggota?.unit_kerja || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Status Akun</p>
                  <div>
                    <span className={`badge ${selectedKetua.is_active ? 'badge-success' : 'badge-danger'}`}>{selectedKetua.is_active ? 'Aktif' : 'Nonaktif'}</span>
                  </div>
                </div>
                <div style={{ gridColumn: 'span 2', background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Alamat Lengkap</p>
                  <p style={{ fontWeight: 500, color: 'var(--text-primary)', fontSize: '0.95rem', lineHeight: '1.5' }}>{selectedKetua.anggota?.alamat || '-'}</p>
                </div>
              </div>
              <div className="flex justify-between items-center" style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border-color)' }}>
                {selectedKetua.is_active ? (
                  <button type="button" className="btn btn-danger" onClick={() => handleDeactivateKetua(selectedKetua.id)}>Nonaktifkan</button>
                ) : <div />}
                <button type="button" className="btn btn-secondary" onClick={() => setDetailModal(false)}>Tutup</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PengaturanPage;
