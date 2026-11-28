import React from 'react';
import ApprovalStamp from './ApprovalStamp';
import './FormulirPinjamanPrintable.css';

export interface FormulirPinjamanAnggota {
  nama_lengkap?: string | null;
  nip_nik?: string | null;
  pangkat_golongan?: string | null;
  alamat?: string | null;
  no_hp?: string | null;
  unit_kerja?: string | null;
  jabatan?: string | null;
  bank?: string | null;
  no_rekening?: string | null;
}

export interface FormulirPinjamanApprover {
  user_id?: number | string;
  nama_lengkap?: string | null;
  email?: string | null;
  anggota?: {
    nama_lengkap?: string | null;
    nip_nik?: string | null;
  } | null;
}

export interface FormulirPinjamanData {
  nomor_pinjaman?: string | null;
  jumlah_pinjaman?: number | string | null;
  jenis_pinjaman?: 'pertama' | 'berikutnya' | 'perpanjangan' | string | null;
  tenor?: number | null;
  tujuan?: string | null;
  status?: string | null;
  tanggal_pengajuan?: string | null;
  tanggal_persetujuan?: string | null;
  catatan_bendahara?: string | null;
  catatan_ketua?: string | null;
  pinjaman_sebelumnya_id?: number | string | null;
  sisa_pinjaman_lama?: number | string | null;
  dana_risiko?: number | string | null;
  jumlah_ditransfer?: number | string | null;
  pinjaman_sebelumnya?: {
    pinjaman_id?: number | string;
    nomor_pinjaman?: string;
  } | null;
  anggota?: FormulirPinjamanAnggota | null;
  approver?: FormulirPinjamanApprover | null;
  ketua?: {
    nama_lengkap?: string | null;
    nip_nik?: string | null;
  } | null;
  pencairan?: {
    jumlah_pencairan?: number | string | null;
    bank_tujuan?: string | null;
    no_rekening_tujuan?: string | null;
  } | null;
}

export interface FormulirPinjamanPrintableProps {
  pinjaman?: FormulirPinjamanData | null;
  ketuaNamePreview?: string | null;
  ketuaNipPreview?: string | null;
  mode?: 'print-only' | 'screen-preview' | 'both';
}

export function terbilang(n: number | string | null | undefined): string {
  const num = typeof n === 'string' ? parseFloat(n) : n;
  if (!num || isNaN(num) || num === 0) return 'Nol Rupiah';
  
  const satuan = ['', 'Satu', 'Dua', 'Tiga', 'Empat', 'Lima', 'Enam', 'Tujuh', 'Delapan', 'Sembilan', 'Sepuluh', 'Sebelas'];

  function bilang(angka: number): string {
    if (angka < 12) return satuan[angka];
    if (angka < 20) return bilang(angka - 10) + ' Belas';
    if (angka < 100) return bilang(Math.floor(angka / 10)) + ' Puluh' + (angka % 10 > 0 ? ' ' + bilang(angka % 10) : '');
    if (angka < 200) return 'Seratus' + (angka - 100 > 0 ? ' ' + bilang(angka - 100) : '');
    if (angka < 1000) return bilang(Math.floor(angka / 100)) + ' Ratus' + (angka % 100 > 0 ? ' ' + bilang(angka % 100) : '');
    if (angka < 2000) return 'Seribu' + (angka - 1000 > 0 ? ' ' + bilang(angka - 1000) : '');
    if (angka < 1000000) return bilang(Math.floor(angka / 1000)) + ' Ribu' + (angka % 1000 > 0 ? ' ' + bilang(angka % 1000) : '');
    if (angka < 1000000000) return bilang(Math.floor(angka / 1000000)) + ' Juta' + (angka % 1000000 > 0 ? ' ' + bilang(angka % 1000000) : '');
    if (angka < 1000000000000) return bilang(Math.floor(angka / 1000000000)) + ' Miliar' + (angka % 1000000000 > 0 ? ' ' + bilang(angka % 1000000000) : '');
    return angka.toString();
  }

  const hasil = bilang(Math.floor(Math.abs(num))).trim();
  return `${hasil} Rupiah`;
}

