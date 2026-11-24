import React, { useState, useEffect } from 'react';
import { simpananService } from '../../services';
import toast from 'react-hot-toast';
import { 
  HiOutlineSearch, 
  HiOutlineDownload, 
  HiOutlineCash, 
  HiOutlineCheckCircle, 
  HiOutlineClock, 
  HiOutlineInformationCircle,
  HiX
} from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport';

export interface MonitoringAnggota {
  anggota_id?: number | string;
  nama_lengkap?: string;
  no_anggota?: string | null;
  nip_nik?: string | null;
  unit_kerja?: string | null;
}

export interface MonitoringSimpanan {
  id?: number | string;
  simpanan_id?: number | string;
  anggota_id?: number | string;
  jenis: 'pokok' | 'wajib' | string;
  jumlah: number;
  periode?: string | null;
  status: string;
  tanggal_pembayaran?: string | null;
  keterangan?: string | null;
  created_at?: string;
  anggota?: MonitoringAnggota;
  transaksi?: Array<{
    transaksi_id?: number | string;
    tipe?: string;
    payment_type?: string;
    status?: string;
    [key: string]: any;
  }>;
}

const getKeteranganSimpanan = (s: MonitoringSimpanan): string => {
  if (s.keterangan && String(s.keterangan).trim() !== '') {
    return s.keterangan.trim();
  }
  const settledTrx = s.transaksi?.find(t => t.status === 'settlement');
  if (settledTrx) {
    const channel = settledTrx.payment_type ? ` (${String(settledTrx.payment_type).replace(/_/g, ' ').toUpperCase()})` : '';
    return `Pembayaran Midtrans${channel}`;
  }
  if (s.status === 'lunas') {
    return '-';
  }
  return s.jenis === 'pokok' ? 'Menunggu pembayaran' : 'Menunggu pencatatan potongan gaji';
};

const getStatusBadgeLabel = (s: MonitoringSimpanan): string => {
  if (s.status === 'lunas') return 'Lunas';
  if (s.jenis === 'pokok') return 'Menunggu Pembayaran';
  return 'Menunggu Pencatatan Potongan Gaji';
};

export interface MonitoringPagination {
  page?: number;
  total?: number;
  totalPages?: number;
  limit?: number;
}

export interface MonitoringSummary {
  totalSimpananLunas?: number;
  totalPokokLunas?: number;
  totalWajibLunas?: number;
  totalWajibPending?: number;
  countPending?: number;
}

export interface MonitoringData {
  simpanan: MonitoringSimpanan[];
  totalSimpananLunas?: number;
  summary?: MonitoringSummary;
  pagination?: MonitoringPagination;
}

