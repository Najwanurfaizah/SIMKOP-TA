import React, { useState, useRef } from 'react';
import SignatureCanvas from 'react-signature-canvas';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import {
  HiOutlineMail,
  HiOutlineLockClosed,
  HiOutlineEye,
  HiOutlineEyeOff,
  HiOutlineDownload,
  HiOutlineArrowRight,
  HiOutlineArrowLeft,
  HiOutlineUpload,
  HiOutlineTrash,
  HiOutlineDocumentText,
  HiOutlineCheckCircle
} from 'react-icons/hi';
import FormulirPrintable from '../../components/FormulirPrintable';
import { pendaftaranService } from '../../services';
import FormField from '../../components/FormField';
import InputWithIcon from '../../components/InputWithIcon';
import './RegisterPage.css';

interface UploadFilesState {
  dokumen_ktp?: File;
  dokumen_sk_kerja?: File;
  dokumen_pendukung?: File;
}

const RegisterPage = () => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [form, setForm] = useState({
    email: '',
    password: '',
    confirmPassword: '',
    nama_lengkap: '',
    jenis_kelamin: '',
    nip_nik: '',
    tempat_lahir: '',
    tanggal_lahir: '',
    status_kepegawaian: '',
    pangkat_golongan: '',
    alamat: '',
    no_telepon: '',
    unit_kerja: ''
  });
  const [files, setFiles] = useState<UploadFilesState>({});
  const [filePreviews, setFilePreviews] = useState<Record<string, string>>({});
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);

  // Signature state
  const [signatureData, setSignatureData] = useState<string | null>(null);
  const [signatureMode, setSignatureMode] = useState<'draw' | 'upload'>('draw');
  const [isRedrawingSig, setIsRedrawingSig] = useState(false);

  // Success modal state
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [registeredTrackingToken, setRegisteredTrackingToken] = useState<string | null>(null);

  const sigCanvas = useRef<SignatureCanvas>(null);
  const { register } = useAuth();
  const navigate = useNavigate();

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const fieldName = e.target.name as keyof UploadFilesState;
    const file = e.target.files?.[0];
    if (!file) return;

    setFiles((prev) => ({ ...prev, [fieldName]: file }));

    if (file.type.startsWith('image/')) {
      const reader = new FileReader();
      reader.onload = (ev) => {
        setFilePreviews((prev) => ({ ...prev, [fieldName]: ev.target?.result as string }));
      };
      reader.readAsDataURL(file);
    } else {
      setFilePreviews((prev) => {
        const next = { ...prev };
        delete next[fieldName];
        return next;
      });
    }
  };

  const handleRemoveFile = (fieldName: keyof UploadFilesState) => {
    setFiles((prev) => {
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
    setFilePreviews((prev) => {
      const next = { ...prev };
      delete next[fieldName];
      return next;
    });
  };

  // Validate Step 1 (Account Credentials)
  const handleNextFromStep1 = (e: React.FormEvent) => {
    e.preventDefault();
    const emailTrimmed = form.email.trim();
    if (!emailTrimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailTrimmed)) {
      toast.error('Mohon masukkan alamat email yang valid');
      return;
    }
    if (form.password.length < 8) {
      toast.error('Password minimal 8 karakter');
      return;
    }
    if (form.password !== form.confirmPassword) {
      toast.error('Konfirmasi password tidak cocok');
      return;
    }
    setStep(2);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Validate Step 2 (Official Registration Letter)
  const handleNextFromStep2 = (e: React.FormEvent) => {
    e.preventDefault();

    if (!form.nama_lengkap.trim()) return toast.error('Mohon isi nama lengkap');
    if (!form.jenis_kelamin) return toast.error('Mohon pilih jenis kelamin');
    if (!form.nip_nik.trim()) return toast.error('Mohon isi NIP / NIK');
    if (!form.tempat_lahir.trim()) return toast.error('Mohon isi tempat lahir');
    if (!form.tanggal_lahir) return toast.error('Mohon isi tanggal lahir');
    if (!form.status_kepegawaian) return toast.error('Mohon pilih status kepegawaian');
    if (!form.pangkat_golongan.trim()) return toast.error('Mohon isi pangkat / golongan');
    if (!form.unit_kerja.trim()) return toast.error('Mohon isi unit kerja');
    if (!form.no_telepon.trim()) return toast.error('Mohon isi nomor telepon / HP');
    if (!form.alamat.trim()) return toast.error('Mohon isi alamat rumah');

    let finalSig = signatureData;
    if (signatureMode === 'draw' && (!signatureData || isRedrawingSig)) {
      if (!sigCanvas.current || sigCanvas.current.isEmpty()) {
        toast.error('Mohon isi tanda tangan Anda terlebih dahulu');
        return;
      }
      finalSig = sigCanvas.current.getCanvas().toDataURL('image/png');
      setSignatureData(finalSig);
      setIsRedrawingSig(false);
    } else if (!finalSig) {
      toast.error('Mohon unggah atau gambar tanda tangan Anda terlebih dahulu');
      return;
    }

    setStep(3);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Final Submit on Step 3 (Upload Documents & Submit Registration)
  const handleFinalSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!files.dokumen_ktp) {
      toast.error('Mohon unggah foto/scan KTP Anda');
      return;
    }

    if (!signatureData) {
      toast.error('Tanda tangan belum terisi. Silakan kembali ke langkah Formulir.');
      return;
    }

    setLoading(true);
    try {
      const res = await register(form.email.trim(), form.password, {
        nama_lengkap: form.nama_lengkap.trim(),
        jenis_kelamin: form.jenis_kelamin,
        nip_nik: form.nip_nik.trim(),
        tempat_lahir: form.tempat_lahir.trim(),
        tanggal_lahir: form.tanggal_lahir,
        pangkat_golongan: form.pangkat_golongan.trim(),
        alamat: form.alamat.trim(),
        no_telepon: form.no_telepon.trim(),
        unit_kerja: form.unit_kerja.trim(),
        status_kepegawaian: form.status_kepegawaian,
        tanda_tangan: signatureData
      });

      if (res.tracking_token) {
        setRegisteredTrackingToken(res.tracking_token);
      }

      const fd = new FormData();
      if (files.dokumen_ktp) fd.append('dokumen_ktp', files.dokumen_ktp);
      if (files.dokumen_sk_kerja) fd.append('dokumen_sk_kerja', files.dokumen_sk_kerja);
      if (files.dokumen_pendukung) fd.append('dokumen_pendukung', files.dokumen_pendukung);
      if (signatureData) fd.append('tanda_tangan', signatureData);

      try {
        await pendaftaranService.uploadDokumen(fd, res.token);
        setShowSuccessModal(true);
      } catch (docErr: any) {
        toast.error(
          docErr.response?.data?.message ||
            'Pendaftaran form berhasil, tetapi gagal mengunggah dokumen. Anda dapat mengunggahnya nanti saat login.'
        );
        setShowSuccessModal(true);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Registrasi gagal');
    } finally {
      setLoading(false);
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const today = new Date();
  const months = [
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  const todayFormatted = `${today.getDate()} ${months[today.getMonth()]} ${today.getFullYear()}`;

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  const showCanvas = signatureMode === 'draw' && (!signatureData || isRedrawingSig);

  return (
    <div className="auth-layout" style={{ minHeight: '100vh', padding: '32px 16px', alignItems: 'flex-start' }}>
      <div className="reg-page-wrapper screen-only">
        {/* TOP BRAND HEADER */}
        <div className="reg-top-header">
          <h1>SIMKOP FT UNAND</h1>
          <p>Pendaftaran Calon Anggota KPRI Fakultas Teknik Universitas Andalas</p>
        </div>

        {/* 3-STEP INDICATOR */}
        <div className="reg-stepper">
          <button
            type="button"
            className={`reg-step ${step === 1 ? 'active' : 'completed clickable'}`}
            onClick={() => step > 1 && setStep(1)}
          >
            <div className="reg-step-circle">{step > 1 ? '✓' : '1'}</div>
            <div className="reg-step-label">Data Akun</div>
          </button>

          <button
            type="button"
            className={`reg-step ${step === 2 ? 'active' : step > 2 ? 'completed clickable' : ''}`}
            onClick={() => step > 2 && setStep(2)}
          >
            <div className="reg-step-circle">{step > 2 ? '✓' : '2'}</div>
            <div className="reg-step-label">Formulir Pendaftaran</div>
          </button>

          <button type="button" className={`reg-step ${step === 3 ? 'active' : ''}`}>
            <div className="reg-step-circle">3</div>
            <div className="reg-step-label">Lampiran Dokumen</div>
          </button>
        </div>

        {/* ============================================================= */}
        {/* STEP 1: DATA AKUN LOGIN                                       */}
        {/* ============================================================= */}
        {step === 1 && (
          <div className="reg-card reg-card-narrow">
            <div style={{ marginBottom: 20 }}>
              <h2 style={{ fontSize: 20, marginBottom: 4 }}>Buat Akun Login</h2>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: 0 }}>
                Masukkan email dan password yang akan Anda gunakan untuk mengakses layanan koperasi.
              </p>
            </div>

            <form onSubmit={handleNextFromStep1}>
              <FormField label="Email Aktif *" htmlFor="reg-email">
                <InputWithIcon
                  id="reg-email"
                  icon={<HiOutlineMail />}
                  type="email"
                  name="email"
                  placeholder="nama@email.com"
                  value={form.email}
                  onChange={handleChange}
                  required
                />
              </FormField>

              <FormField label="Password *" htmlFor="reg-password">
                <InputWithIcon
                  id="reg-password"
                  icon={<HiOutlineLockClosed />}
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  placeholder="Minimal 8 karakter"
                  value={form.password}
                  onChange={handleChange}
                  required
                  rightElement={
                    <button
                      type="button"
                      className="input-icon-btn"
                      aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                      onClick={() => setShowPassword(!showPassword)}
                    >
                      {showPassword ? <HiOutlineEyeOff /> : <HiOutlineEye />}
                    </button>
                  }
                />
              </FormField>

              <FormField label="Konfirmasi Password *" htmlFor="reg-confirm">
                <InputWithIcon
                  id="reg-confirm"
                  icon={<HiOutlineLockClosed />}
                  type={showPassword ? 'text' : 'password'}
                  name="confirmPassword"
                  placeholder="Ulangi password"
                  value={form.confirmPassword}
                  onChange={handleChange}
                  required
                />
              </FormField>

              <button type="submit" className="btn btn-primary btn-block btn-lg" style={{ marginTop: 8 }}>
                Lanjut ke Formulir Pendaftaran <HiOutlineArrowRight />
              </button>
            </form>

            <div className="auth-divider"><span>atau</span></div>

            <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: 14, margin: 0 }}>
              Sudah punya akun?{' '}
              <Link to="/login" style={{ color: 'var(--primary-700)', fontWeight: 600 }}>
                Masuk
              </Link>
            </p>
          </div>
        )}

        {/* ============================================================= */}
        {/* STEP 2: FORMULIR PENDAFTARAN (TAMPILAN SURAT RESMI)           */}
        {/* ============================================================= */}
        {step === 2 && (
          <div className="reg-surat-paper">
            {/* KOP SURAT */}
            <table className="reg-kop-table">
              <tbody>
                <tr>
                  <td style={{ width: 88, verticalAlign: 'middle', padding: 0 }}>
                    <img src="/logo.png" alt="Logo KPRI" className="reg-kop-logo" />
                  </td>
                  <td className="reg-kop-text">
                    <div className="reg-kop-title">KOPERASI PEGAWAI NEGERI FAKULTAS TEKNIK</div>
                    <div className="reg-kop-title">UNIVERSITAS ANDALAS</div>
                    <div className="reg-kop-sub">Badan Hukum No. 1785/BH-XVII/1988, Tgl. 27 Oktober 1988</div>
                    <div className="reg-kop-sub">Kampus Limau Manih, Padang – Sumatera Barat, Kode Pos 25163</div>
                  </td>
                </tr>
              </tbody>
            </table>

            <div className="reg-kop-divider-thick"></div>
            <div className="reg-kop-divider-thin"></div>

            {/* JUDUL FORMULIR */}
            <div className="reg-surat-title">FORMULIR PENDAFTARAN ANGGOTA</div>

            <form onSubmit={handleNextFromStep2}>
              <div className="reg-surat-text">Yang bertanda tangan di bawah ini:</div>

              <table className="reg-info-table">
                <tbody>
                  <tr>
                    <td className="reg-label-col">
                      Nama Lengkap<span className="reg-required">*</span>
                    </td>
                    <td className="reg-colon-col">:</td>
                    <td className="reg-value-col">
                      <input
                        type="text"
                        name="nama_lengkap"
                        className="reg-field-input"
                        placeholder="Nama lengkap beserta gelar"
                        value={form.nama_lengkap}
                        onChange={handleChange}
                        required
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="reg-label-col">
                      Jenis Kelamin<span className="reg-required">*</span>
                    </td>
                    <td className="reg-colon-col">:</td>
                    <td className="reg-value-col">
                      <select
                        name="jenis_kelamin"
                        className="reg-field-select"
                        value={form.jenis_kelamin}
                        onChange={handleChange}
                        required
                      >
                        <option value="" disabled>Pilih jenis kelamin</option>
                        <option value="L">Laki-laki</option>
                        <option value="P">Perempuan</option>
                      </select>
                    </td>
                  </tr>

                  <tr>
                    <td className="reg-label-col">
                      NIP / NIK<span className="reg-required">*</span>
                    </td>
                    <td className="reg-colon-col">:</td>
                    <td className="reg-value-col">
                      <input
                        type="text"
                        name="nip_nik"
                        className="reg-field-input"
                        placeholder="Masukkan NIP atau NIK"
                        value={form.nip_nik}
                        onChange={handleChange}
                        required
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="reg-label-col">
                      Tempat / Tanggal Lahir<span className="reg-required">*</span>
                    </td>
                    <td className="reg-colon-col">:</td>
                    <td className="reg-value-col">
                      <div className="reg-ttl-row">
                        <input
                          type="text"
                          name="tempat_lahir"
                          className="reg-field-input"
                          placeholder="Kota kelahiran"
                          value={form.tempat_lahir}
                          onChange={handleChange}
                          required
                        />
                        <input
                          type="date"
                          name="tanggal_lahir"
                          className="reg-field-input"
                          value={form.tanggal_lahir}
                          onChange={handleChange}
                          required
                        />
                      </div>
                    </td>
                  </tr>

                  <tr>
                    <td className="reg-label-col">
                      Status Kepegawaian<span className="reg-required">*</span>
                    </td>
                    <td className="reg-colon-col">:</td>
                    <td className="reg-value-col">
                      <select
                        name="status_kepegawaian"
                        className="reg-field-select"
                        value={form.status_kepegawaian}
                        onChange={handleChange}
                        required
                      >
                        <option value="" disabled>Pilih status kepegawaian</option>
                        <option value="pns">PNS</option>
                        <option value="non_pns">Non-PNS</option>
                      </select>
                    </td>
                  </tr>

                  <tr>
                    <td className="reg-label-col">
                      Pangkat / Golongan<span className="reg-required">*</span>
                    </td>
                    <td className="reg-colon-col">:</td>
                    <td className="reg-value-col">
                      <input
                        type="text"
                        name="pangkat_golongan"
                        className="reg-field-input"
                        placeholder="Contoh: Penata / IIIc (isi '-' jika tidak ada)"
                        value={form.pangkat_golongan}
                        onChange={handleChange}
                        required
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="reg-label-col">
                      Unit Kerja<span className="reg-required">*</span>
                    </td>
                    <td className="reg-colon-col">:</td>
                    <td className="reg-value-col">
                      <input
                        type="text"
                        name="unit_kerja"
                        className="reg-field-input"
                        placeholder="Contoh: Departemen Teknik Elektro / Fakultas Teknik"
                        value={form.unit_kerja}
                        onChange={handleChange}
                        required
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="reg-label-col">
                      No. Telp. / HP<span className="reg-required">*</span>
                    </td>
                    <td className="reg-colon-col">:</td>
                    <td className="reg-value-col">
                      <input
                        type="tel"
                        name="no_telepon"
                        className="reg-field-input"
                        placeholder="08xxxxxxxxxx"
                        value={form.no_telepon}
                        onChange={handleChange}
                        required
                      />
                    </td>
                  </tr>

                  <tr>
                    <td className="reg-label-col align-top">
                      Alamat Rumah<span className="reg-required">*</span>
                    </td>
                    <td className="reg-colon-col align-top">:</td>
                    <td className="reg-value-col">
                      <textarea
                        name="alamat"
                        className="reg-field-textarea"
                        placeholder="Alamat lengkap domisili saat ini"
                        value={form.alamat}
                        onChange={handleChange}
                        required
                      ></textarea>
                    </td>
                  </tr>
                </tbody>
              </table>

              {/* PERNYATAAN PENDAFTARAN */}
              <div className="reg-surat-text">
                Secara sukarela mendaftarkan diri menjadi Anggota mulai :
              </div>

              <table className="reg-static-table">
                <tbody>
                  <tr>
                    <td style={{ width: '28%' }}>Tanggal</td>
                    <td style={{ width: '3%' }}>:</td>
                    <td>{todayFormatted}</td>
                  </tr>
                  <tr>
                    <td>Nomor Anggota</td>
                    <td>:</td>
                    <td style={{ color: '#64748b', fontStyle: 'italic' }}>
                      (diisi oleh KPN F. Teknik setelah disetujui)
                    </td>
                  </tr>
                  <tr>
                    <td>Simpanan Pokok</td>
                    <td>:</td>
                    <td><strong>Rp. 100.000,-</strong></td>
                  </tr>
                  <tr>
                    <td>Simpanan Wajib</td>
                    <td>:</td>
                    <td><strong>Rp. 50.000,- / bulan</strong></td>
                  </tr>
                </tbody>
              </table>

              <div className="reg-surat-text" style={{ marginBottom: 4 }}>
                Setelah menjadi anggota KPN Fakultas Teknik Universitas Andalas saya menyatakan diri sanggup :
              </div>

              <table className="reg-pledge-table">
                <tbody>
                  <tr>
                    <td style={{ width: 24, paddingLeft: 6 }}>1.</td>
                    <td>Menaati Anggaran Dasar KPN Fakultas Teknik Universitas Andalas;</td>
                  </tr>
                  <tr>
                    <td style={{ paddingLeft: 6 }}>2.</td>
                    <td>Menaati Anggaran Rumah Tangga KPN Fakultas Teknik Universitas Andalas;</td>
                  </tr>
                  <tr>
                    <td style={{ paddingLeft: 6 }}>3.</td>
                    <td>Menaati Peraturan Khusus KPN Fakultas Teknik Universitas Andalas;</td>
                  </tr>
                  <tr>
                    <td style={{ paddingLeft: 6 }}>4.</td>
                    <td>Secara aktif memajukan KPN Fakultas Teknik Universitas Andalas;</td>
                  </tr>
                </tbody>
              </table>

              {/* BLOK TANDA TANGAN PEMOHON */}
              <div className="reg-sig-wrapper">
                <div className="reg-sig-box">
                  <div style={{ fontSize: 13.5 }}>Padang, {todayFormatted}</div>
                  <div style={{ fontSize: 13.5 }}>
                    Pemohon,<span className="reg-required">*</span>
                  </div>

                  <div className="reg-sig-mode-tabs">
                    <button
                      type="button"
                      className={`reg-sig-tab ${signatureMode === 'draw' ? 'active' : ''}`}
                      onClick={() => {
                        setSignatureMode('draw');
                        setSignatureData(null);
                        setIsRedrawingSig(true);
                      }}
                    >
                      Gambar TTD
                    </button>
                    <button
                      type="button"
                      className={`reg-sig-tab ${signatureMode === 'upload' ? 'active' : ''}`}
                      onClick={() => {
                        setSignatureMode('upload');
                        setSignatureData(null);
                        setIsRedrawingSig(false);
                      }}
                    >
                      Unggah Gambar
                    </button>
                  </div>

                  {signatureMode === 'draw' ? (
                    showCanvas ? (
                      <div>
                        <div className="reg-sig-canvas-box">
                          <SignatureCanvas
                            ref={sigCanvas}
                            penColor="#000000"
                            canvasProps={{
                              width: 300,
                              height: 120,
                              className: 'sigCanvas',
                              style: { cursor: 'crosshair', display: 'block' }
                            }}
                            onEnd={() => {
                              const dataUrl = sigCanvas.current?.getCanvas().toDataURL('image/png') || null;
                              setSignatureData(dataUrl);
                            }}
                          />
                        </div>
                        <div style={{ marginTop: 6, fontFamily: "'Source Sans 3', sans-serif" }}>
                          <button
                            type="button"
                            onClick={() => {
                              sigCanvas.current?.clear();
                              setSignatureData(null);
                            }}
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: 11.5, height: 28, padding: '0 10px' }}
                          >
                            Bersihkan Kanvas
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="reg-sig-preview-box">
                        <img
                          src={signatureData!}
                          alt="Tanda Tangan Pemohon"
                          style={{ maxHeight: 85, maxWidth: '100%', objectFit: 'contain' }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setSignatureData(null);
                            setIsRedrawingSig(true);
                          }}
                          className="btn btn-secondary btn-sm"
                          style={{ marginTop: 8, fontSize: 11.5, height: 28, padding: '0 10px' }}
                        >
                          Gambar Ulang TTD
                        </button>
                      </div>
                    )
                  ) : (
                    <div style={{ fontFamily: "'Source Sans 3', sans-serif" }}>
                      {!signatureData ? (
                        <div className="reg-sig-preview-box" style={{ borderStyle: 'dashed' }}>
                          <p style={{ fontSize: 12, color: '#64748b', marginBottom: 8 }}>
                            Pilih gambar tanda tangan (PNG/JPG)
                          </p>
                          <input
                            type="file"
                            accept="image/png, image/jpeg, image/jpg"
                            onChange={(e) => {
                              const file = e.target.files?.[0];
                              if (file) {
                                const reader = new FileReader();
                                reader.onload = (ev) => setSignatureData(ev.target?.result as string);
                                reader.readAsDataURL(file);
                              }
                            }}
                            style={{ fontSize: 12, maxWidth: '100%' }}
                          />
                        </div>
                      ) : (
                        <div className="reg-sig-preview-box">
                          <img
                            src={signatureData}
                            alt="Preview Tanda Tangan"
                            style={{ maxHeight: 85, maxWidth: '100%', objectFit: 'contain' }}
                          />
                          <button
                            type="button"
                            onClick={() => setSignatureData(null)}
                            className="btn btn-secondary btn-sm"
                            style={{ marginTop: 8, fontSize: 11.5, height: 28, padding: '0 10px' }}
                          >
                            Ganti Gambar TTD
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  <div style={{ fontWeight: 'bold', fontSize: 13.5, marginTop: 8 }}>
                    ( {form.nama_lengkap || '...........................................'} )
                  </div>
                </div>
              </div>

              {/* FOOTER NAVIGATION STEP 2 */}
              <div className="reg-actions-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => {
                    setStep(1);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <HiOutlineArrowLeft /> Kembali ke Data Akun
                </button>
                <button type="submit" className="btn btn-primary btn-lg">
                  Lanjut ke Upload Dokumen <HiOutlineArrowRight />
                </button>
              </div>
            </form>
          </div>
        )}

        {/* ============================================================= */}
        {/* STEP 3: UPLOAD LAMPIRAN DOKUMEN                               */}
        {/* ============================================================= */}
        {step === 3 && (
          <div className="reg-card reg-card-medium">
            <div style={{ marginBottom: 20 }}>
              <h2 style={{ fontSize: 20, marginBottom: 4, display: 'flex', alignItems: 'center', gap: 8 }}>
                <HiOutlineUpload /> Upload Lampiran Dokumen
              </h2>
              <p style={{ fontSize: 13.5, color: 'var(--text-secondary)', margin: 0 }}>
                Unggah berkas pendukung keanggotaan Anda dalam format <strong>JPG, PNG, atau PDF</strong>.
              </p>
            </div>

            <form onSubmit={handleFinalSubmit}>
              <div className="reg-upload-list">
                {/* KTP */}
                <div className={`reg-upload-item ${files.dokumen_ktp ? 'has-file' : ''}`}>
                  <div className="reg-upload-header">
                    <span className="reg-upload-title">1. KTP (Kartu Tanda Penduduk)</span>
                    <span className={`reg-upload-badge ${files.dokumen_ktp ? 'uploaded' : 'required'}`}>
                      {files.dokumen_ktp ? '✓ Terpilih' : 'Wajib'}
                    </span>
                  </div>
                  <div className="reg-upload-desc">
                    Pastikan foto/scan KTP terlihat jelas dan dapat dibaca.
                  </div>
                  <input
                    type="file"
                    name="dokumen_ktp"
                    className="form-input form-file"
                    onChange={handleFileChange}
                    accept=".jpg,.jpeg,.png,.pdf"
                  />
                  {files.dokumen_ktp && (
                    <div className="reg-upload-preview">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        {filePreviews.dokumen_ktp ? (
                          <img src={filePreviews.dokumen_ktp} alt="Preview KTP" className="reg-upload-thumb" />
                        ) : (
                          <HiOutlineDocumentText style={{ fontSize: 28, color: '#059669', flexShrink: 0 }} />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {files.dokumen_ktp.name}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#64748b' }}>
                            {formatFileSize(files.dokumen_ktp.size)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleRemoveFile('dokumen_ktp')}
                        title="Hapus file"
                      >
                        <HiOutlineTrash />
                      </button>
                    </div>
                  )}
                </div>

                {/* SK Kerja */}
                <div className={`reg-upload-item ${files.dokumen_sk_kerja ? 'has-file' : ''}`}>
                  <div className="reg-upload-header">
                    <span className="reg-upload-title">2. SK Kerja / Bukti Kepegawaian</span>
                    <span className={`reg-upload-badge ${files.dokumen_sk_kerja ? 'uploaded' : 'optional'}`}>
                      {files.dokumen_sk_kerja ? '✓ Terpilih' : 'Opsional'}
                    </span>
                  </div>
                  <div className="reg-upload-desc">
                    SK pengangkatan PNS/Non-PNS atau kartu pegawai Fakultas Teknik UNAND.
                  </div>
                  <input
                    type="file"
                    name="dokumen_sk_kerja"
                    className="form-input form-file"
                    onChange={handleFileChange}
                    accept=".jpg,.jpeg,.png,.pdf"
                  />
                  {files.dokumen_sk_kerja && (
                    <div className="reg-upload-preview">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        {filePreviews.dokumen_sk_kerja ? (
                          <img src={filePreviews.dokumen_sk_kerja} alt="Preview SK Kerja" className="reg-upload-thumb" />
                        ) : (
                          <HiOutlineDocumentText style={{ fontSize: 28, color: '#059669', flexShrink: 0 }} />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {files.dokumen_sk_kerja.name}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#64748b' }}>
                            {formatFileSize(files.dokumen_sk_kerja.size)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleRemoveFile('dokumen_sk_kerja')}
                        title="Hapus file"
                      >
                        <HiOutlineTrash />
                      </button>
                    </div>
                  )}
                </div>

                {/* Dokumen Pendukung */}
                <div className={`reg-upload-item ${files.dokumen_pendukung ? 'has-file' : ''}`}>
                  <div className="reg-upload-header">
                    <span className="reg-upload-title">3. Dokumen Pendukung Lainnya</span>
                    <span className={`reg-upload-badge ${files.dokumen_pendukung ? 'uploaded' : 'optional'}`}>
                      {files.dokumen_pendukung ? '✓ Terpilih' : 'Opsional'}
                    </span>
                  </div>
                  <div className="reg-upload-desc">
                    Dokumen tambahan jika diperlukan oleh pengurus koperasi.
                  </div>
                  <input
                    type="file"
                    name="dokumen_pendukung"
                    className="form-input form-file"
                    onChange={handleFileChange}
                    accept=".jpg,.jpeg,.png,.pdf"
                  />
                  {files.dokumen_pendukung && (
                    <div className="reg-upload-preview">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                        {filePreviews.dokumen_pendukung ? (
                          <img src={filePreviews.dokumen_pendukung} alt="Preview Pendukung" className="reg-upload-thumb" />
                        ) : (
                          <HiOutlineDocumentText style={{ fontSize: 28, color: '#059669', flexShrink: 0 }} />
                        )}
                        <div style={{ minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {files.dokumen_pendukung.name}
                          </div>
                          <div style={{ fontSize: 11.5, color: '#64748b' }}>
                            {formatFileSize(files.dokumen_pendukung.size)}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => handleRemoveFile('dokumen_pendukung')}
                        title="Hapus file"
                      >
                        <HiOutlineTrash />
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* FOOTER NAVIGATION STEP 3 */}
              <div className="reg-actions-footer">
                <button
                  type="button"
                  className="btn btn-secondary"
                  disabled={loading}
                  onClick={() => {
                    setStep(2);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                >
                  <HiOutlineArrowLeft /> Kembali ke Formulir
                </button>
                <button type="submit" className="btn btn-primary btn-lg" disabled={loading}>
                  {loading ? (
                    <span className="spinner spinner-sm"></span>
                  ) : (
                    <>
                      <HiOutlineCheckCircle style={{ fontSize: 18 }} /> Kirim Pendaftaran Anggota
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* SUCCESS MODAL */}
      {showSuccessModal && (
        <div
          className="screen-only"
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: 'rgba(0,0,0,0.8)',
            display: 'flex',
            justifyContent: 'center',
            alignItems: 'center',
            zIndex: 9999,
            padding: 20,
            backdropFilter: 'blur(4px)'
          }}
        >
          <div className="auth-card" style={{ maxWidth: 450, width: '100%', textAlign: 'center', margin: 0 }}>
            <div style={{ fontSize: 56, marginBottom: 16 }}>🎉</div>
            <h2 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Pendaftaran Berhasil!</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 24, fontSize: 14 }}>
              Data Anda telah tersimpan. Silakan <strong>Cetak / Download Formulir</strong> ini sebagai bukti fisik pendaftaran sebelum melanjutkan proses pembayaran simpanan pokok.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <button
                type="button"
                onClick={handlePrint}
                className="btn btn-secondary btn-lg"
                style={{ display: 'flex', gap: 8, alignItems: 'center', justifyContent: 'center' }}
              >
                <HiOutlineDownload style={{ fontSize: 20 }} /> Cetak / Download Formulir
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowSuccessModal(false);
                  const trackTok = registeredTrackingToken || localStorage.getItem('tracking_token');
                  if (trackTok) {
                    navigate(`/pendaftaran/status/${trackTok}`);
                  } else {
                    navigate('/pendaftaran/status');
                  }
                }}
                className="btn btn-primary btn-lg"
              >
                Lanjut ke Pembayaran Simpanan Pokok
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
