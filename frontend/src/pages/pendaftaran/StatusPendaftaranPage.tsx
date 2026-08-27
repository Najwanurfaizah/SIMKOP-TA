import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlineDocumentText, HiOutlineUpload, HiOutlineCreditCard } from 'react-icons/hi';

const MIDTRANS_CLIENT_KEY = 'Mid-client-yc873nJG1zb1VyYU';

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
  nip_nik?: string;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  pangkat_golongan?: string;
  alamat?: string;
  no_telepon?: string;
  unit_kerja?: string;
}

interface PendaftaranStatusData {
  status: string;
  catatan_perbaikan?: string;
  dokumen_ktp?: string;
  dokumen_sk_kerja?: string;
  dokumen_pendukung?: string;
}

interface FormDataState {
  nama_lengkap: string;
  nip_nik: string;
  tempat_lahir: string;
  tanggal_lahir: string;
  pangkat_golongan: string;
  alamat: string;
  no_telepon: string;
  unit_kerja: string;
  pernyataan_ad: boolean;
  pernyataan_art: boolean;
  pernyataan_pk: boolean;
  pernyataan_aktif: boolean;
  [key: string]: string | boolean;
}

interface FilesState {
  dokumen_ktp?: File;
  dokumen_sk_kerja?: File;
  dokumen_pendukung?: File;
}

