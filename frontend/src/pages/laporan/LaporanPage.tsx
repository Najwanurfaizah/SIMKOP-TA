import React, { useState, useEffect } from 'react';
import { laporanService } from '../../services';
import toast from 'react-hot-toast';
import {
  HiOutlineChartBar,
  HiOutlineUserGroup,
  HiOutlineCash,
  HiOutlineCreditCard,
  HiOutlineCalendar,
  HiOutlineDownload
} from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport';

export interface LaporanAnggota {
  id?: number | string;
  anggota_id?: number | string;
  nama_lengkap: string;
  no_anggota?: string;
  nip_nik: string;
  status_keanggotaan: string;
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
  anggota?: { nama_lengkap?: string; no_anggota?: string };
  jumlah_pinjaman: number;
  status: string;
}

export interface LaporanAngsuran {
  id?: number | string;
  angsuran_id?: number | string;
  pinjaman?: { nomor_pinjaman?: string };
  anggota?: { nama_lengkap?: string; no_anggota?: string };
  anggota_angsuran?: { nama_lengkap?: string; no_anggota?: string };
  angsuran_ke: number;
  total_angsuran: number;
  status: string;
}

export interface LaporanData {
  summary?: any;
  anggota?: LaporanAnggota[];
  simpanan?: LaporanSimpanan[];
  pinjaman?: LaporanPinjaman[];
  angsuran?: LaporanAngsuran[];
}

