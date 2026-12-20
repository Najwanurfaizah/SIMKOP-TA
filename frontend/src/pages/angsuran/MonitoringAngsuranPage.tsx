import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { angsuranService } from '../../services';
import toast from 'react-hot-toast';
import { 
  HiOutlineSearch, 
  HiOutlineDownload, 
  HiOutlineCheckCircle, 
  HiOutlineEye, 
  HiOutlineCash, 
  HiOutlineClock, 
  HiOutlineX,
  HiOutlineReceiptTax,
  HiOutlineInformationCircle
} from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport';
import { PinjamanInfo } from './AngsuranPage';
import { useAuth } from '../../contexts/AuthContext';

export interface MonitoringAnggota {
  nama_lengkap?: string;
  no_anggota?: string;
}

export interface MonitoringTransaksiUser {
  user_id?: number | string;
  nama_lengkap?: string;
  email?: string;
}

export interface MonitoringTransaksi {
  transaksi_id: number | string;
  user_id?: number | string;
  angsuran_id?: number | string;
  tipe?: string;
  jumlah: number;
  midtrans_order_id?: string;
  midtrans_transaction_id?: string;
  payment_type?: string;
  status: string;
  transaction_status?: string;
  paid_at?: string;
  created_at?: string;
  user?: MonitoringTransaksiUser;
}

export interface MonitoringAngsuranRecord {
  angsuran_id?: number | string;
  id?: number | string;
  pinjaman_id?: number | string;
  angsuran_ke: number;
  jumlah_pokok: number;
  jumlah_jasa: number;
  total_angsuran: number;
  jumlah_dibayar: number;
  jatuh_tempo: string;
  tanggal_bayar?: string;
  keterangan?: string;
  status: string;
  pinjaman?: PinjamanInfo & { pinjaman_id?: number | string; jumlah_pinjaman?: number; tenor?: number; status?: string };
  anggota_angsuran?: MonitoringAnggota;
  anggota?: MonitoringAnggota;
  transaksi?: MonitoringTransaksi[];
}

export interface MemberLoanGroup {
  pinjaman_id: number | string;
  nomor_pinjaman: string;
  nama_lengkap: string;
  no_anggota: string;
  jumlah_pinjaman: number;
  tenor: number;
  jasa_rate: string;
  lunas_count: number;
  total_tenor: number;
  progress_percent: number;
  total_kewajiban: number;
  total_dibayar: number;
  sisa_kewajiban: number;
  status_pinjaman: string;
  angsuran_list: MonitoringAngsuranRecord[];
}

export interface MonitoringAngsuranPagination {
  page?: number;
  limit?: number;
  total?: number;
  totalPages?: number;
}

export interface MonitoringAngsuranData {
  angsuran: MonitoringAngsuranRecord[];
  pagination: MonitoringAngsuranPagination;
}

export interface AngsuranFilterParams {
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export const getPaymentTypeLabel = (type?: string) => {
  const map: Record<string, string> = {
    potongan_gaji: 'Potongan Gaji',
    setoran_tunai: 'Setoran Tunai',
    manual_tunai: 'Setoran Tunai',
    transfer_manual: 'Transfer Manual',
    bank_transfer: 'Transfer Bank (Midtrans)',
    echannel: 'Mandiri Bill (Midtrans)',
    qris: 'QRIS (Midtrans)',
    gopay: 'GoPay (Midtrans)',
    cstore: 'Indomaret/Alfamart (Midtrans)',
    credit_card: 'Kartu Kredit (Midtrans)'
  };
  return type ? (map[type] || type.replace(/_/g, ' ')) : '-';
};

const MonitoringAngsuranPage = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [data, setData] = useState<MonitoringAngsuranData>({ angsuran: [], pagination: {} });
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<(string | number)[]>([]);
  const [updating, setUpdating] = useState(false);

