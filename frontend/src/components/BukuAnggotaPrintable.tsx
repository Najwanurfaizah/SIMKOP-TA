import React from 'react';
import type { BukuAnggotaResponse } from '../types/bukuAnggota';
import './BukuAnggotaPrintable.css';

interface BukuAnggotaPrintableProps {
  data: BukuAnggotaResponse;
}

const BukuAnggotaPrintable: React.FC<BukuAnggotaPrintableProps> = ({ data }) => {
  const { anggota, ringkasan, simpanan = [], pinjaman = [], angsuran = [] } = data;

  const formatDate = (dateStr?: string | null): string => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '-';
      return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
    } catch {
      return '-';
    }
  };

  const formatRupiah = (val?: number | string | null): string => {
    const num = typeof val === 'string' ? parseFloat(val) : (val || 0);
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(num);
  };

  const font = '"Times New Roman", Times, serif';
  const today = new Date();
  const printDateStr = today.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });

  return (
    <div className="buku-anggota-print-container">
      {/* KOP SURAT */}
      <table style={{ width: '100%', marginBottom: 0 }}>
        <tbody>
          <tr>
            <td style={{ width: 85, verticalAlign: 'middle', padding: 0 }}>
              <img src="/logo.png" alt="Logo Koperasi" style={{ width: 80, height: 80, objectFit: 'contain' }} />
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
      <div style={{ borderTop: '3px solid black', marginTop: 4, marginBottom: 1 }}></div>
      <div style={{ borderTop: '1.5px solid black', marginBottom: 12 }}></div>

      {/* JUDUL DOKUMEN */}
      <div style={{ textAlign: 'center', marginBottom: 14 }}>
        <div style={{ fontSize: 14, fontWeight: 'bold', textDecoration: 'underline', textTransform: 'uppercase' }}>
          BUKU ANGGOTA DIGITAL
        </div>
        <div style={{ fontSize: 10, marginTop: 2, color: '#333' }}>
          Dicetak pada: {printDateStr}
        </div>
      </div>

      {/* 1. IDENTITAS ANGGOTA */}
      <div className="buku-print-section buku-print-keep-together">
        <div style={{ fontSize: 11, fontWeight: 'bold', borderBottom: '1px solid #000', paddingBottom: 2, marginBottom: 6 }}>
          I. IDENTITAS ANGGOTA
        </div>
        <table style={{ width: '100%', fontSize: '10pt', lineHeight: 1.4 }}>
          <tbody>
            <tr>
              <td style={{ width: '22%', verticalAlign: 'top' }}>Nama Lengkap</td>
              <td style={{ width: '3%', verticalAlign: 'top' }}>:</td>
              <td style={{ width: '35%', fontWeight: 'bold', verticalAlign: 'top' }}>{anggota.nama_lengkap || '-'}</td>
              <td style={{ width: '20%', verticalAlign: 'top' }}>Nomor Anggota</td>
              <td style={{ width: '3%', verticalAlign: 'top' }}>:</td>
              <td style={{ width: '17%', fontWeight: 'bold', verticalAlign: 'top' }}>{anggota.no_anggota || '-'}</td>
            </tr>
            <tr>
              <td style={{ verticalAlign: 'top' }}>NIP / NIK</td>
              <td style={{ verticalAlign: 'top' }}>:</td>
              <td style={{ verticalAlign: 'top' }}>{anggota.nip_nik || '-'}</td>
              <td style={{ verticalAlign: 'top' }}>Status Anggota</td>
              <td style={{ verticalAlign: 'top' }}>:</td>
              <td style={{ verticalAlign: 'top', textTransform: 'capitalize' }}>
                {anggota.status_keanggotaan?.replace(/_/g, ' ') || '-'}
              </td>
            </tr>
            <tr>
              <td style={{ verticalAlign: 'top' }}>Unit Kerja</td>
              <td style={{ verticalAlign: 'top' }}>:</td>
              <td style={{ verticalAlign: 'top' }}>{anggota.unit_kerja || '-'}</td>
              <td style={{ verticalAlign: 'top' }}>Tanggal Bergabung</td>
              <td style={{ verticalAlign: 'top' }}>:</td>
              <td style={{ verticalAlign: 'top' }}>{formatDate(anggota.tanggal_bergabung)}</td>
            </tr>
            <tr>
              <td style={{ verticalAlign: 'top' }}>Jabatan / Golongan</td>
              <td style={{ verticalAlign: 'top' }}>:</td>
              <td style={{ verticalAlign: 'top' }}>
                {[anggota.jabatan, anggota.pangkat_golongan].filter(Boolean).join(' / ') || '-'}
              </td>
              <td style={{ verticalAlign: 'top' }}>Status Kepegawaian</td>
              <td style={{ verticalAlign: 'top' }}>:</td>
              <td style={{ verticalAlign: 'top', textTransform: 'uppercase' }}>{anggota.status_kepegawaian || '-'}</td>
            </tr>
            <tr>
              <td style={{ verticalAlign: 'top' }}>Rekening Bank</td>
              <td style={{ verticalAlign: 'top' }}>:</td>
              <td style={{ verticalAlign: 'top' }} colSpan={4}>
                {anggota.bank && anggota.no_rekening ? `${anggota.bank} - ${anggota.no_rekening}` : '-'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 2. RINGKASAN SALDO SIMPANAN & KEWAJIBAN */}
      <div className="buku-print-section buku-print-keep-together" style={{ marginTop: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 'bold', borderBottom: '1px solid #000', paddingBottom: 2, marginBottom: 6 }}>
          II. RINGKASAN KEUANGAN ANGGOTA
        </div>
        <table className="buku-table-bordered" style={{ width: '100%', textAlign: 'left' }}>
          <thead>
            <tr>
              <th style={{ width: '50%' }}>Ringkasan Simpanan Lunas</th>
              <th style={{ width: '50%' }}>Ringkasan Pinjaman & Kewajiban</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{ verticalAlign: 'top' }}>
                <table style={{ width: '100%', fontSize: '9pt', lineHeight: 1.5 }}>
                  <tbody>
                    <tr>
                      <td>Simpanan Pokok Lunas</td>
                      <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{formatRupiah(ringkasan.totalSimpananPokok)}</td>
                    </tr>
                    <tr>
                      <td>Simpanan Wajib Lunas</td>
                      <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{formatRupiah(ringkasan.totalSimpananWajib)}</td>
                    </tr>
                    {ringkasan.totalSimpananSukarela > 0 && (
                      <tr>
                        <td>Simpanan Sukarela Lunas</td>
                        <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{formatRupiah(ringkasan.totalSimpananSukarela)}</td>
                      </tr>
                    )}
                    <tr style={{ borderTop: '1px dashed #666' }}>
                      <td style={{ fontWeight: 'bold' }}>TOTAL SIMPANAN LUNAS</td>
                      <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{formatRupiah(ringkasan.totalSimpananLunas)}</td>
                    </tr>
                  </tbody>
                </table>
              </td>
              <td style={{ verticalAlign: 'top' }}>
                <table style={{ width: '100%', fontSize: '9pt', lineHeight: 1.5 }}>
                  <tbody>
                    <tr>
                      <td>Pinjaman Aktif / Selesai</td>
                      <td style={{ textAlign: 'right' }}>
                        {ringkasan.jumlahPinjamanAktif} aktif / {ringkasan.jumlahPinjamanSelesai} lunas
                      </td>
                    </tr>
                    <tr>
                      <td>Sisa Pokok Pinjaman Aktif</td>
                      <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{formatRupiah(ringkasan.sisaPokokPinjaman)}</td>
                    </tr>
                    <tr>
                      <td>Sisa Total Tagihan (Pokok+Jasa)</td>
                      <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{formatRupiah(ringkasan.sisaTotalTagihan)}</td>
                    </tr>
                    <tr style={{ borderTop: '1px dashed #666' }}>
                      <td style={{ fontWeight: 'bold' }}>Total Angsuran Telah Dibayar</td>
                      <td style={{ textAlign: 'right', fontWeight: 'bold' }}>{formatRupiah(ringkasan.totalAngsuranDibayar)}</td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      {/* 3. RIWAYAT SIMPANAN */}
      <div className="buku-print-section" style={{ marginTop: 10 }}>
        <div style={{ fontSize: 11, fontWeight: 'bold', borderBottom: '1px solid #000', paddingBottom: 2, marginBottom: 6 }}>
          III. RIWAYAT SIMPANAN (POKOK & WAJIB)
        </div>
        {simpanan.length === 0 ? (
          <div style={{ fontStyle: 'italic', fontSize: '9pt', padding: '6px 0' }}>Belum ada data riwayat simpanan.</div>
        ) : (
          <table className="buku-table-bordered">
            <thead>
              <tr>
                <th style={{ width: '5%' }}>No</th>
                <th style={{ width: '15%' }}>Jenis</th>
                <th style={{ width: '12%' }}>Periode</th>
                <th style={{ width: '18%' }}>Jumlah</th>
                <th style={{ width: '15%' }}>Tgl Bayar</th>
                <th style={{ width: '12%' }}>Status</th>
                <th style={{ width: '23%' }}>Keterangan</th>
              </tr>
            </thead>
            <tbody>
              {simpanan.map((s, idx) => (
                <tr key={s.simpanan_id || idx}>
                  <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                  <td style={{ textTransform: 'capitalize' }}>{s.jenis}</td>
                  <td style={{ textAlign: 'center' }}>{s.periode || '-'}</td>
                  <td style={{ textAlign: 'right' }}>{formatRupiah(s.jumlah)}</td>
                  <td style={{ textAlign: 'center' }}>{formatDate(s.tanggal_pembayaran)}</td>
                  <td style={{ textAlign: 'center', textTransform: 'capitalize' }}>
                    {s.status === 'lunas' ? 'Lunas' : (s.status === 'pending' ? 'Pending' : 'Belum Bayar')}
                  </td>
                  <td>{s.keterangan || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 4. RIWAYAT PINJAMAN & PENCAIRAN */}
      <div className="buku-print-section" style={{ marginTop: 10 }}>
        <div style={{ fontSize: 11, fontWeight: 'bold', borderBottom: '1px solid #000', paddingBottom: 2, marginBottom: 6 }}>
          IV. RIWAYAT PINJAMAN & PENCAIRAN
        </div>
        {pinjaman.length === 0 ? (
          <div style={{ fontStyle: 'italic', fontSize: '9pt', padding: '6px 0' }}>Belum ada data pinjaman.</div>
        ) : (
          <table className="buku-table-bordered">
            <thead>
              <tr>
                <th style={{ width: '5%' }}>No</th>
                <th style={{ width: '16%' }}>No. Pinjaman</th>
                <th style={{ width: '12%' }}>Jenis</th>
                <th style={{ width: '15%' }}>Plafon (Rp)</th>
                <th style={{ width: '8%' }}>Tenor</th>
                <th style={{ width: '14%' }}>Tgl Cair</th>
                <th style={{ width: '15%' }}>Nominal Cair (Rp)</th>
                <th style={{ width: '15%' }}>Status Pinjaman</th>
              </tr>
            </thead>
            <tbody>
              {pinjaman.map((p, idx) => (
                <tr key={p.pinjaman_id || idx}>
                  <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                  <td>{p.nomor_pinjaman}</td>
                  <td style={{ textTransform: 'capitalize' }}>{p.jenis_pinjaman}</td>
                  <td style={{ textAlign: 'right' }}>{formatRupiah(p.jumlah_pinjaman)}</td>
                  <td style={{ textAlign: 'center' }}>{p.tenor} bln</td>
                  <td style={{ textAlign: 'center' }}>{formatDate(p.pencairan?.tanggal_pencairan)}</td>
                  <td style={{ textAlign: 'right' }}>
                    {p.pencairan?.jumlah_pencairan ? formatRupiah(p.pencairan.jumlah_pencairan) : (p.jumlah_ditransfer ? formatRupiah(p.jumlah_ditransfer) : '-')}
                  </td>
                  <td style={{ textAlign: 'center', textTransform: 'capitalize' }}>
                    {p.status?.replace(/_/g, ' ')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 5. RIWAYAT ANGSURAN & SISA KEWAJIBAN */}
      <div className="buku-print-section" style={{ marginTop: 10 }}>
        <div style={{ fontSize: 11, fontWeight: 'bold', borderBottom: '1px solid #000', paddingBottom: 2, marginBottom: 6 }}>
          V. RIWAYAT ANGSURAN & SISA KEWAJIBAN
        </div>
        {angsuran.length === 0 ? (
          <div style={{ fontStyle: 'italic', fontSize: '9pt', padding: '6px 0' }}>Belum ada riwayat angsuran.</div>
        ) : (
          <table className="buku-table-bordered">
            <thead>
              <tr>
                <th style={{ width: '14%' }}>No. Pinjaman</th>
                <th style={{ width: '6%' }}>Ke</th>
                <th style={{ width: '11%' }}>Jatuh Tempo</th>
                <th style={{ width: '12%' }}>Pokok (Rp)</th>
                <th style={{ width: '10%' }}>Jasa (Rp)</th>
                <th style={{ width: '12%' }}>Total (Rp)</th>
                <th style={{ width: '12%' }}>Dibayar (Rp)</th>
                <th style={{ width: '11%' }}>Tgl Bayar</th>
                <th style={{ width: '12%' }}>Status</th>
              </tr>
            </thead>
            <tbody>
              {angsuran.map((a, idx) => (
                <tr key={a.angsuran_id || idx}>
                  <td>{a.pinjaman?.nomor_pinjaman || '-'}</td>
                  <td style={{ textAlign: 'center' }}>{a.angsuran_ke}</td>
                  <td style={{ textAlign: 'center' }}>{formatDate(a.jatuh_tempo)}</td>
                  <td style={{ textAlign: 'right' }}>{formatRupiah(a.jumlah_pokok)}</td>
                  <td style={{ textAlign: 'right' }}>{formatRupiah(a.jumlah_jasa)}</td>
                  <td style={{ textAlign: 'right' }}>{formatRupiah(a.total_angsuran)}</td>
                  <td style={{ textAlign: 'right' }}>{formatRupiah(a.jumlah_dibayar)}</td>
                  <td style={{ textAlign: 'center' }}>{formatDate(a.tanggal_bayar)}</td>
                  <td style={{ textAlign: 'center', textTransform: 'capitalize' }}>
                    {a.status === 'lunas' ? 'Lunas' : (a.status === 'sebagian' ? 'Sebagian' : 'Belum Bayar')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* 6. KOLOM PENGESAHAN */}
      <div className="buku-print-section buku-print-keep-together" style={{ marginTop: 20 }}>
        <table style={{ width: '100%', textAlign: 'center', fontSize: '10pt', fontFamily: font }}>
          <tbody>
            <tr>
              <td style={{ width: '50%' }}>
                Mengetahui,<br />
                <strong>Pengurus Koperasi FT UNAND</strong>
                <div style={{ height: 60 }}></div>
                <strong>( ________________________ )</strong><br />
                Bendahara / Ketua
              </td>
              <td style={{ width: '50%' }}>
                Padang, {printDateStr}<br />
                <strong>Anggota Koperasi</strong>
                <div style={{ height: 60 }}></div>
                <strong>( {anggota.nama_lengkap || '________________________'} )</strong><br />
                NA: {anggota.no_anggota || '-'}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default BukuAnggotaPrintable;
