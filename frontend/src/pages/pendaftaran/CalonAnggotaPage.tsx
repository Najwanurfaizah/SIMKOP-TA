import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { pendaftaranService, getAuthUploadUrl } from '../../services';
import toast from 'react-hot-toast';
import { 
  HiOutlineSearch, 
  HiOutlineEye, 
  HiOutlineCheck, 
  HiOutlinePencil, 
  HiOutlineDownload, 
  HiOutlinePrinter,
  HiOutlineDocumentText
} from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport';
import FormulirPrintable from '../../components/FormulirPrintable';
import ApprovalStamp from '../../components/ApprovalStamp';
import ConfirmDialog from '../../components/ConfirmDialog';

export interface CalonAnggotaUser {
  email?: string;
  email_verified_at?: string | null;
}

export interface TransaksiData {
  transaksi_id?: number;
  midtrans_order_id?: string;
  midtrans_transaction_id?: string;
  payment_type?: string;
  transaction_status?: string;
  status?: string;
  jumlah?: number | string;
  paid_at?: string;
}

export interface SimpananData {
  simpanan_id?: number;
  jenis?: string;
  jumlah?: number | string;
  status?: string;
  tanggal_pembayaran?: string;
  transaksi?: TransaksiData[];
}

export interface CalonAnggotaData {
  nama_lengkap?: string;
  jenis_kelamin?: 'L' | 'P';
  nip_nik?: string;
  pangkat_golongan?: string;
  unit_kerja?: string;
  jabatan?: string;
  status_kepegawaian?: string;
  user?: CalonAnggotaUser;
  no_telepon?: string;
  no_hp?: string;
  no_anggota?: string | null;
  tanggal_bergabung?: string | Date | null;
  tanggal_daftar?: string | Date | null;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  alamat?: string;
  simpanan?: SimpananData[];
}

export interface DokumenData {
  foto_ktp?: string;
  dokumen_sk_kerja?: string;
  dokumen_pendukung?: string;
}

export interface PendaftaranData {
  id: number | string;
  status: string;
  catatan_verifikasi?: string;
  anggota?: CalonAnggotaData;
  dokumen?: DokumenData;
  submitted_at?: string;
}

