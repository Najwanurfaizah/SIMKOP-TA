import React from 'react';
import './LaporanPrintable.css';

export interface LaporanPrintableProps {
  activeTab: string;
  tahun: string;
  simpananViewMode?: 'rekap' | 'detail';
  pinjamanViewMode?: 'piutang' | 'semua';
  data: any;
}

const formatNum = (n?: number | string | null) =>
  new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(Number(n) || 0);

const formatDateId = (dateStr?: string | null) => {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('id-ID', { day: '2-digit', month: '2-digit', year: 'numeric' });
};

const LaporanPrintable: React.FC<LaporanPrintableProps> = ({
  activeTab,
  tahun,
  simpananViewMode = 'rekap',
  pinjamanViewMode = 'piutang',
  data,
}) => {
  if (!data) return null;

  const font = '"Times New Roman", Times, serif';
  const todayStr = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const labelTahun = tahun === 'semua' ? 'SEMUA TAHUN' : `TAHUN BUKU ${tahun}`;
  const labelPerTanggal = tahun === 'semua' ? 'PER TANGGAL CETAK' : `PER 31 DESEMBER ${tahun}`;

  const getTitle = () => {
    switch (activeTab) {
      case 'anggota':
        return { main: 'DAFTAR ANGGOTA KOPERASI', sub: labelTahun };
      case 'anggota-keluar':
        return { main: 'ANGGOTA KOPERASI YANG KELUAR', sub: labelTahun };
      case 'simpanan':
        return simpananViewMode === 'rekap'
          ? { main: `JUMLAH SIMPANAN ANGGOTA ${labelPerTanggal}`, sub: `Laporan Keuangan ${labelTahun}` }
          : { main: 'RINCIAN TRANSAKSI SIMPANAN ANGGOTA', sub: labelTahun };
      case 'pinjaman':
        return pinjamanViewMode === 'piutang'
          ? { main: `JUMLAH PIUTANG ANGGOTA KOPERASI ${labelPerTanggal}`, sub: `Laporan Keuangan ${labelTahun}` }
          : { main: 'DAFTAR PINJAMAN ANGGOTA KOPERASI', sub: labelTahun };
      case 'angsuran':
        return { main: 'LAPORAN ANGSURAN PINJAMAN ANGGOTA', sub: labelTahun };
      default:
        return { main: 'LAPORAN KOPERASI', sub: labelTahun };
    }
  };

  const title = getTitle();

  return (
    <div className="laporan-print-only">
      {/* KOP SURAT RESMI KPN FT UNAND */}
      <table style={{ width: '100%', marginBottom: 0, borderCollapse: 'collapse' }}>
        <tbody>
          <tr>
            <td style={{ width: 82, verticalAlign: 'middle', padding: 0, border: 'none' }}>
              <img src="/logo.png" alt="Logo Koperasi" style={{ width: 74, height: 74, objectFit: 'contain' }} />
            </td>
            <td style={{ textAlign: 'center', verticalAlign: 'middle', padding: 0, border: 'none', fontFamily: font }}>
              <div style={{ fontSize: 14, fontWeight: 'bold' }}>KOPERASI PEGAWAI NEGERI FAKULTAS TEKNIK</div>
              <div style={{ fontSize: 14, fontWeight: 'bold' }}>UNIVERSITAS ANDALAS</div>
              <div style={{ fontSize: 9.5 }}>Badan Hukum No. 1785/BH-XVII/1988, Tgl. 27 Oktober 1988</div>
              <div style={{ fontSize: 9.5 }}>Kampus Limau Manih, Padang – Sumatera Barat, Kode Pos 25163</div>
            </td>
          </tr>
        </tbody>
      </table>
      <div style={{ borderTop: '3px solid #000', marginTop: 4, marginBottom: 1 }} />
      <div style={{ borderTop: '1px solid #000', marginBottom: 12 }} />

      {/* JUDUL LAPORAN */}
      <div style={{ textAlign: 'center', marginBottom: 12 }}>
        <div style={{ fontSize: 12.5, fontWeight: 'bold', textTransform: 'uppercase' }}>{title.main}</div>
        <div style={{ fontSize: 10.5, fontWeight: 'bold', marginTop: 2 }}>{title.sub}</div>
        {(activeTab === 'simpanan' || activeTab === 'pinjaman' || activeTab === 'angsuran') && (
          <div style={{ fontSize: 9, textAlign: 'right', fontStyle: 'italic', marginTop: 4 }}>(dalam rupiah)</div>
        )}
      </div>

      {/* TABEL ANGGOTA */}
      {activeTab === 'anggota' && (
        <>
          <div className="laporan-print-summary">
            <span><strong>Anggota Aktif:</strong> {data.summary?.totalAktif ?? 0} orang</span>
            <span><strong>PNS:</strong> {data.summary?.totalPns ?? 0} orang</span>
            <span><strong>Non-PNS:</strong> {data.summary?.totalNonPns ?? 0} orang</span>
            <span><strong>Menunggu:</strong> {data.summary?.totalMenunggu ?? 0} orang</span>
          </div>
          <table className="laporan-print-table">
            <thead>
              <tr>
                <th style={{ width: 34 }}>NO</th>
                <th style={{ width: 85 }}>NO. ANGGOTA</th>
                <th>NAMA ANGGOTA</th>
                <th>NIP / NIK</th>
                <th style={{ width: 80 }}>KEPEGAWAIAN</th>
                <th style={{ width: 90 }}>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {(data.anggota || []).map((a: any, i: number) => (
                <tr key={a.id || a.anggota_id || i}>
                  <td className="center">{i + 1}</td>
                  <td className="center">{a.no_anggota || '-'}</td>
                  <td>{a.nama_lengkap}</td>
                  <td>{a.nip_nik}</td>
                  <td className="center">{a.status_kepegawaian === 'pns' ? 'PNS' : 'Non-PNS'}</td>
                  <td className="center">{String(a.status_keanggotaan || '').replace(/_/g, ' ')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {/* TABEL ANGGOTA KELUAR (FORMAT RAT HAL. 18) */}
      {activeTab === 'anggota-keluar' && (
        <>
          <div className="laporan-print-summary">
            <span><strong>Total Anggota Keluar:</strong> {data.summary?.totalKeluar ?? 0} orang</span>
            <span><strong>PNS:</strong> {data.summary?.totalPns ?? 0} orang</span>
            <span><strong>Non-PNS:</strong> {data.summary?.totalNonPns ?? 0} orang</span>
          </div>
          <table className="laporan-print-table">
            <thead>
              <tr>
                <th style={{ width: 36 }}>No</th>
                <th style={{ width: 110 }}>Tanggal Keluar</th>
                <th style={{ width: 100 }}>No. Anggota</th>
                <th>Nama</th>
                <th style={{ width: 90 }}>Kepegawaian</th>
              </tr>
            </thead>
            <tbody>
              {(data.anggotaKeluar || []).map((a: any, i: number) => (
                <tr key={a.anggota_id || i}>
                  <td className="center">{i + 1}</td>
                  <td className="center">{a.tanggal_keluar || '-'}</td>
                  <td className="center">{a.no_anggota || '-'}</td>
                  <td>{a.nama_lengkap}</td>
                  <td className="center">{a.status_kepegawaian === 'pns' ? 'PNS' : 'Non-PNS'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {/* TABEL SIMPANAN (FORMAT RAT HAL. 9-12) */}
      {activeTab === 'simpanan' && simpananViewMode === 'rekap' && (
        <table className="laporan-print-table">
          <thead>
            <tr>
              <th style={{ width: 34 }}>NO</th>
              <th style={{ width: 80 }}>No. Angg</th>
              <th>NAMA ANGGOTA</th>
              <th className="num">S. Pokok</th>
              <th className="num">TOTAL SIMPANAN WAJIB</th>
              <th className="num">TOTAL SIMPANAN</th>
            </tr>
          </thead>
          <tbody>
            {(data.rekapAnggota || []).map((r: any, i: number) => (
              <tr key={r.anggota_id || i}>
                <td className="center">{i + 1}</td>
                <td className="center">{r.no_anggota || '-'}</td>
                <td>{r.nama_lengkap}</td>
                <td className="num">{formatNum(r.simpanan_pokok)}</td>
                <td className="num">{formatNum(r.simpanan_wajib)}</td>
                <td className="num">{formatNum(r.total_simpanan)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={3} style={{ textAlign: 'center' }}>TOTAL</td>
              <td className="num">{formatNum(data.summary?.totalPokok)}</td>
              <td className="num">{formatNum(data.summary?.totalWajib)}</td>
              <td className="num">{formatNum(data.summary?.grandTotal)}</td>
            </tr>
          </tfoot>
        </table>
      )}

      {activeTab === 'simpanan' && simpananViewMode === 'detail' && (
        <table className="laporan-print-table">
          <thead>
            <tr>
              <th style={{ width: 34 }}>NO</th>
              <th style={{ width: 80 }}>No. Angg</th>
              <th>NAMA ANGGOTA</th>
              <th style={{ width: 70 }}>JENIS</th>
              <th style={{ width: 75 }}>PERIODE</th>
              <th style={{ width: 85 }}>TGL BAYAR</th>
              <th className="num">JUMLAH</th>
            </tr>
          </thead>
          <tbody>
            {(data.simpanan || []).map((s: any, i: number) => (
              <tr key={s.id || s.simpanan_id || i}>
                <td className="center">{i + 1}</td>
                <td className="center">{s.anggota?.no_anggota || '-'}</td>
                <td>{s.anggota?.nama_lengkap || '-'}</td>
                <td className="center" style={{ textTransform: 'capitalize' }}>{s.jenis}</td>
                <td className="center">{s.periode || '-'}</td>
                <td className="center">{formatDateId(s.tanggal_pembayaran || s.tanggal_bayar)}</td>
                <td className="num">{formatNum(s.jumlah)}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={6} style={{ textAlign: 'center' }}>TOTAL</td>
              <td className="num">{formatNum(data.summary?.grandTotal)}</td>
            </tr>
          </tfoot>
        </table>
      )}

      {/* TABEL PIUTANG / PINJAMAN (FORMAT RAT HAL. 13) */}
      {activeTab === 'pinjaman' && (
        <>
          <div className="laporan-print-summary">
            <span><strong>Piutang PNS Teknik:</strong> Rp {formatNum(data.summary?.piutangPns)}</span>
            <span><strong>Piutang Non-PNS Teknik:</strong> Rp {formatNum(data.summary?.piutangNonPns)}</span>
            <span><strong>Total Sisa Piutang:</strong> Rp {formatNum(data.summary?.totalSisaPiutang)}</span>
            <span><strong>Jasa Pinjaman:</strong> Rp {formatNum(data.summary?.totalJasa)}</span>
          </div>
          <table className="laporan-print-table">
            <thead>
              <tr>
                <th style={{ width: 34 }}>No</th>
                <th style={{ width: 80 }}>No. Anggota</th>
                <th>Nama Anggota</th>
                <th style={{ width: 75 }}>Status</th>
                <th className="num">PINJAMAN</th>
                <th className="num">SISA PINJAMAN</th>
              </tr>
            </thead>
            <tbody>
              {(pinjamanViewMode === 'piutang' ? (data.piutangAnggota || []) : (data.pinjaman || [])).map((p: any, i: number) => (
                <tr key={p.id || p.pinjaman_id || i}>
                  <td className="center">{i + 1}</td>
                  <td className="center">{p.anggota?.no_anggota || '-'}</td>
                  <td>{p.anggota?.nama_lengkap || '-'}</td>
                  <td className="center">{p.anggota?.status_kepegawaian === 'pns' ? 'PNS' : 'Non-PNS'}</td>
                  <td className="num">{formatNum(p.jumlah_pinjaman)}</td>
                  <td className="num">{formatNum(p.sisa_pinjaman)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr>
                <td colSpan={5} style={{ textAlign: 'center' }}>TOTAL SISA PIUTANG</td>
                <td className="num">{formatNum(data.summary?.totalSisaPiutang)}</td>
              </tr>
            </tfoot>
          </table>
        </>
      )}

      {/* TABEL ANGSURAN */}
      {activeTab === 'angsuran' && (
        <table className="laporan-print-table">
          <thead>
            <tr>
              <th style={{ width: 34 }}>No</th>
              <th>No. Pinjaman</th>
              <th>Nama Anggota</th>
              <th style={{ width: 45 }}>Ke-</th>
              <th className="num">Pokok</th>
              <th className="num">Jasa</th>
              <th className="num">Total</th>
              <th style={{ width: 85 }}>Status</th>
            </tr>
          </thead>
          <tbody>
            {(data.angsuran || []).map((a: any, i: number) => (
              <tr key={a.id || a.angsuran_id || i}>
                <td className="center">{i + 1}</td>
                <td className="center">{a.pinjaman?.nomor_pinjaman || '-'}</td>
                <td>{a.anggota_angsuran?.nama_lengkap || a.anggota?.nama_lengkap || '-'}</td>
                <td className="center">{a.angsuran_ke}</td>
                <td className="num">{formatNum(a.jumlah_pokok)}</td>
                <td className="num">{formatNum(a.jumlah_jasa)}</td>
                <td className="num">{formatNum(a.total_angsuran)}</td>
                <td className="center">{String(a.status || '').replace(/_/g, ' ')}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {/* TANDA TANGAN PENGURUS */}
      <table className="laporan-print-signature" style={{ borderCollapse: 'collapse' }}>
        <tbody>
          <tr>
            <td style={{ width: '50%', textAlign: 'center', border: 'none', verticalAlign: 'top' }}>
              <div>Mengetahui,</div>
              <div style={{ fontWeight: 'bold' }}>Ketua KPN Fakultas Teknik UNAND</div>
              <div style={{ height: 56 }} />
              <div>( ................................................ )</div>
            </td>
            <td style={{ width: '50%', textAlign: 'center', border: 'none', verticalAlign: 'top' }}>
              <div>Padang, {todayStr}</div>
              <div style={{ fontWeight: 'bold' }}>Bendahara KPN Fakultas Teknik UNAND</div>
              <div style={{ height: 56 }} />
              <div>( ................................................ )</div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  );
};

export default LaporanPrintable;
