import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlineSearch, HiOutlineDownload } from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport';

export interface MonitoringAnggota {
  nama_lengkap?: string;
  no_anggota?: string | null;
}

export interface MonitoringSimpanan {
  id: number | string;
  jenis: string;
  jumlah: number;
  periode?: string | null;
  status: string;
  tanggal_bayar?: string | null;
  anggota?: MonitoringAnggota;
}

export interface MonitoringPagination {
  totalPages: number;
}

export interface MonitoringData {
  simpanan: MonitoringSimpanan[];
  totalSimpananLunas: number;
  pagination: MonitoringPagination;
}

export interface MonitoringFilters {
  jenis: string;
  search: string;
  page: number;
}

const MonitoringSimpananPage = () => {
  const [data, setData] = useState<MonitoringData>({ simpanan: [], totalSimpananLunas: 0, pagination: { totalPages: 0 } });
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<MonitoringFilters>({ jenis: '', search: '', page: 1 });
  const [selectedIds, setSelectedIds] = useState<(string | number)[]>([]);
  const [updating, setUpdating] = useState(false);

  useEffect(() => { 
    fetchData(); 
    setSelectedIds([]); 
  }, [filters.page, filters.jenis]);

  const fetchData = async () => {
    try {
      const res = await api.get('/simpanan/monitoring', { params: filters });
      setData(res.data);
    } catch (err) { 
      toast.error('Gagal memuat data'); 
    } finally { 
      setLoading(false); 
    }
  };

  const handleExport = () => {
    if (!data.simpanan || !data.simpanan.length) {
      toast.error('Tidak ada data untuk diekspor');
      return;
    }
    const exportData = data.simpanan.map((s, i) => ({
      'No': (filters.page - 1) * 10 + i + 1,
      'Nama Anggota': s.anggota?.nama_lengkap || '-',
      'No Anggota': s.anggota?.no_anggota || '-',
      'Jenis': s.jenis,
      'Jumlah': s.jumlah,
      'Periode': s.periode || '-',
      'Status': s.status,
      'Tgl Bayar': s.tanggal_bayar ? new Date(s.tanggal_bayar).toLocaleDateString('id-ID') : '-'
    }));
    exportToCSV(exportData, 'Data_Simpanan');
  };

  const handleBulkUpdate = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Anda yakin ingin menandai ${selectedIds.length} simpanan sebagai Lunas?`)) return;

    setUpdating(true);
    try {
      await api.post('/simpanan/bulk-update', { simpanan_ids: selectedIds });
      toast.success('Berhasil menandai simpanan sebagai lunas.');
      setSelectedIds([]);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memperbarui simpanan.');
    } finally {
      setUpdating(false);
    }
  };

  const formatRupiah = (n: number) => new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title">Monitoring Simpanan</h1>
        <p className="page-subtitle">Total Simpanan Lunas: {formatRupiah(data.totalSimpananLunas)}</p>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <div className="flex justify-between items-center flex-wrap gap-16">
          <div className="flex gap-12" style={{ flexWrap: 'wrap' }}>
            <select className="form-select" style={{ width: 180 }} value={filters.jenis} onChange={(e) => setFilters({ ...filters, jenis: e.target.value, page: 1 })}>
              <option value="">Semua Jenis</option>
              <option value="pokok">Pokok</option>
              <option value="wajib">Wajib</option>
            </select>
          </div>
          
          <form onSubmit={(e) => { e.preventDefault(); fetchData(); }} className="flex gap-8">
            <div style={{ position: 'relative', flex: 1, minWidth: 250 }}>
              <HiOutlineSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input type="text" className="form-input" style={{ paddingLeft: 42 }} placeholder="Cari nama anggota..." value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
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
                        const pendings = data.simpanan.filter(s => s.status !== 'lunas').map(s => s.id);
                        setSelectedIds(pendings);
                      } else {
                        setSelectedIds([]);
                      }
                    }}
                    checked={data.simpanan.length > 0 && selectedIds.length === data.simpanan.filter(s => s.status !== 'lunas').length && selectedIds.length > 0}
                  />
                </th>
                <th style={{width: 50, textAlign:'center'}}>No</th>
                <th>Anggota</th><th>No. Anggota</th><th>Jenis</th><th>Jumlah</th><th>Periode</th><th>Status</th><th>Tgl Bayar</th>
              </tr>
            </thead>
            <tbody>
              {data.simpanan?.map((s, idx) => (
                <tr key={s.id}>
                  <td style={{textAlign: 'center'}}>
                    {s.status !== 'lunas' && (
                      <input 
                        type="checkbox" 
                        checked={selectedIds.includes(s.id)}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedIds([...selectedIds, s.id]);
                          else setSelectedIds(selectedIds.filter(id => id !== s.id));
                        }}
                      />
                    )}
                  </td>
                  <td style={{textAlign: 'center'}}>{(filters.page - 1) * 10 + idx + 1}</td>
                  <td>{s.anggota?.nama_lengkap}</td>
                  <td>{s.anggota?.no_anggota}</td>
                  <td><span className={`badge ${s.jenis === 'pokok' ? 'badge-info' : 'badge-secondary'}`}>{s.jenis}</span></td>
                  <td>{formatRupiah(s.jumlah)}</td>
                  <td>{s.periode || '-'}</td>
                  <td><span className={`badge ${s.status === 'lunas' ? 'badge-success' : s.status === 'pending' ? 'badge-warning' : 'badge-danger'}`}>{s.status}</span></td>
                  <td>{s.tanggal_bayar ? new Date(s.tanggal_bayar).toLocaleDateString('id-ID') : '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {(data.pagination?.totalPages || 0) > 1 && (
          <div className="pagination">
            <button type="button" onClick={() => setFilters({...filters, page: filters.page - 1})} disabled={filters.page <= 1}>Prev</button>
            {Array.from({ length: data.pagination.totalPages }, (_, i) => (
              <button key={i + 1} type="button" onClick={() => setFilters({...filters, page: i + 1})} className={filters.page === i + 1 ? 'active' : ''}>{i + 1}</button>
            ))}
            <button type="button" onClick={() => setFilters({...filters, page: filters.page + 1})} disabled={filters.page >= data.pagination.totalPages}>Next</button>
          </div>
        )}
      </div>
    </div>
  );
};

export default MonitoringSimpananPage;
