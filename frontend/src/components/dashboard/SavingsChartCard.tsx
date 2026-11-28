import React from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export interface SavingsChartPoint {
  bulan: string;
  total: number;
}

interface SavingsChartCardProps {
  data: SavingsChartPoint[];
  isDummy?: boolean;
  loading?: boolean;
}

const formatShortRupiah = (val: number) => {
  if (val >= 1_000_000) return `Rp ${(val / 1_000_000).toFixed(1)} jt`;
  if (val >= 1_000) return `Rp ${Math.round(val / 1_000)} rb`;
  return `Rp ${val}`;
};

const formatFullRupiah = (val: number) =>
  new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    minimumFractionDigits: 0,
  }).format(val || 0);

const SavingsChartCard: React.FC<SavingsChartCardProps> = ({
  data,
  isDummy = false,
  loading = false,
}) => {
  return (
    <section className="card" aria-label="Pertumbuhan Simpanan">
      <div className="dashboard-card-header" style={{ marginBottom: 14 }}>
        <div>
          <h2 className="dashboard-section-title" style={{ margin: 0 }}>
            Pertumbuhan Simpanan
          </h2>
          <p className="dashboard-card-subtitle">
            Akumulasi saldo simpanan Anda 6 bulan terakhir
            {isDummy ? ' (ilustrasi awal)' : ''}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 190, borderRadius: 10 }} />
      ) : (
        <div style={{ width: '100%', height: 195 }}>
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ top: 8, right: 8, left: -8, bottom: 0 }}>
              <defs>
                <linearGradient id="simpananAreaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#059669" stopOpacity={0.28} />
                  <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" vertical={false} />
              <XAxis
                dataKey="bulan"
                tick={{ fontSize: 13, fill: '#4B5563' }}
                axisLine={{ stroke: '#E5E7EB' }}
                tickLine={false}
              />
              <YAxis
                tickFormatter={formatShortRupiah}
                tick={{ fontSize: 12, fill: '#4B5563' }}
                axisLine={false}
                tickLine={false}
                width={74}
              />
              <Tooltip
                formatter={(value: any) => [formatFullRupiah(Number(value)), 'Total Simpanan']}
                contentStyle={{
                  borderRadius: 10,
                  border: '1px solid #E5E7EB',
                  fontSize: 13,
                  color: '#1F2937',
                }}
              />
              <Area
                type="monotone"
                dataKey="total"
                stroke="#047857"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#simpananAreaGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};

export default SavingsChartCard;