const CalonAnggotaPage = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<PendaftaranData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [detailModal, setDetailModal] = useState(false);
  const [detailTab, setDetailTab] = useState<'ringkasan' | 'formulir'>('ringkasan');
  const [selectedCalon, setSelectedCalon] = useState<PendaftaranData | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [approveTarget, setApproveTarget] = useState<{ id: number | string; nama?: string } | null>(null);
  const [perbaikanTarget, setPerbaikanTarget] = useState<{ id: number | string; nama?: string } | null>(null);
  const [catatanPerbaikan, setCatatanPerbaikan] = useState('');
  const [catatanError, setCatatanError] = useState('');
  const [actionLoading, setActionLoading] = useState(false);

  useEffect(() => { fetchData(); }, [filterStatus]);

  const fetchData = async () => {
    try {
      const params: any = {};
      if (filterStatus) params.status = filterStatus;
      if (search) params.search = search;
      const res = await pendaftaranService.getCalonAnggota(params);
      setData(res.data.pendaftaran || []);
    } catch (err) {
      toast.error('Gagal memuat data');
    } finally { setLoading(false); }
  };

  const handleOpenDetail = async (pendaftaranId: number | string) => {
    setDetailLoading(true);
    try {
      const res = await pendaftaranService.getCalonAnggotaDetail(pendaftaranId);
      if (res.data.pendaftaran) {
        setSelectedCalon(res.data.pendaftaran);
        setDetailTab('ringkasan');
        setDetailModal(true);
      }
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal memuat detail calon anggota');
    } finally {
      setDetailLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    fetchData();
  };

  const handleExport = () => {
    if (!data || !data.length) {
      toast.error('Tidak ada data untuk diekspor');
      return;
    }
    const exportData = data.map((p, i) => ({
      'No': i + 1,
      'Nama Calon': p.anggota?.nama_lengkap || '-',
      'NIP/NIK': p.anggota?.nip_nik || '-',
      'Pangkat/Golongan': p.anggota?.pangkat_golongan || '-',
      'Unit Kerja': p.anggota?.unit_kerja || '-',
      'Status': p.status.replace(/_/g, ' ')
    }));
    exportToCSV(exportData, 'Calon_Anggota');
  };

  const handleApprove = (id: number | string, nama?: string) => {
    setApproveTarget({ id, nama });
  };

  const confirmApprove = async () => {
    if (!approveTarget) return;
    setActionLoading(true);
    try {
      await pendaftaranService.approve(approveTarget.id);
      toast.success('Pendaftaran berhasil disetujui');
      setApproveTarget(null);
      if (detailModal) setDetailModal(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menyetujui pendaftaran');
    } finally {
      setActionLoading(false);
    }
  };

  const handlePerbaikan = (id: number | string, nama?: string) => {
    setCatatanPerbaikan('');
    setCatatanError('');
    setPerbaikanTarget({ id, nama });
  };

  const confirmPerbaikan = async () => {
    if (!perbaikanTarget) return;
    if (!catatanPerbaikan.trim()) {
      setCatatanError('Catatan perbaikan wajib diisi.');
      return;
    }
    setActionLoading(true);
    try {
      await pendaftaranService.perbaikan(perbaikanTarget.id, catatanPerbaikan.trim());
      toast.success('Permintaan perbaikan berhasil dikirim ke calon anggota');
      setPerbaikanTarget(null);
      setCatatanPerbaikan('');
      if (detailModal) setDetailModal(false);
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal mengirim permintaan perbaikan');
    } finally {
      setActionLoading(false);
    }
  };

  const statusBadge = (status: string) => {
    const map: Record<string, { cls: string, text: string }> = {
      draft: { cls: 'badge-secondary', text: 'Draft' },
      menunggu_verifikasi: { cls: 'badge-info', text: 'Menunggu Verifikasi' },
      menunggu_pembayaran: { cls: 'badge-warning', text: 'Menunggu Pembayaran' },
      perlu_perbaikan: { cls: 'badge-danger', text: 'Perlu Perbaikan' },
      disetujui: { cls: 'badge-success', text: 'Disetujui' }
    };
    const s = map[status] || { cls: 'badge-secondary', text: status };
    return <span className={`badge ${s.cls}`}>{s.text}</span>;
  };

  const getDocUrl = (filename?: string) => {
    if (!filename) return '';
    return getAuthUploadUrl(`dokumen/${filename}`);
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  const simpananPokok = selectedCalon?.anggota?.simpanan?.find(s => s.jenis === 'pokok') || selectedCalon?.anggota?.simpanan?.[0];
  const simpananWajibAwal = selectedCalon?.anggota?.simpanan?.find(s => s.jenis === 'wajib');
  const transaksiPokok = simpananPokok?.transaksi?.[0];

  return (
    <div>
      <div className="screen-only">
      <div className="page-header">
        <h1 className="page-title">Calon Anggota</h1>
        <p className="page-subtitle">Kelola pendaftaran calon anggota koperasi</p>
      </div>

      <div className="card" style={{ marginBottom: 24 }}>
        <div className="flex justify-between items-center flex-wrap gap-16">
          <select className="form-select" style={{ width: 250 }} value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="">Semua Status</option>
            <option value="menunggu_verifikasi">Menunggu Verifikasi</option>
            <option value="menunggu_pembayaran">Menunggu Pembayaran</option>
            <option value="perlu_perbaikan">Perlu Perbaikan</option>
            <option value="disetujui">Disetujui</option>
          </select>
          <form onSubmit={handleSearch} className="flex gap-8">
            <div style={{ position: 'relative', flex: 1, minWidth: 250 }}>
              <HiOutlineSearch style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
              <input type="text" className="form-input" style={{ paddingLeft: 42 }} placeholder="Cari nama calon..." value={search} onChange={(e) => setSearch(e.target.value)} />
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
                <th style={{width: 50, textAlign:'center'}}>No</th>
                <th>Nama Calon</th>
                <th>NIP/NIK</th>
                <th>Pangkat</th>
                <th>Unit Kerja</th>
                <th>Status</th>
                <th>Aksi</th>
              </tr>
            </thead>
            <tbody>
              {data.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-muted" style={{ padding: 32 }}>Tidak ada pendaftaran</td></tr>
              ) : (
                data.map((p, idx) => (
                  <tr key={p.id}>
                    <td style={{textAlign: 'center'}}>{idx + 1}</td>
                    <td>{p.anggota?.nama_lengkap || '-'}</td>
                    <td>{p.anggota?.nip_nik}</td>
                    <td>{p.anggota?.pangkat_golongan}</td>
                    <td>{p.anggota?.unit_kerja}</td>
                    <td>{statusBadge(p.status)}</td>
                    <td>
                      <div className="flex gap-8">
                        <button 
                          className="btn btn-secondary" 
                          style={{ padding: '6px 12px' }} 
                          disabled={detailLoading}
                          onClick={(e) => { e.stopPropagation(); handleOpenDetail(p.id); }}
                        >
                          Detail
                        </button>
                        {p.status === 'menunggu_verifikasi' && (
                          <>
                            <button onClick={(e) => { e.stopPropagation(); handleApprove(p.id, p.anggota?.nama_lengkap); }} className="btn btn-sm btn-primary" title="Setujui">
                              <HiOutlineCheck />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); handlePerbaikan(p.id, p.anggota?.nama_lengkap); }} className="btn btn-sm btn-warning" title="Minta Perbaikan">
                              <HiOutlinePencil />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {detailModal && selectedCalon && (
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div className="card" style={{ width: 750, maxWidth: '100%', maxHeight: '90vh', display: 'flex', flexDirection: 'column', padding: 0, overflow: 'hidden' }}>
            <div className="flex justify-between items-center" style={{ padding: '16px 24px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
              <h3 className="card-title" style={{ margin: 0, fontSize: '1.125rem' }}>Detail Calon Anggota</h3>
              <button onClick={() => setDetailModal(false)} style={{ background: 'none', border: 'none', fontSize: 24, cursor: 'pointer', color: 'var(--text-muted)' }}>×</button>
            </div>

            <div className="flex gap-8" style={{ padding: '10px 24px', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-primary)' }}>
              <button
                type="button"
                onClick={() => setDetailTab('ringkasan')}
                className={`btn btn-sm ${detailTab === 'ringkasan' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <HiOutlineEye size={15} /> Ringkasan & Berkas
              </button>
              <button
                type="button"
                onClick={() => setDetailTab('formulir')}
                className={`btn btn-sm ${detailTab === 'formulir' ? 'btn-primary' : 'btn-secondary'}`}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
              >
                <HiOutlineDocumentText size={15} /> Preview Formulir Pendaftaran
              </button>
            </div>
            
            <div style={{ padding: '24px', overflowY: 'auto', flex: 1 }}>
              {detailTab === 'formulir' ? (
                <FormulirPrintable
                  form={selectedCalon.anggota}
                  isApproved={true}
                  approvedAt={selectedCalon.submitted_at || selectedCalon.anggota?.tanggal_daftar}
                  mode="screen-preview"
                />
              ) : (
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Nama Lengkap</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.nama_lengkap || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Jenis Kelamin</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.jenis_kelamin === 'L' ? 'Laki-laki' : selectedCalon.anggota?.jenis_kelamin === 'P' ? 'Perempuan' : '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>NIP/NIK</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.nip_nik || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Email</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>
                    {selectedCalon.anggota?.user?.email || '-'}
                    <span style={{ fontSize: '0.75rem', marginLeft: 8, padding: '2px 6px', borderRadius: 12, background: selectedCalon.anggota?.user?.email_verified_at ? 'var(--success-light)' : 'var(--danger-light)', color: selectedCalon.anggota?.user?.email_verified_at ? 'var(--success)' : 'var(--danger)' }}>
                      {selectedCalon.anggota?.user?.email_verified_at ? 'Verified' : 'Unverified'}
                    </span>
                  </p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>No Telepon / HP</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.no_telepon || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Tempat, Tgl Lahir</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.tempat_lahir || '-'}, {selectedCalon.anggota?.tanggal_lahir ? new Date(selectedCalon.anggota.tanggal_lahir).toLocaleDateString('id-ID') : '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Pangkat / Golongan</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.pangkat_golongan || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Jabatan</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.jabatan || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Status Kepegawaian</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.status_kepegawaian === 'pns' ? 'PNS' : selectedCalon.anggota?.status_kepegawaian === 'non_pns' ? 'Non-PNS' : '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Unit Kerja</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.unit_kerja || '-'}</p>
                </div>
                
                <div style={{ gridColumn: 'span 2', background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Alamat Lengkap</p>
                  <p style={{ fontWeight: 500, color: 'var(--text-primary)', fontSize: '0.95rem', lineHeight: '1.5' }}>{selectedCalon.anggota?.alamat || '-'}</p>
                </div>

                {/* Status Pendaftaran & Catatan */}
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Status Pendaftaran</p>
                  <div>
                    {statusBadge(selectedCalon.status)}
                  </div>
                </div>

                {/* Pembayaran Awal Pendaftaran (Simpanan Pokok Rp100.000 + Simpanan Wajib Bln 1 Rp50.000) */}
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Pembayaran Awal (Pokok Rp100.000 + Wajib Rp50.000)</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                    <div>
                      Simpanan Pokok:{' '}
                      {simpananPokok?.status === 'lunas' ? (
                        <span style={{ color: 'var(--success)', fontWeight: 600 }}>✅ Lunas</span>
                      ) : (
                        <span style={{ color: 'var(--danger)', fontWeight: 600 }}>⏳ Belum Lunas</span>
                      )}
                    </div>
                    <div>
                      Simpanan Wajib Bln 1:{' '}
                      {simpananWajibAwal?.status === 'lunas' ? (
                        <span style={{ color: 'var(--success)', fontWeight: 600 }}>✅ Lunas</span>
                      ) : simpananWajibAwal ? (
                        <span style={{ color: 'var(--danger)', fontWeight: 600 }}>⏳ Belum Lunas</span>
                      ) : (
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>—</span>
                      )}
                    </div>
                  </div>
                  {transaksiPokok && (
                    <div style={{ marginTop: 6, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                      <div>Order ID: <span style={{ fontFamily: 'monospace' }}>{transaksiPokok.midtrans_order_id || '-'}</span></div>
                      <div>Total Bayar: <strong>Rp {Number(transaksiPokok.jumlah || 0).toLocaleString('id-ID')}</strong></div>
                      <div>Metode: {transaksiPokok.payment_type ? transaksiPokok.payment_type.toUpperCase() : '-'}</div>
                      {transaksiPokok.paid_at && (
                        <div>Dibayar pada: {new Date(transaksiPokok.paid_at).toLocaleString('id-ID')}</div>
                      )}
                    </div>
                  )}
                </div>

                {/* Catatan Verifikasi jika ada */}
                {selectedCalon.catatan_verifikasi && (
                  <div style={{ gridColumn: 'span 2', background: 'var(--danger-light)', border: '1px solid var(--danger)', padding: '12px 16px', borderRadius: '8px' }}>
                    <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--danger)', fontWeight: 600, marginBottom: 4 }}>Catatan Perbaikan dari Bendahara</p>
                    <p style={{ fontWeight: 500, color: 'var(--danger)', fontSize: '0.95rem', lineHeight: '1.5' }}>{selectedCalon.catatan_verifikasi}</p>
                  </div>
                )}

                {/* Dokumen Pendaftaran */}
                <div style={{ gridColumn: 'span 2', background: 'var(--bg-secondary)', padding: '16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--text-primary)', marginBottom: 12 }}>Berkas Dokumen & Persetujuan Elektronik</p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    
                    {/* KTP */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', background: 'var(--bg-primary)', borderRadius: '6px' }}>
                      <div>
                        <span style={{ fontWeight: 500 }}>KTP (Kartu Tanda Penduduk)</span>
                        <div style={{ fontSize: '0.8rem', color: selectedCalon.dokumen?.foto_ktp ? 'var(--success)' : 'var(--danger)' }}>
                          {selectedCalon.dokumen?.foto_ktp ? '✅ Berkas Tersedia' : '❌ Wajib Diunggah'}
                        </div>
                      </div>
                      {selectedCalon.dokumen?.foto_ktp && (
                        <a href={getDocUrl(selectedCalon.dokumen.foto_ktp)} target="_blank" rel="noreferrer" className="btn btn-sm btn-secondary">Lihat / Download</a>
                      )}
                    </div>
                    
                    {/* SK Kerja */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', background: 'var(--bg-primary)', borderRadius: '6px' }}>
                      <div>
                        <span style={{ fontWeight: 500 }}>SK Kerja / Bukti Kepegawaian</span>
                        <div style={{ fontSize: '0.8rem', color: selectedCalon.dokumen?.dokumen_sk_kerja ? 'var(--success)' : 'var(--danger)' }}>
                          {selectedCalon.dokumen?.dokumen_sk_kerja ? '✅ Berkas Tersedia' : '❌ Wajib Diunggah'}
                        </div>
                      </div>
                      {selectedCalon.dokumen?.dokumen_sk_kerja && (
                        <a href={getDocUrl(selectedCalon.dokumen.dokumen_sk_kerja)} target="_blank" rel="noreferrer" className="btn btn-sm btn-secondary">Lihat / Download</a>
                      )}
                    </div>

                    {/* Dokumen Pendukung */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 12px', background: 'var(--bg-primary)', borderRadius: '6px' }}>
                      <div>
                        <span style={{ fontWeight: 500 }}>Dokumen Pendukung (Opsional)</span>
                        <div style={{ fontSize: '0.8rem', color: selectedCalon.dokumen?.dokumen_pendukung ? 'var(--success)' : 'var(--text-muted)' }}>
                          {selectedCalon.dokumen?.dokumen_pendukung ? '✅ Berkas Tersedia' : '— Tidak Ada'}
                        </div>
                      </div>
                      {selectedCalon.dokumen?.dokumen_pendukung && (
                        <a href={getDocUrl(selectedCalon.dokumen.dokumen_pendukung)} target="_blank" rel="noreferrer" className="btn btn-sm btn-secondary">Lihat / Download</a>
                      )}
                    </div>

                    {/* Persetujuan Elektronik Pemohon */}
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, padding: '10px 12px', background: 'var(--bg-primary)', borderRadius: '6px' }}>
                      <div>
                        <span style={{ fontWeight: 500 }}>Persetujuan Elektronik Pemohon</span>
                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                          Dikonfirmasi oleh {selectedCalon.anggota?.nama_lengkap || 'Pemohon'} saat pengajuan formulir
                        </div>
                      </div>
                      <ApprovalStamp
                        label="Disetujui secara elektronik"
                        date={selectedCalon.submitted_at || selectedCalon.anggota?.tanggal_daftar}
                        compact
                      />
                    </div>

                  </div>
                </div>
              </div>
              )}
            </div>

            {/* Footer Modal dengan Aksi Lengkap */}
            <div className="flex justify-between items-center" style={{ padding: '16px 24px', background: 'var(--bg-secondary)', borderTop: '1px solid var(--border-color)' }}>
              <div className="flex gap-8">
                <button 
                  type="button" 
                  onClick={() => window.print()} 
                  className="btn btn-secondary flex items-center gap-8"
                  title="Cetak Formulir Pendaftaran Anggota"
                >
                  <HiOutlinePrinter /> Cetak Formulir
                </button>
              </div>

              <div className="flex gap-8 items-center">
                {selectedCalon.status === 'menunggu_verifikasi' && (
                  <>
                    <button 
                      type="button" 
                      onClick={() => handlePerbaikan(selectedCalon.id, selectedCalon.anggota?.nama_lengkap)} 
                      className="btn btn-warning flex items-center gap-8"
                    >
                      <HiOutlinePencil /> Minta Perbaikan
                    </button>
                    <button 
                      type="button" 
                      onClick={() => handleApprove(selectedCalon.id, selectedCalon.anggota?.nama_lengkap)} 
                      className="btn btn-primary flex items-center gap-8"
                    >
                      <HiOutlineCheck /> Setujui Pendaftaran
                    </button>
                  </>
                )}
                <button type="button" className="btn btn-secondary" onClick={() => setDetailModal(false)}>Tutup</button>
              </div>
            </div>
          </div>
        </div>
      )}
      </div>

      {/* Modal Konfirmasi Setujui Pendaftaran */}
      <ConfirmDialog
        open={Boolean(approveTarget)}
        variant="primary"
        title="Setujui Pendaftaran Anggota?"
        description={
          <>
            Anda akan menyetujui pendaftaran{' '}
            <strong style={{ color: 'var(--text-primary)' }}>
              {approveTarget?.nama || 'calon anggota ini'}
            </strong>
            . Nomor anggota akan digenerate otomatis dan akun akan langsung diaktifkan.
          </>
        }
        confirmText="Ya, Setujui"
        cancelText="Batal"
        loading={actionLoading}
        onConfirm={confirmApprove}
        onCancel={() => setApproveTarget(null)}
      />

      {/* Modal Permintaan Perbaikan Data */}
      <ConfirmDialog
        open={Boolean(perbaikanTarget)}
        variant="warning"
        title="Minta Perbaikan Data"
        description={
          <>
            Tuliskan catatan perbaikan yang jelas untuk{' '}
            <strong style={{ color: 'var(--text-primary)' }}>
              {perbaikanTarget?.nama || 'calon anggota ini'}
            </strong>
            . Catatan akan dikirim melalui notifikasi dan email.
          </>
        }
        confirmText="Kirim Catatan"
        cancelText="Batal"
        loading={actionLoading}
        onConfirm={confirmPerbaikan}
        onCancel={() => setPerbaikanTarget(null)}
      >
        <label className="form-label" htmlFor="catatan-perbaikan-input">
          Catatan Perbaikan <span style={{ color: 'var(--error)' }}>*</span>
        </label>
        <textarea
          id="catatan-perbaikan-input"
          className="form-textarea"
          rows={3}
          placeholder="Contoh: Foto KTP kurang jelas, mohon unggah ulang KTP yang dapat terbaca."
          value={catatanPerbaikan}
          onChange={(e) => {
            setCatatanPerbaikan(e.target.value);
            if (catatanError) setCatatanError('');
          }}
          disabled={actionLoading}
        />
        {catatanError && <div className="form-error">{catatanError}</div>}
      </ConfirmDialog>

      {/* Komponen Cetak Formulir Terintegrasi */}
      {selectedCalon && (
        <FormulirPrintable 
          form={selectedCalon.anggota} 
          isApproved={true}
          approvedAt={selectedCalon.submitted_at || selectedCalon.anggota?.tanggal_daftar}
        />
      )}
    </div>
  );
};

export default CalonAnggotaPage;

