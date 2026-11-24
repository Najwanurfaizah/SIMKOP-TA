import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { bukuAnggotaService, UPLOAD_BASE_URL } from '../../services';
import toast from 'react-hot-toast';
import { useAuth } from '../../contexts/AuthContext';
import type { BukuAnggotaResponse } from '../../types/bukuAnggota';
import BukuAnggotaPrintable from '../../components/BukuAnggotaPrintable';
import {
  HiOutlineBookOpen,
  HiOutlinePrinter,
  HiOutlineRefresh,
  HiOutlineArrowLeft,
  HiOutlineCash,
  HiOutlineCreditCard,
  HiOutlineCalendar,
  HiOutlineUser,
  HiOutlineCheckCircle,
  HiOutlineExclamationCircle,
  HiOutlineInformationCircle,
  HiOutlineSearch
} from 'react-icons/hi';

/**
 * Label metode pembayaran angsuran.
 * 1) Jika `metode_pembayaran` terisi -> format lama (underscore jadi spasi).
 * 2) Jika kosong -> fallback ke `keterangan` HANYA bila secara eksplisit menyebut metode
 *    (potongan/potong gaji, transfer manual, setoran/manual tunai; 'manual tunai' adalah
 *    alias setoran_tunai yang sudah dipakai angsuranController).
 * 3) Selain itu '-'. Tidak ada penebakan dari status, tanggal bayar, atau nominal.
 */
const getMetodePembayaranLabel = (
  metode?: string | null,
  keterangan?: string | null
): string => {
  const metodeTrim = metode?.trim();
  if (metodeTrim) return metodeTrim.replace(/_/g, ' ');

  const ket = (keterangan || '').toLowerCase().replace(/[_\s]+/g, ' ').trim();
  if (!ket) return '-';
  if (/\bpotong(an)? gaji\b/.test(ket)) return 'potongan gaji';
  if (/\btransfer manual\b/.test(ket)) return 'transfer manual';
  if (/\b(setoran|manual) tunai\b/.test(ket)) return 'setoran tunai';
  return '-';
};

const BukuAnggotaPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();

  const [data, setData] = useState<BukuAnggotaResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Tabs: 'simpanan' | 'pinjaman' | 'angsuran'
  const [activeTab, setActiveTab] = useState<'simpanan' | 'pinjaman' | 'angsuran'>('simpanan');

  // Filters & Pagination
  const [simpananSearch, setSimpananSearch] = useState<string>('');
  const [simpananFilterJenis, setSimpananFilterJenis] = useState<string>('all');
  const [simpananFilterStatus, setSimpananFilterStatus] = useState<string>('all');
  const [simpananPage, setSimpananPage] = useState<number>(1);
  const itemsPerPage = 10;

  const [angsuranFilterPinjaman, setAngsuranFilterPinjaman] = useState<string>('all');
  const [angsuranFilterStatus, setAngsuranFilterStatus] = useState<string>('all');
  const [angsuranPage, setAngsuranPage] = useState<number>(1);

  const fetchBukuAnggota = async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res = await bukuAnggotaService.getBukuAnggota(id);
      setData(res.data);
    } catch (err: any) {
      console.error('Fetch buku anggota error:', err);
      const msg = err.response?.data?.message || 'Gagal memuat data Buku Anggota Digital.';
      setErrorMsg(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBukuAnggota();
  }, [id]);

  const handlePrint = () => {
    window.print();
  };

  const formatRupiah = (val?: number | string | null): string => {
    const num = typeof val === 'string' ? parseFloat(val) : (val || 0);
    return new Intl.NumberFormat('id-ID', {
      style: 'currency',
      currency: 'IDR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    }).format(num);
  };

  const formatDate = (dateStr?: string | null): string => {
    if (!dateStr) return '-';
    try {
      const d = new Date(dateStr);
      if (isNaN(d.getTime())) return '-';
      return d.toLocaleDateString('id-ID', {
        day: 'numeric',
        month: 'short',
        year: 'numeric'
      });
    } catch {
      return '-';
    }
  };

  // Filtered & Paginated Simpanan
  const filteredSimpanan = useMemo(() => {
    if (!data?.simpanan) return [];
    return data.simpanan.filter((item) => {
      if (simpananFilterJenis !== 'all' && item.jenis !== simpananFilterJenis) return false;
      if (simpananFilterStatus !== 'all' && item.status !== simpananFilterStatus) return false;
      if (simpananSearch) {
        const query = simpananSearch.toLowerCase();
        const matchKet = item.keterangan?.toLowerCase().includes(query);
        const matchPeriode = item.periode?.toLowerCase().includes(query);
        const matchJenis = item.jenis?.toLowerCase().includes(query);
        if (!matchKet && !matchPeriode && !matchJenis) return false;
      }
      return true;
    });
  }, [data?.simpanan, simpananFilterJenis, simpananFilterStatus, simpananSearch]);

  const totalSimpananPages = Math.ceil(filteredSimpanan.length / itemsPerPage) || 1;
  const paginatedSimpanan = useMemo(() => {
    const start = (simpananPage - 1) * itemsPerPage;
    return filteredSimpanan.slice(start, start + itemsPerPage);
  }, [filteredSimpanan, simpananPage]);

  // Filtered & Paginated Angsuran
  const filteredAngsuran = useMemo(() => {
    if (!data?.angsuran) return [];
    return data.angsuran.filter((item) => {
      if (angsuranFilterPinjaman !== 'all' && String(item.pinjaman_id) !== angsuranFilterPinjaman) {
        return false;
      }
      if (angsuranFilterStatus !== 'all' && item.status !== angsuranFilterStatus) {
        return false;
      }
      return true;
    });
  }, [data?.angsuran, angsuranFilterPinjaman, angsuranFilterStatus]);

  const totalAngsuranPages = Math.ceil(filteredAngsuran.length / itemsPerPage) || 1;
  const paginatedAngsuran = useMemo(() => {
    const start = (angsuranPage - 1) * itemsPerPage;
    return filteredAngsuran.slice(start, start + itemsPerPage);
  }, [filteredAngsuran, angsuranPage]);

  if (loading) {
    return (
      <div className="loading-page">
        <div className="spinner"></div>
        <p style={{ marginTop: 12, color: 'var(--text-secondary)' }}>Memuat Buku Anggota Digital...</p>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div style={{ padding: '24px', maxWidth: '800px', margin: '0 auto', textAlign: 'center' }}>
        <div className="card" style={{ padding: '36px 24px' }}>
          <HiOutlineExclamationCircle size={48} color="var(--danger)" style={{ margin: '0 auto 16px auto' }} />
          <h2 style={{ fontSize: '20px', fontWeight: 600, marginBottom: '8px' }}>Gagal Membuka Buku Anggota</h2>
          <p style={{ color: 'var(--text-secondary)', marginBottom: '24px' }}>
            {errorMsg || 'Data anggota tidak dapat ditemukan atau Anda tidak memiliki hak akses.'}
          </p>
          <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
            {id && (
              <button onClick={() => navigate('/anggota')} className="btn btn-secondary">
                <HiOutlineArrowLeft /> Kembali ke Daftar
              </button>
            )}
            <button onClick={fetchBukuAnggota} className="btn btn-primary">
              <HiOutlineRefresh /> Coba Lagi
            </button>
          </div>
        </div>
      </div>
    );
  }

  const { anggota, ringkasan, pinjaman = [] } = data;
  const isPengurusViewing = !!id;

  return (
    <div className="buku-anggota-page" style={{ paddingBottom: '40px' }}>
      {/* SCREEN-ONLY: Action Header */}
      <div className="page-header screen-only" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 16 }}>
        <div>
          {isPengurusViewing && (
            <button
              onClick={() => navigate('/anggota')}
              className="btn btn-sm btn-secondary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: 6, marginBottom: 8 }}
            >
              <HiOutlineArrowLeft size={16} /> Kembali ke Daftar Anggota
            </button>
          )}
          <h1 className="page-title" style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <HiOutlineBookOpen size={28} color="var(--primary-600)" />
            Buku Anggota Digital
          </h1>
          <p className="page-subtitle" style={{ color: 'var(--text-secondary)', marginTop: 4 }}>
            Catatan resmi keuangan, simpanan, pinjaman, dan kewajiban anggota SIMKOP
          </p>
        </div>

        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <button onClick={fetchBukuAnggota} className="btn btn-secondary" title="Segarkan Data">
            <HiOutlineRefresh size={18} /> Refresh
          </button>
          <button onClick={handlePrint} className="btn btn-primary" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <HiOutlinePrinter size={18} /> Unduh PDF / Cetak
          </button>
        </div>
      </div>

      {/* MEMBER IDENTITY HERO CARD */}
      <div className="card screen-only" style={{ marginBottom: 20, padding: 24 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 20 }}>
          <div style={{ display: 'flex', gap: 18, alignItems: 'center' }}>
            {anggota.user?.foto_profil ? (
              <img
                src={`${UPLOAD_BASE_URL}/${anggota.user.foto_profil}`}
                alt="Foto Anggota"
                style={{ width: 72, height: 72, borderRadius: '50%', objectFit: 'cover', border: '2px solid var(--primary-600)' }}
              />
            ) : (
              <div
                style={{
                  width: 72,
                  height: 72,
                  borderRadius: '50%',
                  background: 'var(--primary-600)',
                  color: 'white',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontSize: 28,
                  fontWeight: 'bold'
                }}
              >
                {anggota.nama_lengkap?.charAt(0).toUpperCase() || 'A'}
              </div>
            )}

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <h2 style={{ fontSize: 22, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>
                  {anggota.nama_lengkap}
                </h2>
                <span className="badge badge-primary" style={{ fontSize: 13, padding: '4px 10px' }}>
                  No: {anggota.no_anggota || 'Belum Ada'}
                </span>
                <span
                  className={`badge ${anggota.status_keanggotaan === 'aktif' ? 'badge-success' : 'badge-warning'}`}
                  style={{ textTransform: 'capitalize' }}
                >
                  {anggota.status_keanggotaan?.replace(/_/g, ' ')}
                </span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 8, fontSize: 13, color: 'var(--text-secondary)' }}>
                <span>NIP/NIK: <strong>{anggota.nip_nik || '-'}</strong></span>
                <span>•</span>
                <span>Unit: <strong>{anggota.unit_kerja || '-'}</strong></span>
                <span>•</span>
                <span>Jabatan: <strong>{[anggota.jabatan, anggota.pangkat_golongan].filter(Boolean).join(' - ') || '-'}</strong></span>
                <span>•</span>
                <span>Status Pegawai: <strong style={{ textTransform: 'uppercase' }}>{anggota.status_kepegawaian}</strong></span>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, marginTop: 6, fontSize: 13, color: 'var(--text-secondary)' }}>
                <span>Bergabung: <strong>{formatDate(anggota.tanggal_bergabung)}</strong></span>
                <span>•</span>
                <span>Rekening: <strong>{anggota.bank && anggota.no_rekening ? `${anggota.bank} (${anggota.no_rekening})` : '-'}</strong></span>
                <span>•</span>
                <span>Email: <strong>{anggota.user?.email || '-'}</strong></span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* FINANCIAL SUMMARY CARDS */}
      <div className="grid grid-4 screen-only" style={{ marginBottom: 24, gap: 16 }}>
        {/* Card 1: Simpanan Lunas */}
        <div className="stat-card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span className="stat-label" style={{ fontWeight: 600 }}>Total Simpanan Lunas</span>
            <div style={{ padding: 8, borderRadius: 8, background: 'rgba(34, 197, 94, 0.15)', color: '#16a34a' }}>
              <HiOutlineCash size={22} />
            </div>
          </div>
          <div className="stat-value" style={{ fontSize: 22, color: 'var(--text-primary)' }}>
            {formatRupiah(ringkasan.totalSimpananLunas)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8, display: 'flex', justifyContent: 'space-between' }}>
            <span>Pokok: {formatRupiah(ringkasan.totalSimpananPokok)}</span>
            <span>Wajib: {formatRupiah(ringkasan.totalSimpananWajib)}</span>
          </div>
          {ringkasan.simpananPendingCount > 0 && (
            <div style={{ marginTop: 6, fontSize: 11, color: '#f59e0b', display: 'flex', alignItems: 'center', gap: 4 }}>
              <HiOutlineInformationCircle size={14} />
              <span>{ringkasan.simpananPendingCount} tagihan simpanan belum dicatat lunas</span>
            </div>
          )}
        </div>

        {/* Card 2: Status Pinjaman */}
        <div className="stat-card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span className="stat-label" style={{ fontWeight: 600 }}>Pinjaman Berjalan</span>
            <div style={{ padding: 8, borderRadius: 8, background: 'rgba(59, 130, 246, 0.15)', color: '#2563eb' }}>
              <HiOutlineCreditCard size={22} />
            </div>
          </div>
          <div className="stat-value" style={{ fontSize: 22, color: 'var(--text-primary)' }}>
            {ringkasan.jumlahPinjamanAktif} Pinjaman Aktif
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
            {ringkasan.jumlahPinjamanSelesai} pinjaman lunas dari total {ringkasan.totalPinjamanDiajukan} pengajuan
          </div>
        </div>

        {/* Card 3: Sisa Pokok Pinjaman */}
        <div className="stat-card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span className="stat-label" style={{ fontWeight: 600 }}>Sisa Pokok Pinjaman</span>
            <div style={{ padding: 8, borderRadius: 8, background: 'rgba(239, 68, 68, 0.15)', color: '#dc2626' }}>
              <HiOutlineCreditCard size={22} />
            </div>
          </div>
          <div className="stat-value" style={{ fontSize: 22, color: ringkasan.sisaPokokPinjaman > 0 ? '#dc2626' : 'var(--text-primary)' }}>
            {formatRupiah(ringkasan.sisaPokokPinjaman)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
            Kewajiban hutang pokok pinjaman aktif
          </div>
        </div>

        {/* Card 4: Sisa Total Tagihan Angsuran */}
        <div className="stat-card" style={{ padding: 18 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <span className="stat-label" style={{ fontWeight: 600 }}>Sisa Total Tagihan</span>
            <div style={{ padding: 8, borderRadius: 8, background: 'rgba(245, 158, 11, 0.15)', color: '#d97706' }}>
              <HiOutlineCalendar size={22} />
            </div>
          </div>
          <div className="stat-value" style={{ fontSize: 22, color: ringkasan.sisaTotalTagihan > 0 ? '#d97706' : 'var(--text-primary)' }}>
            {formatRupiah(ringkasan.sisaTotalTagihan)}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 8 }}>
            Total angsuran (pokok + jasa) yang belum lunas
          </div>
        </div>
      </div>

      {/* TABS CONTAINER */}
      <div className="card screen-only" style={{ padding: 0, overflow: 'hidden' }}>
        {/* Tab Headers */}
        <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-card)', padding: '0 16px' }}>
          <button
            onClick={() => setActiveTab('simpanan')}
            style={{
              padding: '14px 20px',
              fontWeight: 600,
              fontSize: 14,
              border: 'none',
              borderBottom: activeTab === 'simpanan' ? '3px solid var(--primary-600)' : '3px solid transparent',
              color: activeTab === 'simpanan' ? 'var(--primary-600)' : 'var(--text-secondary)',
              background: 'transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}
          >
            <HiOutlineCash size={18} /> Riwayat Simpanan ({data.simpanan?.length || 0})
          </button>

          <button
            onClick={() => setActiveTab('pinjaman')}
            style={{
              padding: '14px 20px',
              fontWeight: 600,
              fontSize: 14,
              border: 'none',
              borderBottom: activeTab === 'pinjaman' ? '3px solid var(--primary-600)' : '3px solid transparent',
              color: activeTab === 'pinjaman' ? 'var(--primary-600)' : 'var(--text-secondary)',
              background: 'transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}
          >
            <HiOutlineCreditCard size={18} /> Riwayat Pinjaman & Pencairan ({data.pinjaman?.length || 0})
          </button>

          <button
            onClick={() => setActiveTab('angsuran')}
            style={{
              padding: '14px 20px',
              fontWeight: 600,
              fontSize: 14,
              border: 'none',
              borderBottom: activeTab === 'angsuran' ? '3px solid var(--primary-600)' : '3px solid transparent',
              color: activeTab === 'angsuran' ? 'var(--primary-600)' : 'var(--text-secondary)',
              background: 'transparent',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              gap: 8
            }}
          >
            <HiOutlineCalendar size={18} /> Riwayat Angsuran ({data.angsuran?.length || 0})
          </button>
        </div>

        {/* TAB 1: SIMPANAN */}
        {activeTab === 'simpanan' && (
          <div style={{ padding: 20 }}>
            {/* Filter Bar */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16, justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', flex: 1 }}>
                <div style={{ position: 'relative', minWidth: 220 }}>
                  <HiOutlineSearch style={{ position: 'absolute', left: 12, top: 12, color: 'var(--text-secondary)' }} />
                  <input
                    type="text"
                    placeholder="Cari keterangan / periode..."
                    value={simpananSearch}
                    onChange={(e) => { setSimpananSearch(e.target.value); setSimpananPage(1); }}
                    className="form-input"
                    style={{ paddingLeft: 34, height: 38 }}
                  />
                </div>

                <select
                  value={simpananFilterJenis}
                  onChange={(e) => { setSimpananFilterJenis(e.target.value); setSimpananPage(1); }}
                  className="form-input"
                  style={{ width: 'auto', height: 38 }}
                >
                  <option value="all">Semua Jenis</option>
                  <option value="pokok">Simpanan Pokok</option>
                  <option value="wajib">Simpanan Wajib</option>
                  {ringkasan.totalSimpananSukarela > 0 && <option value="sukarela">Simpanan Sukarela</option>}
                </select>

                <select
                  value={simpananFilterStatus}
                  onChange={(e) => { setSimpananFilterStatus(e.target.value); setSimpananPage(1); }}
                  className="form-input"
                  style={{ width: 'auto', height: 38 }}
                >
                  <option value="all">Semua Status</option>
                  <option value="lunas">Lunas</option>
                  <option value="pending">Pending</option>
                  <option value="belum_bayar">Belum Bayar</option>
                </select>
              </div>

              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Total {filteredSimpanan.length} data
              </div>
            </div>

            {/* Table */}
            {filteredSimpanan.length === 0 ? (
              <div style={{ padding: '36px 12px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                <HiOutlineCash size={40} style={{ opacity: 0.4, marginBottom: 8 }} />
                <p>Tidak ada data simpanan yang sesuai dengan filter.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th style={{ width: 50, textAlign: 'center' }}>No</th>
                      <th>Jenis Simpanan</th>
                      <th>Periode</th>
                      <th style={{ textAlign: 'right' }}>Nominal</th>
                      <th>Tanggal Pembayaran</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                      <th>Keterangan</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedSimpanan.map((item, idx) => (
                      <tr key={item.simpanan_id || idx}>
                        <td style={{ textAlign: 'center' }}>{(simpananPage - 1) * itemsPerPage + idx + 1}</td>
                        <td style={{ fontWeight: 600, textTransform: 'capitalize' }}>
                          Simpanan {item.jenis}
                        </td>
                        <td>{item.periode || '-'}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatRupiah(item.jumlah)}</td>
                        <td>{formatDate(item.tanggal_pembayaran)}</td>
                        <td style={{ textAlign: 'center' }}>
                          <span
                            className={`badge ${
                              item.status === 'lunas'
                                ? 'badge-success'
                                : (item.status === 'pending' ? 'badge-warning' : 'badge-secondary')
                            }`}
                            style={{ textTransform: 'capitalize' }}
                          >
                            {item.status === 'lunas' ? 'Lunas' : (item.status === 'pending' ? 'Pending' : 'Belum Bayar')}
                          </span>
                        </td>
                        <td style={{ fontSize: 13, color: 'var(--text-secondary)' }}>{item.keterangan || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {totalSimpananPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                <button
                  disabled={simpananPage <= 1}
                  onClick={() => setSimpananPage(p => Math.max(1, p - 1))}
                  className="btn btn-sm btn-secondary"
                >
                  Sebelumnya
                </button>
                <span style={{ display: 'flex', alignItems: 'center', padding: '0 8px', fontSize: 13 }}>
                  Hal {simpananPage} dari {totalSimpananPages}
                </span>
                <button
                  disabled={simpananPage >= totalSimpananPages}
                  onClick={() => setSimpananPage(p => Math.min(totalSimpananPages, p + 1))}
                  className="btn btn-sm btn-secondary"
                >
                  Selanjutnya
                </button>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: PINJAMAN & PENCAIRAN */}
        {activeTab === 'pinjaman' && (
          <div style={{ padding: 20 }}>
            {pinjaman.length === 0 ? (
              <div style={{ padding: '36px 12px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                <HiOutlineCreditCard size={40} style={{ opacity: 0.4, marginBottom: 8 }} />
                <p>Belum ada pengajuan atau riwayat pinjaman untuk anggota ini.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th style={{ width: 50, textAlign: 'center' }}>No</th>
                      <th>No. Pinjaman</th>
                      <th>Jenis Pinjaman</th>
                      <th style={{ textAlign: 'right' }}>Plafon (Rp)</th>
                      <th style={{ textAlign: 'center' }}>Tenor</th>
                      <th style={{ textAlign: 'right' }}>Net Dicairkan</th>
                      <th>Pencairan</th>
                      <th style={{ textAlign: 'center' }}>Status Pinjaman</th>
                      <th style={{ textAlign: 'center' }}>Angsuran</th>
                    </tr>
                  </thead>
                  <tbody>
                    {pinjaman.map((p, idx) => (
                      <tr key={p.pinjaman_id || idx}>
                        <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                        <td style={{ fontWeight: 600 }}>{p.nomor_pinjaman}</td>
                        <td style={{ textTransform: 'capitalize' }}>
                          <span className="badge badge-secondary">{p.jenis_pinjaman}</span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatRupiah(p.jumlah_pinjaman)}</td>
                        <td style={{ textAlign: 'center' }}>{p.tenor} bln</td>
                        <td style={{ textAlign: 'right', fontWeight: 600, color: 'var(--primary-600)' }}>
                          {p.pencairan?.jumlah_pencairan
                            ? formatRupiah(p.pencairan.jumlah_pencairan)
                            : (p.jumlah_ditransfer ? formatRupiah(p.jumlah_ditransfer) : formatRupiah(p.jumlah_pinjaman))}
                        </td>
                        <td style={{ fontSize: 13 }}>
                          {p.pencairan?.tanggal_pencairan ? (
                            <div>
                              <div>{formatDate(p.pencairan.tanggal_pencairan)}</div>
                              <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                                {p.pencairan.bank_tujuan} ({p.pencairan.no_rekening_tujuan})
                              </div>
                            </div>
                          ) : (
                            <span style={{ color: 'var(--text-secondary)' }}>-</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span
                            className={`badge ${
                              p.status === 'selesai'
                                ? 'badge-success'
                                : (p.status === 'dicairkan'
                                    ? 'badge-primary'
                                    : (p.status.includes('ditolak') ? 'badge-danger' : 'badge-warning'))
                            }`}
                            style={{ textTransform: 'capitalize' }}
                          >
                            {p.status?.replace(/_/g, ' ')}
                          </span>
                        </td>
                        <td style={{ textAlign: 'center', fontSize: 13 }}>
                          {p.summary ? (
                            <span>
                              <strong>{p.summary.angsuranLunasCount}</strong> / {p.summary.angsuranTotalCount} lunas
                            </span>
                          ) : '-'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* TAB 3: ANGSURAN */}
        {activeTab === 'angsuran' && (
          <div style={{ padding: 20 }}>
            {/* Filter Bar */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 16, justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', flex: 1 }}>
                <select
                  value={angsuranFilterPinjaman}
                  onChange={(e) => { setAngsuranFilterPinjaman(e.target.value); setAngsuranPage(1); }}
                  className="form-input"
                  style={{ width: 'auto', height: 38 }}
                >
                  <option value="all">Semua Nomor Pinjaman</option>
                  {pinjaman.map((p) => (
                    <option key={p.pinjaman_id} value={String(p.pinjaman_id)}>
                      {p.nomor_pinjaman} ({formatRupiah(p.jumlah_pinjaman)})
                    </option>
                  ))}
                </select>

                <select
                  value={angsuranFilterStatus}
                  onChange={(e) => { setAngsuranFilterStatus(e.target.value); setAngsuranPage(1); }}
                  className="form-input"
                  style={{ width: 'auto', height: 38 }}
                >
                  <option value="all">Semua Status Angsuran</option>
                  <option value="lunas">Lunas</option>
                  <option value="sebagian">Sebagian</option>
                  <option value="belum_bayar">Belum Bayar</option>
                </select>
              </div>

              <div style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                Total {filteredAngsuran.length} angsuran
              </div>
            </div>

            {/* Table */}
            {filteredAngsuran.length === 0 ? (
              <div style={{ padding: '36px 12px', textAlign: 'center', color: 'var(--text-secondary)' }}>
                <HiOutlineCalendar size={40} style={{ opacity: 0.4, marginBottom: 8 }} />
                <p>Tidak ada data angsuran yang sesuai.</p>
              </div>
            ) : (
              <div className="table-responsive">
                <table className="table">
                  <thead>
                    <tr>
                      <th>No. Pinjaman</th>
                      <th style={{ width: 60, textAlign: 'center' }}>Ke</th>
                      <th>Jatuh Tempo</th>
                      <th style={{ textAlign: 'right' }}>Pokok</th>
                      <th style={{ textAlign: 'right' }}>Jasa</th>
                      <th style={{ textAlign: 'right' }}>Total Tagihan</th>
                      <th style={{ textAlign: 'right' }}>Telah Dibayar</th>
                      <th style={{ textAlign: 'right' }}>Sisa</th>
                      <th>Tgl Bayar</th>
                      <th>Metode</th>
                      <th style={{ textAlign: 'center' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedAngsuran.map((a, idx) => (
                      <tr key={a.angsuran_id || idx}>
                        <td style={{ fontWeight: 600 }}>{a.pinjaman?.nomor_pinjaman || '-'}</td>
                        <td style={{ textAlign: 'center' }}>{a.angsuran_ke}</td>
                        <td>{formatDate(a.jatuh_tempo)}</td>
                        <td style={{ textAlign: 'right' }}>{formatRupiah(a.jumlah_pokok)}</td>
                        <td style={{ textAlign: 'right' }}>{formatRupiah(a.jumlah_jasa)}</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{formatRupiah(a.total_angsuran)}</td>
                        <td style={{ textAlign: 'right', color: '#16a34a' }}>{formatRupiah(a.jumlah_dibayar)}</td>
                        <td style={{ textAlign: 'right', color: (a.sisa_angsuran || 0) > 0 ? '#dc2626' : 'var(--text-secondary)' }}>
                          {formatRupiah(a.sisa_angsuran)}
                        </td>
                        <td>{formatDate(a.tanggal_bayar)}</td>
                        <td style={{ fontSize: 13, textTransform: 'capitalize' }}>
                          {getMetodePembayaranLabel(a.metode_pembayaran, a.keterangan)}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          <span
                            className={`badge ${
                              a.status === 'lunas'
                                ? 'badge-success'
                                : (a.status === 'sebagian' ? 'badge-warning' : 'badge-secondary')
                            }`}
                            style={{ textTransform: 'capitalize' }}
                          >
                            {a.status === 'lunas' ? 'Lunas' : (a.status === 'sebagian' ? 'Sebagian' : 'Belum Bayar')}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {/* Pagination */}
            {totalAngsuranPages > 1 && (
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 16 }}>
                <button
                  disabled={angsuranPage <= 1}
                  onClick={() => setAngsuranPage(p => Math.max(1, p - 1))}
                  className="btn btn-sm btn-secondary"
                >
                  Sebelumnya
                </button>
                <span style={{ display: 'flex', alignItems: 'center', padding: '0 8px', fontSize: 13 }}>
                  Hal {angsuranPage} dari {totalAngsuranPages}
                </span>
                <button
                  disabled={angsuranPage >= totalAngsuranPages}
                  onClick={() => setAngsuranPage(p => Math.min(totalAngsuranPages, p + 1))}
                  className="btn btn-sm btn-secondary"
                >
                  Selanjutnya
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* PRINT-ONLY COMPONENT (Triggered on window.print()) */}
      <BukuAnggotaPrintable data={data} />
    </div>
  );
};

export default BukuAnggotaPage;
