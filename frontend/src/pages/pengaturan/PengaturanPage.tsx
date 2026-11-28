import React, { useState, useEffect } from 'react';
import { pengaturanService } from '../../services';
import type { PengumumanItem } from '../../services/pengaturanService';
import toast from 'react-hot-toast';
import {
  HiOutlineCog,
  HiOutlineSave,
  HiOutlineSpeakerphone,
  HiOutlinePlus,
  HiOutlinePencil,
  HiOutlineTrash,
  HiOutlineX,
} from 'react-icons/hi';

export interface SettingItem {
  kunci: string;
  nilai: string;
  deskripsi?: string;
}

const EMPTY_FORM: Omit<PengumumanItem, 'id'> = {
  judul: '',
  tanggal: '',
  ringkasan: '',
  kategori: 'Info',
};

const PengaturanPage = () => {
  const [pengaturan, setPengaturan] = useState<SettingItem[]>([]);
  const [pengumuman, setPengumuman] = useState<PengumumanItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [savingAnn, setSavingAnn] = useState(false);

  // Form tambah/edit pengumuman
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [annForm, setAnnForm] = useState<Omit<PengumumanItem, 'id'>>(EMPTY_FORM);

  const formatRupiah = (n: string | number) =>
    new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0 }).format(Number(n) || 0).replace(/,/g, '.');
  const parseRupiah = (str: string) => String(str).replace(/\./g, '');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [resParam, resAnn] = await Promise.all([
        pengaturanService.getPengaturan(),
        pengaturanService.getPengumuman(),
      ]);
      setPengaturan(resParam.data.pengaturan || []);
      setPengumuman(resAnn.data.pengumuman || []);
    } catch (err) {
      toast.error('Gagal memuat pengaturan sistem');
    } finally {
      setLoading(false);
    }
  };

  const handleSettingChange = (kunci: string, value: string) => {
    let finalValue = value;
    if (kunci === 'simpanan_pokok' || kunci === 'simpanan_wajib') {
      finalValue = parseRupiah(value);
      if (isNaN(Number(finalValue))) finalValue = '';
    }
    setPengaturan(pengaturan.map(p => p.kunci === kunci ? { ...p, nilai: finalValue } : p));
  };

  const saveSettings = async () => {
    setSaving(true);
    try {
      await pengaturanService.updatePengaturan(pengaturan.map(p => ({ kunci: p.kunci, nilai: p.nilai })));
      toast.success('Pengaturan parameter berhasil disimpan');
    } catch (err) {
      toast.error('Gagal menyimpan pengaturan');
    } finally {
      setSaving(false);
    }
  };

  const openAddForm = () => {
    setEditingId(null);
    setAnnForm(EMPTY_FORM);
    setShowForm(true);
  };

  const openEditForm = (item: PengumumanItem) => {
    setEditingId(item.id);
    setAnnForm({
      judul: item.judul,
      tanggal: item.tanggal,
      ringkasan: item.ringkasan,
      kategori: item.kategori,
    });
    setShowForm(true);
  };

  const persistPengumuman = async (nextList: PengumumanItem[], successMsg: string) => {
    setSavingAnn(true);
    try {
      const res = await pengaturanService.updatePengumuman(nextList);
      setPengumuman(res.data.pengumuman || nextList);
      toast.success(successMsg);
      return true;
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Gagal menyimpan pengumuman');
      return false;
    } finally {
      setSavingAnn(false);
    }
  };

  const handleSubmitAnn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!annForm.judul.trim() || !annForm.ringkasan.trim()) {
      toast.error('Judul dan isi ringkasan pengumuman wajib diisi');
      return;
    }

    const tanggalFinal =
      annForm.tanggal.trim() ||
      new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' });

    let nextList: PengumumanItem[];
    if (editingId) {
      nextList = pengumuman.map((item) =>
        item.id === editingId
          ? { ...item, ...annForm, tanggal: tanggalFinal }
          : item
      );
    } else {
      const newItem: PengumumanItem = {
        id: `ann-${Date.now()}`,
        judul: annForm.judul.trim(),
        tanggal: tanggalFinal,
        ringkasan: annForm.ringkasan.trim(),
        kategori: annForm.kategori,
      };
      nextList = [newItem, ...pengumuman];
    }

    const ok = await persistPengumuman(
      nextList,
      editingId ? 'Pengumuman berhasil diperbarui' : 'Pengumuman baru berhasil ditambahkan'
    );
    if (ok) {
      setShowForm(false);
      setEditingId(null);
      setAnnForm(EMPTY_FORM);
    }
  };

  const handleDeleteAnn = async (id: string) => {
    const nextList = pengumuman.filter((item) => item.id !== id);
    await persistPengumuman(nextList, 'Pengumuman berhasil dihapus');
  };

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 24, maxWidth: 860 }}>
      <div className="page-header" style={{ marginBottom: 0 }}>
        <h1 className="page-title"><HiOutlineCog style={{ marginRight: 8 }} /> Pengaturan Parameter Sistem</h1>
        <p className="page-subtitle">Kelola besaran nominal simpanan, aturan operasional keuangan, dan pengumuman resmi koperasi</p>
      </div>

      {/* PARAMETER OPERASIONAL */}
      <div className="card">
        <div className="card-header">
          <h3 className="card-title">Parameter Operasional Koperasi</h3>
        </div>
        <div style={{ padding: '8px 4px 16px', display: 'grid', gap: 16 }}>
          {pengaturan.map((p) => {
            const isMoney = p.kunci === 'simpanan_pokok' || p.kunci === 'simpanan_wajib';
            const displayValue = isMoney ? formatRupiah(p.nilai) : p.nilai;
            return (
              <div
                key={p.kunci}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  padding: '16px',
                  background: 'var(--bg-primary)',
                  borderRadius: 10,
                  border: '1px solid var(--border-color)',
                  gap: 16,
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>
                    {p.deskripsi || p.kunci}
                  </div>
                  <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                    Kunci: <code>{p.kunci}</code>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  {isMoney && <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>Rp</span>}
                  <input
                    type="text"
                    className="form-input"
                    style={{ width: 220, fontWeight: 600 }}
                    value={displayValue}
                    onChange={(e) => handleSettingChange(p.kunci, e.target.value)}
                  />
                </div>
              </div>
            );
          })}
        </div>
        <div style={{ paddingTop: 16, borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'flex-end' }}>
          <button onClick={saveSettings} disabled={saving} className="btn btn-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <HiOutlineSave /> {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
          </button>
        </div>
      </div>

      {/* KELOLA PENGUMUMAN KOPERASI */}
      <div className="card">
        <div className="card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="announcement-header-icon" aria-hidden="true">
              <HiOutlineSpeakerphone size={20} />
            </span>
            <div>
              <h3 className="card-title" style={{ margin: 0 }}>Pengumuman Koperasi</h3>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--text-secondary)' }}>
                Ditampilkan otomatis pada halaman Dashboard Anggota
              </p>
            </div>
          </div>
          {!showForm && (
            <button type="button" onClick={openAddForm} className="btn btn-primary btn-sm">
              <HiOutlinePlus size={16} /> Tambah Pengumuman
            </button>
          )}
        </div>

        {showForm && (
          <form
            onSubmit={handleSubmitAnn}
            style={{
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: 12,
              padding: 18,
              marginBottom: 18,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h4 style={{ margin: 0, fontSize: 15 }}>
                {editingId ? 'Edit Pengumuman' : 'Tambah Pengumuman Baru'}
              </h4>
              <button
                type="button"
                onClick={() => { setShowForm(false); setEditingId(null); }}
                className="modal-close"
                aria-label="Tutup form"
              >
                <HiOutlineX />
              </button>
            </div>

            <div className="grid grid-2" style={{ gap: 14, marginBottom: 14 }}>
              <div>
                <label className="form-label">Kategori</label>
                <select
                  className="form-select"
                  value={annForm.kategori}
                  onChange={(e) => setAnnForm({ ...annForm, kategori: e.target.value as PengumumanItem['kategori'] })}
                >
                  <option value="RAT">RAT</option>
                  <option value="SHU">SHU</option>
                  <option value="Info">Info</option>
                </select>
              </div>
              <div>
                <label className="form-label">Tanggal / Jadwal</label>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Contoh: 15 Desember 2026"
                  value={annForm.tanggal}
                  onChange={(e) => setAnnForm({ ...annForm, tanggal: e.target.value })}
                />
              </div>
            </div>

            <div style={{ marginBottom: 14 }}>
              <label className="form-label">Judul Pengumuman *</label>
              <input
                type="text"
                className="form-input"
                placeholder="Contoh: Jadwal Rapat Anggota Tahunan (RAT) 2026"
                value={annForm.judul}
                onChange={(e) => setAnnForm({ ...annForm, judul: e.target.value })}
                required
              />
            </div>

            <div style={{ marginBottom: 16 }}>
              <label className="form-label">Isi Ringkasan *</label>
              <textarea
                className="form-textarea"
                rows={3}
                placeholder="Tuliskan informasi singkat yang ingin disampaikan kepada anggota..."
                value={annForm.ringkasan}
                onChange={(e) => setAnnForm({ ...annForm, ringkasan: e.target.value })}
                required
              />
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => { setShowForm(false); setEditingId(null); }}
                disabled={savingAnn}
              >
                Batal
              </button>
              <button type="submit" className="btn btn-primary" disabled={savingAnn}>
                <HiOutlineSave /> {savingAnn ? 'Menyimpan...' : editingId ? 'Simpan Perubahan' : 'Publikasikan'}
              </button>
            </div>
          </form>
        )}

        {pengumuman.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '24px 12px', color: 'var(--text-secondary)', fontSize: 14 }}>
            Belum ada pengumuman koperasi. Klik <strong>Tambah Pengumuman</strong> untuk membuat informasi baru bagi anggota.
          </div>
        ) : (
          <div className="announcement-list">
            {pengumuman.map((item) => (
              <div
                key={item.id}
                className="announcement-item"
                style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 14 }}
              >
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="announcement-meta" style={{ justifyContent: 'flex-start', gap: 10 }}>
                    <span
                      className={`badge ${
                        item.kategori === 'RAT'
                          ? 'badge-success'
                          : item.kategori === 'SHU'
                          ? 'badge-warning'
                          : 'badge-info'
                      }`}
                    >
                      {item.kategori}
                    </span>
                    <span className="announcement-date">{item.tanggal}</span>
                  </div>
                  <div className="announcement-title">{item.judul}</div>
                  <p className="announcement-desc">{item.ringkasan}</p>
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openEditForm(item)}
                    disabled={savingAnn}
                    title="Edit pengumuman"
                  >
                    <HiOutlinePencil size={15} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger btn-sm"
                    onClick={() => handleDeleteAnn(item.id)}
                    disabled={savingAnn}
                    title="Hapus pengumuman"
                  >
                    <HiOutlineTrash size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default PengaturanPage;
