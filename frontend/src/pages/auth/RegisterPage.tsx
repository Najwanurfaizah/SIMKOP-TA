import React, { useState, useRef } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { HiOutlineMail, HiOutlineLockClosed, HiOutlineIdentification, HiOutlineEye, HiOutlineEyeOff, HiOutlineDownload, HiOutlineUser } from 'react-icons/hi';
import FormulirPrintable from '../../components/FormulirPrintable';

const RegisterPage = () => {
  const [form, setForm] = useState({ 
    email: '', password: '', confirmPassword: '',
    nama_lengkap: '', nip_nik: '', tempat_lahir: '', tanggal_lahir: '', 
    pangkat_golongan: '', alamat: '', no_telepon: '', unit_kerja: ''
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [signatureMode, setSignatureMode] = useState<'draw' | 'upload'>('draw'); // 'draw' or 'upload'
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const sigCanvas = useRef<SignatureCanvas>(null);
  const { register } = useAuth();
  const navigate = useNavigate();

  const isFormValid = () => {
    return form.nama_lengkap && form.nip_nik && form.tempat_lahir && form.tanggal_lahir && form.pangkat_golongan && form.alamat && form.no_telepon && form.unit_kerja && signatureData;
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    if (form.password !== form.confirmPassword) {
      toast.error('Password tidak cocok');
      return;
    }
    if (form.password.length < 6) {
      toast.error('Password minimal 6 karakter');
      return;
    }

    let finalSignatureData = signatureData;
    if (signatureMode === 'draw' && sigCanvas.current) {
      if (sigCanvas.current.isEmpty()) {
        toast.error('Mohon isi tanda tangan Anda terlebih dahulu');
        return;
      }
      finalSignatureData = sigCanvas.current.getTrimmedCanvas().toDataURL('image/png');
    } else if (signatureMode === 'upload' && !signatureData) {
      toast.error('Mohon unggah gambar tanda tangan Anda');
      return;
    }

    setLoading(true);
    try {
      await register(form.email, form.password, {
        nama_lengkap: form.nama_lengkap,
        nip_nik: form.nip_nik,
        tempat_lahir: form.tempat_lahir,
        tanggal_lahir: form.tanggal_lahir,
        pangkat_golongan: form.pangkat_golongan,
        alamat: form.alamat,
        no_telepon: form.no_telepon,
        unit_kerja: form.unit_kerja,
        tanda_tangan: finalSignatureData
      });
      setSignatureData(finalSignatureData); // Update state so modal can print it
      setShowSuccessModal(true);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Registrasi gagal');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  };

  const today = new Date();
  const todayFormatted = `${today.getDate()} ${['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][today.getMonth()]} ${today.getFullYear()}`;

  return (
    <div className="auth-layout" style={{ minHeight: '100vh', padding: '40px 20px', alignItems: 'flex-start' }}>
      
      {/* ON-SCREEN FORM */}
      <div className="auth-card screen-only" style={{ maxWidth: 800, width: '100%' }}>
        <div className="flex justify-between items-center mb-24">
          <div className="auth-logo" style={{ marginBottom: 0 }}>
            <h1>SIMKOP FT UNAND</h1>
            <p>Formulir Pendaftaran Anggota Baru</p>
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="grid grid-2">
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <h4 style={{ margin: '0 0 8px', fontSize: 16 }}>A. Data Akun Login</h4>
              <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />
            </div>

            <div className="form-group">
              <label className="form-label">Email Aktif *</label>
              <div style={{ position: 'relative' }}>
                <HiOutlineMail style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '18px' }} />
                <input type="email" name="email" className="form-input" style={{ paddingLeft: '42px' }} placeholder="Masukkan email" value={form.email} onChange={handleChange} required />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Password *</label>
              <div style={{ position: 'relative' }}>
                <HiOutlineLockClosed style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '18px' }} />
                <input type={showPassword ? 'text' : 'password'} name="password" className="form-input" style={{ paddingLeft: '42px', paddingRight: '42px' }} placeholder="Minimal 6 karakter" value={form.password} onChange={handleChange} required />
                <button type="button" onClick={() => setShowPassword(!showPassword)} style={{ position: 'absolute', right: '14px', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', fontSize: '18px' }}>
                  {showPassword ? <HiOutlineEyeOff /> : <HiOutlineEye />}
                </button>
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Konfirmasi Password *</label>
              <div style={{ position: 'relative' }}>
                <HiOutlineLockClosed style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '18px' }} />
                <input type="password" name="confirmPassword" className="form-input" style={{ paddingLeft: '42px' }} placeholder="Ulangi password" value={form.confirmPassword} onChange={handleChange} required />
              </div>
            </div>


            <div className="form-group" style={{ gridColumn: 'span 2', marginTop: 16 }}>
              <h4 style={{ margin: '0 0 8px', fontSize: 16 }}>B. Data Pribadi (Sesuai KTP)</h4>
              <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />
            </div>

            <div className="form-group">
              <label className="form-label">Nama Lengkap *</label>
              <div style={{ position: 'relative' }}>
                <HiOutlineUser style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '18px' }} />
                <input type="text" name="nama_lengkap" className="form-input" style={{ paddingLeft: '42px' }} placeholder="Nama Lengkap dengan Gelar" value={form.nama_lengkap} onChange={handleChange} required />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">NIP / NIK *</label>
              <div style={{ position: 'relative' }}>
                <HiOutlineIdentification style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '18px' }} />
                <input type="text" name="nip_nik" className="form-input" style={{ paddingLeft: '42px' }} placeholder="Masukkan NIP / NIK" value={form.nip_nik} onChange={handleChange} required />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Tempat Lahir *</label>
              <input type="text" name="tempat_lahir" className="form-input" placeholder="Kota Kelahiran" value={form.tempat_lahir} onChange={handleChange} required />
            </div>

            <div className="form-group">
              <label className="form-label">Tanggal Lahir *</label>
              <input type="date" name="tanggal_lahir" className="form-input" value={form.tanggal_lahir} onChange={handleChange} required />
            </div>

            <div className="form-group">
              <label className="form-label">Pangkat / Golongan *</label>
              <input type="text" name="pangkat_golongan" className="form-input" placeholder="Contoh: Penata / IIIc" value={form.pangkat_golongan} onChange={handleChange} required />
            </div>

            <div className="form-group">
              <label className="form-label">Nomor Telepon / HP *</label>
              <input type="tel" name="no_telepon" className="form-input" placeholder="08..." value={form.no_telepon} onChange={handleChange} required />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Alamat Rumah *</label>
              <textarea name="alamat" className="form-textarea" placeholder="Alamat lengkap domisili saat ini" value={form.alamat} onChange={handleChange} required></textarea>
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2', marginTop: 16 }}>
              <h4 style={{ margin: '0 0 8px', fontSize: 16 }}>C. Data Kepegawaian</h4>
              <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Unit Kerja *</label>
              <input type="text" name="unit_kerja" className="form-input" placeholder="Fakultas / Departemen" value={form.unit_kerja} onChange={handleChange} required />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2', marginTop: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <h4 style={{ margin: 0, fontSize: 16 }}>D. Tanda Tangan Pemohon *</h4>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button type="button" onClick={() => { setSignatureMode('draw'); setSignatureData(null); }} className={`btn ${signatureMode === 'draw' ? 'btn-primary' : 'btn-outline'}`} style={{ padding: '4px 12px', fontSize: 12 }}>Gambar Tanda Tangan</button>
                  <button type="button" onClick={() => { setSignatureMode('upload'); setSignatureData(null); }} className={`btn ${signatureMode === 'upload' ? 'btn-primary' : 'btn-outline'}`} style={{ padding: '4px 12px', fontSize: 12 }}>Unggah Gambar</button>
                </div>
              </div>
              <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />
              
              {signatureMode === 'draw' ? (
                <>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 8 }}>Silakan tanda tangan di dalam kotak berikut menggunakan kursor atau jari Anda.</p>
                  <div style={{ border: '2px dashed var(--border-color)', background: 'white', borderRadius: 8, overflow: 'hidden', display: 'flex', justifyContent: 'center' }}>
                    <SignatureCanvas 
                      ref={sigCanvas} 
                      penColor="black" 
                      canvasProps={{ width: 600, height: 200, className: 'sigCanvas', style: { width: '100%', maxWidth: '600px', cursor: 'crosshair' } }} 
                      onEnd={() => setSignatureData(sigCanvas.current?.getTrimmedCanvas().toDataURL('image/png') || null)}
                    />
                  </div>
                  <button type="button" onClick={() => { sigCanvas.current?.clear(); setSignatureData(null); }} className="btn btn-outline" style={{ marginTop: 8, padding: '6px 16px', fontSize: 13 }}>
                    Bersihkan Kanvas
                  </button>
                </>
              ) : (
                <>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 8 }}>Pilih file gambar tanda tangan (Disarankan PNG dengan latar putih/transparan).</p>
                  <input type="file" accept="image/png, image/jpeg, image/jpg" onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      const reader = new FileReader();
                      reader.onload = (event) => setSignatureData(event.target?.result as string);
                      reader.readAsDataURL(file);
                    }
                  }} className="form-input" style={{ padding: '10px' }} />
                  {signatureData && (
                    <div style={{ marginTop: 16, border: '1px solid var(--border-color)', padding: 16, borderRadius: 8, background: 'white', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                      <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>Pratinjau:</p>
                      <img src={signatureData} alt="Preview Tanda Tangan" style={{ maxHeight: 150, maxWidth: '100%', objectFit: 'contain' }} />
                      <button type="button" onClick={() => setSignatureData(null)} className="btn btn-outline" style={{ marginTop: 16, padding: '4px 12px', fontSize: 12 }}>Hapus Gambar</button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          <button type="submit" className="btn btn-primary btn-block btn-lg mt-24" disabled={loading} style={{ marginTop: 24 }}>
            {loading ? <span className="spinner spinner-sm"></span> : 'Kirim Pendaftaran Anggota'}
          </button>
        </form>

        <div className="auth-divider"><span>atau</span></div>

        <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '14px' }}>
          Sudah punya akun?{' '}
          <Link to="/login" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
            Masuk
          </Link>
        </p>
      </div>

      {/* SUCCESS MODAL */}
      {showSuccessModal && (
        <div className="screen-only" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.8)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, padding: 20, backdropFilter: 'blur(4px)' }}>
          <div className="auth-card" style={{ maxWidth: 450, width: '100%', textAlign: 'center', margin: 0 }}>
            <div style={{ fontSize: 56, marginBottom: 16 }}>🎉</div>
            <h2 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Pendaftaran Berhasil!</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 24, fontSize: 14 }}>
              Data Anda telah tersimpan. Silakan <strong>Cetak / Download Formulir</strong> ini sebagai bukti fisik pendaftaran sebelum melanjutkan ke Dashboard.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button type="button" onClick={handlePrint} className="btn btn-secondary btn-lg" style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center' }}>
                <HiOutlineDownload style={{ fontSize: 20 }} /> Cetak / Download Formulir
              </button>
              <button type="button" onClick={() => navigate('/dashboard')} className="btn btn-primary btn-lg">
                Lanjut ke Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PRINTABLE DOCUMENT FORMAT */}
      <FormulirPrintable form={form} signatureData={signatureData} />
    </div>
  );
};

export default RegisterPage;
