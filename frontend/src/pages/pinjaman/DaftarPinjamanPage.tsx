import React, { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { pinjamanService } from '../../services';
import toast from 'react-hot-toast';
import { HiOutlineSearch, HiOutlineDownload, HiOutlineArrowNarrowRight } from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport';
import type { DaftarPinjaman, JenisPinjaman } from '../../types';

export interface PinjamanFilterParams {
  status?: string;
  search?: string;
}

const DaftarPinjamanPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [pinjaman, setPinjaman] = useState<DaftarPinjaman[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState(() => searchParams.get('status') || '');
  const [search, setSearch] = useState('');

  useEffect(() => { 
    fetchData(); 
  }, [filterStatus]);

  const fetchData = async () => {
    try {
      const params: PinjamanFilterParams = {};
      if (filterStatus) params.status = filterStatus;
      if (search) params.search = search;
      const res = await pinjamanService.getDaftar<{ pinjaman: DaftarPinjaman[] }>(params as Record<string, unknown>);
      setPinjaman(res.data.pinjaman || []);
    } catch { 
      toast.error('Gagal memuat data pinjaman'); 
    } finally { 
      setLoading(false); 
    }
  };

  const statusLabel = (status: string): string => {
    const map: Record<string, string> = {
      diajukan: 'Menunggu Review Bendahara',
      ditinjau: 'Menunggu Persetujuan Ketua',
      disetujui_ketua: 'Disetujui Ketua (Menunggu Pencairan)',
      ditolak_bendahara: 'Ditolak Bendahara',
      ditolak_ketua: 'Ditolak Ketua',
      dicairkan: 'Pinjaman Aktif (Dicairkan)',
      selesai: 'Selesai (Lunas)',
      dibatalkan: 'Dibatalkan Pemohon'
    };
    return map[status] || (status ? status.replace(/_/g, ' ') : '-');
  };

  const jenisLabel = (jenis?: JenisPinjaman | string): string => {
    if (jenis === 'pertama') return 'Pinjaman Pertama';
    if (jenis === 'perpanjangan') return 'Perpanjangan';
    return 'Pinjaman Berikutnya';
  };

  const jenisBadge = (jenis?: JenisPinjaman | string) => {
    if (jenis === 'pertama') return <span className="badge badge-primary">Pinjaman Pertama</span>;
    if (jenis === 'perpanjangan') return <span className="badge badge-warning">Perpanjangan</span>;
    return <span className="badge badge-secondary">Pinjaman Berikutnya</span>;
  };

  const handleExport = () => {
    if (!pinjaman || !pinjaman.length) {
      toast.error('Tidak ada data untuk diekspor');
      return;
    }
    const exportData = pinjaman.map((p, i) => ({
      'No': i + 1,
      'No Pinjaman': p.nomor_pinjaman,
      'Nama Anggota': p.anggota?.nama_lengkap || '-',
      'Jenis Pinjaman': jenisLabel(p.jenis_pinjaman),
      'Jumlah Pinjaman': p.jumlah_pinjaman,
      'Jumlah Ditransfer': p.jenis_pinjaman === 'perpanjangan' ? (p.jumlah_ditransfer || p.jumlah_pinjaman) : p.jumlah_pinjaman,
      'Tenor': `${p.tenor} bln`,
      'Status': statusLabel(p.status),
      'Tanggal Pengajuan': p.tanggal_pengajuan ? new Date(p.tanggal_pengajuan).toLocaleDateString('id-ID') : '-'
    }));
    exportToCSV(exportData, 'Data_Pinjaman_SIMKOP');
  };

  const formatRupiah = (n: number | string | null | undefined): string => {
    const val = typeof n === 'string' ? parseFloat(n) : n;
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val || 0);
  };

  const statusBadge = (status: string) => {
    const map: Record<string, [string, string]> = {
      diajukan: ['badge-info', 'Menunggu Review Bendahara'],
      ditinjau: ['badge-warning', 'Menunggu Persetujuan Ketua'],
      disetujui_ketua: ['badge-info', 'Disetujui Ketua'],
      ditolak_bendahara: ['badge-danger', 'Ditolak Bendahara'],
      ditolak_ketua: ['badge-danger', 'Ditolak Ketua'],
      dicairkan: ['badge-success', 'Pinjaman Aktif'],
      selesai: ['badge-secondary', 'Selesai (Lunas)']
    };
    const [cls, text] = map[status] || ['badge-secondary', status ? status.replace(/_/g, ' ') : '-'];
    return <span className={`badge ${cls}`}>{text}</span>;
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Daftar Pinjaman</h1>
        <p className="page-subtitle">Monitoring dan pengelolaan seluruh pengajuan pinjaman anggota koperasi</p>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <div className="flex justify-between items-center flex-wrap gap-16">
          <select 
            className="form-select" 
            style={{ width: 280 }} 
            value={filterStatus} 
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="">Semua Status Pinjaman</option>
            <option value="diajukan">Menunggu Review Bendahara</option>
            <option value="ditinjau">Menunggu Persetujuan Ketua</option>
            <option value="disetujui_ketua">Disetujui Ketua (Menunggu Pencairan)</option>
            <option value="dicairkan">Pinjaman Aktif (Dicairkan)</option>
            <option value="selesai">Selesai (Lunas)</option>
            <option value="ditolak_bendahara">Ditolak Bendahara</option>
            <option value="ditolak_ketua">Ditolak Ketua</option>
          </select>

          <form onSubmit={(e) => { e.preventDefault(); fetchData(); }} className="flex gap-8">
            <div style={{ position: 'relative', flex: 1, minWidth: 250 }}>
              <HiOutlineSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input 
                type="text" 
                className="form-input" 
                style={{ paddingLeft: 42 }} 
                placeholder="Cari nama anggota..." 
                value={search} 
                onChange={(e) => setSearch(e.target.value)} 
              />
            </div>
            <button type="submit" className="btn btn-primary">Cari</button>
            <button type="button" onClick={handleExport} className="btn btn-secondary flex items-center gap-8">
              <HiOutlineDownload /> Download Excel
            </button>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th style={{ width: 50, textAlign: 'center' }}>No</th>
                <th>No. Pinjaman</th>
                <th>Nama Anggota</th>
                <th>Jenis Pinjaman</th>
                <th>Jumlah Pinjaman</th>
                <th>Tenor</th>
                <th>Status</th>
                <th>Tanggal Pengajuan</th>
                <th style={{ textAlign: 'center' }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {pinjaman.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center text-muted" style={{ padding: 32 }}>
                    Tidak ada data pinjaman
                  </td>
                </tr>
              ) : (
                pinjaman.map((p, idx) => (
                  <tr key={p.pinjaman_id || p.id}>
                    <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                    <td style={{ fontWeight: 600 }}>{p.nomor_pinjaman}</td>
                    <td>{p.anggota?.nama_lengkap || '-'}</td>
                    <td>{jenisBadge(p.jenis_pinjaman)}</td>
                    <td style={{ fontWeight: 600 }}>
                      {formatRupiah(p.jumlah_pinjaman)}
                      {p.jenis_pinjaman === 'perpanjangan' && p.jumlah_ditransfer && (
                        <div style={{ fontSize: 11, color: 'var(--success)', fontWeight: 'normal' }}>
                          Trf: {formatRupiah(p.jumlah_ditransfer)}
                        </div>
                      )}
                    </td>
                    <td>{p.tenor} bln</td>
                    <td>{statusBadge(p.status)}</td>
                    <td>{p.tanggal_pengajuan ? new Date(p.tanggal_pengajuan).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' }) : '-'}</td>
                    <td style={{ textAlign: 'center' }}>
                      <button 
                        onClick={() => navigate(`/pinjaman/${p.pinjaman_id || p.id}`)} 
                        className="btn btn-sm btn-secondary flex items-center gap-4"
                        style={{ margin: '0 auto' }}
                      >
                        Detail <HiOutlineArrowNarrowRight size={14} />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default DaftarPinjamanPage;
