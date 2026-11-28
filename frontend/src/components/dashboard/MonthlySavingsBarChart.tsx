import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';

export interface MonthlySavingsBarPoint {
  bulan: string;
  total: number;
}

interface MonthlySavingsBarChartProps {
  data: MonthlySavingsBarPoint[];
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

const MonthlySavingsBarChart: React.FC<MonthlySavingsBarChartProps> = ({
  data,
  isDummy = false,
  loading = false,
}) => {
  return (
    <section className="card" aria-label="Simpanan Masuk per Bulan">
      <div className="dashboard-card-header" style={{ marginBottom: 14 }}>
        <div>
          <h2 className="dashboard-section-title" style={{ margin: 0 }}>
            Simpanan Masuk per Bulan
          </h2>
          <p className="dashboard-card-subtitle">
            Total simpanan lunas dalam 6 bulan terakhir
            {isDummy ? ' (ilustrasi awal)' : ''}
          </p>
        </div>
      </div>

      {loading ? (
        <div className="skeleton" style={{ height: 220, borderRadius: 10 }} />
      ) : (
        <div style={{ width: '100%', height: 225 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, left: -4, bottom: 0 }}>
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
                width={76}
              />
              <Tooltip
                formatter={(value: any) => [formatFullRupiah(Number(value)), 'Simpanan Masuk']}
                cursor={{ fill: 'rgba(6, 95, 70, 0.06)' }}
                contentStyle={{
                  borderRadius: 10,
                  border: '1px solid #E5E7EB',
                  fontSize: 13,
                  color: '#1F2937',
                }}
              />
              <Bar
                dataKey="total"
                fill="#059669"
                radius={[6, 6, 0, 0]}
                maxBarSize={44}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
};

export default MonthlySavingsBarChart;
