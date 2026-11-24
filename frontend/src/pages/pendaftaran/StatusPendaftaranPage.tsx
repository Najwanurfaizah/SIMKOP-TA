import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import SignatureCanvas from 'react-signature-canvas';
import { useAuth } from '../../contexts/AuthContext';
import { pendaftaranService, pembayaranService, UPLOAD_BASE_URL } from '../../services';
import toast from 'react-hot-toast';
import { 
  HiOutlineDocumentText, 
  HiOutlineCreditCard, 
  HiOutlineUser, 
  HiOutlineIdentification, 
  HiOutlineUpload, 
  HiOutlineCheckCircle,
  HiOutlinePencilAlt,
  HiOutlineSearch,
  HiOutlineMail
} from 'react-icons/hi';

declare global {
  interface Window {
    snap?: {
      pay: (
        token: string,
        options: {
          onSuccess?: (result: any) => void;
          onPending?: (result: any) => void;
          onError?: (result: any) => void;
          onClose?: () => void;
        }
      ) => void;
    };
  }
}

interface AnggotaData {
  nama_lengkap?: string;
  jenis_kelamin?: 'L' | 'P';
  nip_nik?: string;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  pangkat_golongan?: string;
  jabatan?: string;
  status_kepegawaian?: string;
  alamat?: string;
  no_telepon?: string;
  no_hp?: string;
  unit_kerja?: string;
}

interface DokumenData {
  foto_ktp?: string;
  dokumen_sk_kerja?: string;
  dokumen_pendukung?: string;
  tanda_tangan?: string;
}

interface SimpananStatusData {
  status: string;
  nominal?: number;
  order_id?: string | null;
  snap_token?: string | null;
  paid_at?: string | null;
}

interface DokumenStatusData {
  ktp?: boolean;
  sk_kerja?: boolean;
  tanda_tangan?: boolean;
  pendukung?: boolean;
}

interface PendaftaranStatusData {
  status: string;
  catatan_verifikasi?: string;
  catatan_perbaikan?: string;
  dokumen?: DokumenData;
  submitted_at?: string;
}

interface FormDataState {
  nama_lengkap: string;
  jenis_kelamin: string;
  nip_nik: string;
  tempat_lahir: string;
  tanggal_lahir: string;
  pangkat_golongan: string;
  jabatan: string;
  status_kepegawaian: string;
  alamat: string;
  no_telepon: string;
  unit_kerja: string;
  [key: string]: string;
}

interface FilesState {
  dokumen_ktp?: File;
  dokumen_sk_kerja?: File;
  dokumen_pendukung?: File;
}

