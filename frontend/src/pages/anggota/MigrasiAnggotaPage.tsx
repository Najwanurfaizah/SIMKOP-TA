import React, { useState, useRef } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import {
  HiOutlineUpload,
  HiOutlineDownload,
  HiOutlineCheckCircle,
  HiOutlineXCircle,
  HiOutlineExclamation,
  HiOutlineInformationCircle,
  HiOutlineRefresh,
  HiOutlineDocumentText,
  HiOutlineClipboardList,
} from 'react-icons/hi';

// ---------- Types ----------
interface ValidationIssue {
  type: 'ERROR' | 'WARNING';
  file?: string;
  sheet?: string;
  row?: number;
  field?: string;
  message: string;
}

interface ImportSummary {
  totalAnggota: number;
  totalSimpanan: number;
  totalPinjaman: number;
  totalAngsuran: number;
  totalPencairan: number;
  totalErrors: number;
  totalWarnings: number;
}

interface ValidData {
  anggota: any[];
  simpanan: any[];
  pinjaman: any[];
  angsuran: any[];
  pencairan: any[];
}

interface ValidationResult {
  errors: ValidationIssue[];
  warnings: ValidationIssue[];
  summary: ImportSummary | null;
  preview: any | null;
  validData: ValidData | null;
  canConfirm: boolean;
}