const FormulirPinjamanPrintable: React.FC<FormulirPinjamanPrintableProps> = ({
  pinjaman,
  ketuaNamePreview,
  ketuaNipPreview,
  mode = 'both'
}) => {
  const formatDate = (dateString?: string | null): string => {
    if (!dateString) {
      const now = new Date();
      const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
      return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;
    }
    const date = new Date(dateString);
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
  };

  const formatBulanTahun = (dateString?: string | null, addMonths = 1): string => {
    const d = dateString ? new Date(dateString) : new Date();
    d.setMonth(d.getMonth() + addMonths);
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return `${months[d.getMonth()]} ${d.getFullYear()}`;
  };

  const formatRupiah = (num?: number | string | null) => {
    const val = typeof num === 'string' ? parseFloat(num) : num;
    return new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0 }).format(val || 0);
  };

  const fontStyle = '"Times New Roman", Times, serif';
  const baseTdStyle: React.CSSProperties = { 
    padding: '2px 0', 
    verticalAlign: 'top', 
    fontSize: '13px' 
  };

  const isDisetujui = pinjaman?.status === 'disetujui_ketua' || pinjaman?.status === 'dicairkan' || pinjaman?.status === 'selesai';

  // Prioritaskan approver historis dari database; preview ketua aktif HANYA boleh tampil saat belum disetujui (status 'ditinjau')
  const approverName = pinjaman?.approver?.anggota?.nama_lengkap
    || pinjaman?.approver?.nama_lengkap
    || pinjaman?.ketua?.nama_lengkap;

  const approverNip = pinjaman?.approver?.anggota?.nip_nik
    || pinjaman?.ketua?.nip_nik;

  const ketuaName = isDisetujui
    ? approverName
    : (approverName || ketuaNamePreview);

  const ketuaNip = isDisetujui
    ? approverNip
    : (approverNip || ketuaNipPreview);

  const tenor = pinjaman?.tenor || 10;
  const jumlahPinjaman = typeof pinjaman?.jumlah_pinjaman === 'string' ? parseFloat(pinjaman.jumlah_pinjaman) : (pinjaman?.jumlah_pinjaman || 0);
  const terbilangStr = terbilang(jumlahPinjaman);
  const tglPengajuanFormatted = formatDate(pinjaman?.tanggal_pengajuan);
  const bulanPotonganMulai = formatBulanTahun(pinjaman?.tanggal_pengajuan, 1);

  const renderContent = () => (
    <div className="formulir-pinjaman-document" style={{ fontFamily: fontStyle }}>
      {/* KOP SURAT */}
      <table style={{ width: '100%', marginBottom: 0 }}>
        <tbody>
          <tr>
            <td style={{ width: 85, verticalAlign: 'middle', padding: 0 }}>
              <img src="/logo.png" alt="Logo Koperasi" style={{ width: 75, height: 75, objectFit: 'contain' }} />
            </td>
            <td style={{ textAlign: 'center', verticalAlign: 'middle', padding: 0, fontFamily: fontStyle }}>
              <div style={{ fontSize: '15px', fontWeight: 'bold', letterSpacing: '0.5px' }}>
                KOPERASI PEGAWAI NEGERI FAKULTAS TEKNIK
              </div>
              <div style={{ fontSize: '15px', fontWeight: 'bold', letterSpacing: '0.5px' }}>
                UNIVERSITAS ANDALAS
              </div>
              <div style={{ fontSize: '10.5px', marginTop: 2 }}>
                Badan Hukum No. 1785/BH-XVII/1988, Tgl. 27 Oktober 1988
              </div>
              <div style={{ fontSize: '10.5px' }}>
                Kampus Limau Manih, Padang {'\u2013'} Sumatera Barat, Kode Pos 25163
              </div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* DOUBLE LINE SEPARATOR */}
      <div style={{ borderTop: '3px solid black', marginTop: 6, marginBottom: 1.5 }}></div>
      <div style={{ borderTop: '1px solid black', marginBottom: 14 }}></div>

      {/* TITLE */}
      <div style={{ textAlign: 'center', fontWeight: 'bold', fontSize: '15px', marginBottom: 14, fontFamily: fontStyle, letterSpacing: '0.5px', lineHeight: 1.3 }}>
        {pinjaman?.jenis_pinjaman === 'pertama' ? (
          <>
            FORMULIR PERMOHONAN PINJAMAN PERTAMA<br />
            ANGGOTA BARU
          </>
        ) : pinjaman?.jenis_pinjaman === 'perpanjangan' ? (
          <>FORMULIR PERMOHONAN PERPANJANGAN PINJAMAN</>
        ) : (
          <>FORMULIR PERMOHONAN PINJAMAN</>
        )}
      </div>

      {/* SECTION PEMOHON */}
      <div style={{ marginBottom: 6, fontFamily: fontStyle, fontSize: '13px' }}>Yang bertanda tangan di bawah ini:</div>

      <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: fontStyle, marginLeft: 20, marginBottom: 10 }}>
        <tbody>
          <tr>
            <td style={{ ...baseTdStyle, width: '26%' }}>Nama lengkap</td>
            <td style={{ ...baseTdStyle, width: '3%' }}>:</td>
            <td style={{ ...baseTdStyle, fontWeight: 600 }}>{pinjaman?.anggota?.nama_lengkap || '.......................................................................'}</td>
          </tr>
          <tr>
            <td style={baseTdStyle}>NIP / NIK</td>
            <td style={baseTdStyle}>:</td>
            <td style={baseTdStyle}>{pinjaman?.anggota?.nip_nik || '.......................................................................'}</td>
          </tr>
          <tr>
            <td style={baseTdStyle}>Pangkat / golongan</td>
            <td style={baseTdStyle}>:</td>
            <td style={baseTdStyle}>{pinjaman?.anggota?.pangkat_golongan || '.......................................................................'}</td>
          </tr>
          <tr>
            <td style={baseTdStyle}>Alamat rumah</td>
            <td style={baseTdStyle}>:</td>
            <td style={baseTdStyle}>{pinjaman?.anggota?.alamat || '.......................................................................'}</td>
          </tr>
          <tr>
            <td style={baseTdStyle}>No. Telp. / HP</td>
            <td style={baseTdStyle}>:</td>
            <td style={baseTdStyle}>{pinjaman?.anggota?.no_hp || '.......................................................................'}</td>
          </tr>
          <tr>
            <td style={baseTdStyle}>Unit Kerja</td>
            <td style={baseTdStyle}>:</td>
            <td style={baseTdStyle}>{pinjaman?.anggota?.unit_kerja || '.......................................................................'}</td>
          </tr>
        </tbody>
      </table>

      {/* PERMOHONAN PARAGRAPH */}
      <div style={{ textAlign: 'justify', marginBottom: 10, fontFamily: fontStyle, fontSize: '13px', lineHeight: 1.5 }}>
        Dengan ini mengajukan {pinjaman?.jenis_pinjaman === 'perpanjangan' ? 'perpanjangan pinjaman' : 'pinjaman'} Koperasi Pegawai Republik Indonesia (KPRI) Fakultas Teknik sebesar{' '}
        <strong>Rp. {formatRupiah(jumlahPinjaman)}</strong> ({terbilangStr}), dengan potongan mulai bulan{' '}
        <strong>{bulanPotonganMulai}</strong> dengan masa Pinjaman:{' '}
        {[10, 20, 30, 40].map((t, idx) => (
          <span key={t}>
            <span
              style={{
                display: 'inline-block',
                padding: '0 4px',
                borderRadius: '50%',
                border: tenor === t ? '1.5px solid #000' : 'none',
                fontWeight: tenor === t ? 'bold' : 'normal'
              }}
            >
              {t}
            </span>
            {idx < 3 ? ', ' : ' '}
          </span>
        ))}
        <span>{'bulan *) /lingkari salah satu. '}</span>
        {pinjaman?.jenis_pinjaman === 'perpanjangan' && pinjaman.jumlah_ditransfer !== undefined && pinjaman.jumlah_ditransfer !== null && (
          <span>
            Pencairan bersih yang ditransfer setelah pelunasan pinjaman lama (Rp. {formatRupiah(pinjaman.sisa_pinjaman_lama)}) dan dana risiko 1% (Rp. {formatRupiah(pinjaman.dana_risiko)}) adalah sebesar <strong>Rp. {formatRupiah(pinjaman.jumlah_ditransfer)}</strong>.
          </span>
        )}
        {pinjaman?.jenis_pinjaman === 'pertama' && (
          <span>
            Pinjaman di transfer melalui Bank{' '}
            <strong>{pinjaman?.anggota?.bank || pinjaman?.pencairan?.bank_tujuan || '.....................'}</strong>{' '}
            dengan Nomor Rekening{' '}
            <strong>{pinjaman?.anggota?.no_rekening || pinjaman?.pencairan?.no_rekening_tujuan || '...........................................'}</strong>{' '}
            ({pinjaman?.anggota?.bank || pinjaman?.pencairan?.bank_tujuan || 'Bank'}).
          </span>
        )}
      </div>

      {/* KEPERLUAN */}
      <div style={{ marginBottom: 4, fontFamily: fontStyle, fontSize: '13px' }}>Untuk Keperluan:</div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: fontStyle, marginLeft: 15, marginBottom: 10 }}>
        <tbody>
          <tr>
            <td style={{ ...baseTdStyle, width: 25 }}>1.</td>
            <td style={{ ...baseTdStyle, fontStyle: pinjaman?.tujuan ? 'normal' : 'italic' }}>
              {pinjaman?.tujuan || '...........................................................................................................................'}
            </td>
          </tr>
          <tr>
            <td style={{ ...baseTdStyle, width: 25 }}>2.</td>
            <td style={baseTdStyle}>...........................................................................................................................</td>
          </tr>
        </tbody>
      </table>

      {/* KETENTUAN */}
      <div style={{ marginBottom: 4, fontFamily: fontStyle, fontSize: '13px' }}>
        Dengan ketentuan yang berlaku pada Koperasi Pegawai Negeri Fakultas Teknik Universitas Andalas:
      </div>
      <table style={{ width: '100%', borderCollapse: 'collapse', fontFamily: fontStyle, marginBottom: 10 }}>
        <tbody>
          <tr>
            <td style={{ ...baseTdStyle, width: 25, textAlign: 'center' }}>1.</td>
            <td style={baseTdStyle}>
              Besar pinjaman ditentukan berdasarkan banyaknya pinjaman dan jumlah dana yang disahkan oleh Ketua/ Pengurus serta disesuaikan dengan jumlah gaji yang diterima.
            </td>
          </tr>
          <tr>
            <td style={{ ...baseTdStyle, textAlign: 'center' }}>2.</td>
            <td style={baseTdStyle}>Menerima besarnya jumlah pinjaman yang disetujui.</td>
          </tr>
          <tr>
            <td style={{ ...baseTdStyle, textAlign: 'center' }}>3.</td>
            <td style={baseTdStyle}>Pinjaman dapat diperpanjang apabila anggota sudah melunasi minimal 3 kali angsuran.</td>
          </tr>
          <tr>
            <td style={{ ...baseTdStyle, textAlign: 'center' }}>4.</td>
            <td style={baseTdStyle}>Jasa pinjaman adalah 0.8% per bulan.</td>
          </tr>
        </tbody>
      </table>

      <div style={{ marginBottom: 12, fontFamily: fontStyle, fontSize: '13px' }}>
        Demikian Permohonan ini saya ajukan, agar dapat dipertimbangkan.
      </div>

      {/* PERSETUJUAN ELEKTRONIK PEMOHON */}
      <table style={{ width: '100%', fontFamily: fontStyle, marginBottom: 14 }}>
        <tbody>
          <tr>
            <td style={{ width: '55%' }}></td>
            <td style={{ textAlign: 'center', width: '45%' }}>
              <div>Padang, {tglPengajuanFormatted}</div>
              <div style={{ marginBottom: 6 }}>Pemohon,</div>
              <div style={{ minHeight: 54, display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '4px 0' }}>
                <ApprovalStamp
                  label="Disetujui secara elektronik"
                  date={pinjaman?.tanggal_pengajuan}
                  compact
                />
              </div>
              <div style={{ fontWeight: 600, marginTop: 4 }}>( {pinjaman?.anggota?.nama_lengkap || '...........................................'} )</div>
            </td>
          </tr>
        </tbody>
      </table>

      {/* HORIZONTAL SEPARATOR */}
      <div style={{ borderTop: '1.5px solid black', marginBottom: 12 }}></div>

      {/* CATATAN PENGURUS & KEPUTUSAN KETUA */}
      <table style={{ width: '100%', fontFamily: fontStyle, borderCollapse: 'collapse' }}>
        <tbody>
          <tr>
            {/* SISI KIRI: BENDAHARA */}
            <td style={{ width: '50%', verticalAlign: 'top', paddingRight: 16 }}>
              <div style={{ fontWeight: 'bold', marginBottom: 6, fontSize: '13px' }}>Catatan Pengurus</div>
              <div
                style={{
                  minHeight: 50,
                  fontSize: '12px',
                  lineHeight: 1.4,
                  borderBottom: '1px dotted #888',
                  marginBottom: 8,
                  paddingBottom: 4,
                  fontStyle: pinjaman?.catatan_bendahara ? 'normal' : 'italic',
                  color: pinjaman?.catatan_bendahara ? '#000' : '#777'
                }}
              >
                {pinjaman?.catatan_bendahara || '...........................................................................................................'}
              </div>

              {pinjaman?.jenis_pinjaman === 'pertama' ? (
                <table style={{ width: '100%', fontSize: '12.5px', marginBottom: 8 }}>
                  <tbody>
                    <tr>
                      <td style={{ padding: '2px 0', width: '52%' }}>Pinjaman Baru</td>
                      <td style={{ padding: '2px 0', width: '6%' }}>Rp.</td>
                      <td style={{ padding: '2px 0', textAlign: 'right', fontWeight: 600 }}>{formatRupiah(jumlahPinjaman)}</td>
                    </tr>
                  </tbody>
                </table>
              ) : pinjaman?.jenis_pinjaman === 'perpanjangan' ? (
                <table style={{ width: '100%', fontSize: '12.5px', marginBottom: 8 }}>
                  <tbody>
                    <tr>
                      <td style={{ padding: '2px 0', width: '52%' }}>Pinjaman Baru</td>
                      <td style={{ padding: '2px 0', width: '6%' }}>Rp.</td>
                      <td style={{ padding: '2px 0', textAlign: 'right', fontWeight: 600 }}>{formatRupiah(jumlahPinjaman)}</td>
                    </tr>
                    <tr>
                      <td style={{ padding: '2px 0' }}>Sisa Pinjaman lama</td>
                      <td style={{ padding: '2px 0' }}>Rp.</td>
                      <td style={{ padding: '2px 0', textAlign: 'right' }}>{formatRupiah(pinjaman?.sisa_pinjaman_lama)}</td>
                    </tr>
                    <tr>
                      <td style={{ padding: '2px 0' }}>Dana Risiko (1%)</td>
                      <td style={{ padding: '2px 0' }}>Rp.</td>
                      <td style={{ padding: '2px 0', textAlign: 'right' }}>{formatRupiah(pinjaman?.dana_risiko)}</td>
                    </tr>
                    <tr style={{ borderTop: '1px solid #000' }}>
                      <td style={{ padding: '3px 0', fontWeight: 'bold' }}>Jumlah yang di Transfer</td>
                      <td style={{ padding: '3px 0', fontWeight: 'bold' }}>Rp.</td>
                      <td style={{ padding: '3px 0', textAlign: 'right', fontWeight: 'bold' }}>
                        {formatRupiah(pinjaman?.jumlah_ditransfer ?? pinjaman?.pencairan?.jumlah_pencairan ?? jumlahPinjaman)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              ) : (
                <table style={{ width: '100%', fontSize: '12.5px', marginBottom: 8 }}>
                  <tbody>
                    <tr>
                      <td style={{ padding: '2px 0', width: '52%' }}>Pinjaman Baru</td>
                      <td style={{ padding: '2px 0', width: '6%' }}>Rp.</td>
                      <td style={{ padding: '2px 0', textAlign: 'right', fontWeight: 600 }}>{formatRupiah(jumlahPinjaman)}</td>
                    </tr>
                    <tr>
                      <td style={{ padding: '2px 0' }}>Sisa Pinjaman lama</td>
                      <td style={{ padding: '2px 0' }}>Rp.</td>
                      <td style={{ padding: '2px 0', textAlign: 'right' }}>0</td>
                    </tr>
                    <tr style={{ borderTop: '1px solid #000' }}>
                      <td style={{ padding: '3px 0', fontWeight: 'bold' }}>Jumlah yang di Transfer</td>
                      <td style={{ padding: '3px 0', fontWeight: 'bold' }}>Rp.</td>
                      <td style={{ padding: '3px 0', textAlign: 'right', fontWeight: 'bold' }}>
                        {formatRupiah(pinjaman?.pencairan?.jumlah_pencairan || jumlahPinjaman)}
                      </td>
                    </tr>
                  </tbody>
                </table>
              )}

              <div style={{ fontSize: '11px', fontStyle: 'italic', marginTop: 4 }}>
                Diisi oleh bendahara koperasi dan tanda tangan
              </div>
            </td>

            {/* SISI KANAN: KETUA */}
            <td style={{ width: '50%', verticalAlign: 'top', textAlign: 'center', paddingLeft: 16 }}>
              <div style={{ fontSize: '13px', marginBottom: 4 }}>Disetujui,</div>
              <div style={{ fontSize: '13px', fontWeight: 'bold', marginBottom: 4 }}>Ketua KPRI Fakultas Teknik</div>

              <div
                style={{
                  minHeight: 70,
                  position: 'relative',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  margin: '6px 0'
                }}
              >
                {isDisetujui ? (
                  <ApprovalStamp
                    label="Disetujui secara elektronik"
                    date={pinjaman?.tanggal_persetujuan}
                    compact
                  />
                ) : (
                  <div
                    style={{
                      border: '1px dashed #aaa',
                      borderRadius: 4,
                      width: '80%',
                      padding: '14px 8px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '11px',
                      color: '#888'
                    }}
                  >
                    ( Menunggu Persetujuan Ketua )
                  </div>
                )}
              </div>

              {ketuaName ? (
                <div style={{ marginTop: 4 }}>
                  <div style={{ fontSize: '13px', fontWeight: 600 }}>( {ketuaName} )</div>
                  {ketuaNip && (
                    <div style={{ fontSize: '12px', marginTop: 2 }}>NIP/NIK: {ketuaNip}</div>
                  )}
                </div>
              ) : (
                <div style={{ fontSize: '13px', marginTop: 4 }}>( ..................................................... )</div>
              )}

              {pinjaman?.catatan_ketua && (
                <div style={{ fontSize: '11px', color: '#444', fontStyle: 'italic', marginTop: 4 }}>
                  Catatan: {pinjaman.catatan_ketua}
                </div>
              )}
            </td>
          </tr>
        </tbody>
      </table>

      <div style={{ marginTop: 12, paddingTop: 6, borderTop: '1px dashed #999', fontSize: '10.5px', fontStyle: 'italic', textAlign: 'center', fontFamily: fontStyle, color: '#444' }}>
        Dokumen ini disetujui secara elektronik melalui sistem SIMKOP FT UNAND dan sah tanpa tanda tangan basah.
      </div>
    </div>
  );

  return (
    <>
      {/* SCREEN PREVIEW CONTAINER */}
      {(mode === 'screen-preview' || mode === 'both') && (
        <div className="printable-form-screen-wrapper">
          <div className="printable-paper-sheet">
            {renderContent()}
          </div>
        </div>
      )}

      {/* PRINT CONTAINER FOR BROWSER PRINT */}
      {(mode === 'print-only' || mode === 'both') && (
        <div className="print-only-container" id="formulir-pinjaman-print">
          {renderContent()}
        </div>
      )}
    </>
  );
};

export default FormulirPinjamanPrintable;
