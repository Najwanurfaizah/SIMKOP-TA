import React from 'react';
import ApprovalStamp from './ApprovalStamp';

export interface FormulirData {
  nama_lengkap?: string | null;
  jenis_kelamin?: string | null;
  nip_nik?: string | null;
  tempat_lahir?: string | null;
  tanggal_lahir?: string | null;
  status_kepegawaian?: string | null;
  pangkat_golongan?: string | null;
  alamat?: string | null;
  no_telepon?: string | null;
  no_hp?: string | null;
  unit_kerja?: string | null;
  no_anggota?: string | null;
  tanggal_bergabung?: string | Date | null;
  tanggal_daftar?: string | Date | null;
}

export interface FormulirPrintableProps {
  form?: FormulirData | null;
  isApproved?: boolean;
  approvedAt?: string | Date | null;
  mode?: 'print-only' | 'screen-preview' | 'both';
}

const FormulirPrintable: React.FC<FormulirPrintableProps> = ({
  form,
  isApproved = true,
  approvedAt,
  mode = 'print-only'
}) => {
  const formatDate = (dateString?: string | Date | null): string => {
    if (!dateString) return '';
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

    if (typeof dateString === 'string' && /^\d{4}-\d{2}-\d{2}/.test(dateString)) {
      const parts = dateString.substring(0, 10).split('-');
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      if (!isNaN(year) && !isNaN(month) && !isNaN(day) && month >= 0 && month <= 11) {
        return `${day} ${months[month]} ${year}`;
      }
    }

    const date = new Date(dateString);
    if (isNaN(date.getTime())) return '';
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  };

  const today = new Date();
  const todayFormatted = `${today.getDate()} ${['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][today.getMonth()]} ${today.getFullYear()}`;

  // Tanggal mulai keanggotaan menggunakan tanggal_bergabung (bukan tanggal_daftar)
  const tanggalMulai = form?.tanggal_bergabung 
    ? formatDate(form.tanggal_bergabung) 
    : todayFormatted;

  const font = '"Times New Roman", Times, serif';
  const tdStyle = { padding: '2px 0', verticalAlign: 'top' as const };

  const renderDocument = () => (
    <>
        {/* KOP SURAT */}
        <table style={{ width: '100%', marginBottom: 0 }}>
          <tbody>
            <tr>
              <td style={{ width: 90, verticalAlign: 'middle', padding: 0 }}>
                <img src="/logo.png" alt="Logo Koperasi" style={{ width: 80, height: 80, objectFit: 'contain', display: 'block' }} />
              </td>
              <td style={{ textAlign: 'center', verticalAlign: 'middle', padding: 0, fontFamily: font }}>
                <div style={{ fontSize: 15, fontWeight: 'bold' }}>KOPERASI PEGAWAI NEGERI FAKULTAS TEKNIK</div>
                <div style={{ fontSize: 15, fontWeight: 'bold' }}>UNIVERSITAS ANDALAS</div>
                <div style={{ fontSize: 10 }}>Badan Hukum No. 1785/BH-XVII/1988, Tgl. 27 Oktober 1988</div>
                <div style={{ fontSize: 10 }}>Kampus Limau Manih, Padang – Sumatera Barat, Kode Pos 25163</div>
              </td>
            </tr>
          </tbody>
        </table>
        <div style={{ borderTop: '3px solid black', marginBottom: 1 }}></div>
        <div style={{ borderTop: '1.5px solid black', marginBottom: 12 }}></div>

        <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: 14, marginBottom: 14, fontFamily: font, textDecoration: 'underline' }}>
          FORMULIR PENDAFTARAN ANGGOTA
        </div>

        <div style={{ marginBottom: 6, fontFamily: font }}>Yang bertanda tangan di bawah ini:</div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: font, marginLeft: 20, marginBottom: 8 }}>
          <tbody>
            <tr>
              <td style={{ ...tdStyle, width: '28%' }}>Nama lengkap</td>
              <td style={{ ...tdStyle, width: '3%' }}>:</td>
              <td style={tdStyle}>{form?.nama_lengkap || '.......................................................................'}</td>
            </tr>
            <tr>
              <td style={tdStyle}>Jenis Kelamin</td>
              <td style={tdStyle}>:</td>
              <td style={tdStyle}>
                {form?.jenis_kelamin === 'L' ? 'Laki-laki' : form?.jenis_kelamin === 'P' ? 'Perempuan' : '.......................................................................'}
              </td>
            </tr>
            <tr>
              <td style={tdStyle}>NIP / NIK</td>
              <td style={tdStyle}>:</td>
              <td style={tdStyle}>{form?.nip_nik || '.......................................................................'}</td>
            </tr>
            <tr>
              <td style={tdStyle}>Tempat / Tanggal Lahir</td>
              <td style={tdStyle}>:</td>
              <td style={tdStyle}>
                {form?.tempat_lahir ? `${form.tempat_lahir}, ${formatDate(form.tanggal_lahir)}` : '.......................................................................'}
              </td>
            </tr>
            <tr>
              <td style={tdStyle}>Status Kepegawaian</td>
              <td style={tdStyle}>:</td>
              <td style={tdStyle}>
                {form?.status_kepegawaian === 'pns' ? 'PNS' : form?.status_kepegawaian === 'non_pns' ? 'Non-PNS' : '-'}
              </td>
            </tr>
            <tr>
              <td style={tdStyle}>Pangkat / golongan</td>
              <td style={tdStyle}>:</td>
              <td style={tdStyle}>{form?.pangkat_golongan || '-'}</td>
            </tr>
            <tr>
              <td style={tdStyle}>Alamat rumah</td>
              <td style={tdStyle}>:</td>
              <td style={tdStyle}>{form?.alamat || '.......................................................................'}</td>
            </tr>
            <tr>
              <td style={tdStyle}></td>
              <td style={tdStyle}>:</td>
              <td style={tdStyle}>.......................................................................</td>
            </tr>
            <tr>
              <td style={tdStyle}>No. Telp. / HP</td>
              <td style={tdStyle}>:</td>
              <td style={tdStyle}>{form?.no_hp || form?.no_telepon || '.......................................................................'}</td>
            </tr>
            <tr>
              <td style={tdStyle}>Unit Kerja</td>
              <td style={tdStyle}>:</td>
              <td style={tdStyle}>{form?.unit_kerja || '.......................................................................'}</td>
            </tr>
          </tbody>
        </table>

        <div style={{ marginBottom: 6, fontFamily: font }}>Secara sukarela mendaftarkan diri menjadi Anggota mulai :</div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: font, marginLeft: 40, marginBottom: 8 }}>
          <tbody>
            <tr>
              <td style={{ ...tdStyle, width: '22%' }}>Tanggal</td>
              <td style={{ ...tdStyle, width: '3%' }}>:</td>
              <td style={tdStyle}>{tanggalMulai}</td>
            </tr>
            <tr>
              <td style={tdStyle}>Nomor Anggota</td>
              <td style={tdStyle}>:</td>
              <td style={tdStyle}>{form?.no_anggota || '........................ (diisi KPN F. Teknik)'}</td>
            </tr>
            <tr>
              <td style={tdStyle}>Simpanan Pokok</td>
              <td style={tdStyle}>:</td>
              <td style={tdStyle}>Rp. 100.000,-</td>
            </tr>
            <tr>
              <td style={tdStyle}>Simpanan Wajib</td>
              <td style={tdStyle}>:</td>
              <td style={tdStyle}>Rp. 50.000,- / bulan</td>
            </tr>
          </tbody>
        </table>

        <div style={{ marginBottom: 4, fontFamily: font }}>Setelah menjadi anggota KPN Fakultas Teknik Universitas Andalas saya menyatakan</div>
        <div style={{ marginBottom: 4, fontFamily: font }}>diri sanggup :</div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: font, marginBottom: 10 }}>
          <tbody>
            <tr>
              <td style={{ ...tdStyle, width: 25, paddingLeft: 5 }}>1.</td>
              <td style={tdStyle}>Menaati Anggaran Dasar KPN Fakultas Teknik Universitas Andalas;</td>
            </tr>
            <tr>
              <td style={{ ...tdStyle, paddingLeft: 5 }}>2.</td>
              <td style={tdStyle}>Menaati Anggaran Rumah KPN Fakultas Teknik Universitas Andalas;</td>
            </tr>
            <tr>
              <td style={{ ...tdStyle, paddingLeft: 5 }}>3.</td>
              <td style={tdStyle}>Menaati Peraturan Khusus KPN Fakultas Teknik Universitas Andalas;</td>
            </tr>
            <tr>
              <td style={{ ...tdStyle, paddingLeft: 5 }}>4.</td>
              <td style={tdStyle}>Secara aktif memajukan KPN Fakultas Teknik Universitas Andalas;</td>
            </tr>
          </tbody>
        </table>

        {/* PERSETUJUAN ELEKTRONIK */}
        <table style={{ width: '100%', fontFamily: font }}>
          <tbody>
            <tr>
              <td style={{ width: '58%' }}></td>
              <td style={{ textAlign: 'center' }}>
                <div>Padang, {todayFormatted}</div>
                <div style={{ marginBottom: 8 }}>Pemohon,</div>
                <div style={{ minHeight: 56, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '4px 0' }}>
                  {isApproved && (
                    <ApprovalStamp
                      label="Disetujui secara elektronik"
                      date={approvedAt || form?.tanggal_daftar || form?.tanggal_bergabung || today}
                      compact
                    />
                  )}
                </div>
                <div style={{ marginTop: 6 }}>( {form?.nama_lengkap || '...................................'} )</div>
              </td>
            </tr>
          </tbody>
        </table>

        <div style={{ marginTop: 14, paddingTop: 6, borderTop: '1px dashed #999', fontSize: 10, fontStyle: 'italic', textAlign: 'center', fontFamily: font, color: '#444' }}>
          Dokumen ini disetujui secara elektronik melalui sistem SIMKOP FT UNAND dan sah tanpa tanda tangan basah.
        </div>
    </>
  );

  return (
    <>
      {(mode === 'screen-preview' || mode === 'both') && (
        <div className="formulir-screen-preview">
          {renderDocument()}
        </div>
      )}

      {(mode === 'print-only' || mode === 'both') && (
        <div className="print-only" id="formulir-cetak">
          {renderDocument()}
        </div>
      )}

      <style>{`
        .print-only { display: none; }
        .formulir-screen-preview {
          background: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          padding: 28px 34px;
          color: #000000;
          font-family: 'Times New Roman', Times, serif;
          font-size: 13px;
          line-height: 1.4;
          box-shadow: 0 2px 10px rgba(0, 0, 0, 0.06);
        }
        .formulir-screen-preview table {
          border: none !important;
          border-collapse: collapse !important;
        }
        .formulir-screen-preview td {
          border: none !important;
          height: auto !important;
          padding: 2px 0 !important;
          font-size: 13px !important;
          line-height: 1.4 !important;
          color: #000000 !important;
        }
        @media print {
          * { margin: 0; padding: 0; }
          body { background: white !important; }
          .auth-layout, .dashboard-layout, .main-content { 
            background: white !important; 
            padding: 0 !important; 
            margin: 0 !important; 
          }
          .sidebar, .topbar, .screen-only, .modal-backdrop, .formulir-screen-preview { display: none !important; }
          .print-only { 
            display: block !important; 
            width: 100%;
            padding: 12mm 18mm 10mm 18mm;
            font-family: 'Times New Roman', Times, serif;
            font-size: 12px;
            color: black;
            box-sizing: border-box;
            background: white !important;
          }
          .print-only table { border: none !important; border-collapse: collapse !important; }
          .print-only td {
            border: none !important;
            height: auto !important;
            padding: 2px 0 !important;
            font-size: 12px !important;
            line-height: 1.35 !important;
            color: black !important;
          }
          .print-only img { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          @page { size: A4; margin: 0; }
        }
      `}</style>
    </>
  );
};

export default FormulirPrintable;