const MonitoringSimpananPage = () => {
  const [data, setData] = useState<MonitoringData>({ 
    simpanan: [], 
    totalSimpananLunas: 0, 
    summary: {}, 
    pagination: { totalPages: 1, page: 1, total: 0 } 
  });
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'lunas'>('all');
  const [jenisFilter, setJenisFilter] = useState('');
  const [periodeFilter, setPeriodeFilter] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<(string | number)[]>([]);
  
  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [tanggalPencatatan, setTanggalPencatatan] = useState(new Date().toISOString().split('T')[0]);
  const [catatanPencatatan, setCatatanPencatatan] = useState('');
  const [updating, setUpdating] = useState(false);

  useEffect(() => {
    fetchData();
    setSelectedIds([]);
  }, [activeTab, jenisFilter, periodeFilter, page]);

  const fetchData = async () => {
    setLoading(true);
    try {
      const params: any = { page, limit: 10 };
      if (activeTab !== 'all') params.status = activeTab;
      if (jenisFilter) params.jenis = jenisFilter;
      if (periodeFilter.trim()) params.periode = periodeFilter.trim();
      if (search.trim()) params.search = search.trim();

      const res = await simpananService.getMonitoring(params);
      setData(res.data);
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memuat data monitoring simpanan.');
    } finally {
      setLoading(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    fetchData();
  };

  const formatRupiah = (n: number | null | undefined) => 
    new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(n || 0);

  // Filter pending items on current page that are eligible for bulk selection
  const eligiblePendingItems = data.simpanan.filter(
    s => s.jenis === 'wajib' && (s.status === 'pending' || s.status === 'belum_bayar')
  );
  const eligiblePendingIds = eligiblePendingItems
    .map(s => s.simpanan_id || s.id)
    .filter(Boolean) as (string | number)[];

  // Calculate selected total nominal
  const selectedItemsData = data.simpanan.filter(s => {
    const sId = s.simpanan_id || s.id;
    return sId && selectedIds.includes(sId);
  });
  const selectedTotalNominal = selectedItemsData.reduce((acc, curr) => acc + parseFloat(String(curr.jumlah || 0)), 0);

  // Dominant period of selected items
  const selectedPeriods = Array.from(new Set(selectedItemsData.map(s => s.periode).filter(Boolean)));
  const defaultPeriodeStr = selectedPeriods.length > 0 ? selectedPeriods.join(', ') : 'YYYY-MM';

  const handleOpenBulkModal = () => {
    if (selectedIds.length === 0) return;
    setTanggalPencatatan(new Date().toISOString().split('T')[0]);
    setCatatanPencatatan(`Hasil potongan gaji periode ${defaultPeriodeStr}`);
    setShowModal(true);
  };

  const handleConfirmBulkUpdate = async () => {
    if (selectedIds.length === 0) return;
    setUpdating(true);
    try {
      const res = await simpananService.bulkUpdate({
        simpanan_ids: selectedIds,
        catatan: catatanPencatatan,
        tanggal_pencatatan: tanggalPencatatan
      });

      const { processedCount, skippedCount, message } = res.data;
      if (processedCount > 0 && skippedCount === 0) {
        toast.success(`${processedCount} simpanan wajib berhasil dicatat lunas.`);
      } else if (processedCount > 0 && skippedCount > 0) {
        toast.success(`${processedCount} simpanan berhasil dicatat lunas. ${skippedCount} dilewati karena sudah lunas.`);
      } else {
        toast(message || 'Pencatatan selesai.');
      }

      setShowModal(false);
      setSelectedIds([]);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mencatat hasil potongan gaji.');
    } finally {
      setUpdating(false);
    }
  };

  const handleExport = () => {
    if (!data.simpanan || data.simpanan.length === 0) {
      toast.error('Tidak ada data untuk diekspor');
      return;
    }
    const exportData = data.simpanan.map((s, i) => {
      const isLunas = s.status === 'lunas';
      return {
        'No': ((data.pagination?.page || 1) - 1) * 10 + i + 1,
        'Nama Anggota': s.anggota?.nama_lengkap || '-',
        'No. Anggota': s.anggota?.no_anggota || '-',
        'NIP/NIK': s.anggota?.nip_nik || '-',
        'Jenis Simpanan': s.jenis === 'pokok' ? 'Simpanan Pokok' : 'Simpanan Wajib',
        'Periode': s.jenis === 'wajib' ? (s.periode || '-') : '-',
        'Nominal': s.jumlah,
        'Status': getStatusBadgeLabel(s),
        'Tanggal Pencatatan': s.tanggal_pembayaran ? new Date(s.tanggal_pembayaran).toLocaleDateString('id-ID') : '-',
        'Keterangan': getKeteranganSimpanan(s)
      };
    });
    exportToCSV(exportData, 'Monitoring_Simpanan');
  };

  const summary = data.summary || {};
  const totalLunas = summary.totalSimpananLunas ?? (data.totalSimpananLunas || 0);
  const totalPokok = summary.totalPokokLunas ?? 0;
  const totalWajib = summary.totalWajibLunas ?? 0;
  const countPending = summary.countPending ?? 0;
  const totalPendingNominal = summary.totalWajibPending ?? 0;

  return (
    <div>
      {/* 1. Header */}
      <div className="page-header">
        <h1 className="page-title">Monitoring Simpanan</h1>
        <p className="page-subtitle">Pantau simpanan anggota dan catat hasil potongan gaji bulanan.</p>
      </div>

      {/* Info Alert Box */}
      <div 
        className="card" 
        style={{ 
          marginBottom: 20, 
          background: 'rgba(59, 130, 246, 0.05)', 
          borderColor: 'rgba(59, 130, 246, 0.25)', 
          padding: '14px 18px' 
        }}
      >
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
          <HiOutlineInformationCircle size={22} style={{ color: 'var(--primary)', flexShrink: 0, marginTop: 1 }} />
          <div style={{ fontSize: '0.875rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            <strong style={{ color: 'var(--text-primary)' }}>Prinsip Pencatatan:</strong> Simpanan Wajib dipotong dari gaji oleh instansi di luar sistem. Bendahara mencatat hasil potongan tersebut di SIMKOP setelah menerima rekapitulasi pemotongan gaji.
          </div>
        </div>
      </div>

      {/* 2. Summary Cards */}
      <div className="grid grid-4" style={{ marginBottom: 24 }}>
        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--primary-light)', color: 'var(--primary)' }}>
            <HiOutlineCash size={22} />
          </div>
          <div className="stat-value">{formatRupiah(totalLunas)}</div>
          <div className="stat-label">Total Simpanan Lunas</div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--info-light)', color: 'var(--info)' }}>
            <HiOutlineCheckCircle size={22} />
          </div>
          <div className="stat-value">{formatRupiah(totalPokok)}</div>
          <div className="stat-label">Simpanan Pokok Lunas</div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--success-light)', color: 'var(--success)' }}>
            <HiOutlineCheckCircle size={22} />
          </div>
          <div className="stat-value">{formatRupiah(totalWajib)}</div>
          <div className="stat-label">Simpanan Wajib Lunas</div>
        </div>

        <div className="stat-card">
          <div className="stat-icon" style={{ background: 'var(--warning-light)', color: 'var(--warning)' }}>
            <HiOutlineClock size={22} />
          </div>
          <div className="stat-value" style={{ color: countPending > 0 ? 'var(--warning)' : 'inherit' }}>
            {countPending} <span style={{ fontSize: '0.85rem', fontWeight: 400 }}>Tagihan</span>
          </div>
          <div className="stat-label">
            Menunggu Potongan ({formatRupiah(totalPendingNominal)})
          </div>
        </div>
      </div>

      {/* 3. Tab Status */}
      <div className="flex gap-8" style={{ marginBottom: 16 }}>
        <button
          type="button"
          onClick={() => { setActiveTab('all'); setPage(1); }}
          className={`btn ${activeTab === 'all' ? 'btn-primary' : 'btn-secondary'}`}
        >
          Semua
        </button>
        <button
          type="button"
          onClick={() => { setActiveTab('pending'); setPage(1); }}
          className={`btn ${activeTab === 'pending' ? 'btn-primary' : 'btn-secondary'}`}
        >
          Menunggu Pencatatan Potongan Gaji
          {countPending > 0 && (
            <span 
              style={{ 
                marginLeft: 8, 
                padding: '2px 8px', 
                borderRadius: 12, 
                fontSize: 11, 
                fontWeight: 600,
                background: activeTab === 'pending' ? '#fff' : 'var(--warning)', 
                color: activeTab === 'pending' ? 'var(--primary)' : '#fff' 
              }}
            >
              {countPending}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => { setActiveTab('lunas'); setPage(1); }}
          className={`btn ${activeTab === 'lunas' ? 'btn-primary' : 'btn-secondary'}`}
        >
          Sudah Lunas
        </button>
      </div>

      {/* 4. Filter Toolbar */}
      <div className="card" style={{ marginBottom: 20 }}>
        <div className="flex justify-between items-center flex-wrap gap-12">
          <div className="flex gap-12 items-center flex-wrap" style={{ flex: 1 }}>
            {/* Filter Jenis */}
            <select
              className="form-select"
              style={{ width: 170 }}
              value={jenisFilter}
              onChange={(e) => { setJenisFilter(e.target.value); setPage(1); }}
            >
              <option value="">Semua Jenis</option>
              <option value="pokok">Simpanan Pokok</option>
              <option value="wajib">Simpanan Wajib</option>
            </select>

            {/* Filter Periode */}
            <div style={{ position: 'relative' }}>
              <input
                type="text"
                className="form-input"
                style={{ width: 160 }}
                placeholder="Periode (YYYY-MM)"
                value={periodeFilter}
                onChange={(e) => { setPeriodeFilter(e.target.value); setPage(1); }}
              />
            </div>
          </div>

          {/* Search Form & Export */}
          <form onSubmit={handleSearchSubmit} className="flex gap-8" style={{ alignItems: 'center' }}>
            <div style={{ position: 'relative', minWidth: 260 }}>
              <HiOutlineSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input
                type="text"
                className="form-input"
                style={{ paddingLeft: 40 }}
                placeholder="Cari nama, no anggota, NIP..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary">Cari</button>
            <button type="button" onClick={handleExport} className="btn btn-secondary flex items-center gap-6">
              <HiOutlineDownload /> Export Excel
            </button>
          </form>
        </div>

        {/* 6. Selected Rows Action Bar */}
        {selectedIds.length > 0 && (
          <div 
            style={{ 
              marginTop: 16, 
              padding: '12px 16px', 
              background: 'var(--bg-secondary)', 
              borderRadius: 8, 
              display: 'flex', 
              justifyContent: 'space-between', 
              alignItems: 'center',
              border: '1px solid var(--border-color)'
            }}
          >
            <div>
              <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                {selectedIds.length} Simpanan Wajib dipilih
              </span>
              <span style={{ color: 'var(--text-secondary)', marginLeft: 8, fontSize: '0.875rem' }}>
                (Total: {formatRupiah(selectedTotalNominal)})
              </span>
            </div>
            <button 
              type="button" 
              onClick={handleOpenBulkModal} 
              className="btn btn-primary flex items-center gap-6"
            >
              <HiOutlineCheckCircle size={18} />
              Catat Hasil Potongan Gaji
            </button>
          </div>
        )}
      </div>

      {/* 5. Table */}
      <div className="card">
        {loading ? (
          <div className="loading-page"><div className="spinner"></div></div>
        ) : (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 40, textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      disabled={eligiblePendingIds.length === 0}
                      checked={eligiblePendingIds.length > 0 && selectedIds.length === eligiblePendingIds.length}
                      onChange={(e) => {
                        if (e.target.checked) {
                          setSelectedIds(eligiblePendingIds);
                        } else {
                          setSelectedIds([]);
                        }
                      }}
                    />
                  </th>
                  <th style={{ width: 45, textAlign: 'center' }}>No</th>
                  <th>Nama Anggota</th>
                  <th>No. Anggota</th>
                  <th>Jenis Simpanan</th>
                  <th style={{ textAlign: 'center' }}>Periode</th>
                  <th>Nominal</th>
                  <th>Status</th>
                  <th>Tgl Pembayaran / Pencatatan</th>
                  <th>Keterangan</th>
                </tr>
              </thead>
              <tbody>
                {data.simpanan.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="text-center text-muted" style={{ padding: 40 }}>
                      Tidak ada data simpanan yang sesuai dengan filter.
                    </td>
                  </tr>
                ) : (
                  data.simpanan.map((s, idx) => {
                    const recordId = s.simpanan_id || s.id;
                    const isLunas = s.status === 'lunas';
                    const isWajibPending = s.jenis === 'wajib' && !isLunas;

                    return (
                      <tr key={recordId || idx}>
                        <td style={{ textAlign: 'center' }}>
                          {isWajibPending && recordId ? (
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(recordId)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setSelectedIds([...selectedIds, recordId]);
                                } else {
                                  setSelectedIds(selectedIds.filter(id => id !== recordId));
                                }
                              }}
                            />
                          ) : (
                            <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>-</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {((data.pagination?.page || 1) - 1) * 10 + idx + 1}
                        </td>
                        <td style={{ fontWeight: 500 }}>
                          {s.anggota?.nama_lengkap || '-'}
                          {s.anggota?.nip_nik && (
                            <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                              NIP/NIK: {s.anggota.nip_nik}
                            </div>
                          )}
                        </td>
                        <td>{s.anggota?.no_anggota || '-'}</td>
                        <td>
                          <span className={`badge ${s.jenis === 'pokok' ? 'badge-info' : 'badge-secondary'}`}>
                            {s.jenis === 'pokok' ? 'Simpanan Pokok' : 'Simpanan Wajib'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center', fontWeight: s.periode ? 600 : 400 }}>
                          {s.jenis === 'wajib' ? (s.periode || '-') : '-'}
                        </td>
                        <td style={{ fontWeight: 600 }}>{formatRupiah(s.jumlah)}</td>
                        <td>
                          <span className={`badge ${isLunas ? 'badge-success' : 'badge-warning'}`}>
                            {getStatusBadgeLabel(s)}
                          </span>
                        </td>
                        <td>
                          {s.tanggal_pembayaran 
                            ? new Date(s.tanggal_pembayaran).toLocaleDateString('id-ID', { year: 'numeric', month: 'short', day: 'numeric' }) 
                            : '-'}
                        </td>
                        <td>
                          <span style={{ fontSize: 12, color: isLunas ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                            {getKeteranganSimpanan(s)}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {(data.pagination?.totalPages || 0) > 1 && (
          <div className="pagination" style={{ marginTop: 16 }}>
            <button
              type="button"
              onClick={() => setPage(page - 1)}
              disabled={page <= 1}
            >
              Prev
            </button>
            {Array.from({ length: data.pagination?.totalPages || 1 }, (_, i) => (
              <button
                key={i + 1}
                type="button"
                onClick={() => setPage(i + 1)}
                className={page === i + 1 ? 'active' : ''}
              >
                {i + 1}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPage(page + 1)}
              disabled={page >= (data.pagination?.totalPages || 1)}
            >
              Next
            </button>
          </div>
        )}
      </div>

      {/* 7. Modal Konfirmasi Pencatatan Potongan Gaji */}
      {showModal && (
        <div 
          className="modal-backdrop" 
          style={{ 
            position: 'fixed', 
            top: 0, 
            left: 0, 
            right: 0, 
            bottom: 0, 
            background: 'rgba(0,0,0,0.5)', 
            zIndex: 100, 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center',
            padding: 16
          }}
        >
          <div className="card" style={{ width: '100%', maxWidth: 520, padding: 0, overflow: 'hidden' }}>
            {/* Modal Header */}
            <div 
              className="flex justify-between items-center" 
              style={{ 
                padding: '16px 20px', 
                background: 'var(--bg-secondary)', 
                borderBottom: '1px solid var(--border-color)' 
              }}
            >
              <h3 className="card-title" style={{ margin: 0, fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: 8 }}>
                <HiOutlineCheckCircle style={{ color: 'var(--primary)' }} />
                Catat Hasil Potongan Gaji
              </h3>
              <button 
                type="button" 
                onClick={() => setShowModal(false)} 
                style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <HiX />
              </button>
            </div>

            {/* Modal Body */}
            <div style={{ padding: '20px' }}>
              <p style={{ fontSize: '0.9rem', color: 'var(--text-secondary)', marginBottom: 16 }}>
                Anda akan mencatat hasil potongan gaji untuk <strong style={{ color: 'var(--text-primary)' }}>{selectedIds.length} anggota</strong>.
              </p>

              {/* Rincian Rekapitulasi */}
              <div 
                style={{ 
                  background: 'var(--bg-secondary)', 
                  padding: '14px 16px', 
                  borderRadius: 8, 
                  display: 'grid', 
                  gridTemplateColumns: '1fr 1fr', 
                  gap: 12,
                  marginBottom: 16
                }}
              >
                <div>
                  <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Jumlah Anggota
                  </div>
                  <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--text-primary)', marginTop: 2 }}>
                    {selectedIds.length} Orang
                  </div>
                </div>

                <div>
                  <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Total Nominal
                  </div>
                  <div style={{ fontSize: '1rem', fontWeight: 600, color: 'var(--success)', marginTop: 2 }}>
                    {formatRupiah(selectedTotalNominal)}
                  </div>
                </div>

                <div style={{ gridColumn: 'span 2' }}>
                  <div style={{ fontSize: '0.75rem', textTransform: 'uppercase', color: 'var(--text-muted)', fontWeight: 600 }}>
                    Periode Terpilih
                  </div>
                  <div style={{ fontSize: '0.9rem', fontWeight: 500, color: 'var(--text-primary)', marginTop: 2 }}>
                    {defaultPeriodeStr}
                  </div>
                </div>
              </div>

              {/* Form Input Tambahan */}
              <div className="form-group" style={{ marginBottom: 14 }}>
                <label className="form-label" style={{ fontSize: '0.85rem' }}>Tanggal Pencatatan</label>
                <input
                  type="date"
                  className="form-input"
                  value={tanggalPencatatan}
                  onChange={(e) => setTanggalPencatatan(e.target.value)}
                />
              </div>

              <div className="form-group" style={{ marginBottom: 16 }}>
                <label className="form-label" style={{ fontSize: '0.85rem' }}>Keterangan Audit</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Contoh: Hasil potongan gaji periode 2026-09"
                  value={catatanPencatatan}
                  onChange={(e) => setCatatanPencatatan(e.target.value)}
                />
              </div>

              {/* Notice Warning */}
              <div 
                style={{ 
                  background: 'rgba(234, 179, 8, 0.1)', 
                  border: '1px solid rgba(234, 179, 8, 0.3)', 
                  borderRadius: 6, 
                  padding: '10px 14px',
                  fontSize: '0.8rem',
                  color: 'var(--text-secondary)',
                  lineHeight: 1.4
                }}
              >
                ⚠️ <strong>Perhatian:</strong> Pastikan potongan gaji telah dilakukan oleh instansi di luar sistem sebelum mencatatnya sebagai lunas di SIMKOP.
              </div>

              {/* Modal Actions */}
              <div className="flex justify-end gap-10" style={{ marginTop: 20 }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={() => setShowModal(false)}
                  disabled={updating}
                >
                  Batal
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleConfirmBulkUpdate}
                  disabled={updating}
                >
                  {updating ? 'Menyimpan...' : 'Simpan & Tandai Lunas'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MonitoringSimpananPage;