// ---------- Template download via Backend Endpoint ----------
const downloadTemplate = async (type: 'anggota' | 'simpanan' | 'pinjaman') => {
  const filenames: Record<string, string> = {
    anggota: '01_data_anggota_TEMPLATE.xlsx',
    simpanan: '02_histori_simpanan_TEMPLATE.xlsx',
    pinjaman: '03_histori_pinjaman_TEMPLATE.xlsx',
  };

  try {
    const res = await api.get(`/anggota/import/template/${type}`, {
      responseType: 'blob',
    });

    const filename = filenames[type] || `template_${type}.xlsx`;
    const blob = new Blob([res.data], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.URL.revokeObjectURL(url);

    toast.success(`Template ${filename} berhasil diunduh.`);
  } catch (err) {
    console.error('Download template error:', err);
    toast.error('Template Excel gagal diunduh. Silakan coba lagi.');
  }
};

// ---------- Component ----------
const MigrasiAnggotaPage: React.FC = () => {
  const [fileAnggota, setFileAnggota]   = useState<File | null>(null);
  const [fileSimpanan, setFileSimpanan] = useState<File | null>(null);
  const [filePinjaman, setFilePinjaman] = useState<File | null>(null);

  const [validating, setValidating]   = useState(false);
  const [confirming, setConfirming]   = useState(false);

  const [result, setResult] = useState<ValidationResult | null>(null);
  const [step, setStep]     = useState<'upload' | 'preview' | 'done'>('upload');
  const [importResult, setImportResult] = useState<any>(null);

  const refAnggota  = useRef<HTMLInputElement>(null);
  const refSimpanan = useRef<HTMLInputElement>(null);
  const refPinjaman = useRef<HTMLInputElement>(null);

  const handleValidate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!fileAnggota || !fileSimpanan || !filePinjaman) {
      toast.error('Ketiga file Excel wajib diupload sebelum validasi.');
      return;
    }

    setValidating(true);
    setResult(null);

    const fd = new FormData();
    fd.append('anggota',  fileAnggota);
    fd.append('simpanan', fileSimpanan);
    fd.append('pinjaman', filePinjaman);

    try {
      const res = await api.post('/anggota/import/validate', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setResult(res.data);
      setStep('preview');
      if (res.data.canConfirm) {
        toast.success('Validasi berhasil! Tidak ada error. Silakan review dan konfirmasi import.');
      } else {
        toast.error(`Validasi selesai. Ditemukan ${res.data.errors?.length} error. Import tidak dapat dilanjutkan.`);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memvalidasi file.');
    } finally {
      setValidating(false);
    }
  };

  const handleConfirm = async () => {
    if (!fileAnggota || !fileSimpanan || !filePinjaman) {
      toast.error('File Excel tidak ditemukan di memori browser. Silakan upload dan validasi ulang.');
      return;
    }

    const confirmMsg = warnings.length > 0
      ? `Ada ${warnings.length} peringatan. Apakah Anda yakin ingin melanjutkan import?`
      : 'Apakah Anda yakin ingin mengimport semua data ini ke database?';

    if (!window.confirm(confirmMsg)) return;

    setConfirming(true);
    const fd = new FormData();
    fd.append('anggota',  fileAnggota);
    fd.append('simpanan', fileSimpanan);
    fd.append('pinjaman', filePinjaman);

    try {
      const res = await api.post('/anggota/import/confirm', fd, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setImportResult(res.data.imported);
      setStep('done');
      toast.success('Import berhasil diselesaikan!');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Import gagal. Semua data dirollback.');
    } finally {
      setConfirming(false);
    }
  };

  const handleReset = () => {
    setFileAnggota(null);
    setFileSimpanan(null);
    setFilePinjaman(null);
    setResult(null);
    setImportResult(null);
    setStep('upload');
    if (refAnggota.current)  refAnggota.current.value  = '';
    if (refSimpanan.current) refSimpanan.current.value = '';
    if (refPinjaman.current) refPinjaman.current.value = '';
  };

  const errors   = result?.errors   || [];
  const warnings = result?.warnings || [];
  const summary  = result?.summary;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Migrasi Anggota Lama</h1>
        <p className="page-subtitle">
          Import data anggota lama koperasi beserta histori simpanan, pinjaman, angsuran, dan pencairan dari file Excel.
        </p>
      </div>

      {/* Step indicator */}
      <div className="card mb-24" style={{ padding: '16px 24px' }}>
        <div style={{ display: 'flex', gap: 0, alignItems: 'center' }}>
          {(['upload', 'preview', 'done'] as const).map((s, i) => (
            <React.Fragment key={s}>
              <div style={{
                display: 'flex', alignItems: 'center', gap: 8,
                color: step === s ? 'var(--primary)' : (
                  (['upload', 'preview', 'done'].indexOf(step) > i) ? 'var(--success)' : 'var(--text-muted)'
                )
              }}>
                <div style={{
                  width: 28, height: 28, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, fontWeight: 700,
                  background: step === s ? 'var(--primary)' : (
                    (['upload', 'preview', 'done'].indexOf(step) > i) ? 'var(--success)' : 'var(--border-color)'
                  ),
                  color: 'white'
                }}>{i + 1}</div>
                <span style={{ fontSize: 13, fontWeight: step === s ? 600 : 400 }}>
                  {s === 'upload' ? 'Upload & Validasi' : s === 'preview' ? 'Preview & Konfirmasi' : 'Selesai'}
                </span>
              </div>
              {i < 2 && <div style={{ flex: 1, height: 2, background: 'var(--border-color)', margin: '0 12px' }} />}
            </React.Fragment>
          ))}
        </div>
      </div>

      {/* ===== STEP: UPLOAD ===== */}
      {step === 'upload' && (
        <div className="card">
          <div className="card-header">
            <h2 className="card-title">Upload File Excel</h2>
          </div>
          <div className="card-body">
            {/* Download template */}
            <div className="card mb-24" style={{ background: 'var(--bg-tertiary)', border: '1px solid var(--border-color)' }}>
              <div style={{ padding: '14px 20px' }}>
                <p style={{ fontSize: 13, marginBottom: 10, color: 'var(--text-secondary)' }}>
                  <HiOutlineInformationCircle style={{ display: 'inline', marginRight: 6 }} />
                  Download template Excel terlebih dahulu untuk memastikan format data benar.
                </p>
                <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                  <button className="btn btn-secondary" style={{ fontSize: 12 }} onClick={() => downloadTemplate('anggota')}>
                    <HiOutlineDownload /> Template 01_data_anggota
                  </button>
                  <button className="btn btn-secondary" style={{ fontSize: 12 }} onClick={() => downloadTemplate('simpanan')}>
                    <HiOutlineDownload /> Template 02_histori_simpanan
                  </button>
                  <button className="btn btn-secondary" style={{ fontSize: 12 }} onClick={() => downloadTemplate('pinjaman')}>
                    <HiOutlineDownload /> Template 03_histori_pinjaman
                  </button>
                </div>
              </div>
            </div>

            <form onSubmit={handleValidate}>
              <div style={{ display: 'grid', gap: 20 }}>
                {/* File 1 */}
                <div className="form-group">
                  <label className="form-label">
                    File 1: 01_data_anggota.xlsx <span style={{ color: 'var(--danger)' }}>*</span>
                  </label>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                    Berisi: nip_nik, no_anggota, nama_lengkap, status_kepegawaian, tanggal_bergabung
                  </p>
                  <input
                    ref={refAnggota}
                    type="file"
                    accept=".xlsx,.xls"
                    className="form-input"
                    onChange={e => setFileAnggota(e.target.files?.[0] || null)}
                  />
                  {fileAnggota && <p style={{ fontSize: 12, color: 'var(--success)', marginTop: 4 }}>✓ {fileAnggota.name}</p>}
                </div>

                {/* File 2 */}
                <div className="form-group">
                  <label className="form-label">
                    File 2: 02_histori_simpanan.xlsx <span style={{ color: 'var(--danger)' }}>*</span>
                  </label>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                    Berisi: nip_nik, jenis (pokok/wajib), periode, nominal, status
                  </p>
                  <input
                    ref={refSimpanan}
                    type="file"
                    accept=".xlsx,.xls"
                    className="form-input"
                    onChange={e => setFileSimpanan(e.target.files?.[0] || null)}
                  />
                  {fileSimpanan && <p style={{ fontSize: 12, color: 'var(--success)', marginTop: 4 }}>✓ {fileSimpanan.name}</p>}
                </div>

                {/* File 3 */}
                <div className="form-group">
                  <label className="form-label">
                    File 3: 03_histori_pinjaman.xlsx <span style={{ color: 'var(--danger)' }}>*</span>
                  </label>
                  <p style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 8 }}>
                    Berisi 3 sheet: PINJAMAN, ANGSURAN, PENCAIRAN
                  </p>
                  <input
                    ref={refPinjaman}
                    type="file"
                    accept=".xlsx,.xls"
                    className="form-input"
                    onChange={e => setFilePinjaman(e.target.files?.[0] || null)}
                  />
                  {filePinjaman && <p style={{ fontSize: 12, color: 'var(--success)', marginTop: 4 }}>✓ {filePinjaman.name}</p>}
                </div>
              </div>

              <div style={{ marginTop: 24 }}>
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={validating || !fileAnggota || !fileSimpanan || !filePinjaman}
                >
                  {validating ? (
                    <><span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> Memvalidasi...</>
                  ) : (
                    <><HiOutlineClipboardList /> Validasi Data</>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===== STEP: PREVIEW ===== */}
      {step === 'preview' && result && (
        <div>
          {/* Summary Card */}
          {summary && (
            <div className="card mb-24">
              <div className="card-header">
                <h2 className="card-title">Ringkasan Data</h2>
              </div>
              <div className="card-body">
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 12 }}>
                  {[
                    { label: 'Anggota',   val: summary.totalAnggota },
                    { label: 'Simpanan',  val: summary.totalSimpanan },
                    { label: 'Pinjaman',  val: summary.totalPinjaman },
                    { label: 'Angsuran',  val: summary.totalAngsuran },
                    { label: 'Pencairan', val: summary.totalPencairan },
                    { label: 'Error',     val: summary.totalErrors,   danger: true },
                    { label: 'Peringatan',val: summary.totalWarnings, warn: true },
                  ].map(item => (
                    <div key={item.label} style={{
                      background: item.danger ? 'rgba(var(--danger-rgb), 0.08)' : item.warn ? 'rgba(var(--warning-rgb), 0.08)' : 'var(--bg-tertiary)',
                      border: `1px solid ${item.danger ? 'var(--danger)' : item.warn ? 'var(--warning)' : 'var(--border-color)'}`,
                      borderRadius: 8, padding: '12px 16px', textAlign: 'center'
                    }}>
                      <div style={{ fontSize: 22, fontWeight: 700, color: item.danger ? 'var(--danger)' : item.warn ? 'var(--warning)' : 'var(--primary)' }}>
                        {item.val}
                      </div>
                      <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>{item.label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Errors */}
          {errors.length > 0 && (
            <div className="card mb-24" style={{ border: '1px solid var(--danger)' }}>
              <div className="card-header" style={{ background: 'rgba(var(--danger-rgb), 0.05)' }}>
                <h2 className="card-title" style={{ color: 'var(--danger)' }}>
                  <HiOutlineXCircle style={{ display: 'inline', marginRight: 8 }} />
                  Error ({errors.length}) — Import tidak dapat dilanjutkan
                </h2>
              </div>
              <div className="card-body" style={{ maxHeight: 350, overflowY: 'auto' }}>
                <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-muted)' }}>File</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-muted)' }}>Sheet</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-muted)' }}>Baris</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-muted)' }}>Field</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-muted)' }}>Pesan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {errors.map((e, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid var(--border-color)', background: i % 2 === 0 ? 'transparent' : 'var(--bg-tertiary)' }}>
                        <td style={{ padding: '5px 8px', color: 'var(--text-secondary)' }}>{e.file || '-'}</td>
                        <td style={{ padding: '5px 8px', color: 'var(--text-secondary)' }}>{e.sheet || '-'}</td>
                        <td style={{ padding: '5px 8px', color: 'var(--text-secondary)' }}>{e.row ? `Baris ${e.row}` : '-'}</td>
                        <td style={{ padding: '5px 8px', fontFamily: 'monospace', color: 'var(--text-secondary)' }}>{e.field || '-'}</td>
                        <td style={{ padding: '5px 8px', color: 'var(--danger)' }}>{e.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Warnings */}
          {warnings.length > 0 && (
            <div className="card mb-24" style={{ border: '1px solid var(--warning)' }}>
              <div className="card-header" style={{ background: 'rgba(var(--warning-rgb), 0.05)' }}>
                <h2 className="card-title" style={{ color: 'var(--warning)' }}>
                  <HiOutlineExclamation style={{ display: 'inline', marginRight: 8 }} />
                  Peringatan ({warnings.length}) — Import masih dapat dilanjutkan
                </h2>
              </div>
              <div className="card-body" style={{ maxHeight: 250, overflowY: 'auto' }}>
                <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <th style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-muted)' }}>File</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-muted)' }}>Sheet</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-muted)' }}>Baris</th>
                      <th style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-muted)' }}>Pesan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {warnings.map((w, i) => (
                      <tr key={i} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '5px 8px', color: 'var(--text-secondary)' }}>{w.file || '-'}</td>
                        <td style={{ padding: '5px 8px', color: 'var(--text-secondary)' }}>{w.sheet || '-'}</td>
                        <td style={{ padding: '5px 8px', color: 'var(--text-secondary)' }}>{w.row ? `Baris ${w.row}` : '-'}</td>
                        <td style={{ padding: '5px 8px', color: 'var(--warning)' }}>{w.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tidak ada error */}
          {errors.length === 0 && (
            <div className="card mb-24" style={{ border: '1px solid var(--success)', background: 'rgba(var(--success-rgb), 0.04)' }}>
              <div style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 12 }}>
                <HiOutlineCheckCircle style={{ fontSize: 24, color: 'var(--success)', flexShrink: 0 }} />
                <div>
                  <p style={{ fontWeight: 600, color: 'var(--success)', marginBottom: 2 }}>Validasi Berhasil!</p>
                  <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                    Tidak ada error ditemukan. Data siap untuk diimport ke database.
                    {warnings.length > 0 && ` Terdapat ${warnings.length} peringatan yang perlu Anda review sebelum melanjutkan.`}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Preview sample data */}
          {result.preview && result.preview.anggota?.length > 0 && (
            <div className="card mb-24">
              <div className="card-header">
                <h2 className="card-title">Preview Data Anggota (5 pertama)</h2>
              </div>
              <div className="card-body" style={{ overflowX: 'auto' }}>
                <table style={{ width: '100%', fontSize: 12, borderCollapse: 'collapse' }}>
                  <thead>
                    <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                      {['No Anggota', 'NIP/NIK', 'Nama Lengkap', 'Status', 'Tgl Bergabung'].map(h => (
                        <th key={h} style={{ textAlign: 'left', padding: '6px 8px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>{h}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {result.preview.anggota.map((a: any, i: number) => (
                      <tr key={i} style={{ borderBottom: '1px solid var(--border-color)' }}>
                        <td style={{ padding: '5px 8px' }}>{a.no_anggota}</td>
                        <td style={{ padding: '5px 8px' }}>{a.nip_nik}</td>
                        <td style={{ padding: '5px 8px' }}>{a.nama_lengkap}</td>
                        <td style={{ padding: '5px 8px' }}>{a.status_kepegawaian}</td>
                        <td style={{ padding: '5px 8px' }}>{a.tanggal_bergabung}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Action buttons */}
          <div style={{ display: 'flex', gap: 12, justifyContent: 'space-between' }}>
            <button className="btn btn-secondary" onClick={handleReset}>
              <HiOutlineRefresh /> Upload Ulang
            </button>
            <div style={{ display: 'flex', gap: 12 }}>
              {result.canConfirm && (
                <button
                  className="btn btn-primary"
                  onClick={handleConfirm}
                  disabled={confirming}
                >
                  {confirming ? (
                    <><span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} /> Menyimpan...</>
                  ) : (
                    <><HiOutlineCheckCircle /> Konfirmasi & Import</>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ===== STEP: DONE ===== */}
      {step === 'done' && importResult && (
        <div className="card" style={{ border: '1px solid var(--success)' }}>
          <div className="card-body" style={{ textAlign: 'center', padding: 40 }}>
            <HiOutlineCheckCircle style={{ fontSize: 60, color: 'var(--success)', marginBottom: 16 }} />
            <h2 style={{ color: 'var(--success)', marginBottom: 8 }}>Import Berhasil!</h2>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>Semua data telah berhasil disimpan ke database.</p>
            <div style={{ display: 'inline-grid', gridTemplateColumns: 'auto auto', gap: '8px 24px', textAlign: 'left', marginBottom: 32 }}>
              {Object.entries(importResult).map(([key, val]) => (
                <React.Fragment key={key}>
                  <span style={{ color: 'var(--text-muted)', fontSize: 13, textTransform: 'capitalize' }}>{key}:</span>
                  <span style={{ fontWeight: 600 }}>{val as any} record</span>
                </React.Fragment>
              ))}
            </div>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button className="btn btn-secondary" onClick={handleReset}>Import Lagi</button>
              <a href="/anggota" className="btn btn-primary">Lihat Daftar Anggota</a>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MigrasiAnggotaPage;
