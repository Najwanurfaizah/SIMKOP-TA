import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlineChartBar, HiOutlineUserGroup, HiOutlineCash, HiOutlineCreditCard, HiOutlineCalendar } from 'react-icons/hi';

export interface LaporanAnggota {
  id: number | string;
  nama_lengkap: string;
  no_anggota?: string;
  nip_nik: string;
  status_keanggotaan: string;
}

export interface LaporanSimpanan {
  id: number | string;
  anggota?: { nama_lengkap?: string };
  jenis: string;
  jumlah: number;
  periode?: string;
  tanggal_bayar?: string;
}

export interface LaporanPinjaman {
  id: number | string;
  nomor_pinjaman: string;
  anggota?: { nama_lengkap?: string };
  jumlah_pinjaman: number;
  status: string;
}

export interface LaporanAngsuran {
  id: number | string;
  pinjaman?: { nomor_pinjaman?: string };
  anggota?: { nama_lengkap?: string };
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
      const res = await api.get(`/laporan/${activeTab}`); 
      setData(res.data); 
    } catch (err) { 
      toast.error('Gagal memuat laporan'); 
    } finally { 
      setLoading(false); 
    }
  };

  const formatRupiah = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

  const tabs = [
    { key: 'anggota', label: 'Anggota', icon: <HiOutlineUserGroup /> },
    { key: 'simpanan', label: 'Simpanan', icon: <HiOutlineCash /> },
    { key: 'pinjaman', label: 'Pinjaman', icon: <HiOutlineCreditCard /> },
    { key: 'angsuran', label: 'Angsuran', icon: <HiOutlineCalendar /> },
  ];

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title"><HiOutlineChartBar style={{ marginRight: 8 }} /> Laporan</h1>
      </div>

      <div className="flex gap-8" style={{ marginBottom: 24 }}>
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
                  <div className="stat-card"><div className="stat-value">{data.summary.totalAktif}</div><div className="stat-label">Aktif</div></div>
                  <div className="stat-card"><div className="stat-value">{data.summary.totalCalon}</div><div className="stat-label">Calon</div></div>
                  <div className="stat-card"><div className="stat-value">{data.summary.total}</div><div className="stat-label">Total</div></div>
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
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalPinjamanLunas)}</div><div className="stat-label">Pinjaman Lunas</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalJasa)}</div><div className="stat-label">Total Jasa</div></div>
                </>
              )}
              {activeTab === 'angsuran' && (
                <>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalDiterima)}</div><div className="stat-label">Total Diterima</div></div>
                  <div className="stat-card"><div className="stat-value">{formatRupiah(data.summary.totalBelumBayar)}</div><div className="stat-label">Belum Bayar</div></div>
                  <div className="stat-card"><div className="stat-value">{data.summary.totalTerlambat}</div><div className="stat-label">Terlambat</div></div>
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
                    <tr key={a.id}><td>{a.nama_lengkap}</td><td>{a.no_anggota || '-'}</td><td>{a.nip_nik}</td><td><span className={`badge ${a.status_keanggotaan === 'aktif' ? 'badge-success' : 'badge-secondary'}`}>{a.status_keanggotaan}</span></td></tr>
                  ))}
                  {activeTab === 'simpanan' && data?.simpanan?.map((s) => (
                    <tr key={s.id}><td>{s.anggota?.nama_lengkap}</td><td>{s.jenis}</td><td>{formatRupiah(s.jumlah)}</td><td>{s.periode || '-'}</td><td>{s.tanggal_bayar ? new Date(s.tanggal_bayar).toLocaleDateString('id-ID') : '-'}</td></tr>
                  ))}
                  {activeTab === 'pinjaman' && data?.pinjaman?.map((p) => (
                    <tr key={p.id}><td>{p.nomor_pinjaman}</td><td>{p.anggota?.nama_lengkap}</td><td>{formatRupiah(p.jumlah_pinjaman)}</td><td>{p.status.replace(/_/g, ' ')}</td></tr>
                  ))}
                  {activeTab === 'angsuran' && data?.angsuran?.map((a) => (
                    <tr key={a.id}><td>{a.pinjaman?.nomor_pinjaman}</td><td>{a.anggota?.nama_lengkap}</td><td>{a.angsuran_ke}</td><td>{formatRupiah(a.total_angsuran)}</td><td>{a.status.replace(/_/g, ' ')}</td></tr>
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
