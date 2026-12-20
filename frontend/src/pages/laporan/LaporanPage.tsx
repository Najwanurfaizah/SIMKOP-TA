import React, { useState, useEffect } from 'react';
import { laporanService } from '../../services';
import toast from 'react-hot-toast';
import {
  HiOutlineChartBar,
  HiOutlineUserGroup,
  HiOutlineUserRemove,
  HiOutlineCash,
  HiOutlineCreditCard,
  HiOutlineCalendar,
  HiOutlineDownload,
  HiOutlinePrinter,
} from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport';
import LaporanPrintable from '../../components/LaporanPrintable';

export interface LaporanAnggota {
  id?: number | string;
  anggota_id?: number | string;
  nama_lengkap: string;
  no_anggota?: string;
  nip_nik: string;
  status_kepegawaian?: 'pns' | 'non_pns';
  status_keanggotaan: string;
  tanggal_bergabung?: string;
  tanggal_keluar?: string;
}

export interface RekapSimpananAnggota {
  anggota_id: number;
  no_anggota: string;
  nama_lengkap: string;
  status_kepegawaian?: string;
  simpanan_pokok: number;
  simpanan_wajib: number;
  total_simpanan: number;
}

export interface LaporanSimpanan {
  id?: number | string;
  simpanan_id?: number | string;
  anggota?: { nama_lengkap?: string; no_anggota?: string };
  jenis: string;
  jumlah: number;
  periode?: string;
  tanggal_pembayaran?: string;
  tanggal_bayar?: string;
}

export interface LaporanPinjaman {
  id?: number | string;
  pinjaman_id?: number | string;
  nomor_pinjaman: string;
  anggota?: { nama_lengkap?: string; no_anggota?: string; status_kepegawaian?: string };
  jumlah_pinjaman: number;
  sisa_pinjaman?: number;
  jasa_dibayar?: number;
  status: string;
}

export interface LaporanAngsuran {
  id?: number | string;
  angsuran_id?: number | string;
  pinjaman?: { nomor_pinjaman?: string };
  anggota?: { nama_lengkap?: string; no_anggota?: string };
  anggota_angsuran?: { nama_lengkap?: string; no_anggota?: string };
  angsuran_ke: number;
  jumlah_pokok?: number;
  jumlah_jasa?: number;
  total_angsuran: number;
  status: string;
}

export interface LaporanData {
  tahun_buku?: number | null;
  summary?: any;
  anggota?: LaporanAnggota[];
  anggotaKeluar?: LaporanAnggota[];
  rekapAnggota?: RekapSimpananAnggota[];
  simpanan?: LaporanSimpanan[];
  pinjaman?: LaporanPinjaman[];
  piutangAnggota?: LaporanPinjaman[];
  angsuran?: LaporanAngsuran[];
}

const currentYear = new Date().getFullYear();
const YEAR_OPTIONS = ['semua', ...Array.from({ length: 5 }, (_, i) => String(currentYear - i))];