const LaporanPage = () => {
  const [activeTab, setActiveTab] = useState('anggota');
  const [data, setData] = useState<LaporanData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { fetchData(); }, [activeTab]);

  const fetchData = async () => {
    setLoading(true);
    try { 
      const res = await laporanService.getLaporan(activeTab); 
      setData(res.data); 
    } catch (err) { 
      toast.error('Gagal memuat laporan'); 
    } finally { 
      setLoading(false); 
    }
  };

  const formatRupiah = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

  const handleExport = () => {
    if (!data) return;
    if (activeTab === 'anggota' && data.anggota?.length) {
      exportToCSV(
        data.anggota.map((a, i) => ({
          No: i + 1,
          Nama: a.nama_lengkap,
          'No. Anggota': a.no_anggota || '-',
          'NIP/NIK': a.nip_nik,
          Status: a.status_keanggotaan
        })),
        'Laporan_Anggota_SIMKOP'
      );
      toast.success('Laporan anggota berhasil diekspor');
    } else if (activeTab === 'simpanan' && data.simpanan?.length) {
      exportToCSV(
        data.simpanan.map((s, i) => {
          const tgl = s.tanggal_pembayaran || s.tanggal_bayar;
          return {
            No: i + 1,
            Anggota: s.anggota?.nama_lengkap || '-',
            Jenis: s.jenis,
            Jumlah: s.jumlah,
            Periode: s.periode || '-',
            'Tgl Bayar': tgl ? new Date(tgl).toLocaleDateString('id-ID') : '-'
          };
        }),
        'Laporan_Simpanan_SIMKOP'
      );
      toast.success('Laporan simpanan berhasil diekspor');
    } else if (activeTab === 'pinjaman' && data.pinjaman?.length) {
      exportToCSV(
        data.pinjaman.map((p, i) => ({
          No: i + 1,
          'No. Pinjaman': p.nomor_pinjaman,
          Anggota: p.anggota?.nama_lengkap || '-',
          Jumlah: p.jumlah_pinjaman,
          Status: p.status.replace(/_/g, ' ')
        })),
        'Laporan_Pinjaman_SIMKOP'
      );
      toast.success('Laporan pinjaman berhasil diekspor');
    } else if (activeTab === 'angsuran' && data.angsuran?.length) {
      exportToCSV(
        data.angsuran.map((a, i) => ({
          No: i + 1,
          Pinjaman: a.pinjaman?.nomor_pinjaman || '-',
          Anggota: a.anggota_angsuran?.nama_lengkap || a.anggota?.nama_lengkap || '-',
          'Angsuran Ke': a.angsuran_ke,
          Total: a.total_angsuran,
          Status: a.status.replace(/_/g, ' ')
        })),
        'Laporan_Angsuran_SIMKOP'
      );
      toast.success('Laporan angsuran berhasil diekspor');
    } else {
      toast.error('Tidak ada data untuk diekspor');
    }
  };

  const tabs = [
    { key: 'anggota', label: 'Anggota', icon: <HiOutlineUserGroup /> },
    { key: 'simpanan', label: 'Simpanan', icon: <HiOutlineCash /> },
    { key: 'pinjaman', label: 'Pinjaman', icon: <HiOutlineCreditCard /> },
    { key: 'angsuran', label: 'Angsuran', icon: <HiOutlineCalendar /> },
  ];

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h1 className="page-title"><HiOutlineChartBar style={{ marginRight: 8 }} /> Laporan Koperasi</h1>
          <p className="page-subtitle">Ringkasan data keanggotaan, simpanan, pinjaman, dan angsuran koperasi</p>
        </div>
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

      <div className="flex gap-8" style={{ marginBottom: 24, flexWrap: 'wrap' }}>
        {tabs.map((tab) => (
          <button key={tab.key} onClick={() => setActiveTab(tab.key)} className={`btn ${activeTab === tab.key ? 'btn-primary' : 'btn-secondary'}`}>
            {tab.icon} {tab.label}
          </button>
        ))}
      </div>

      {loading ? <div className="loading-page"><div className="spinner"></div></div> : (
        <>
          {/* Summary Cards */}
          {data?.summary && (
            <div className="grid grid-3" style={{ marginBottom: 24 }}>
              {activeTab === 'anggota' && (
                <>
                  <div className="stat-card"><div className="stat-value">{data.summary.totalAktif ?? 0}</div><div className="stat-label">Aktif</div></div>
                  <div className="stat-card"><div className="stat-value">{data.summary.totalMenunggu ?? data.summary.totalCalon ?? 0}</div><div className="stat-label">Menunggu / Calon</div></div>
                  <div className="stat-card"><div className="stat-value">{data.summary.total ?? 0}</div><div className="stat-label">Total</div></div>
                </>
              )}
              {activeTab === 'simpanan' && (
                <>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalPokok)}</div><div className="stat-label">Simpanan Pokok</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalWajib)}</div><div className="stat-label">Simpanan Wajib</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.grandTotal)}</div><div className="stat-label">Total Simpanan</div></div>
                </>
              )}
              {activeTab === 'pinjaman' && (
                <>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalPinjamanAktif)}</div><div className="stat-label">Pinjaman Aktif</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalPinjamanSelesai ?? data.summary.totalPinjamanLunas)}</div><div className="stat-label">Pinjaman Lunas</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalJasa)}</div><div className="stat-label">Total Jasa</div></div>
                </>
              )}
              {activeTab === 'angsuran' && (
                <>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalDiterima)}</div><div className="stat-label">Total Diterima</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalBelumBayar)}</div><div className="stat-label">Belum Bayar</div></div>
                  <div className="stat-card"><div className="stat-value">{data.summary.totalTerlambat ?? 0}</div><div className="stat-label">Terlambat</div></div>
                </>
              )}
            </div>
          )}

          {/* Data Table */}
          <div className="card">
            <div className="table-container">
              <table>
                <thead>
                  {activeTab === 'anggota' && <tr><th>Nama</th><th>No. Anggota</th><th>NIP/NIK</th><th>Status</th></tr>}
                  {activeTab === 'simpanan' && <tr><th>Anggota</th><th>Jenis</th><th>Jumlah</th><th>Periode</th><th>Tgl Bayar</th></tr>}
                  {activeTab === 'pinjaman' && <tr><th>No. Pinjaman</th><th>Anggota</th><th>Jumlah</th><th>Status</th></tr>}
                  {activeTab === 'angsuran' && <tr><th>Pinjaman</th><th>Anggota</th><th>Ke-</th><th>Total</th><th>Status</th></tr>}
                </thead>
                <tbody>
                  {activeTab === 'anggota' && data?.anggota?.map((a) => (
                    <tr key={a.id || a.anggota_id}><td>{a.nama_lengkap}</td><td>{a.no_anggota || '-'}</td><td>{a.nip_nik}</td><td><span className={`badge ${a.status_keanggotaan === 'aktif' ? 'badge-success' : 'badge-secondary'}`}>{a.status_keanggotaan}</span></td></tr>
                  ))}
                  {activeTab === 'simpanan' && data?.simpanan?.map((s) => {
                    const tgl = s.tanggal_pembayaran || s.tanggal_bayar;
                    return (
                      <tr key={s.id || s.simpanan_id}><td>{s.anggota?.nama_lengkap || '-'}</td><td>{s.jenis}</td><td>{formatRupiah(s.jumlah)}</td><td>{s.periode || '-'}</td><td>{tgl ? new Date(tgl).toLocaleDateString('id-ID') : '-'}</td></tr>
                    );
                  })}
                  {activeTab === 'pinjaman' && data?.pinjaman?.map((p) => (
                    <tr key={p.id || p.pinjaman_id}><td>{p.nomor_pinjaman}</td><td>{p.anggota?.nama_lengkap || '-'}</td><td>{formatRupiah(p.jumlah_pinjaman)}</td><td>{p.status.replace(/_/g, ' ')}</td></tr>
                  ))}
                  {activeTab === 'angsuran' && data?.angsuran?.map((a) => (
                    <tr key={a.id || a.angsuran_id}><td>{a.pinjaman?.nomor_pinjaman || '-'}</td><td>{a.anggota_angsuran?.nama_lengkap || a.anggota?.nama_lengkap || '-'}</td><td>{a.angsuran_ke}</td><td>{formatRupiah(a.total_angsuran)}</td><td>{a.status.replace(/_/g, ' ')}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default LaporanPage;