  // Modal Single Payment State (Bendahara)
  const [payModalRecord, setPayModalRecord] = useState<MonitoringAngsuranRecord | null>(null);
  const [payAmount, setPayAmount] = useState<number | ''>('');
  const [payType, setPayType] = useState<'potongan_gaji' | 'setoran_tunai' | 'transfer_manual' | 'manual_tunai'>('potongan_gaji');
  const [payDate, setPayDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [payKeterangan, setPayKeterangan] = useState('');
  const [submittingPay, setSubmittingPay] = useState(false);

  // Modal Transaction History State (Bendahara)
  const [historyModalRecord, setHistoryModalRecord] = useState<MonitoringAngsuranRecord | null>(null);

  useEffect(() => { 
    fetchData(page); 
    setSelectedIds([]);
  }, [filterStatus, page]);

  const fetchData = async (targetPage: number = page) => {
    try {
      const params: AngsuranFilterParams = {};
      if (user?.role === 'ketua') {
        params.limit = 1000;
      } else {
        params.page = targetPage;
        if (filterStatus) {
          params.status = filterStatus;
        }
      }
      if (search) params.search = search;
      const res = await angsuranService.getMonitoring(params as Record<string, unknown>);
      setData(res.data);
    } catch (err) { 
      toast.error('Gagal memuat data monitoring angsuran'); 
    } finally { 
      setLoading(false); 
    }
  };

  const formatRupiah = (n: number | string | undefined) => {
    const val = typeof n === 'string' ? parseFloat(n) : n;
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', minimumFractionDigits: 0 }).format(val || 0);
  };

  // Helper to group angsuran records into unique member-loan records for Ketua
  const getMemberLoanGroups = (): MemberLoanGroup[] => {
    const loanMap = new Map<string | number, MemberLoanGroup>();

    data.angsuran.forEach((a) => {
      const pinjId = a.pinjaman_id || a.pinjaman?.pinjaman_id || 'unknown';
      const existing = loanMap.get(pinjId);
      const isLunas = a.status === 'lunas';
      const totalAngsuran = parseFloat(String(a.total_angsuran || 0));
      const dibayar = parseFloat(String(a.jumlah_dibayar || 0));

      if (existing) {
        existing.angsuran_list.push(a);
        existing.total_kewajiban += totalAngsuran;
        existing.total_dibayar += dibayar;
        if (isLunas) existing.lunas_count += 1;
        existing.total_tenor = Math.max(existing.total_tenor, a.angsuran_ke, existing.angsuran_list.length);
        existing.progress_percent = existing.total_tenor > 0 ? Math.round((existing.lunas_count / existing.total_tenor) * 100) : 0;
        existing.sisa_kewajiban = Math.max(0, existing.total_kewajiban - existing.total_dibayar);
        if (existing.sisa_kewajiban === 0 && existing.lunas_count === existing.total_tenor) {
          existing.status_pinjaman = 'selesai';
        }
      } else {
        const totalTenor = a.pinjaman?.tenor || a.angsuran_ke || 1;
        const lunasCount = isLunas ? 1 : 0;
        const group: MemberLoanGroup = {
          pinjaman_id: pinjId,
          nomor_pinjaman: a.pinjaman?.nomor_pinjaman || (pinjId !== 'unknown' ? `PNJ-${pinjId}` : '-'),
          nama_lengkap: a.anggota_angsuran?.nama_lengkap || a.anggota?.nama_lengkap || '-',
          no_anggota: a.anggota_angsuran?.no_anggota || a.anggota?.no_anggota || '-',
          jumlah_pinjaman: a.pinjaman?.jumlah_pinjaman || 0,
          tenor: totalTenor,
          jasa_rate: '0,8% / bulan',
          lunas_count: lunasCount,
          total_tenor: totalTenor,
          progress_percent: totalTenor > 0 ? Math.round((lunasCount / totalTenor) * 100) : 0,
          total_kewajiban: totalAngsuran,
          total_dibayar: dibayar,
          sisa_kewajiban: Math.max(0, totalAngsuran - dibayar),
          status_pinjaman: a.pinjaman?.status || (totalAngsuran <= dibayar ? 'selesai' : 'dicairkan'),
          angsuran_list: [a]
        };
        loanMap.set(pinjId, group);
      }
    });

    let groups = Array.from(loanMap.values());

    // Search filter for Ketua
    if (search.trim()) {
      const q = search.toLowerCase();
      groups = groups.filter(g => 
        g.nama_lengkap.toLowerCase().includes(q) ||
        g.no_anggota.toLowerCase().includes(q) ||
        g.nomor_pinjaman.toLowerCase().includes(q)
      );
    }

    // Status filter for Ketua
    if (filterStatus) {
      if (filterStatus === 'berjalan' || filterStatus === 'aktif' || filterStatus === 'dicairkan') {
        groups = groups.filter(g => g.status_pinjaman === 'dicairkan' || g.sisa_kewajiban > 0);
      } else if (filterStatus === 'selesai' || filterStatus === 'lunas') {
        groups = groups.filter(g => g.status_pinjaman === 'selesai' || g.sisa_kewajiban === 0);
      } else if (filterStatus === 'terlambat') {
        groups = groups.filter(g => g.angsuran_list.some(a => a.status === 'terlambat'));
      }
    }

    return groups;
  };

  const openPayModal = (record: MonitoringAngsuranRecord) => {
    const sisaTagihan = Math.max(0, Math.round((parseFloat(String(record.total_angsuran)) - parseFloat(String(record.jumlah_dibayar || 0))) * 100) / 100);
    setPayModalRecord(record);
    setPayAmount(sisaTagihan);
    setPayType('potongan_gaji');
    setPayDate(new Date().toISOString().split('T')[0]);
    setPayKeterangan('');
  };

  const handleSinglePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payModalRecord) return;

    const recordId = payModalRecord.angsuran_id || payModalRecord.id;
    const totalAngsuran = parseFloat(String(payModalRecord.total_angsuran));
    const sudahDibayar = parseFloat(String(payModalRecord.jumlah_dibayar || 0));
    const sisaTagihan = Math.max(0, Math.round((totalAngsuran - sudahDibayar) * 100) / 100);
    const nominalNumber = typeof payAmount === 'number' ? payAmount : parseFloat(String(payAmount));

    if (isNaN(nominalNumber) || nominalNumber <= 0) {
      toast.error('Jumlah pembayaran harus lebih besar dari 0');
      return;
    }

    if (nominalNumber > sisaTagihan) {
      toast.error(`Jumlah pembayaran tidak boleh melebihi sisa tagihan (${formatRupiah(sisaTagihan)})`);
      return;
    }