const StatusPendaftaranPage = () => {
  const { user, refreshUser } = useAuth();
  const navigate = useNavigate();
  const [pendaftaran, setPendaftaran] = useState<PendaftaranStatusData | null>(null);
  const [anggota, setAnggota] = useState<AnggotaData | null>(null);
  const [loading, setLoading] = useState(true);
  const [formData, setFormData] = useState<FormDataState>({ 
    nama_lengkap: '', nip_nik: '', tempat_lahir: '', tanggal_lahir: '', pangkat_golongan: '', alamat: '', no_telepon: '', unit_kerja: '', 
    pernyataan_ad: false, pernyataan_art: false, pernyataan_pk: false, pernyataan_aktif: false 
  });
  const [files, setFiles] = useState<FilesState>({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => { fetchStatus(); }, []);

  const fetchStatus = async () => {
    try {
      const res = await api.get('/pendaftaran/status');
      setPendaftaran(res.data.pendaftaran);
      setAnggota(res.data.anggota);
      if (res.data.anggota) {
        setFormData({
          nama_lengkap: res.data.anggota.nama_lengkap || '',
          nip_nik: res.data.anggota.nip_nik || '',
          tempat_lahir: res.data.anggota.tempat_lahir || '',
          tanggal_lahir: res.data.anggota.tanggal_lahir || '',
          pangkat_golongan: res.data.anggota.pangkat_golongan || '',
          alamat: res.data.anggota.alamat || '',
          no_telepon: res.data.anggota.no_telepon || '',
          unit_kerja: res.data.anggota.unit_kerja || '',
          pernyataan_ad: false,
          pernyataan_art: false,
          pernyataan_pk: false,
          pernyataan_aktif: false
        });
      }
    } catch (err) {
      toast.error('Gagal memuat data');
    } finally { setLoading(false); }
  };

  const handleFormChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const target = e.target as HTMLInputElement;
    const value = target.type === 'checkbox' ? target.checked : target.value;
    setFormData({ ...formData, [target.name]: value });
  };
  
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFiles({ ...files, [e.target.name]: e.target.files[0] });
    }
  };

  const submitForm = async () => {
    setSubmitting(true);
    try {
      await api.post('/pendaftaran/form', formData);
      toast.success('Data berhasil disimpan');
      fetchStatus();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan');
    } finally { setSubmitting(false); }
  };

  const uploadDokumen = async () => {
    const fd = new FormData();
    if (files.dokumen_ktp) fd.append('dokumen_ktp', files.dokumen_ktp);
    if (files.dokumen_sk_kerja) fd.append('dokumen_sk_kerja', files.dokumen_sk_kerja);
    if (files.dokumen_pendukung) fd.append('dokumen_pendukung', files.dokumen_pendukung);

    setSubmitting(true);
    try {
      await api.post('/pendaftaran/dokumen', fd, { headers: { 'Content-Type': 'multipart/form-data' } });
      toast.success('Dokumen berhasil diunggah');
      fetchStatus();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengunggah');
    } finally { setSubmitting(false); }
  };

  const bayarSimpananPokok = async () => {
    setSubmitting(true);
    try {
      const res = await api.post('/pendaftaran/bayar-pokok');
      const { snapToken, orderId } = res.data;
      
      if (window.snap) {
        window.snap.pay(snapToken, {
          onSuccess: async () => { 
            toast.success('Pembayaran berhasil!'); 
            if (orderId) {
              try { await api.post('/pembayaran/sync', { order_id: orderId }); } catch(e) {}
            }
            fetchStatus();
            refreshUser(); 
          },
          onPending: () => { toast.success('Pembayaran pending. Silakan selesaikan pembayaran.'); fetchStatus(); refreshUser(); },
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

  if (loading) return <div className="loading-page"><div className="spinner"></div><p>Memuat...</p></div>;

  const status = pendaftaran?.status || 'draft';

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Status Pendaftaran</h1>
        <p className="page-subtitle">Lengkapi data untuk menjadi anggota koperasi</p>
      </div>

      {/* Catatan Perbaikan */}
      {status === 'perlu_perbaikan' && pendaftaran?.catatan_perbaikan && (
        <div className="card" style={{ marginBottom: 24, borderColor: 'var(--danger)', background: 'var(--danger-light)' }}>
          <h4 style={{ color: 'var(--danger)', marginBottom: 8 }}>⚠️ Catatan dari Bendahara:</h4>
          <p style={{ color: 'var(--text-primary)' }}>{pendaftaran.catatan_perbaikan}</p>
        </div>
      )}

      {/* Form Pendaftaran */}
      {(status === 'draft' || status === 'perlu_perbaikan') && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header">
            <h3 className="card-title"><HiOutlineDocumentText style={{ marginRight: 8 }} /> Formulir Pendaftaran</h3>
          </div>
          <div className="grid grid-2">
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <h4 style={{ margin: '16px 0 8px', fontSize: 16 }}>A. Data Pribadi</h4>
              <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />
            </div>

            <div className="form-group">
              <label className="form-label">Nama Lengkap *</label>
              <input type="text" name="nama_lengkap" className="form-input" value={formData.nama_lengkap} onChange={handleFormChange} required />
            </div>
            <div className="form-group">
              <label className="form-label">NIP / NIK *</label>
              <input type="text" name="nip_nik" className="form-input" value={formData.nip_nik} onChange={handleFormChange} required />
            </div>
            <div className="form-group">
              <label className="form-label">Tempat Lahir</label>
              <input type="text" name="tempat_lahir" className="form-input" value={formData.tempat_lahir} onChange={handleFormChange} required />
            </div>
            <div className="form-group">
              <label className="form-label">Tanggal Lahir</label>
              <input type="date" name="tanggal_lahir" className="form-input" value={formData.tanggal_lahir} onChange={handleFormChange} required />
            </div>
            <div className="form-group">
              <label className="form-label">Pangkat / Golongan</label>
              <input type="text" name="pangkat_golongan" className="form-input" value={formData.pangkat_golongan} onChange={handleFormChange} required />
            </div>
            <div className="form-group">
              <label className="form-label">Nomor Telepon / HP</label>
              <input type="tel" name="no_telepon" className="form-input" value={formData.no_telepon} onChange={handleFormChange} required />
            </div>
            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Alamat Rumah</label>
              <textarea name="alamat" className="form-textarea" value={formData.alamat} onChange={handleFormChange} required></textarea>
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <h4 style={{ margin: '16px 0 8px', fontSize: 16 }}>B. Data Kepegawaian</h4>
              <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <label className="form-label">Unit Kerja</label>
              <input type="text" name="unit_kerja" className="form-input" value={formData.unit_kerja} onChange={handleFormChange} required />
            </div>

            <div className="form-group" style={{ gridColumn: 'span 2' }}>
              <h4 style={{ margin: '16px 0 8px', fontSize: 16 }}>D. Pernyataan</h4>
              <hr style={{ borderColor: 'var(--border-color)', marginBottom: 16 }} />
              
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, cursor: 'pointer' }}>
                <input type="checkbox" name="pernyataan_ad" checked={formData.pernyataan_ad as boolean} onChange={handleFormChange} required style={{ width: 18, height: 18 }} />
                <span>Saya bersedia menaati Anggaran Dasar Koperasi</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, cursor: 'pointer' }}>
                <input type="checkbox" name="pernyataan_art" checked={formData.pernyataan_art as boolean} onChange={handleFormChange} required style={{ width: 18, height: 18 }} />
                <span>Saya bersedia menaati Anggaran Rumah Tangga Koperasi</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12, cursor: 'pointer' }}>
                <input type="checkbox" name="pernyataan_pk" checked={formData.pernyataan_pk as boolean} onChange={handleFormChange} required style={{ width: 18, height: 18 }} />
                <span>Saya bersedia menaati Peraturan Khusus Koperasi</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16, cursor: 'pointer' }}>
                <input type="checkbox" name="pernyataan_aktif" checked={formData.pernyataan_aktif as boolean} onChange={handleFormChange} required style={{ width: 18, height: 18 }} />
                <span>Saya bersedia aktif memajukan koperasi</span>
              </label>
            </div>
          </div>
          <button onClick={submitForm} className="btn btn-primary" disabled={submitting}>
            {submitting ? <span className="spinner spinner-sm"></span> : 'Simpan Data (Tanda Tangan / Persetujuan)'}
          </button>

          <div style={{ marginTop: 24, padding: 16, background: 'var(--primary-50)', borderRadius: 'var(--radius-sm)', border: '1px solid var(--primary-100)' }}>
            <p style={{ color: 'var(--primary-800)', fontSize: 13, marginBottom: 0 }}>
              <strong>Perhatian:</strong> Dengan mendaftar, Anda menyetujui kewajiban membayar Simpanan Pokok (Rp 100.000) di awal pendaftaran, dan Simpanan Wajib (Rp 50.000) setiap bulannya sesuai ketentuan Koperasi Pegawai FT Unand.
            </p>
          </div>

          <hr style={{ border: 'none', borderTop: '1px solid var(--border-color)', margin: '24px 0' }} />

          <h4 style={{ color: 'var(--text-primary)', marginBottom: 16 }}><HiOutlineUpload style={{ marginRight: 8 }} /> Upload Dokumen</h4>
          <div className="grid grid-2">
            <div className="form-group">
              <label className="form-label">KTP * {pendaftaran?.dokumen_ktp && '✅'}</label>
              <input type="file" name="dokumen_ktp" className="form-input form-file" onChange={handleFileChange} accept=".jpg,.jpeg,.png,.pdf" />
            </div>
            <div className="form-group">
              <label className="form-label">SK Kerja {pendaftaran?.dokumen_sk_kerja && '✅'}</label>
              <input type="file" name="dokumen_sk_kerja" className="form-input form-file" onChange={handleFileChange} accept=".jpg,.jpeg,.png,.pdf" />
            </div>
            <div className="form-group">
              <label className="form-label">Dokumen Pendukung {pendaftaran?.dokumen_pendukung && '✅'}</label>
              <input type="file" name="dokumen_pendukung" className="form-input form-file" onChange={handleFileChange} accept=".jpg,.jpeg,.png,.pdf" />
            </div>
          </div>
          <button onClick={uploadDokumen} className="btn btn-secondary" disabled={submitting || !files.dokumen_ktp}>
            {submitting ? <span className="spinner spinner-sm"></span> : 'Upload Dokumen'}
          </button>
        </div>
      )}

      {/* Bayar Simpanan Pokok */}
      {status === 'menunggu_pembayaran' && (
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="card-header">
            <h3 className="card-title"><HiOutlineCreditCard style={{ marginRight: 8 }} /> Pembayaran Simpanan Pokok</h3>
          </div>
          <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>
            Silakan lakukan pembayaran Simpanan Pokok untuk melanjutkan proses pendaftaran.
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
          <p style={{ color: 'var(--text-secondary)' }}>Data Anda sedang ditinjau oleh Bendahara. Anda akan menerima notifikasi setelah proses selesai.</p>
        </div>
      )}

      {/* Disetujui */}
      {status === 'disetujui' && (
        <div className="card text-center" style={{ padding: '48px 24px' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🎉</div>
          <h3 style={{ color: 'var(--success)', marginBottom: 8 }}>Pendaftaran Disetujui!</h3>
          <p style={{ color: 'var(--text-secondary)' }}>Selamat! Anda telah menjadi anggota koperasi. Silakan login ulang untuk mengakses fitur anggota.</p>
        </div>
      )}
    </div>
  );
};

export default StatusPendaftaranPage;
