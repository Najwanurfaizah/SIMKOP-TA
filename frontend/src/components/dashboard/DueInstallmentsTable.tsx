import React from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineArrowRight, HiOutlineCheckCircle } from 'react-icons/hi';

export interface DueInstallmentItem {
  id: number | string;
  namaAnggota: string;
  nominal: number;
  jatuhTempo: string;
  isOverdue: boolean;
}

interface DueInstallmentsTableProps {
  items: DueInstallmentItem[];
  loading?: boolean;
  viewAllPath?: string;
}

const formatRupiah = (val: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(val || 0);

const formatTanggal = (dateStr: string) => {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return '-';
  return d.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
};

const DueInstallmentsTable: React.FC<DueInstallmentsTableProps> = ({
  items,
  loading = false,
  viewAllPath = '/angsuran/monitoring',
}) => {
  return (
    <section className="card" aria-label="Angsuran Jatuh Tempo">
      <div className="dashboard-card-header">
        <div>
          <h2 className="dashboard-section-title" style={{ margin: 0 }}>
            Angsuran Jatuh Tempo
          </h2>
          <p className="dashboard-card-subtitle">
            Tagihan jatuh tempo dalam 7 hari ke depan atau sudah menunggak
          </p>
        </div>
        <Link to={viewAllPath} className="dashboard-view-all-link">
          Lihat Semua <HiOutlineArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton" style={{ height: 44, borderRadius: 8 }} />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="dashboard-empty-state" style={{ padding: '24px 12px' }}>
          <div className="dashboard-empty-icon" aria-hidden="true">
            <HiOutlineCheckCircle size={28} />
          </div>
          <p className="dashboard-empty-title">Tidak ada angsuran jatuh tempo</p>
          <p className="dashboard-empty-desc" style={{ marginBottom: 0 }}>
            Semua jadwal angsuran dalam 7 hari ke depan dalam kondisi aman.
          </p>
        </div>
      ) : (
        <>
          <div className="table-container trx-desktop-table">
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th>Nama Anggota</th>
                  <th>Jatuh Tempo</th>
                  <th style={{ textAlign: 'right' }}>Nominal</th>
                  <th style={{ textAlign: 'center' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {items.map((row) => (
                  <tr key={row.id}>
                    <td style={{ fontWeight: 600 }}>{row.namaAnggota}</td>
                    <td>{formatTanggal(row.jatuhTempo)}</td>
                    <td className="trx-amount" style={{ textAlign: 'right', color: 'var(--text-primary)' }}>
                      {formatRupiah(row.nominal)}
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className={`badge ${row.isOverdue ? 'badge-danger' : 'badge-warning'}`}>
                        {row.isOverdue ? 'Menunggak' : 'Jatuh Tempo'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="trx-mobile-list">
            {items.map((row) => (
              <div key={row.id} className="trx-mobile-item">
                <div className="trx-mobile-top">
                  <span className="trx-mobile-type">{row.namaAnggota}</span>
                  <span className="trx-amount" style={{ color: 'var(--text-primary)' }}>
                    {formatRupiah(row.nominal)}
                  </span>
                </div>
                <div className="trx-mobile-bottom">
                  <span className="trx-mobile-date">Jatuh tempo: {formatTanggal(row.jatuhTempo)}</span>
                  <span className={`badge ${row.isOverdue ? 'badge-danger' : 'badge-warning'}`}>
                    {row.isOverdue ? 'Menunggak' : 'Jatuh Tempo'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </>
      )}
    </section>
  );
};

export default DueInstallmentsTable;
