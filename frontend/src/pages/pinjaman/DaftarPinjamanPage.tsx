import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlineSearch, HiOutlineDownload } from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport';

export interface DaftarAnggotaPinjaman {
  nama_lengkap?: string;
}

export interface DaftarPinjaman {
  id: number | string;
  nomor_pinjaman: string;
  jumlah_pinjaman: number;
  lama_angsuran: number;
  status: string;
  tanggal_pengajuan: string | null;
  anggota?: DaftarAnggotaPinjaman;
}

export interface PinjamanFilterParams {
  status?: string;
  search?: string;
}

const DaftarPinjamanPage = () => {
  const navigate = useNavigate();
  const [pinjaman, setPinjaman] = useState<DaftarPinjaman[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => { fetchData(); }, [filterStatus]);

  const fetchData = async () => {
    try {
      const params: PinjamanFilterParams = {};
      if (filterStatus) params.status = filterStatus;
      if (search) params.search = search;
      const res = await api.get('/pinjaman/daftar', { params });
      setPinjaman(res.data.pinjaman || []);
    } catch (err) { 
      toast.error('Gagal memuat data'); 
    } finally { 
      setLoading(false); 
    }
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
      'Jumlah Pinjaman': p.jumlah_pinjaman,
      'Lama Angsuran': `${p.lama_angsuran} bln`,
      'Status': p.status,
      'Tanggal Pengajuan': p.tanggal_pengajuan ? new Date(p.tanggal_pengajuan).toLocaleDateString('id-ID') : '-'
    }));
    exportToCSV(exportData, 'Data_Pinjaman');
  };

  const formatRupiah = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

  const statusBadge = (status: string) => {
    const map: Record<string, string[]> = {
      diajukan: ['badge-info', 'Diajukan'], ditinjau_bendahara: ['badge-info', 'Ditinjau'], diteruskan_ke_ketua: ['badge-warning', 'Diteruskan ke Ketua'],
      disetujui: ['badge-success', 'Disetujui'], ditolak: ['badge-danger', 'Ditolak'], dicairkan: ['badge-success', 'Dicairkan'], lunas: ['badge-secondary', 'Lunas']
    };
    const [cls, text] = map[status] || ['badge-secondary', status];
    return <span className={`badge ${cls}`}>{text}</span>;
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Daftar Pinjaman</h1>
        <p className="page-subtitle">Kelola pengajuan pinjaman anggota</p>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <div className="flex justify-between items-center flex-wrap gap-16">
          <select className="form-select" style={{ width: 250 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">Semua Status</option>
            <option value="diajukan">Diajukan</option>
            <option value="ditinjau_bendahara">Ditinjau</option>
            <option value="diteruskan_ke_ketua">Di Ketua</option>
            <option value="disetujui">Disetujui</option>
            <option value="dicairkan">Dicairkan</option>
            <option value="lunas">Lunas</option>
            <option value="ditolak">Ditolak</option>
          </select>

          <form onSubmit={(e) => { e.preventDefault(); fetchData(); }} className="flex gap-8">
            <div style={{ position: 'relative', flex: 1, minWidth: 250 }}>
              <HiOutlineSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input type="text" className="form-input" style={{ paddingLeft: 42 }} placeholder="Cari nama anggota..." value={search} onChange={(e) => setSearch(e.target.value)} />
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
            <thead><tr><th style={{width: 50, textAlign:'center'}}>No</th><th>No. Pinjaman</th><th>Nama</th><th>Jumlah</th><th>Angsuran</th><th>Status</th><th>Tanggal</th><th>Aksi</th></tr></thead>
            <tbody>
              {pinjaman.length === 0 ? (
                <tr><td colSpan={8} className="text-center text-muted" style={{ padding: 32 }}>Tidak ada data</td></tr>
              ) : (
                pinjaman.map((p, idx) => (
                  <tr key={p.id}>
                    <td style={{textAlign: 'center'}}>{idx + 1}</td>
                    <td>{p.nomor_pinjaman}</td>
                    <td>{p.anggota?.nama_lengkap}</td>
                    <td>{formatRupiah(p.jumlah_pinjaman)}</td>
                    <td>{p.lama_angsuran} bln</td>
                    <td>{statusBadge(p.status)}</td>
                    <td>{p.tanggal_pengajuan ? new Date(p.tanggal_pengajuan).toLocaleDateString('id-ID') : '-'}</td>
                    <td>
                      <button onClick={() => navigate(`/pinjaman/${p.id}`)} className="btn btn-sm btn-secondary">Detail</button>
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
