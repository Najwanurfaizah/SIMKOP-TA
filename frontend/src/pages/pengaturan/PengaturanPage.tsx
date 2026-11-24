import React, { useState, useEffect } from 'react';
import { pengaturanService } from '../../services';
import toast from 'react-hot-toast';
import { HiOutlineCog, HiOutlineSave } from 'react-icons/hi';

export interface SettingItem {
  kunci: string;
  nilai: string;
  deskripsi?: string;
}

const PengaturanPage = () => {
  const [pengaturan, setPengaturan] = useState<SettingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const formatRupiah = (n: string | number) => 
    new Intl.NumberFormat('id-ID', { minimumFractionDigits: 0 }).format(Number(n) || 0).replace(/,/g, '.');
  const parseRupiah = (str: string) => String(str).replace(/\./g, '');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const res = await pengaturanService.getPengaturan();
      setPengaturan(res.data.pengaturan || []);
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

  if (loading) return <div className="loading-page"><div className="spinner"></div></div>;

  return (
    <div>
      <div className="page-header">
        <h1 className="page-title"><HiOutlineCog style={{ marginRight: 8 }} /> Pengaturan Parameter Sistem</h1>
        <p className="page-subtitle">Kelola besaran nominal simpanan dan aturan operasional keuangan koperasi SIMKOP</p>
      </div>

      <div className="card" style={{ maxWidth: 800 }}>
        <div className="card-header">
          <h3 className="card-title">Parameter Operasional Koperasi</h3>
        </div>
        <div style={{ padding: '8px 4px 16px', display: 'grid', gap: 20 }}>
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
                  background: 'var(--bg-secondary, #F9FAFB)', 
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
                  <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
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
    </div>
  );
};

export default PengaturanPage;
