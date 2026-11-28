import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { anggotaService, pendaftaranService, UPLOAD_BASE_URL } from '../../services';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import { 
  HiOutlineUser, HiOutlinePencil, HiOutlineLockClosed, 
  HiOutlineUpload, HiOutlineCash, HiOutlineDownload, 
  HiOutlineCheckCircle, HiOutlineExclamationCircle,
  HiOutlineBookOpen
} from 'react-icons/hi';
import FormulirPrintable from '../../components/FormulirPrintable';

export interface ProfilAnggota {
  id?: number | string;
  nama_lengkap?: string;
  jenis_kelamin?: 'L' | 'P';
  nip_nik?: string;
  no_anggota?: string | null;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  unit_kerja?: string;
  pangkat_golongan?: string;
  alamat?: string;
  no_telepon?: string;
  no_hp?: string;
  tanggal_bergabung?: string | Date | null;
  tanggal_daftar?: string | Date | null;
  status_keanggotaan?: string;
  foto?: string | null;
}

export interface PendaftaranStatus {
  id?: number | string;
  status?: string;
  catatan_perbaikan?: string;
}

const ProfilPage = () => {
  const navigate = useNavigate();
  const { user, refreshUser } = useAuth();
  const [anggota, setAnggota] = useState<ProfilAnggota | null>(null);
  const [pendaftaran, setPendaftaran] = useState<PendaftaranStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [nominalSimpananPokok, setNominalSimpananPokok] = useState(100000);

  // Profile fields state
  const [form, setForm] = useState({
    nama_lengkap: '',
    jenis_kelamin: '',
    tempat_lahir: '',
    tanggal_lahir: '',
    unit_kerja: '',
    pangkat_golongan: '',
    alamat: '',
    no_telepon: '',
    password: '',
    confirm_password: ''
  });

  // Photo state
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      // Fetch profile
      const resProfil = await anggotaService.getProfil();
      setAnggota(resProfil.data.anggota);
      setForm({
        nama_lengkap: resProfil.data.anggota.nama_lengkap || '',
        jenis_kelamin: resProfil.data.anggota.jenis_kelamin || '',
        tempat_lahir: resProfil.data.anggota.tempat_lahir || '',
        tanggal_lahir: resProfil.data.anggota.tanggal_lahir || '',
        unit_kerja: resProfil.data.anggota.unit_kerja || '',
        pangkat_golongan: resProfil.data.anggota.pangkat_golongan || '',
        alamat: resProfil.data.anggota.alamat || '',
        no_telepon: resProfil.data.anggota.no_hp || resProfil.data.anggota.no_telepon || '',
        password: '',
        confirm_password: ''
      });

      // Fetch pendaftaran status (especially for calon)
      if (user?.role === 'anggota' || user?.role === 'calon_anggota') {
        try {
          const resPend = await pendaftaranService.getStatus();
          setPendaftaran(resPend.data.pendaftaran);
          if (resPend.data.nominal_simpanan_pokok) {
            setNominalSimpananPokok(resPend.data.nominal_simpanan_pokok);
          }
        } catch (e) {
          console.error('Error fetching pendaftaran status', e);
        }
      }
    } catch (err) {
      toast.error('Gagal memuat profil');
    } finally {
      setLoading(false);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleFotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setFotoFile(file);
      setFotoPreview(URL.createObjectURL(file));
    }
  };

  const handleSaveProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (form.password) {
      if (form.password.length < 6) {
        toast.error('Password baru minimal 6 karakter');
        return;
      }
      if (form.password !== form.confirm_password) {
        toast.error('Password dan konfirmasi tidak cocok');
        return;
      }
    }

    setSubmitting(true);

    const formDataToSend = new FormData();
    Object.keys(form).forEach(key => {
      if (key !== 'confirm_password' && key !== 'password') {
        formDataToSend.append(key, form[key as keyof typeof form]);
      } else if (key === 'password' && form.password) {
        formDataToSend.append(key, form.password);
      }
    });
    
    if (fotoFile) {
      formDataToSend.append('foto', fotoFile);
    }

    try {
      await anggotaService.updateProfil(formDataToSend);
      toast.success('Profil berhasil diperbarui');
      setEditing(false);
      fetchData();
      refreshUser();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui profil');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  const isCalon = anggota?.status_keanggotaan === 'calon';
  const statusPend = pendaftaran?.status || 'draft';

  const hitungLamaKeanggotaan = (tanggal?: string | Date | null) => {
    if (!tanggal) return 'Baru bergabung';
    const tglBergabung = new Date(tanggal);
    const sekarang = new Date();
    let bulan = (sekarang.getFullYear() - tglBergabung.getFullYear()) * 12;
    bulan -= tglBergabung.getMonth();
    bulan += sekarang.getMonth();
    if (bulan <= 0) return 'Baru bergabung';
    if (bulan < 12) return `${bulan} Bulan`;
    const tahun = Math.floor(bulan / 12);
    const sisaBulan = bulan % 12;
    return sisaBulan > 0 ? `${tahun} Tahun ${sisaBulan} Bulan` : `${tahun} Tahun`;
  };

  const statusLabels: Record<string, { label: string, badge: string, desc: string }> = {
    draft: { label: 'Draft', badge: 'badge-secondary', desc: 'Silakan lengkapi profil Anda' },
    menunggu_pembayaran: { label: 'Menunggu Pembayaran', badge: 'badge-warning', desc: 'Silakan lakukan pembayaran Simpanan Pokok' },
    menunggu_verifikasi: { label: 'Menunggu Verifikasi', badge: 'badge-info', desc: 'Data Anda sedang diverifikasi oleh Bendahara' },
    perlu_perbaikan: { label: 'Perlu Perbaikan', badge: 'badge-danger', desc: 'Ada data yang perlu diperbaiki berdasarkan catatan Bendahara' },
    disetujui: { label: 'Disetujui', badge: 'badge-success', desc: 'Pendaftaran Anda telah disetujui!' },
  };

  const st = statusLabels[statusPend] || statusLabels.draft;

  return (
    <div>
      <div className="page-header flex justify-between items-center screen-only">
        <div>
          <h1 className="page-title">Profil Saya</h1>
          <p className="page-subtitle">Informasi akun, dokumen, dan perubahan password</p>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          {user?.role === 'anggota' && (
            <>
              <button 
                onClick={() => navigate('/buku-anggota')} 
                className="btn btn-primary" 
                style={{ display: 'flex', alignItems: 'center', gap: 8 }}
              >
                <HiOutlineBookOpen /> Buku Anggota
              </button>
              <button onClick={() => window.print()} className="btn btn-outline" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <HiOutlineDownload /> Cetak Formulir
              </button>
            </>
          )}
          <button onClick={() => setEditing(!editing)} className="btn btn-secondary">
            <HiOutlinePencil /> {editing ? 'Batal' : 'Edit Profil'}
          </button>
        </div>
      </div>

      {/* REGISTRATION STATUS ALERT FOR CALON */}
      {isCalon && statusPend !== 'draft' && statusPend !== 'menunggu_pembayaran' && (
        <div className="card screen-only" style={{ marginBottom: 24, borderColor: statusPend === 'perlu_perbaikan' ? 'var(--danger)' : 'var(--primary-600)' }}>
          <h3 style={{ color: 'var(--text-primary)', marginBottom: 12 }}>Status Pendaftaran Keanggotaan</h3>
          <div className="flex items-center gap-16">
            <span className={`badge ${st.badge}`} style={{ fontSize: 14, padding: '8px 16px' }}>{st.label}</span>
            <p style={{ color: 'var(--text-secondary)' }}>{st.desc}</p>
          </div>
          {pendaftaran?.catatan_perbaikan && statusPend === 'perlu_perbaikan' && (
            <div style={{ marginTop: 12, padding: 12, background: 'var(--danger-light)', borderRadius: 8, border: '1px solid var(--danger)' }}>
              <p style={{ color: 'var(--danger)', marginBottom: 0, fontSize: 13 }}>
                <strong>Catatan Bendahara:</strong> {pendaftaran.catatan_perbaikan}
              </p>
            </div>
          )}
        </div>
      )}

      {/* VIEW / EDIT PROFILE */}
      <form onSubmit={handleSaveProfile} className="screen-only">
          {/* PROFILE HEADER CARD - Avatar + Info inline */}
          <div className="card" style={{ marginBottom: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
              {/* Avatar */}
              <div style={{ position: 'relative', flexShrink: 0 }}>
                {fotoPreview ? (
                  <img 
                    src={fotoPreview} 
                    alt="Preview Foto" 
                    style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--primary-600)' }} 
                  />
                ) : anggota?.foto ? (
                  <img 
                    src={`${UPLOAD_BASE_URL}/${anggota.foto}`} 
                    alt="Foto Profil" 
                    style={{ width: 80, height: 80, borderRadius: '50%', objectFit: 'cover', border: '3px solid var(--primary-600)' }} 
                  />
                ) : (
                  <div style={{ width: 80, height: 80, borderRadius: '50%', background: 'var(--primary-600)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 'bold', fontSize: '28px' }}>
                    {anggota?.nama_lengkap ? anggota.nama_lengkap.charAt(0).toUpperCase() : 'U'}
                  </div>
                )}
                
                {editing && (
                  <button 
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    style={{ position: 'absolute', bottom: 0, right: 0, background: 'var(--primary-600)', border: 'none', width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', cursor: 'pointer', boxShadow: '0 2px 8px rgba(0,0,0,0.2)' }}
                  >
                    <HiOutlineUpload style={{ fontSize: 14 }} />
                  </button>
                )}
              </div>
              
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleFotoChange} 
                accept="image/*" 
                style={{ display: 'none' }} 
              />

              {/* Info */}
              <div style={{ flex: 1 }}>
                <h3 style={{ margin: 0, color: 'var(--text-primary)', fontSize: 18 }}>{anggota?.nama_lengkap || 'Belum diisi'}</h3>
                <p style={{ color: 'var(--text-secondary)', fontSize: 13, margin: '4px 0 8px' }}>
                  {anggota?.nip_nik} 
                  {user?.role === 'anggota' && ` · ${anggota?.no_anggota || 'Belum memiliki No. Anggota'}`}
                </p>
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
                  <span className={`badge ${user?.role === 'bendahara' || user?.role === 'ketua' || user?.role === 'admin' ? 'badge-primary' : anggota?.status_keanggotaan === 'aktif' ? 'badge-success' : 'badge-secondary'}`}>
                    {user?.role === 'admin' ? 'Administrator' : user?.role === 'bendahara' ? 'Bendahara' : user?.role === 'ketua' ? 'Ketua' : anggota?.status_keanggotaan === 'aktif' ? 'Anggota Aktif' : 'Calon Anggota'}
                  </span>
                  {user?.role === 'anggota' && anggota?.status_keanggotaan === 'aktif' && (
                    <span style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 500 }}>
                      Lama Keanggotaan: <strong style={{ color: 'var(--text-primary)' }}>{hitungLamaKeanggotaan(anggota?.tanggal_bergabung)}</strong>
                      {anggota?.tanggal_bergabung
                        ? ` (sejak ${new Date(anggota.tanggal_bergabung).toLocaleDateString('id-ID', { month: 'short', year: 'numeric' })})`
                        : ''}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* FORM FIELDS CARD */}
          <div className="card">
            <h3 className="card-title" style={{ marginBottom: 20 }}>
              <HiOutlineUser style={{ marginRight: 8 }} /> Detail Profil
            </h3>
            
            <div className="grid grid-2">
              <div className="form-group">
                <label className="form-label">Nama Lengkap</label>
                <input 
                  type="text" 
                  name="nama_lengkap" 
                  className="form-input" 
                  value={form.nama_lengkap} 
                  onChange={handleInputChange} 
                  disabled={!editing} 
                  required 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Jenis Kelamin</label>
                <select 
                  name="jenis_kelamin" 
                  className="form-input" 
                  value={form.jenis_kelamin} 
                  onChange={handleInputChange as any} 
                  disabled={!editing} 
                  required
                >
                  <option value="" disabled>Pilih jenis kelamin</option>
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">NIP / NIK</label>
                <input 
                  type="text" 
                  name="nip_nik" 
                  className="form-input" 
                  value={anggota?.nip_nik || ''} 
                  disabled 
                />
              </div>

              {/* Password Fields */}
              {!editing ? (
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Password</label>
                  <input 
                    type="password" 
                    className="form-input" 
                    value="********" 
                    disabled 
                  />
                </div>
              ) : (
                <>
                  <div className="form-group">
                    <label className="form-label">Password Baru (Opsional)</label>
                    <input 
                      type="password" 
                      name="password" 
                      className="form-input" 
                      value={form.password || ''} 
                      onChange={handleInputChange} 
                      placeholder="Kosongkan jika tidak diubah"
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Konfirmasi Password</label>
                    <input 
                      type="password" 
                      name="confirm_password" 
                      className="form-input" 
                      value={form.confirm_password || ''} 
                      onChange={handleInputChange} 
                      placeholder="Ulangi password baru"
                    />
                  </div>
                </>
              )}
              <div className="form-group">
                <label className="form-label">Tempat Lahir</label>
                <input 
                  type="text" 
                  name="tempat_lahir" 
                  className="form-input" 
                  value={form.tempat_lahir} 
                  onChange={handleInputChange} 
                  disabled={!editing} 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Tanggal Lahir</label>
                <input 
                  type="date" 
                  name="tanggal_lahir" 
                  className="form-input" 
                  value={form.tanggal_lahir} 
                  onChange={handleInputChange} 
                  disabled={!editing} 
                />
              </div>
              <div className="form-group">
                <label className="form-label">No. Telepon / HP</label>
                <input 
                  type="tel" 
                  name="no_telepon" 
                  className="form-input" 
                  value={form.no_telepon} 
                  onChange={handleInputChange} 
                  disabled={!editing} 
                  required 
                />
              </div>
              <div className="form-group">
                <label className="form-label">Pangkat / Golongan</label>
                <input 
                  type="text" 
                  name="pangkat_golongan" 
                  className="form-input" 
                  value={form.pangkat_golongan} 
                  onChange={handleInputChange} 
                  disabled={!editing} 
                />
              </div>
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Unit Kerja</label>
                <input 
                  type="text" 
                  name="unit_kerja" 
                  className="form-input" 
                  value={form.unit_kerja} 
                  onChange={handleInputChange} 
                  disabled={!editing} 
                />
              </div>
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Alamat Rumah</label>
                <textarea 
                  name="alamat" 
                  className="form-textarea" 
                  value={form.alamat} 
                  onChange={handleInputChange} 
                  disabled={!editing} 
                  required 
                />
              </div>
            </div>

            {editing && (
              <button type="submit" className="btn btn-primary mt-16" disabled={submitting}>
                {submitting ? <span className="spinner spinner-sm"></span> : 'Simpan Perubahan'}
              </button>
            )}
          </div>
        </form>

      {/* PRINTABLE MEMBER FORM BLOCK AT BOTTOM (HIDDEN IN UI, ONLY FOR PRINT) */}
      {user?.role === 'anggota' && anggota && (
        <div className="print-only">
          <FormulirPrintable
            form={anggota}
            isApproved={true}
            approvedAt={anggota?.tanggal_daftar || anggota?.tanggal_bergabung}
          />
        </div>
      )}
    </div>
  );
};

export default ProfilPage;
