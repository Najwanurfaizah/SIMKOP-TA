import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlineSearch, HiOutlineDownload } from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport';
import { PinjamanInfo } from './AngsuranPage'; // We can share this simple interface

export interface MonitoringAnggota {
  nama_lengkap?: string;
}

export interface MonitoringAngsuranRecord {
  id: number | string;
  angsuran_ke: number;
  total_angsuran: number;
  jatuh_tempo: string;
  status: string;
  pinjaman?: PinjamanInfo;
  anggota?: MonitoringAnggota;
}

export interface MonitoringAngsuranPagination {
  page?: number;
}

export interface MonitoringAngsuranData {
  angsuran: MonitoringAngsuranRecord[];
  pagination: MonitoringAngsuranPagination;
}

export interface AngsuranFilterParams {
  status?: string;
  search?: string;
}

const MonitoringAngsuranPage = () => {
  const [data, setData] = useState<MonitoringAngsuranData>({ angsuran: [], pagination: {} });
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<(string | number)[]>([]);
  const [updating, setUpdating] = useState(false);

  useEffect(() => { 
    fetchData(); 
    setSelectedIds([]);
  }, [filterStatus]);

  const fetchData = async () => {
    try {
      const params: AngsuranFilterParams = {};
      if (filterStatus) params.status = filterStatus;
      if (search) params.search = search;
      const res = await api.get('/angsuran/monitoring', { params });
      setData(res.data);
    } catch (err) { 
      toast.error('Gagal memuat data'); 
    } finally { 
      setLoading(false); 
    }
  };

  const formatRupiah = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

  const handleBulkUpdate = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Anda yakin ingin menandai ${selectedIds.length} angsuran sebagai Lunas?`)) return;

    setUpdating(true);
    try {
      await api.post('/angsuran/bulk-update', { angsuran_ids: selectedIds });
      toast.success('Berhasil menandai angsuran sebagai lunas.');
      setSelectedIds([]);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui angsuran.');
    } finally {
      setUpdating(false);
    }
  };

  const handleExport = () => {
    if (!data.angsuran || !data.angsuran.length) {
      toast.error('Tidak ada data untuk diekspor');
      return;
    }
    const exportData = data.angsuran.map((a, i) => ({
      'No': (data.pagination?.page ? (data.pagination.page - 1) * 10 : 0) + i + 1,
      'Anggota': a.anggota?.nama_lengkap || '-',
      'Pinjaman': a.pinjaman?.nomor_pinjaman || '-',
      'Angsuran Ke': a.angsuran_ke,
      'Total': a.total_angsuran,
      'Jatuh Tempo': new Date(a.jatuh_tempo).toLocaleDateString('id-ID'),
      'Status': a.status.replace(/_/g, ' ')
    }));
    exportToCSV(exportData, 'Monitoring_Angsuran');
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Monitoring Angsuran</h1>
      </div>
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="flex justify-between items-center flex-wrap gap-16">
          <select className="form-select" style={{ width: 200 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">Semua Status</option>
            <option value="belum_bayar">Belum Bayar</option>
            <option value="lunas">Lunas</option>
            <option value="terlambat">Terlambat</option>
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

        {selectedIds.length > 0 && (
          <div style={{ marginTop: 16, padding: 12, background: 'var(--bg-secondary)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontWeight: 500 }}>{selectedIds.length} item dipilih</span>
            <button onClick={handleBulkUpdate} className="btn btn-primary" disabled={updating}>
              {updating ? 'Menyimpan...' : 'Tandai Lunas (Potong Gaji)'}
            </button>
          </div>
        )}
      </div>
      <div className="card">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th style={{width: 40, textAlign: 'center'}}>
                  <input 
                    type="checkbox" 
                    onChange={(e) => {
                      if (e.target.checked) {
                        const pendings = data.angsuran.filter(a => a.status !== 'lunas').map(a => a.id);
                        setSelectedIds(pendings);
                      } else {
                        setSelectedIds([]);
                      }
                    }}
                    checked={data.angsuran.length > 0 && selectedIds.length === data.angsuran.filter(a => a.status !== 'lunas').length && selectedIds.length > 0}
                  />
                </th>
                <th style={{width: 50, textAlign:'center'}}>No</th>
                <th>Anggota</th><th>Pinjaman</th><th>Ke-</th><th>Total</th><th>Jatuh Tempo</th><th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.angsuran?.map((a, idx) => (
                <tr key={a.id}>
                  <td style={{textAlign: 'center'}}>
                    {a.status !== 'lunas' && (
                      <input 
                        type="checkbox" 
                        checked={selectedIds.includes(a.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedIds([...selectedIds, a.id]);
                          else setSelectedIds(selectedIds.filter(id => id !== a.id));
                        }}
                      />
                    )}
                  </td>
                  <td style={{textAlign: 'center'}}>{(data.pagination?.page ? (data.pagination.page - 1) * 10 : 0) + idx + 1}</td>
                  <td>{a.anggota?.nama_lengkap}</td>
                  <td>{a.pinjaman?.nomor_pinjaman}</td>
                  <td>{a.angsuran_ke}</td>
                  <td>{formatRupiah(a.total_angsuran)}</td>
                  <td>{new Date(a.jatuh_tempo).toLocaleDateString('id-ID')}</td>
                  <td><span className={`badge ${a.status === 'lunas' ? 'badge-success' : a.status === 'terlambat' ? 'badge-danger' : 'badge-warning'}`}>{a.status.replace(/_/g, ' ')}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default MonitoringAngsuranPage;