const StatusPendaftaranPage = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const { token: urlToken } = useParams<{ token?: string }>();
  const activeToken = urlToken || localStorage.getItem('tracking_token');

  const [pendaftaran, setPendaftaran] = useState<PendaftaranStatusData | null>(null);
  const [anggota, setAnggota] = useState<AnggotaData | null>(null);
  const [simpananStatus, setSimpananStatus] = useState<SimpananStatusData | null>(null);
  const [dokumenStatus, setDokumenStatus] = useState<DokumenStatusData | null>(null);
  const [trackingTokenError, setTrackingTokenError] = useState<string | null>(null);
  const [requestIdentifier, setRequestIdentifier] = useState('');
  const [requestSending, setRequestSending] = useState(false);
  const [requestSentMessage, setRequestSentMessage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  // Form Edit State
  const [formData, setFormData] = useState<FormDataState>({ 
    nama_lengkap: '', 
    jenis_kelamin: '', 
    nip_nik: '', 
    tempat_lahir: '', 
    tanggal_lahir: '', 
    pangkat_golongan: '', 
    jabatan: '',
    status_kepegawaian: '',
    alamat: '', 
    no_telepon: '', 
    unit_kerja: ''
  });
  const [files, setFiles] = useState<FilesState>({});

  // Signature state for revision
  const [signatureMode, setSignatureMode] = useState<'keep' | 'draw' | 'upload'>('keep');
  const [newSignatureData, setNewSignatureData] = useState<string | null>(null);
  const sigCanvas = useRef<SignatureCanvas>(null);

  useEffect(() => { 
    fetchStatus(); 
  }, [urlToken]);

  const fetchStatus = async () => {
    try {
      if (activeToken) {
        const res = await pendaftaranService.getTrack(activeToken);
        const data = res.data;
        setPendaftaran({
          status: data.status_pendaftaran,
          catatan_verifikasi: data.catatan_verifikasi,
          catatan_perbaikan: data.catatan_verifikasi,
          submitted_at: data.pendaftaran?.submitted_at
        });
        setAnggota(data.pendaftaran);
        setSimpananStatus(data.simpanan_pokok);
        setDokumenStatus(data.dokumen_status);
        setTrackingTokenError(null);

        if (data.pendaftaran) {
          setFormData({
            nama_lengkap: data.pendaftaran.nama_lengkap || '',
            jenis_kelamin: data.pendaftaran.jenis_kelamin || '',
            nip_nik: data.pendaftaran.nip_nik || '',
            tempat_lahir: data.pendaftaran.tempat_lahir || '',
            tanggal_lahir: data.pendaftaran.tanggal_lahir || '',
            pangkat_golongan: data.pendaftaran.pangkat_golongan || '',
            jabatan: data.pendaftaran.jabatan || '',
            status_kepegawaian: data.pendaftaran.status_kepegawaian || '',
            alamat: data.pendaftaran.alamat || '',
            no_telepon: data.pendaftaran.no_telepon || data.pendaftaran.no_hp || '',
            unit_kerja: data.pendaftaran.unit_kerja || ''
          });
        }
      } else if (user) {
        const res = await pendaftaranService.getStatus();
        const pendaftaranData = res.data.pendaftaran;
        const anggotaData = res.data.anggota;
        
        setPendaftaran(pendaftaranData);
        setAnggota(anggotaData);

        if (anggotaData) {
          setFormData({
            nama_lengkap: anggotaData.nama_lengkap || '',
            jenis_kelamin: anggotaData.jenis_kelamin || '',
            nip_nik: anggotaData.nip_nik || '',
            tempat_lahir: anggotaData.tempat_lahir || '',
            tanggal_lahir: anggotaData.tanggal_lahir || '',
            pangkat_golongan: anggotaData.pangkat_golongan || '',
            jabatan: anggotaData.jabatan || '',
            status_kepegawaian: anggotaData.status_kepegawaian || '',
            alamat: anggotaData.alamat || '',
            no_telepon: anggotaData.no_telepon || anggotaData.no_hp || '',
            unit_kerja: anggotaData.unit_kerja || ''
          });
        }

        if (pendaftaranData?.dokumen?.tanda_tangan) {
          setSignatureMode('keep');
        } else {
          setSignatureMode('draw');
        }
      } else {
        setTrackingTokenError('Silakan masukkan NIP/NIK atau Email terdaftar untuk menerima tautan pelacakan.');
      }
    } catch (err: any) {
      if (activeToken) {
        setTrackingTokenError(err.response?.data?.message || 'Tautan pelacakan tidak valid atau telah kedaluwarsa.');
      } else {
        toast.error('Gagal memuat status pendaftaran');
      }
    } finally { 
      setLoading(false); 
    }
  };

  const handleRequestTracking = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!requestIdentifier.trim()) {
      toast.error('Mohon masukkan NIP, NIK, atau Email terdaftar.');
      return;
    }
    setRequestSending(true);
    try {
      const res = await pendaftaranService.requestTracking(requestIdentifier.trim());
      setRequestSentMessage(res.data.message || 'Jika data pendaftaran ditemukan, tautan pelacakan telah dikirimkan ke email terdaftar Anda.');
      toast.success('Permintaan tautan pelacakan berhasil diproses.');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal meminta tautan pelacakan.');
    } finally {
      setRequestSending(false);
    }
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFiles({ ...files, [e.target.name]: e.target.files[0] });
    }
  };

  const handleSubmitPerbaikan = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (!formData.nama_lengkap || !formData.nip_nik || !formData.jenis_kelamin || !formData.status_kepegawaian || !formData.unit_kerja) {
      toast.error('Mohon lengkapi data wajib (Nama, NIP/NIK, Jenis Kelamin, Status Kepegawaian, Unit Kerja).');
      return;
    }

    let finalSig: string | null = null;
    if (signatureMode === 'draw' && sigCanvas.current) {
      if (sigCanvas.current.isEmpty()) {
        toast.error('Mohon isi tanda tangan Anda pada kanvas.');
        return;
      }
      finalSig = sigCanvas.current.getCanvas().toDataURL('image/png');
    } else if (signatureMode === 'upload' && newSignatureData) {
      finalSig = newSignatureData;
    }

    setSubmitting(true);
    try {
      // 1. Submit text data form
      await pendaftaranService.submitForm(formData);

      // 2. Submit documents if there are new files or new signature
      const hasNewFiles = files.dokumen_ktp || files.dokumen_sk_kerja || files.dokumen_pendukung;
      if (hasNewFiles || finalSig) {
        const fd = new FormData();
        if (files.dokumen_ktp) fd.append('dokumen_ktp', files.dokumen_ktp);
        if (files.dokumen_sk_kerja) fd.append('dokumen_sk_kerja', files.dokumen_sk_kerja);
        if (files.dokumen_pendukung) fd.append('dokumen_pendukung', files.dokumen_pendukung);
        if (finalSig) fd.append('tanda_tangan', finalSig);

        await pendaftaranService.uploadDokumen(fd);
      }

      toast.success('Pendaftaran berhasil diperbaiki dan dikirim ulang untuk ditinjau oleh Bendahara!');
      setFiles({});
      setNewSignatureData(null);
      await fetchStatus();
      if (user) await refreshUser();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengirim perbaikan pendaftaran');
    } finally {
      setSubmitting(false);
    }
  };

  const bayarSimpananPokok = async () => {
    setSubmitting(true);
    try {
      let res;
      if (activeToken) {
        res = await pendaftaranService.bayarPokokByTrack(activeToken);
      } else {
        res = await pendaftaranService.bayarPokok();
      }
      const { snapToken, orderId } = res.data;
      
      if (window.snap) {
        window.snap.pay(snapToken, {
          onSuccess: async () => { 
            toast.success('Pembayaran Simpanan Pokok berhasil! Pendaftaran Anda kini sedang menunggu verifikasi oleh Bendahara.'); 
            if (orderId) {
              try { 
                if (activeToken) {
                  await pendaftaranService.syncTrackPayment(activeToken, orderId);
                } else {
                  await pembayaranService.syncPayment(orderId); 
                }
              } catch(e) {}
            }
            await fetchStatus();
            if (user) await refreshUser(); 
          },
          onPending: () => { 
            toast.success('Pembayaran pending. Silakan selesaikan pembayaran sesuai instruksi Midtrans.'); 
            fetchStatus(); 
            if (user) refreshUser(); 
          },
          onError: () => { toast.error('Pembayaran gagal'); },
          onClose: () => { toast.error('Pembayaran dibatalkan'); }
        });
      } else {
        toast.error('Midtrans belum siap. Coba reload halaman.');
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal membuat pembayaran');
    } finally {
      setSubmitting(false);
    }
  };

  const getDocUrl = (filename?: string) => {
    if (!filename) return '';
    return `${UPLOAD_BASE_URL}/dokumen/${filename}`;
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div><p>Memuat status pendaftaran...</p></div>;

  if (trackingTokenError && !pendaftaran) {
    return (
      <div className="auth-layout" style={{ minHeight: '100vh', padding: '40px 20px', alignItems: 'center' }}>
        <div className="auth-card" style={{ maxWidth: 520, width: '100%', margin: '0 auto' }}>
          <div className="auth-logo">
            <h1>SIMKOP FT UNAND</h1>
            <p>Pelacakan Pendaftaran Calon Anggota</p>
          </div>

          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <div style={{ fontSize: 42, marginBottom: 10 }}>🔍</div>
            <h3 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Lacak Status Pendaftaran</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
              {trackingTokenError.includes('kedaluwarsa') || trackingTokenError.includes('tidak valid')
                ? 'Tautan pelacakan Anda telah kedaluwarsa atau tidak valid demi keamanan. Masukkan NIP/NIK atau Email Anda untuk menerima tautan pelacakan baru.'
                : 'Masukkan NIP/NIK atau Email yang terdaftar saat mengajukan pendaftaran keanggotaan koperasi.'}
            </p>
          </div>

          {requestSentMessage ? (
            <div className="card" style={{ background: 'var(--success-light)', borderColor: 'var(--success)', padding: 16, marginBottom: 20 }}>
              <p style={{ color: 'var(--success)', fontWeight: 600, margin: 0, fontSize: 14 }}>
                ✓ {requestSentMessage}
              </p>
              <p style={{ color: 'var(--text-secondary)', margin: '8px 0 0', fontSize: 13 }}>
                Silakan periksa kotak masuk atau folder spam email Anda, lalu klik tautan yang dikirimkan untuk melanjutkan.
              </p>
            </div>
          ) : (
            <form onSubmit={handleRequestTracking}>
              <div className="form-group">
                <label className="form-label">Email Terdaftar</label>
                <div style={{ position: 'relative' }}>
                  <HiOutlineSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: 18 }} />
                  <input
                    type="text"
                    className="form-input"
                    style={{ paddingLeft: 42 }}
                    placeholder="Contoh: email@anda.com"
                    value={requestIdentifier}
                    onChange={(e) => setRequestIdentifier(e.target.value)}
                    required
                  />
                </div>
              </div>

              <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={requestSending}>
                {requestSending ? <span className="spinner spinner-sm"></span> : 'Kirim Tautan Pelacakan ke Email'}
              </button>
            </form>
          )}

          <div className="auth-divider"><span>atau</span></div>

          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14 }}>
            <Link to="/login" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
              ← Masuk ke Akun
            </Link>
            <Link to="/register" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
              Daftar Baru →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const status = pendaftaran?.status || 'draft';
  const catatanBendahara = pendaftaran?.catatan_verifikasi || pendaftaran?.catatan_perbaikan;

  const content = (
    <div style={{ maxWidth: 900, margin: '0 auto' }}>
      {!user && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24, paddingBottom: 16, borderBottom: '1px solid var(--border-color)' }}>
          <div className="auth-logo" style={{ textAlign: 'left', marginBottom: 0 }}>
            <h1 style={{ fontSize: '1.4rem', margin: 0 }}>SIMKOP FT UNAND</h1>
            <p style={{ margin: 0, fontSize: '0.85rem' }}>Portal Pelacakan Pendaftaran Anggota</p>
          </div>
          <Link to="/login" className="btn btn-secondary btn-sm">
            ← Kembali ke Login
          </Link>
        </div>
      )}

      <div className="page-header">
        <h1 className="page-title">Status Pendaftaran</h1>
        <p className="page-subtitle">Pantau progres dan kelengkapan berkas keanggotaan Anda</p>
      </div>

      {/* Catatan Perbaikan dari Bendahara */}
      {status === 'perlu_perbaikan' && catatanBendahara && (
        <div className="card" style={{ marginBottom: 24, borderColor: 'var(--danger)', background: 'var(--danger-light)', padding: '20px' }}>
          <h4 style={{ color: 'var(--danger)', margin: '0 0 8px', fontSize: '1.05rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            ⚠️ Catatan Perbaikan dari Bendahara:
          </h4>
          <p style={{ color: 'var(--text-primary)', fontSize: '0.95rem', fontWeight: 500, lineHeight: '1.6', margin: 0 }}>
            {catatanBendahara}
          </p>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginTop: 10, marginBottom: 0 }}>
            Silakan perbaiki data atau unggah berkas yang diminta melalui formulir di bawah ini, lalu klik <strong>"Kirim Ulang Pendaftaran"</strong>.
          </p>
        </div>
      )}

      {/* Progres Pendaftaran Ringkas */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="card-header">
          <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <HiOutlineDocumentText /> Progres Pendaftaran
          </h3>
        </div>
        
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: 12, marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: 'var(--bg-secondary)', borderRadius: 8 }}>
            <span style={{ fontWeight: 500 }}>Formulir</span>
            <span style={{ color: 'var(--success)' }}>✅ Lengkap</span>
          </div>
          
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: 'var(--bg-secondary)', borderRadius: 8 }}>
            <span style={{ fontWeight: 500 }}>Dokumen</span>
            <span>{dokumenStatus?.ktp || pendaftaran?.dokumen?.foto_ktp ? '✅ Lengkap' : '⏳ Belum Lengkap'}</span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: 'var(--bg-secondary)', borderRadius: 8 }}>
            <span style={{ fontWeight: 500 }}>Simpanan Pokok</span>
            <span style={{ color: (simpananStatus?.status === 'lunas' || status === 'menunggu_verifikasi' || status === 'disetujui') ? 'var(--success)' : 'var(--danger)', fontWeight: 600 }}>
              {(simpananStatus?.status === 'lunas' || status === 'menunggu_verifikasi' || status === 'disetujui') ? '✅ Lunas' : (simpananStatus?.status === 'pending' ? '🟡 Menunggu Pembayaran' : '⏳ Belum Dibayar')}
            </span>
          </div>

          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', background: 'var(--primary-50)', borderRadius: 8, border: '1px solid var(--primary-100)' }}>
            <span style={{ fontWeight: 600, color: 'var(--primary-800)' }}>Status</span>
            <span style={{ fontWeight: 600, color: 'var(--primary-800)' }}>
              {status === 'menunggu_pembayaran' && '🟡 Menunggu Pembayaran'}
              {status === 'menunggu_verifikasi' && '🟡 Menunggu Verifikasi'}
              {status === 'perlu_perbaikan' && '🔴 Perlu Perbaikan'}
              {status === 'disetujui' && '✅ Disetujui'}
            </span>
          </div>
        </div>
      </div>

      {/* FORM PERBAIKAN PENDAFTARAN (Konsisten dengan RegisterPage.tsx) */}
      {status === 'perlu_perbaikan' && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: 16, marginBottom: 20 }}>
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0 }}>
              <HiOutlinePencilAlt /> Formulir Perbaikan Pendaftaran
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.875rem', marginTop: 4, marginBottom: 0 }}>
              Data lama Anda telah otomatis terisi di bawah ini. Anda cukup mengubah bagian yang diminta.
            </p>
          </div>

          <form onSubmit={handleSubmitPerbaikan}>
            <div className="grid grid-2">
              
              {/* SECTION A: DATA PRIBADI */}
              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <h4 style={{ margin: '0 0 8px', fontSize: 16 }}>A. Data Pribadi (Sesuai KTP)</h4>
                <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />
              </div>

              <div className="form-group">
                <label className="form-label">Nama Lengkap *</label>
                <div style={{ position: 'relative' }}>
                  <HiOutlineUser style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '18px' }} />
                  <input type="text" name="nama_lengkap" className="form-input" style={{ paddingLeft: '42px' }} placeholder="Nama Lengkap dengan Gelar" value={formData.nama_lengkap} onChange={handleFormChange} required />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Jenis Kelamin *</label>
                <select name="jenis_kelamin" className="form-input" value={formData.jenis_kelamin} onChange={handleFormChange} required>
                  <option value="" disabled>Pilih jenis kelamin</option>
                  <option value="L">Laki-laki</option>
                  <option value="P">Perempuan</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">NIP / NIK *</label>
                <div style={{ position: 'relative' }}>
                  <HiOutlineIdentification style={{ position: 'absolute', left: '14px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '18px' }} />
                  <input type="text" name="nip_nik" className="form-input" style={{ paddingLeft: '42px' }} placeholder="Masukkan NIP / NIK" value={formData.nip_nik} onChange={handleFormChange} required />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Tempat Lahir *</label>
                <input type="text" name="tempat_lahir" className="form-input" placeholder="Kota Kelahiran" value={formData.tempat_lahir} onChange={handleFormChange} required />
              </div>

              <div className="form-group">
                <label className="form-label">Tanggal Lahir *</label>
                <input type="date" name="tanggal_lahir" className="form-input" value={formData.tanggal_lahir} onChange={handleFormChange} required />
              </div>

              <div className="form-group">
                <label className="form-label">Pangkat / Golongan *</label>
                <input type="text" name="pangkat_golongan" className="form-input" placeholder="Contoh: Penata / IIIc" value={formData.pangkat_golongan} onChange={handleFormChange} required />
              </div>

              <div className="form-group">
                <label className="form-label">Nomor Telepon / HP *</label>
                <input type="tel" name="no_telepon" className="form-input" placeholder="08..." value={formData.no_telepon} onChange={handleFormChange} required />
              </div>

              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Alamat Rumah *</label>
                <textarea name="alamat" className="form-textarea" placeholder="Alamat lengkap domisili saat ini" value={formData.alamat} onChange={handleFormChange} required></textarea>
              </div>

              {/* SECTION B: DATA KEPEGAWAIAN */}
              <div className="form-group" style={{ gridColumn: 'span 2', marginTop: 16 }}>
                <h4 style={{ margin: '0 0 8px', fontSize: 16 }}>B. Data Kepegawaian</h4>
                <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />
              </div>

              <div className="form-group">
                <label className="form-label">Status Kepegawaian *</label>
                <select name="status_kepegawaian" className="form-input" value={formData.status_kepegawaian} onChange={handleFormChange} required>
                  <option value="" disabled>Pilih status kepegawaian</option>
                  <option value="pns">PNS</option>
                  <option value="non_pns">Non-PNS</option>
                </select>
              </div>

              <div className="form-group">
                <label className="form-label">Jabatan</label>
                <input type="text" name="jabatan" className="form-input" placeholder="Jabatan saat ini" value={formData.jabatan} onChange={handleFormChange} />
              </div>

              <div className="form-group" style={{ gridColumn: 'span 2' }}>
                <label className="form-label">Unit Kerja *</label>
                <input type="text" name="unit_kerja" className="form-input" placeholder="Fakultas / Departemen" value={formData.unit_kerja} onChange={handleFormChange} required />
              </div>

              {/* SECTION C: TANDA TANGAN */}
              <div className="form-group" style={{ gridColumn: 'span 2', marginTop: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                  <h4 style={{ margin: 0, fontSize: 16 }}>C. Tanda Tangan Pemohon</h4>
                  <div style={{ display: 'flex', gap: 8 }}>
                    {pendaftaran?.dokumen?.tanda_tangan && (
                      <button 
                        type="button" 
                        onClick={() => { setSignatureMode('keep'); setNewSignatureData(null); }} 
                        className={`btn ${signatureMode === 'keep' ? 'btn-primary' : 'btn-outline'}`} 
                        style={{ padding: '4px 12px', fontSize: 12 }}
                      >
                        Gunakan TTD Saat Ini
                      </button>
                    )}
                    <button 
                      type="button" 
                      onClick={() => { setSignatureMode('draw'); setNewSignatureData(null); }} 
                      className={`btn ${signatureMode === 'draw' ? 'btn-primary' : 'btn-outline'}`} 
                      style={{ padding: '4px 12px', fontSize: 12 }}
                    >
                      Gambar TTD Baru
                    </button>
                    <button 
                      type="button" 
                      onClick={() => { setSignatureMode('upload'); setNewSignatureData(null); }} 
                      className={`btn ${signatureMode === 'upload' ? 'btn-primary' : 'btn-outline'}`} 
                      style={{ padding: '4px 12px', fontSize: 12 }}
                    >
                      Unggah Gambar TTD
                    </button>
                  </div>
                </div>
                <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />
                
                {signatureMode === 'keep' && pendaftaran?.dokumen?.tanda_tangan && (
                  <div style={{ padding: 16, background: 'var(--bg-secondary)', borderRadius: 8, border: '1px solid var(--border-color)' }}>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 8 }}>Tanda tangan yang tersimpan saat ini:</p>
                    <div style={{ display: 'inline-block', background: 'white', padding: 8, border: '1px solid #cbd5e1', borderRadius: 4 }}>
                      <img src={pendaftaran.dokumen.tanda_tangan} alt="Tanda Tangan Saat Ini" style={{ maxHeight: 90, maxWidth: 250, objectFit: 'contain' }} />
                    </div>
                    <p style={{ fontSize: 12, color: 'var(--success)', marginTop: 8, marginBottom: 0 }}>
                      ✅ Tanda tangan ini akan tetap digunakan jika Anda tidak menggambarnya ulang.
                    </p>
                  </div>
                )}

                {signatureMode === 'draw' && (
                  <>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 8 }}>Silakan tanda tangan di dalam kotak berikut menggunakan kursor atau jari Anda.</p>
                    <div style={{ border: '2px dashed var(--border-color)', background: 'white', borderRadius: 8, overflow: 'hidden', display: 'flex', justifyContent: 'center' }}>
                      <SignatureCanvas 
                        ref={sigCanvas} 
                        penColor="black" 
                        canvasProps={{ width: 600, height: 200, className: 'sigCanvas', style: { width: '100%', maxWidth: '600px', cursor: 'crosshair' } }} 
                        onEnd={() => setNewSignatureData(sigCanvas.current?.getCanvas().toDataURL('image/png') || null)}
                      />
                    </div>
                    <button type="button" onClick={() => { sigCanvas.current?.clear(); setNewSignatureData(null); }} className="btn btn-outline" style={{ marginTop: 8, padding: '6px 16px', fontSize: 13 }}>
                      Bersihkan Kanvas
                    </button>
                  </>
                )}

                {signatureMode === 'upload' && (
                  <>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 8 }}>Pilih file gambar tanda tangan (Disarankan PNG dengan latar putih/transparan).</p>
                    <input type="file" accept="image/png, image/jpeg, image/jpg" onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const reader = new FileReader();
                        reader.onload = (event) => setNewSignatureData(event.target?.result as string);
                        reader.readAsDataURL(file);
                      }
                    }} className="form-input" style={{ padding: '10px' }} />
                    {newSignatureData && (
                      <div style={{ marginTop: 16, border: '1px solid var(--border-color)', padding: 16, borderRadius: 8, background: 'white', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                        <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>Pratinjau Tanda Tangan Baru:</p>
                        <img src={newSignatureData} alt="Preview Tanda Tangan" style={{ maxHeight: 120, maxWidth: '100%', objectFit: 'contain' }} />
                        <button type="button" onClick={() => setNewSignatureData(null)} className="btn btn-outline" style={{ marginTop: 12, padding: '4px 12px', fontSize: 12 }}>Hapus Gambar</button>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* SECTION D: UPLOAD / GANTI DOKUMEN */}
              <div className="form-group" style={{ gridColumn: 'span 2', marginTop: 16 }}>
                <h4 style={{ margin: '0 0 8px', fontSize: 16 }}>D. Berkas Dokumen</h4>
                <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginBottom: 12 }}>
                  Berkas yang sudah ada akan tetap digunakan. Cukup pilih file baru pada berkas yang ingin Anda ganti.
                </p>
                <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />

                <div className="grid grid-2">
                  {/* KTP */}
                  <div className="form-group">
                    <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>KTP (Kartu Tanda Penduduk) *</span>
                      {pendaftaran?.dokumen?.foto_ktp && (
                        <span style={{ fontSize: 11, color: 'var(--success)' }}>✅ Berkas Tersimpan</span>
                      )}
                    </label>
                    <input type="file" name="dokumen_ktp" className="form-input form-file" onChange={handleFileChange} accept=".jpg,.jpeg,.png,.pdf" />
                    {pendaftaran?.dokumen?.foto_ktp && (
                      <div style={{ marginTop: 6, fontSize: 12 }}>
                        <a href={getDocUrl(pendaftaran.dokumen.foto_ktp)} target="_blank" rel="noreferrer" style={{ color: 'var(--primary-600)' }}>
                          📄 Lihat berkas KTP saat ini
                        </a>
                      </div>
                    )}
                  </div>

                  {/* SK Kerja */}
                  <div className="form-group">
                    <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>SK Kerja / Bukti Kepegawaian *</span>
                      {pendaftaran?.dokumen?.dokumen_sk_kerja && (
                        <span style={{ fontSize: 11, color: 'var(--success)' }}>✅ Berkas Tersimpan</span>
                      )}
                    </label>
                    <input type="file" name="dokumen_sk_kerja" className="form-input form-file" onChange={handleFileChange} accept=".jpg,.jpeg,.png,.pdf" />
                    {pendaftaran?.dokumen?.dokumen_sk_kerja && (
                      <div style={{ marginTop: 6, fontSize: 12 }}>
                        <a href={getDocUrl(pendaftaran.dokumen.dokumen_sk_kerja)} target="_blank" rel="noreferrer" style={{ color: 'var(--primary-600)' }}>
                          📄 Lihat berkas SK Kerja saat ini
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Dokumen Pendukung */}
                  <div className="form-group" style={{ gridColumn: 'span 2' }}>
                    <label className="form-label" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span>Dokumen Pendukung (Opsional)</span>
                      {pendaftaran?.dokumen?.dokumen_pendukung && (
                        <span style={{ fontSize: 11, color: 'var(--success)' }}>✅ Berkas Tersimpan</span>
                      )}
                    </label>
                    <input type="file" name="dokumen_pendukung" className="form-input form-file" onChange={handleFileChange} accept=".jpg,.jpeg,.png,.pdf" />
                    {pendaftaran?.dokumen?.dokumen_pendukung && (
                      <div style={{ marginTop: 6, fontSize: 12 }}>
                        <a href={getDocUrl(pendaftaran.dokumen.dokumen_pendukung)} target="_blank" rel="noreferrer" style={{ color: 'var(--primary-600)' }}>
                          📄 Lihat berkas Pendukung saat ini
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              </div>

            </div>

            <div style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end', gap: 12 }}>
              <button type="submit" className="btn btn-primary btn-lg" disabled={submitting} style={{ minWidth: 220 }}>
                {submitting ? <span className="spinner spinner-sm"></span> : '💾 Kirim Ulang Pendaftaran'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Bayar Simpanan Pokok (Hanya tampil jika belum bayar) */}
      {status === 'menunggu_pembayaran' && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header">
            <h3 className="card-title"><HiOutlineCreditCard style={{ marginRight: 8 }} /> Pembayaran Simpanan Pokok</h3>
          </div>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>
            Silakan lakukan pembayaran Simpanan Pokok sebesar <strong>Rp 100.000</strong> untuk melanjutkan proses pendaftaran ke tahap verifikasi Bendahara.
          </p>
          <button onClick={bayarSimpananPokok} className="btn btn-primary btn-lg" disabled={submitting}>
            {submitting ? <span className="spinner spinner-sm"></span> : 'Bayar Simpanan Pokok'}
          </button>
        </div>
      )}

      {/* Menunggu Verifikasi */}
      {status === 'menunggu_verifikasi' && (
        <div className="card text-center" style={{ padding: '48px 24px' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>⏳</div>
          <h3 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Menunggu Verifikasi</h3>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 550, margin: '0 auto' }}>
            Data dan berkas pendaftaran Anda sedang ditinjau oleh Bendahara. Anda akan menerima notifikasi setelah proses review selesai.
          </p>
        </div>
      )}

      {/* Disetujui */}
      {status === 'disetujui' && (
        <div className="card text-center" style={{ padding: '48px 24px' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🎉</div>
          <h3 style={{ color: 'var(--success)', marginBottom: 8 }}>Pendaftaran Disetujui!</h3>
          <p style={{ color: 'var(--text-secondary)', maxWidth: 550, margin: '0 auto' }}>
            Selamat! Anda telah resmi menjadi anggota koperasi. Silakan login ulang untuk mengakses seluruh layanan anggota.
          </p>
        </div>
      )}
    </div>
  );

  if (!user) {
    return (
      <div className="auth-layout" style={{ minHeight: '100vh', padding: '30px 20px', alignItems: 'flex-start' }}>
        <div style={{ width: '100%' }}>
          {content}
        </div>
      </div>
    );
  }

  return content;
};

export default StatusPendaftaranPage;