    setSubmittingPay(true);
    try {
      const res = await angsuranService.catatBayar(recordId || '', {
        jumlah: nominalNumber,
        payment_type: payType,
        tanggal_bayar: payDate,
        keterangan: payKeterangan
      });

      toast.success(res.data?.message || 'Pembayaran angsuran berhasil dicatat.');
      setPayModalRecord(null);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mencatat pembayaran angsuran.');
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleBulkUpdate = async () => {
    if (selectedIds.length === 0) return;
    if (!window.confirm(`Anda yakin ingin mencatat ${selectedIds.length} angsuran terpilih sebagai lunas berdasarkan hasil potongan gaji instansi?`)) return;

    setUpdating(true);
    try {
      const res = await angsuranService.bulkUpdate({
        angsuran_ids: selectedIds,
        payment_type: 'potongan_gaji'
      });
      toast.success(res.data?.message || 'Berhasil mencatat pembayaran angsuran sebagai lunas.');
      setSelectedIds([]);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mencatat pembayaran angsuran.');
    } finally {
      setUpdating(false);
    }
  };

  const handleExport = () => {
    if (user?.role === 'ketua') {
      const groups = getMemberLoanGroups();
      if (!groups.length) {
        toast.error('Tidak ada data untuk diekspor');
        return;
      }
      const exportData = groups.map((g, i) => ({
        'No': i + 1,
        'Nama Anggota': g.nama_lengkap,
        'No. Anggota': g.no_anggota,
        'No. Pinjaman': g.nomor_pinjaman,
        'Jumlah Pinjaman': g.jumlah_pinjaman,
        'Tenor': `${g.tenor} Bulan`,
        'Jasa': g.jasa_rate,
        'Progress Angsuran': `${g.lunas_count}/${g.total_tenor} Lunas (${g.progress_percent}%)`,
        'Total Sudah Dibayar': g.total_dibayar,
        'Sisa Kewajiban': g.sisa_kewajiban,
        'Status Pinjaman': g.status_pinjaman === 'selesai' ? 'Selesai (Lunas)' : 'Pinjaman Aktif'
      }));
      exportToCSV(exportData, 'Monitoring_Angsuran_Ketua');
      return;
    }

    if (!data.angsuran || !data.angsuran.length) {
      toast.error('Tidak ada data untuk diekspor');
      return;
    }
    const exportData = data.angsuran.map((a, i) => {
      const total = parseFloat(String(a.total_angsuran));
      const dibayar = parseFloat(String(a.jumlah_dibayar || 0));
      const sisa = Math.max(0, total - dibayar);

      return {
        'No': (data.pagination?.page ? (data.pagination.page - 1) * 10 : 0) + i + 1,
        'Nama Anggota': a.anggota_angsuran?.nama_lengkap || a.anggota?.nama_lengkap || '-',
        'No. Anggota': a.anggota_angsuran?.no_anggota || a.anggota?.no_anggota || '-',
        'No. Pinjaman': a.pinjaman?.nomor_pinjaman || '-',
        'Angsuran Ke': a.angsuran_ke,
        'Pokok': a.jumlah_pokok,
        'Jasa': a.jumlah_jasa,
        'Total Tagihan': a.total_angsuran,
        'Jumlah Dibayar': dibayar,
        'Sisa Tagihan': sisa,
        'Jatuh Tempo': a.jatuh_tempo ? new Date(a.jatuh_tempo).toLocaleDateString('id-ID') : '-',
        'Status': a.status.replace(/_/g, ' '),
        'Tanggal Bayar': a.tanggal_bayar ? new Date(a.tanggal_bayar).toLocaleDateString('id-ID') : '-',
        'Keterangan': a.keterangan || '-'
      };
    });
    exportToCSV(exportData, 'Monitoring_Angsuran');
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  // VIEW FOR KETUA: MEMBER-LOAN MONITORING (READ-ONLY)
  if (user?.role === 'ketua') {
    const memberLoanGroups = getMemberLoanGroups();
    const totalPinjamanCount = memberLoanGroups.length;
    const totalTerbayarKetua = memberLoanGroups.reduce((sum, g) => sum + g.total_dibayar, 0);
    const totalSisaKetua = memberLoanGroups.reduce((sum, g) => sum + g.sisa_kewajiban, 0);
    const totalPokokKetua = memberLoanGroups.reduce((sum, g) => sum + g.jumlah_pinjaman, 0);

    return (
      <div>
        <div className="page-header flex justify-between items-center flex-wrap gap-12">
          <div>
            <h1 className="page-title">Monitoring Angsuran</h1>
            <p className="page-subtitle">Pantau status pembayaran angsuran anggota koperasi secara terpadu.</p>
          </div>
        </div>

        {/* SUMMARY STATS (KETUA) */}
        <div className="grid grid-4 mb-20" style={{ gap: 14 }}>
          <div className="card" style={{ padding: '16px 18px', borderLeft: '4px solid var(--primary-600)' }}>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>Total Pinjaman Dimonitor</div>
            <div style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)', marginTop: 4 }}>
              {totalPinjamanCount} <span style={{ fontSize: 13, fontWeight: 'normal', color: 'var(--text-muted)' }}>Pinjaman</span>
            </div>
          </div>
          <div className="card" style={{ padding: '16px 18px', borderLeft: '4px solid #3b82f6' }}>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>Total Pokok Pinjaman</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#2563eb', marginTop: 4 }}>
              {formatRupiah(totalPokokKetua)}
            </div>
          </div>
          <div className="card" style={{ padding: '16px 18px', borderLeft: '4px solid var(--success)' }}>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>Total Sudah Terbayar</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--success)', marginTop: 4 }}>
              {formatRupiah(totalTerbayarKetua)}
            </div>
          </div>
          <div className="card" style={{ padding: '16px 18px', borderLeft: '4px solid var(--danger)' }}>
            <div style={{ fontSize: 12, color: 'var(--text-secondary)', fontWeight: 500 }}>Sisa Kewajiban Berjalan</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: totalSisaKetua > 0 ? 'var(--danger)' : 'var(--text-muted)', marginTop: 4 }}>
              {formatRupiah(totalSisaKetua)}
            </div>
          </div>
        </div>