const LaporanPage = () => {
  const [activeTab, setActiveTab] = useState('anggota');
  const [tahun, setTahun] = useState<string>('semua');
  const [kepegawaianFilter, setKepegawaianFilter] = useState<string>('');
  const [simpananViewMode, setSimpananViewMode] = useState<'rekap' | 'detail'>('rekap');
  const [pinjamanViewMode, setPinjamanViewMode] = useState<'piutang' | 'semua'>('piutang');
  const [data, setData] = useState<LaporanData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, [activeTab, tahun, kepegawaianFilter]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: Record<string, string> = {};
      if (tahun !== 'semua') params.tahun = tahun;
      if ((activeTab === 'anggota' || activeTab === 'pinjaman') && kepegawaianFilter) {
        params.status_kepegawaian = kepegawaianFilter;
      }
      const res = await laporanService.getLaporan(activeTab, params);
      setData(res.data);
    } catch (err) {
      toast.error('Gagal memuat laporan');
    } finally {
      setLoading(false);
    }
  };

  const formatRupiah = (n?: number | string) =>
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(Number(n) || 0);

  const suffixTahun = tahun === 'semua' ? 'Semua_Tahun' : `Tahun_${tahun}`;

  const handleExport = () => {
    if (!data) return;

    if (activeTab === 'anggota' && data.anggota?.length) {
      exportToCSV(
        data.anggota.map((a, i) => ({
          No: i + 1,
          'No. Anggota': a.no_anggota || '-',
          Nama: a.nama_lengkap,
          'NIP/NIK': a.nip_nik,
          Kepegawaian: a.status_kepegawaian === 'pns' ? 'PNS' : 'Non-PNS',
          Status: a.status_keanggotaan,
        })),
        `Laporan_Anggota_KPN_FT_UNAND_${suffixTahun}`
      );
      toast.success('Laporan anggota berhasil diekspor');
    } else if (activeTab === 'anggota-keluar' && data.anggotaKeluar?.length) {
      exportToCSV(
        data.anggotaKeluar.map((a, i) => ({
          No: i + 1,
          'Tanggal Keluar': a.tanggal_keluar || '-',
          'No. Anggota': a.no_anggota || '-',
          Nama: a.nama_lengkap,
          Kepegawaian: a.status_kepegawaian === 'pns' ? 'PNS' : 'Non-PNS',
        })),
        `Daftar_Anggota_Keluar_KPN_FT_UNAND_${suffixTahun}`
      );
      toast.success('Daftar anggota keluar berhasil diekspor');
    } else if (activeTab === 'simpanan' && simpananViewMode === 'rekap' && data.rekapAnggota?.length) {
      exportToCSV(
        data.rekapAnggota.map((r, i) => ({
          No: i + 1,
          'No. Anggota': r.no_anggota || '-',
          'Nama Anggota': r.nama_lengkap,
          'Simpanan Pokok': r.simpanan_pokok,
          'Total Simpanan Wajib': r.simpanan_wajib,
          'Total Simpanan': r.total_simpanan,
        })),
        `Rekap_Simpanan_Anggota_KPN_FT_UNAND_${suffixTahun}`
      );
      toast.success('Rekap simpanan anggota berhasil diekspor');
    } else if (activeTab === 'simpanan' && simpananViewMode === 'detail' && data.simpanan?.length) {
      exportToCSV(
        data.simpanan.map((s, i) => {
          const tgl = s.tanggal_pembayaran || s.tanggal_bayar;
          return {
            No: i + 1,
            'No. Anggota': s.anggota?.no_anggota || '-',
            Anggota: s.anggota?.nama_lengkap || '-',
            Jenis: s.jenis,
            Jumlah: s.jumlah,
            Periode: s.periode || '-',
            'Tgl Bayar': tgl ? new Date(tgl).toLocaleDateString('id-ID') : '-',
          };
        }),
        `Detail_Simpanan_KPN_FT_UNAND_${suffixTahun}`
      );
      toast.success('Detail transaksi simpanan berhasil diekspor');
    } else if (activeTab === 'pinjaman') {
      const rows = pinjamanViewMode === 'piutang' ? data.piutangAnggota : data.pinjaman;
      if (!rows?.length) {
        toast.error('Tidak ada data untuk diekspor');
        return;
      }
      exportToCSV(
        rows.map((p, i) => ({
          No: i + 1,
          'No. Anggota': p.anggota?.no_anggota || '-',
          'Nama Anggota': p.anggota?.nama_lengkap || '-',
          Kepegawaian: p.anggota?.status_kepegawaian === 'pns' ? 'PNS' : 'Non-PNS',
          'No. Pinjaman': p.nomor_pinjaman,
          Pinjaman: p.jumlah_pinjaman,
          'Sisa Pinjaman': p.sisa_pinjaman ?? 0,
          Status: p.status.replace(/_/g, ' '),
        })),
        `${pinjamanViewMode === 'piutang' ? 'Daftar_Piutang_Anggota' : 'Laporan_Pinjaman'}_KPN_FT_UNAND_${suffixTahun}`
      );
      toast.success('Laporan pinjaman/piutang berhasil diekspor');
    } else if (activeTab === 'angsuran' && data.angsuran?.length) {
      exportToCSV(
        data.angsuran.map((a, i) => ({
          No: i + 1,
          Pinjaman: a.pinjaman?.nomor_pinjaman || '-',
          Anggota: a.anggota_angsuran?.nama_lengkap || a.anggota?.nama_lengkap || '-',
          'Angsuran Ke': a.angsuran_ke,
          Pokok: a.jumlah_pokok ?? 0,
          Jasa: a.jumlah_jasa ?? 0,
          Total: a.total_angsuran,
          Status: a.status.replace(/_/g, ' '),
        })),
        `Laporan_Angsuran_KPN_FT_UNAND_${suffixTahun}`
      );
      toast.success('Laporan angsuran berhasil diekspor');
    } else {
      toast.error('Tidak ada data untuk diekspor');
    }
  };

  const handlePrint = () => {
    window.print();
  };

  const tabs = [
    { key: 'anggota', label: 'Anggota', icon: <HiOutlineUserGroup /> },
    { key: 'anggota-keluar', label: 'Anggota Keluar', icon: <HiOutlineUserRemove /> },
    { key: 'simpanan', label: 'Simpanan', icon: <HiOutlineCash /> },
    { key: 'pinjaman', label: 'Pinjaman & Piutang', icon: <HiOutlineCreditCard /> },
    { key: 'angsuran', label: 'Angsuran', icon: <HiOutlineCalendar /> },
  ];

  const pinjamanRows = pinjamanViewMode === 'piutang' ? (data?.piutangAnggota || []) : (data?.pinjaman || []);

  return (
    <div>
      <div className="screen-only">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="page-title"><HiOutlineChartBar style={{ marginRight: 8 }} /> Laporan KPN FT UNAND</h1>
          <p className="page-subtitle">Ringkasan laporan RAT keanggotaan, anggota keluar, rekap simpanan, piutang, dan angsuran</p>
        </div>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <select
            className="form-select"
            value={tahun}
            onChange={(e) => setTahun(e.target.value)}
            style={{ width: 165 }}
            aria-label="Filter Tahun Buku"
          >
            {YEAR_OPTIONS.map((yr) => (
              <option key={yr} value={yr}>
                {yr === 'semua' ? 'Semua Tahun Buku' : `Tahun Buku ${yr}`}
              </option>
            ))}
          </select>

          {(activeTab === 'anggota' || activeTab === 'pinjaman') && (
            <select
              className="form-select"
              value={kepegawaianFilter}
              onChange={(e) => setKepegawaianFilter(e.target.value)}
              style={{ width: 155 }}
              aria-label="Filter Kepegawaian"
            >
              <option value="">Semua Pegawai</option>
              <option value="pns">PNS</option>
              <option value="non_pns">Non-PNS</option>
            </select>
          )}

          <button
            type="button"
            onClick={handlePrint}
            disabled={loading || !data}
            className="btn btn-primary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <HiOutlinePrinter /> Cetak Laporan
          </button>

          <button
            type="button"
            onClick={handleExport}
            disabled={loading}
            className="btn btn-secondary"
            style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
          >
            <HiOutlineDownload /> Export CSV/Excel
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex gap-8" style={{ marginBottom: 20, flexWrap: 'wrap' }}>
        {tabs.map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            className={`btn ${activeTab === tab.key ? 'btn-primary' : 'btn-secondary'}`}
          >
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {/* Sub-mode Toggle untuk Simpanan & Pinjaman */}
      {activeTab === 'simpanan' && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            className={`btn btn-sm ${simpananViewMode === 'rekap' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSimpananViewMode('rekap')}
          >
            Rekap per Anggota (Format RAT)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${simpananViewMode === 'detail' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setSimpananViewMode('detail')}
          >
            Detail Transaksi
          </button>
        </div>
      )}

      {activeTab === 'pinjaman' && (
        <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
          <button
            type="button"
            className={`btn btn-sm ${pinjamanViewMode === 'piutang' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setPinjamanViewMode('piutang')}
          >
            Daftar Piutang Aktif (Format RAT)
          </button>
          <button
            type="button"
            className={`btn btn-sm ${pinjamanViewMode === 'semua' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setPinjamanViewMode('semua')}
          >
            Semua Riwayat Pinjaman
          </button>
        </div>
      )}

      {loading ? <div className="loading-page"><div className="spinner"></div></div> : (
        <>
          {/* Summary Cards */}
          {data?.summary && (
            <div className="grid grid-4" style={{ marginBottom: 24 }}>
              {activeTab === 'anggota' && (
                <>
                  <div className="stat-card"><div className="stat-value">{data.summary.totalAktif ?? 0}</div><div className="stat-label">Anggota Aktif</div></div>
                  <div className="stat-card"><div className="stat-value">{data.summary.totalPns ?? 0}</div><div className="stat-label">Anggota PNS</div></div>
                  <div className="stat-card"><div className="stat-value">{data.summary.totalNonPns ?? 0}</div><div className="stat-label">Anggota Non-PNS</div></div>
                  <div className="stat-card"><div className="stat-value">{data.summary.totalMenunggu ?? 0}</div><div className="stat-label">Menunggu / Calon</div></div>
                </>
              )}
              {activeTab === 'anggota-keluar' && (
                <>
                  <div className="stat-card"><div className="stat-value">{data.summary.totalKeluar ?? 0}</div><div className="stat-label">Total Anggota Keluar</div></div>
                  <div className="stat-card"><div className="stat-value">{data.summary.totalPns ?? 0}</div><div className="stat-label">Keluar (PNS)</div></div>
                  <div className="stat-card"><div className="stat-value">{data.summary.totalNonPns ?? 0}</div><div className="stat-label">Keluar (Non-PNS)</div></div>
                  <div className="stat-card"><div className="stat-value">{tahun === 'semua' ? 'Semua' : tahun}</div><div className="stat-label">Periode Tahun Buku</div></div>
                </>
              )}
              {activeTab === 'simpanan' && (
                <>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalPokok)}</div><div className="stat-label">Simpanan Pokok</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalWajib)}</div><div className="stat-label">Simpanan Wajib</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.grandTotal)}</div><div className="stat-label">Total Simpanan</div></div>
                  <div className="stat-card"><div className="stat-value">{data.summary.jumlahAnggota ?? 0}</div><div className="stat-label">Anggota Tercatat</div></div>
                </>
              )}
              {activeTab === 'pinjaman' && (
                <>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalSisaPiutang)}</div><div className="stat-label">Total Sisa Piutang</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.piutangPns)}</div><div className="stat-label">Piutang PNS Teknik</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.piutangNonPns)}</div><div className="stat-label">Piutang Non-PNS Teknik</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalJasa)}</div><div className="stat-label">Pendapatan Jasa Pinjaman</div></div>
                </>
              )}
              {activeTab === 'angsuran' && (
                <>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalDiterima)}</div><div className="stat-label">Total Diterima</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalPokokDiterima)}</div><div className="stat-label">Pokok Diterima</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalJasaDiterima)}</div><div className="stat-label">Pendapatan Jasa Diterima</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalBelumBayar)}</div><div className="stat-label">Belum Tercatat Lunas</div></div>
                </>
              )}
            </div>
          )}

          {/* Data Table */}
          <div className="card">
            <div className="table-container">
              <table>
                <thead>
                  {activeTab === 'anggota' && (
                    <tr><th>No</th><th>No. Anggota</th><th>Nama</th><th>NIP/NIK</th><th>Kepegawaian</th><th>Status</th></tr>
                  )}
                  {activeTab === 'anggota-keluar' && (
                    <tr><th>No</th><th>Tanggal Keluar</th><th>No. Anggota</th><th>Nama</th><th>Kepegawaian</th></tr>
                  )}
                  {activeTab === 'simpanan' && simpananViewMode === 'rekap' && (
                    <tr><th>No</th><th>No. Anggota</th><th>Nama Anggota</th><th>Simpanan Pokok</th><th>Total Simpanan Wajib</th><th>Total Simpanan</th></tr>
                  )}
                  {activeTab === 'simpanan' && simpananViewMode === 'detail' && (
                    <tr><th>No</th><th>Anggota</th><th>Jenis</th><th>Jumlah</th><th>Periode</th><th>Tgl Bayar</th></tr>
                  )}
                  {activeTab === 'pinjaman' && (
                    <tr><th>No</th><th>No. Anggota</th><th>Nama Anggota</th><th>Kepegawaian</th><th>Pinjaman</th><th>Sisa Pinjaman</th><th>Status</th></tr>
                  )}
                  {activeTab === 'angsuran' && (
                    <tr><th>No</th><th>Pinjaman</th><th>Anggota</th><th>Ke-</th><th>Pokok</th><th>Jasa</th><th>Total</th><th>Status</th></tr>
                  )}
                </thead>
                <tbody>
                  {activeTab === 'anggota' && (data?.anggota?.length ? data.anggota.map((a, idx) => (
                    <tr key={a.id || a.anggota_id || idx}>
                      <td>{idx + 1}</td>
                      <td>{a.no_anggota || '-'}</td>
                      <td>{a.nama_lengkap}</td>
                      <td>{a.nip_nik}</td>
                      <td>
                        <span className={`badge ${a.status_kepegawaian === 'pns' ? 'badge-info' : 'badge-warning'}`}>
                          {a.status_kepegawaian === 'pns' ? 'PNS' : 'Non-PNS'}
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${a.status_keanggotaan === 'aktif' ? 'badge-success' : 'badge-secondary'}`}>
                          {a.status_keanggotaan.replace(/_/g, ' ')}
                        </span>
                      </td>
                    </tr>
                  )) : <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24 }}>Tidak ada data anggota</td></tr>)}

                  {activeTab === 'anggota-keluar' && (data?.anggotaKeluar?.length ? data.anggotaKeluar.map((a, idx) => (
                    <tr key={a.anggota_id || idx}>
                      <td>{idx + 1}</td>
                      <td>{a.tanggal_keluar || '-'}</td>
                      <td>{a.no_anggota || '-'}</td>
                      <td>{a.nama_lengkap}</td>
                      <td>
                        <span className={`badge ${a.status_kepegawaian === 'pns' ? 'badge-info' : 'badge-warning'}`}>
                          {a.status_kepegawaian === 'pns' ? 'PNS' : 'Non-PNS'}
                        </span>
                      </td>
                    </tr>
                  )) : <tr><td colSpan={5} style={{ textAlign: 'center', padding: 24 }}>Tidak ada data anggota keluar pada periode ini</td></tr>)}

                  {activeTab === 'simpanan' && simpananViewMode === 'rekap' && (data?.rekapAnggota?.length ? data.rekapAnggota.map((r, idx) => (
                    <tr key={r.anggota_id || idx}>
                      <td>{idx + 1}</td>
                      <td>{r.no_anggota || '-'}</td>
                      <td>{r.nama_lengkap}</td>
                      <td>{formatRupiah(r.simpanan_pokok)}</td>
                      <td>{formatRupiah(r.simpanan_wajib)}</td>
                      <td style={{ fontWeight: 600 }}>{formatRupiah(r.total_simpanan)}</td>
                    </tr>
                  )) : <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24 }}>Tidak ada data rekap simpanan</td></tr>)}

                  {activeTab === 'simpanan' && simpananViewMode === 'detail' && (data?.simpanan?.length ? data.simpanan.map((s, idx) => {
                    const tgl = s.tanggal_pembayaran || s.tanggal_bayar;
                    return (
                      <tr key={s.id || s.simpanan_id || idx}>
                        <td>{idx + 1}</td>
                        <td>{s.anggota?.nama_lengkap || '-'}</td>
                        <td style={{ textTransform: 'capitalize' }}>{s.jenis}</td>
                        <td>{formatRupiah(s.jumlah)}</td>
                        <td>{s.periode || '-'}</td>
                        <td>{tgl ? new Date(tgl).toLocaleDateString('id-ID') : '-'}</td>
                      </tr>
                    );
                  }) : <tr><td colSpan={6} style={{ textAlign: 'center', padding: 24 }}>Tidak ada data transaksi simpanan</td></tr>)}

                  {activeTab === 'pinjaman' && (pinjamanRows.length ? pinjamanRows.map((p, idx) => (
                    <tr key={p.id || p.pinjaman_id || idx}>
                      <td>{idx + 1}</td>
                      <td>{p.anggota?.no_anggota || '-'}</td>
                      <td>{p.anggota?.nama_lengkap || '-'}</td>
                      <td>
                        <span className={`badge ${p.anggota?.status_kepegawaian === 'pns' ? 'badge-info' : 'badge-warning'}`}>
                          {p.anggota?.status_kepegawaian === 'pns' ? 'PNS' : 'Non-PNS'}
                        </span>
                      </td>
                      <td>{formatRupiah(p.jumlah_pinjaman)}</td>
                      <td style={{ fontWeight: 600 }}>{formatRupiah(p.sisa_pinjaman)}</td>
                      <td>{p.status.replace(/_/g, ' ')}</td>
                    </tr>
                  )) : <tr><td colSpan={7} style={{ textAlign: 'center', padding: 24 }}>Tidak ada data piutang / pinjaman</td></tr>)}

                  {activeTab === 'angsuran' && (data?.angsuran?.length ? data.angsuran.map((a, idx) => (
                    <tr key={a.id || a.angsuran_id || idx}>
                      <td>{idx + 1}</td>
                      <td>{a.pinjaman?.nomor_pinjaman || '-'}</td>
                      <td>{a.anggota_angsuran?.nama_lengkap || a.anggota?.nama_lengkap || '-'}</td>
                      <td>{a.angsuran_ke}</td>
                      <td>{formatRupiah(a.jumlah_pokok)}</td>
                      <td>{formatRupiah(a.jumlah_jasa)}</td>
                      <td style={{ fontWeight: 600 }}>{formatRupiah(a.total_angsuran)}</td>
                      <td>{a.status.replace(/_/g, ' ')}</td>
                    </tr>
                  )) : <tr><td colSpan={8} style={{ textAlign: 'center', padding: 24 }}>Tidak ada data angsuran</td></tr>)}
                </tbody>
                {activeTab === 'simpanan' && simpananViewMode === 'rekap' && (data?.rekapAnggota?.length ?? 0) > 0 && (
                  <tfoot>
                    <tr style={{ fontWeight: 700, background: 'var(--bg-secondary)' }}>
                      <td colSpan={3} style={{ textAlign: 'center' }}>TOTAL</td>
                      <td>{formatRupiah(data?.summary?.totalPokok)}</td>
                      <td>{formatRupiah(data?.summary?.totalWajib)}</td>
                      <td>{formatRupiah(data?.summary?.grandTotal)}</td>
                    </tr>
                  </tfoot>
                )}
                {activeTab === 'pinjaman' && pinjamanRows.length > 0 && (
                  <tfoot>
                    <tr style={{ fontWeight: 700, background: 'var(--bg-secondary)' }}>
                      <td colSpan={5} style={{ textAlign: 'center' }}>TOTAL SISA PIUTANG</td>
                      <td colSpan={2}>{formatRupiah(data?.summary?.totalSisaPiutang)}</td>
                    </tr>
                  </tfoot>
                )}
              </table>
            </div>
          </div>
        </>
      )}
      </div>

      {/* Printable RAT Document (visible only when printing) */}
      {!loading && (
        <LaporanPrintable
          activeTab={activeTab}
          tahun={tahun}
          simpananViewMode={simpananViewMode}
          pinjamanViewMode={pinjamanViewMode}
          data={data}
        />
      )}
    </div>
  );
};

export default LaporanPage;
