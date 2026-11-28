import React from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineDocumentText, HiOutlineArrowRight } from 'react-icons/hi';

export interface TransactionItem {
  id: number | string;
  created_at: string;
  tipe: string;
  jumlah: number;
  status: string;
}

interface TransactionTableProps {
  transactions: TransactionItem[];
  loading?: boolean;
  viewAllPath?: string;
}

const formatRupiah = (num: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(Math.abs(num || 0));

const formatTanggal = (dateStr: string) =>
  new Date(dateStr).toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

const formatJenis = (tipe: string) => {
  const map: Record<string, string> = {
    simpanan_pokok: 'Simpanan Pokok',
    simpanan_wajib: 'Simpanan Wajib',
    simpanan_sukarela: 'Simpanan Sukarela',
    angsuran: 'Pembayaran Angsuran',
    penarikan: 'Penarikan Simpanan',
    pencairan: 'Pencairan Pinjaman',
    pengembalian: 'Pengembalian Simpanan',
  };
  return map[tipe] || tipe.replace(/_/g, ' ');
};

const isWithdrawalType = (tipe: string) => {
  const lower = (tipe || '').toLowerCase();
  return lower.includes('tarik') || lower.includes('penarikan') || lower.includes('pengembalian');
};

const renderStatusBadge = (status: string) => {
  if (status === 'settlement' || status === 'lunas' || status === 'berhasil') {
    return <span className="badge badge-success">Berhasil</span>;
  }
  if (status === 'pending' || status === 'menunggu') {
    return <span className="badge badge-warning">Pending</span>;
  }
  return <span className="badge badge-danger">Gagal</span>;
};

const TransactionTable: React.FC<TransactionTableProps> = ({
  transactions,
  loading = false,
  viewAllPath = '/buku-anggota',
}) => {
  return (
    <section className="card dashboard-table-card" aria-label="Transaksi Terakhir">
      <div className="dashboard-card-header">
        <h2 className="dashboard-section-title" style={{ margin: 0 }}>
          Transaksi Terakhir
        </h2>
        <Link to={viewAllPath} className="dashboard-view-all-link">
          Lihat Semua <HiOutlineArrowRight size={16} aria-hidden="true" />
        </Link>
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, paddingTop: 8 }}>
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton skeleton-line skeleton-line-full" style={{ height: 42 }} />
          ))}
        </div>
      ) : transactions.length === 0 ? (
        <div className="dashboard-empty-state">
          <div className="dashboard-empty-icon" aria-hidden="true">
            <HiOutlineDocumentText size={28} />
          </div>
          <p className="dashboard-empty-title">Belum ada transaksi tercatat</p>
          <p className="dashboard-empty-desc">
            Riwayat setoran simpanan atau pembayaran koperasi Anda akan tampil otomatis di sini.
          </p>
        </div>
      ) : (
        <>
          {/* Tampilan Tabel untuk Desktop & Tablet */}
          <div className="table-container trx-desktop-table">
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Jenis Transaksi</th>
                  <th style={{ textAlign: 'right' }}>Jumlah</th>
                  <th style={{ textAlign: 'center' }}>Status</th>
                </tr>
              </thead>
              <tbody>
                {transactions.map((trx) => {
                  const isOut = isWithdrawalType(trx.tipe);
                  return (
                    <tr key={trx.id}>
                      <td>{formatTanggal(trx.created_at)}</td>
                      <td style={{ fontWeight: 500, textTransform: 'capitalize' }}>
                        {formatJenis(trx.tipe)}
                      </td>
                      <td
                        className={`trx-amount ${isOut ? 'trx-amount--out' : 'trx-amount--in'}`}
                        style={{ textAlign: 'right' }}
                      >
                        {isOut ? '-' : '+'}
                        {formatRupiah(trx.jumlah)}
                      </td>
                      <td style={{ textAlign: 'center' }}>{renderStatusBadge(trx.status)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Tampilan Kartu Ramah HP untuk Layar Kecil */}
          <div className="trx-mobile-list">
            {transactions.map((trx) => {
              const isOut = isWithdrawalType(trx.tipe);
              return (
                <div key={trx.id} className="trx-mobile-item">
                  <div className="trx-mobile-top">
                    <span className="trx-mobile-type">{formatJenis(trx.tipe)}</span>
                    <span className={`trx-amount ${isOut ? 'trx-amount--out' : 'trx-amount--in'}`}>
                      {isOut ? '-' : '+'}
                      {formatRupiah(trx.jumlah)}
                    </span>
                  </div>
                  <div className="trx-mobile-bottom">
                    <span className="trx-mobile-date">{formatTanggal(trx.created_at)}</span>
                    {renderStatusBadge(trx.status)}
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}
    </section>
  );
};

export default TransactionTable;