        {/* FILTER & SEARCH BAR (KETUA) */}
        <div className="card" style={{ marginBottom: 24 }}>
          <div className="flex justify-between items-center flex-wrap gap-16">
            <select 
              className="form-select" 
              style={{ width: 240 }} 
              value={filterStatus} 
              onChange={(e) => setFilterStatus(e.target.value)}
            >
              <option value="">Semua Status Pinjaman</option>
              <option value="aktif">Pinjaman Aktif (Sedang Berjalan)</option>
              <option value="selesai">Selesai (Lunas)</option>
            </select>

            <form onSubmit={(e) => { e.preventDefault(); fetchData(); }} className="flex gap-8">
              <div style={{ position: 'relative', flex: 1, minWidth: 280 }}>
                <HiOutlineSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input 
                  type="text" 
                  className="form-input" 
                  style={{ paddingLeft: 42 }} 
                  placeholder="Cari nama, no. anggota, no. pinjaman..." 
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

        {/* MEMBER-LOAN MONITORING TABLE (KETUA) */}
        <div className="card">
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th style={{ width: 45, textAlign: 'center' }}>No</th>
                  <th>Nama Anggota</th>
                  <th>No. Anggota</th>
                  <th>No. Pinjaman</th>
                  <th>Jumlah Pinjaman</th>
                  <th>Tenor</th>
                  <th>Jasa</th>
                  <th style={{ minWidth: 160 }}>Progress Angsuran</th>
                  <th>Total Sudah Dibayar</th>
                  <th>Sisa Kewajiban</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center', minWidth: 120 }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {memberLoanGroups.length === 0 ? (
                  <tr>
                    <td colSpan={12} className="text-center text-muted" style={{ padding: 36 }}>
                      Tidak ada data pinjaman/angsuran ditemukan
                    </td>
                  </tr>
                ) : (
                  memberLoanGroups.map((g, idx) => {
                    const isSelesai = g.status_pinjaman === 'selesai' || g.sisa_kewajiban === 0;

                    return (
                      <tr key={g.pinjaman_id || idx}>
                        <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600 }}>{g.nama_lengkap}</td>
                        <td style={{ color: 'var(--text-secondary)' }}>{g.no_anggota}</td>
                        <td style={{ fontWeight: 600 }}>
                          <button 
                            type="button" 
                            onClick={() => navigate(`/pinjaman/${g.pinjaman_id}`)}
                            className="text-primary hover-underline"
                            style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}
                            title="Klik untuk melihat detail pinjaman"
                          >
                            {g.nomor_pinjaman}
                          </button>
                        </td>
                        <td style={{ fontWeight: 500 }}>{formatRupiah(g.jumlah_pinjaman)}</td>
                        <td>{g.tenor} Bulan</td>
                        <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{g.jasa_rate}</td>
                        <td>
                          <div>
                            <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', marginBottom: 4 }}>
                              {g.lunas_count} / {g.total_tenor} Lunas ({g.progress_percent}%)
                            </div>
                            <div style={{ width: '100%', height: 6, background: 'var(--border-color)', borderRadius: 3, overflow: 'hidden' }}>
                              <div 
                                style={{ 
                                  width: `${g.progress_percent}%`, 
                                  height: '100%', 
                                  background: isSelesai ? 'var(--primary-600)' : 'var(--success)', 
                                  borderRadius: 3, 
                                  transition: 'width 0.3s ease' 
                                }}
                              />
                            </div>
                          </div>
                        </td>
                        <td style={{ color: 'var(--success)', fontWeight: 600 }}>{formatRupiah(g.total_dibayar)}</td>
                        <td style={{ color: g.sisa_kewajiban > 0 ? 'var(--danger)' : 'var(--text-muted)', fontWeight: g.sisa_kewajiban > 0 ? 600 : 400 }}>
                          {formatRupiah(g.sisa_kewajiban)}
                        </td>
                        <td>
                          <span className={`badge ${isSelesai ? 'badge-secondary' : 'badge-success'}`}>
                            {isSelesai ? 'Selesai (Lunas)' : 'Pinjaman Aktif'}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <button
                            type="button"
                            onClick={() => navigate(`/pinjaman/${g.pinjaman_id}`)}
                            className="btn btn-secondary btn-sm flex items-center gap-4"
                            style={{ margin: '0 auto' }}
                            title="Lihat Detail Pinjaman & Histori Transaksi"
                          >
                            <HiOutlineEye size={15} /> Lihat Detail
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // VIEW FOR BENDAHARA: OPERATIONAL PER-ANGSURAN WITH ACTION CAPABILITIES
  const validUnpaidIds = data.angsuran
    .filter(a => a.status !== 'lunas')
    .map(a => a.angsuran_id || a.id)
    .filter(Boolean) as (string | number)[];

  return (
    <div>
      <div className="page-header flex justify-between items-center flex-wrap gap-12">
        <div>
          <h1 className="page-title">Monitoring & Pencatatan Angsuran</h1>
          <p className="page-subtitle">Monitoring kewajiban bulanan, riwayat transaksi, dan pencatatan hasil pembayaran angsuran anggota.</p>
        </div>
      </div>

      {/* FILTER & ACTION BAR */}
      <div className="card" style={{ marginBottom: 24 }}>
        <div className="flex justify-between items-center flex-wrap gap-16">
          <select
            className="form-select"
            style={{ width: 200 }}
            value={filterStatus}
            onChange={(e) => {
              setFilterStatus(e.target.value);
              setPage(1);
              setSelectedIds([]);
            }}
          >
            <option value="">Semua Status</option>
            <option value="belum_bayar">Belum Bayar</option>
            <option value="sebagian">Sebagian</option>
            <option value="lunas">Lunas</option>
          </select>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSelectedIds([]);
              if (page !== 1) {
                setPage(1);
              } else {
                fetchData(1);
              }
            }}
            className="flex gap-8"
          >
            <div style={{ position: 'relative', flex: 1, minWidth: 260 }}>
              <HiOutlineSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input type="text" className="form-input" style={{ paddingLeft: 42 }} placeholder="Cari nama atau no. anggota..." value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <button type="submit" className="btn btn-primary">Cari</button>
            <button type="button" onClick={handleExport} className="btn btn-secondary flex items-center gap-8">
              <HiOutlineDownload /> Download Excel
            </button>
          </form>
        </div>

        {/* BULK ACTION BAR */}
        {selectedIds.length > 0 && (
          <div style={{ marginTop: 16, padding: 12, background: 'var(--bg-secondary)', borderRadius: 8, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <span style={{ fontWeight: 500, color: 'var(--text-primary)' }}>
              {selectedIds.length} angsuran dipilih untuk dicatat lunas via Potongan Gaji
            </span>
            <button onClick={handleBulkUpdate} className="btn btn-primary flex items-center gap-6" disabled={updating}>
              <HiOutlineCheckCircle size={16} />
              {updating ? 'Menyimpan...' : 'Catat Pembayaran Potong Gaji'}
            </button>
          </div>
        )}
      </div>

      {/* DATA TABLE */}
      <div className="card">
        <div className="table-container">
          <table>
            <thead>
              <tr>
                <th style={{ width: 40, textAlign: 'center' }}>
                  <input 
                    type="checkbox" 
                    onChange={(e) => {
                      if (e.target.checked) {
                        setSelectedIds(validUnpaidIds);
                      } else {
                        setSelectedIds([]);
                      }
                    }}
                    checked={validUnpaidIds.length > 0 && selectedIds.length === validUnpaidIds.length}
                  />
                </th>
                <th style={{ width: 45, textAlign: 'center' }}>No</th>
                <th>Nama Anggota</th>
                <th>No. Pinjaman</th>
                <th style={{ textAlign: 'center' }}>Ke-</th>
                <th>Total Tagihan</th>
                <th>Sudah Dibayar</th>
                <th>Sisa Tagihan</th>
                <th>Jatuh Tempo</th>
                <th>Status</th>
                <th>Histori / Keterangan</th>
                <th style={{ textAlign: 'center', minWidth: 170 }}>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {data.angsuran?.length === 0 ? (
                <tr><td colSpan={12} className="text-center text-muted" style={{ padding: 32 }}>Tidak ada data angsuran ditemukan</td></tr>
              ) : (
                data.angsuran?.map((a, idx) => {
                  const recordId = a.angsuran_id || a.id;
                  const isLunas = a.status === 'lunas';
                  const total = parseFloat(String(a.total_angsuran || 0));
                  const dibayar = parseFloat(String(a.jumlah_dibayar || 0));
                  const sisa = Math.max(0, total - dibayar);
                  const pinjId = a.pinjaman_id || a.pinjaman?.pinjaman_id;
                  const txList = a.transaksi || [];

                  return (
                    <tr key={recordId || idx}>
                      <td style={{ textAlign: 'center' }}>
                        {!isLunas && recordId && (
                          <input 
                            type="checkbox" 
                            checked={selectedIds.includes(recordId)}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedIds([...selectedIds, recordId]);
                              else setSelectedIds(selectedIds.filter(id => id !== recordId));
                            }}
                          />
                        )}
                      </td>
                      <td style={{ textAlign: 'center' }}>{(data.pagination?.page ? (data.pagination.page - 1) * 10 : 0) + idx + 1}</td>
                      <td style={{ fontWeight: 500 }}>
                        {a.anggota_angsuran?.nama_lengkap || a.anggota?.nama_lengkap || '-'}
                        {(a.anggota_angsuran?.no_anggota || a.anggota?.no_anggota) && (
                          <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>
                            No: {a.anggota_angsuran?.no_anggota || a.anggota?.no_anggota}
                          </div>
                        )}
                      </td>
                      <td>
                        {pinjId ? (
                          <button 
                            type="button" 
                            onClick={() => navigate(`/pinjaman/${pinjId}`)}
                            className="text-primary hover-underline"
                            style={{ background: 'none', border: 'none', padding: 0, font: 'inherit', fontWeight: 600, cursor: 'pointer', textAlign: 'left' }}
                            title="Klik untuk melihat detail pinjaman"
                          >
                            {a.pinjaman?.nomor_pinjaman || `Pinjaman #${pinjId}`}
                          </button>
                        ) : (
                          <span>{a.pinjaman?.nomor_pinjaman || '-'}</span>
                        )}
                      </td>
                      <td style={{ textAlign: 'center', fontWeight: 600 }}>{a.angsuran_ke}</td>
                      <td style={{ fontWeight: 600 }}>{formatRupiah(total)}</td>
                      <td style={{ color: dibayar > 0 ? 'var(--success)' : 'inherit', fontWeight: dibayar > 0 ? 500 : 'normal' }}>
                        {dibayar > 0 ? formatRupiah(dibayar) : '-'}
                      </td>
                      <td style={{ color: sisa > 0 ? 'var(--danger)' : 'var(--text-muted)', fontWeight: sisa > 0 ? 600 : 'normal' }}>
                        {sisa > 0 ? formatRupiah(sisa) : 'Rp 0'}
                      </td>
                      <td>{a.jatuh_tempo ? new Date(a.jatuh_tempo).toLocaleDateString('id-ID') : '-'}</td>
                      <td>
                        <span className={`badge ${a.status === 'lunas' ? 'badge-success' : a.status === 'terlambat' ? 'badge-danger' : a.status === 'sebagian' ? 'badge-info' : 'badge-warning'}`}>
                          {a.status === 'lunas' ? 'Lunas' : a.status === 'terlambat' ? 'Terlambat' : a.status === 'sebagian' ? 'Sebagian' : 'Belum Bayar'}
                        </span>
                      </td>
                      <td>
                        <div>
                          <div style={{ fontSize: 12, color: isLunas ? 'var(--success)' : 'var(--text-primary)', fontWeight: 500 }}>
                            {a.keterangan || (isLunas ? 'Lunas melalui potongan gaji' : 'Menunggu pencatatan')}
                          </div>
                          {txList.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => setHistoryModalRecord(a)}
                              className="badge badge-secondary mt-4 flex items-center gap-4 hover-opacity"
                              style={{ cursor: 'pointer', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', fontSize: 11, padding: '2px 6px' }}
                            >
                              <HiOutlineReceiptTax size={12} /> {txList.length} Transaksi Tercatat
                            </button>
                          ) : (
                            a.tanggal_bayar && (
                              <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                                Dicatat: {new Date(a.tanggal_bayar).toLocaleDateString('id-ID')}
                              </div>
                            )
                          )}
                        </div>
                      </td>
                      <td style={{ textAlign: 'center' }}>
                        <div className="flex justify-center items-center gap-6">
                          {pinjId && (
                            <button
                              type="button"
                              onClick={() => navigate(`/pinjaman/${pinjId}`)}
                              className="btn btn-secondary btn-xs flex items-center gap-4"
                              title="Lihat Detail Pinjaman"
                            >
                              <HiOutlineEye /> Detail
                            </button>
                          )}
                          {!isLunas && (
                            <button
                              type="button"
                              onClick={() => openPayModal(a)}
                              className="btn btn-primary btn-xs flex items-center gap-4"
                              title="Catat Pembayaran (Potongan Gaji / Tunai / Transfer)"
                            >
                              <HiOutlineCash /> Catat Bayar
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* PAGINATION (BENDAHARA) */}
        {(() => {
          const currentPage = data.pagination?.page || page;
          const totalPages = Math.max(1, data.pagination?.totalPages || 0);
          const totalItems = data.pagination?.total ?? (data.angsuran?.length || 0);

          return (
            <div
              className="flex justify-between items-center flex-wrap gap-12"
              style={{
                padding: '14px 16px',
                borderTop: '1px solid var(--border-color)',
                fontSize: 13,
                color: 'var(--text-secondary)'
              }}
            >
              <span>
                Halaman <strong>{currentPage}</strong> dari <strong>{totalPages}</strong> | Total{' '}
                <strong>{totalItems}</strong> angsuran
              </span>
              <div className="flex items-center gap-8">
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={currentPage <= 1}
                  onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  disabled={currentPage >= totalPages}
                  onClick={() => setPage((prev) => (prev < totalPages ? prev + 1 : prev))}
                >
                  Berikutnya
                </button>
              </div>
            </div>
          );
        })()}
      </div>

      {/* MODAL 1: CATAT PEMBAYARAN ANGSURAN */}
      {payModalRecord && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 24, maxWidth: 500, width: '100%', boxShadow: 'var(--shadow-modal)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="flex justify-between items-center mb-16" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: 12 }}>
              <div className="flex items-center gap-8">
                <div style={{ background: 'rgba(34,197,94,0.1)', color: 'var(--success)', padding: 8, borderRadius: 8, display: 'flex' }}>
                  <HiOutlineCash size={22} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>Catat Pembayaran Angsuran</h3>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>Pencatatan hasil potongan gaji atau pembayaran langsung</p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setPayModalRecord(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <HiOutlineX size={20} />
              </button>
            </div>

            {/* RINGKASAN TAGIHAN */}
            <div style={{ background: 'var(--bg-secondary)', padding: '12px 14px', borderRadius: 8, marginBottom: 16, border: '1px solid var(--border-color)' }}>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Anggota:</span>
                <span style={{ fontWeight: 600 }}>{payModalRecord.anggota_angsuran?.nama_lengkap || payModalRecord.anggota?.nama_lengkap || '-'}</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Pinjaman & Angsuran:</span>
                <span style={{ fontWeight: 500 }}>{payModalRecord.pinjaman?.nomor_pinjaman || '-'} (Ke-{payModalRecord.angsuran_ke})</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Total Tagihan:</span>
                <span style={{ fontWeight: 600 }}>{formatRupiah(payModalRecord.total_angsuran)}</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0' }}>
                <span style={{ color: 'var(--text-secondary)' }}>Sudah Dibayar:</span>
                <span style={{ color: 'var(--success)', fontWeight: 500 }}>{formatRupiah(payModalRecord.jumlah_dibayar || 0)}</span>
              </div>
              <div className="flex justify-between" style={{ fontSize: 13, padding: '3px 0', borderTop: '1px solid var(--border-color)', marginTop: 4, paddingTop: 6 }}>
                <span style={{ color: 'var(--danger)', fontWeight: 600 }}>Sisa Tagihan Saat Ini:</span>
                <span style={{ color: 'var(--danger)', fontWeight: 700 }}>
                  {formatRupiah(Math.max(0, parseFloat(String(payModalRecord.total_angsuran)) - parseFloat(String(payModalRecord.jumlah_dibayar || 0))))}
                </span>
              </div>
            </div>

            <form onSubmit={handleSinglePaymentSubmit}>
              {/* METODE PEMBAYARAN */}
              <div className="form-group mb-12">
                <label className="form-label">Metode Pembayaran *</label>
                <select 
                  className="form-select" 
                  value={payType} 
                  onChange={(e) => setPayType(e.target.value as any)}
                  required
                >
                  <option value="potongan_gaji">Potongan Gaji (Dicatat dari Payroll Instansi)</option>
                  <option value="setoran_tunai">Setoran Tunai (Pembayaran Langsung)</option>
                  <option value="transfer_manual">Transfer Manual (Bank Koperasi)</option>
                </select>
              </div>

              {/* JUMLAH PEMBAYARAN */}
              <div className="form-group mb-12">
                <div className="flex justify-between items-center mb-4">
                  <label className="form-label" style={{ margin: 0 }}>Jumlah Pembayaran (Rp) *</label>
                  <button
                    type="button"
                    onClick={() => {
                      const sisa = Math.max(0, parseFloat(String(payModalRecord.total_angsuran)) - parseFloat(String(payModalRecord.jumlah_dibayar || 0)));
                      setPayAmount(sisa);
                    }}
                    style={{ background: 'none', border: 'none', color: 'var(--primary-600)', fontSize: 12, cursor: 'pointer', fontWeight: 500 }}
                  >
                    Bayar Penuh Sisa
                  </button>
                </div>
                <input 
                  type="number" 
                  className="form-input" 
                  value={payAmount} 
                  onChange={(e) => setPayAmount(e.target.value === '' ? '' : parseFloat(e.target.value))}
                  min={1}
                  max={Math.max(0, parseFloat(String(payModalRecord.total_angsuran)) - parseFloat(String(payModalRecord.jumlah_dibayar || 0)))}
                  placeholder="Masukkan nominal..."
                  required
                />
                <div style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 4 }}>
                  * Anda dapat memasukkan nominal sebagian/parsial jika anggota mencicil.
                </div>
              </div>

              {/* TANGGAL PEMBAYARAN */}
              <div className="form-group mb-12">
                <label className="form-label">Tanggal Pembayaran *</label>
                <input 
                  type="date" 
                  className="form-input" 
                  value={payDate} 
                  onChange={(e) => setPayDate(e.target.value)}
                  required
                />
              </div>

              {/* KETERANGAN OPSIONAL */}
              <div className="form-group mb-16">
                <label className="form-label">Keterangan / Catatan (Opsional)</label>
                <input 
                  type="text" 
                  className="form-input" 
                  value={payKeterangan} 
                  onChange={(e) => setPayKeterangan(e.target.value)}
                  placeholder={`Contoh: Lunas melalui ${payType === 'potongan_gaji' ? 'potongan gaji' : payType.replace(/_/g, ' ')}`}
                />
              </div>

              <div className="flex justify-end gap-10 mt-20" style={{ borderTop: '1px solid var(--border-color)', paddingTop: 14 }}>
                <button 
                  type="button" 
                  onClick={() => setPayModalRecord(null)} 
                  className="btn btn-secondary"
                  disabled={submittingPay}
                >
                  Batal
                </button>
                <button 
                  type="submit" 
                  className="btn btn-primary flex items-center gap-6"
                  disabled={submittingPay}
                >
                  {submittingPay ? <span className="spinner spinner-sm"></span> : <HiOutlineCheckCircle size={16} />}
                  {submittingPay ? 'Menyimpan...' : 'Catat Pembayaran'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: HISTORI TRANSAKSI ANGSURAN */}
      {historyModalRecord && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 9999, backdropFilter: 'blur(4px)', padding: 16 }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 12, padding: 24, maxWidth: 640, width: '100%', boxShadow: 'var(--shadow-modal)', maxHeight: '90vh', overflowY: 'auto' }}>
            <div className="flex justify-between items-center mb-16" style={{ borderBottom: '1px solid var(--border-color)', paddingBottom: 12 }}>
              <div className="flex items-center gap-8">
                <div style={{ background: 'rgba(59,130,246,0.1)', color: 'var(--primary-600)', padding: 8, borderRadius: 8, display: 'flex' }}>
                  <HiOutlineReceiptTax size={22} />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: 17, fontWeight: 600 }}>Histori Transaksi Pembayaran</h3>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--text-muted)' }}>
                    Angsuran Ke-{historyModalRecord.angsuran_ke} — {historyModalRecord.pinjaman?.nomor_pinjaman || 'Pinjaman'} ({historyModalRecord.anggota_angsuran?.nama_lengkap || historyModalRecord.anggota?.nama_lengkap || ''})
                  </p>
                </div>
              </div>
              <button 
                type="button" 
                onClick={() => setHistoryModalRecord(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
              >
                <HiOutlineX size={20} />
              </button>
            </div>

            {/* SUMMARY ANGSURAN */}
            <div className="grid grid-3 gap-10 mb-16" style={{ background: 'var(--bg-secondary)', padding: 12, borderRadius: 8 }}>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total Tagihan</div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{formatRupiah(historyModalRecord.total_angsuran)}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Total Sudah Dibayar</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--success)' }}>{formatRupiah(historyModalRecord.jumlah_dibayar || 0)}</div>
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>Status Angsuran</div>
                <div style={{ marginTop: 2 }}>
                  <span className={`badge ${historyModalRecord.status === 'lunas' ? 'badge-success' : historyModalRecord.status === 'sebagian' ? 'badge-info' : 'badge-warning'}`}>
                    {historyModalRecord.status === 'lunas' ? 'Lunas' : historyModalRecord.status === 'sebagian' ? 'Sebagian' : 'Belum Bayar'}
                  </span>
                </div>
              </div>
            </div>

            {/* DAFTAR TRANSAKSI */}
            {(!historyModalRecord.transaksi || historyModalRecord.transaksi.length === 0) ? (
              <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13, background: 'var(--bg-secondary)', borderRadius: 8 }}>
                Belum ada transaksi pembayaran yang tercatat pada angsuran ini.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                {historyModalRecord.transaksi.map((t, tIdx) => {
                  const isSettled = t.status === 'settlement';
                  const isPending = t.status === 'pending';
                  const isFailed = ['expire', 'failure', 'cancel', 'deny'].includes(t.status);

                  return (
                    <div 
                      key={t.transaksi_id || tIdx}
                      style={{
                        border: '1px solid var(--border-color)',
                        borderRadius: 8,
                        padding: 12,
                        background: isSettled ? 'rgba(34,197,94,0.03)' : isFailed ? 'rgba(239,68,68,0.03)' : 'var(--bg-card)'
                      }}
                    >
                      <div className="flex justify-between items-center mb-6">
                        <span style={{ fontWeight: 700, fontSize: 15, color: isSettled ? 'var(--success)' : 'var(--text-primary)' }}>
                          {formatRupiah(t.jumlah)}
                        </span>
                        <span className={`badge ${isSettled ? 'badge-success' : isPending ? 'badge-warning' : 'badge-danger'}`} style={{ fontSize: 11 }}>
                          {isSettled ? 'Berhasil' : isPending ? 'Menunggu Pembayaran' : `Gagal / ${t.status}`}
                        </span>
                      </div>
                      <div className="grid grid-2 gap-8" style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                        <div>
                          <strong>Metode:</strong> {getPaymentTypeLabel(t.payment_type)}
                        </div>
                        <div>
                          <strong>Order ID:</strong> <span style={{ fontFamily: 'monospace', fontSize: 11 }}>{t.midtrans_order_id || '-'}</span>
                        </div>
                        <div>
                          <strong>Waktu:</strong> {t.paid_at ? new Date(t.paid_at).toLocaleString('id-ID') : (t.created_at ? new Date(t.created_at).toLocaleString('id-ID') : '-')}
                        </div>
                        <div>
                          <strong>Dicatat oleh:</strong> {t.user?.nama_lengkap || 'Bendahara / Sistem'}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex justify-end mt-20" style={{ borderTop: '1px solid var(--border-color)', paddingTop: 14 }}>
              <button 
                type="button" 
                onClick={() => setHistoryModalRecord(null)} 
                className="btn btn-secondary"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MonitoringAngsuranPage;
