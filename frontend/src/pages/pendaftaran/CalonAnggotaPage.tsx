import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlineSearch, HiOutlineEye, HiOutlineCheck, HiOutlinePencil, HiOutlineDownload } from 'react-icons/hi';
import { exportToCSV } from '../../utils/csvExport'; // Assumption: works with default import

export interface CalonAnggotaUser {
  email?: string;
}

export interface CalonAnggotaData {
  nama_lengkap?: string;
  nip_nik?: string;
  pangkat_golongan?: string;
  unit_kerja?: string;
  user?: CalonAnggotaUser;
  no_telepon?: string;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  alamat?: string;
}

export interface PendaftaranData {
  id: number | string;
  status: string;
  catatan_perbaikan?: string;
  anggota?: CalonAnggotaData;
}

const CalonAnggotaPage = () => {
  const navigate = useNavigate();
  const [data, setData] = useState<PendaftaranData[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [detailModal, setDetailModal] = useState(false);
  const [selectedCalon, setSelectedCalon] = useState<PendaftaranData | null>(null);

  useEffect(() => { fetchData(); }, [filterStatus]);

  const fetchData = async () => {
    try {
      const params: any = {};
      if (filterStatus) params.status = filterStatus;
      if (search) params.search = search;
      const res = await api.get('/pendaftaran/calon-anggota', { params });
      setData(res.data.pendaftaran || []);
    } catch (err) {
      toast.error('Gagal memuat data');
    } finally { setLoading(false); }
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

  const handleApprove = async (id: number | string) => {
    if (!window.confirm('Yakin ingin menyetujui pendaftaran ini?')) return;
    try {
      await api.put(`/pendaftaran/${id}/approve`);
      toast.success('Pendaftaran disetujui');
      fetchData();
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menyetujui');
    }
  };

  const handlePerbaikan = async (id: number | string) => {
    const catatan = window.prompt('Masukkan catatan perbaikan:');
    if (!catatan) return;
    try {
      await api.put(`/pendaftaran/${id}/perbaikan`, { catatan });
      toast.success('Permintaan perbaikan dikirim');
      fetchData();
    } catch (err) {
      toast.error('Gagal mengirim perbaikan');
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

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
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
                        <button className="btn btn-secondary" style={{ padding: '6px 12px' }} onClick={(e) => { e.stopPropagation(); setSelectedCalon(p); setDetailModal(true); }}>Detail</button>
                        {p.status === 'menunggu_verifikasi' && (
                          <>
                            <button onClick={(e) => { e.stopPropagation(); handleApprove(p.id); }} className="btn btn-sm btn-primary" title="Setujui">
                              <HiOutlineCheck />
                            </button>
                            <button onClick={(e) => { e.stopPropagation(); handlePerbaikan(p.id); }} className="btn btn-sm btn-warning" title="Minta Perbaikan">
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
        <div className="modal-backdrop" style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.5)', zIndex: 100, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div className="card" style={{ width: 500, padding: 0, overflow: 'hidden' }}>
            <div className="flex justify-between items-center" style={{ padding: '20px 24px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
              <h3 className="card-title" style={{ margin: 0, fontSize: '1.125rem' }}>Detail Calon Anggota</h3>
              <button onClick={() => setDetailModal(false)} style={{ background: 'none', border: 'none', fontSize: 20, cursor: 'pointer' }}>×</button>
            </div>
            <div style={{ padding: '24px' }}>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '20px' }}>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Nama Lengkap</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.nama_lengkap || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>NIP/NIK</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.nip_nik || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Email</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.user?.email || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>No Telepon</p>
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
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Unit Kerja</p>
                  <p style={{ fontWeight: 600, color: 'var(--text-primary)', fontSize: '0.95rem' }}>{selectedCalon.anggota?.unit_kerja || '-'}</p>
                </div>
                <div style={{ background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Status</p>
                  <div>
                    {statusBadge(selectedCalon.status)}
                  </div>
                </div>
                <div style={{ gridColumn: 'span 2', background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Alamat Lengkap</p>
                  <p style={{ fontWeight: 500, color: 'var(--text-primary)', fontSize: '0.95rem', lineHeight: '1.5' }}>{selectedCalon.anggota?.alamat || '-'}</p>
                </div>
                <div style={{ gridColumn: 'span 2', background: 'var(--bg-secondary)', padding: '12px 16px', borderRadius: '8px' }}>
                  <p style={{ fontSize: '0.75rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text-muted)', marginBottom: 4 }}>Catatan Perbaikan</p>
                  <p style={{ fontWeight: 500, color: 'var(--danger)', fontSize: '0.95rem', lineHeight: '1.5' }}>{selectedCalon.catatan_perbaikan || '-'}</p>
                </div>
              </div>
              <div className="flex justify-end items-center" style={{ marginTop: 24, paddingTop: 20, borderTop: '1px solid var(--border-color)' }}>
                <button type="button" className="btn btn-secondary" onClick={() => setDetailModal(false)}>Tutup</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CalonAnggotaPage;
