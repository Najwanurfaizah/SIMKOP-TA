import React from 'react';

export interface ApprovalStampProps {
  label?: string;
  date?: string | Date | null;
  compact?: boolean;
}

const formatStampDate = (date?: string | Date | null): string => {
  if (!date) return '';
  const d = new Date(date);
  if (isNaN(d.getTime())) return '';
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun',
    'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'
  ];
  return `${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
};

const ApprovalStamp: React.FC<ApprovalStampProps> = ({
  label = 'Disetujui secara elektronik',
  date,
  compact = false,
}) => {
  const formattedDate = formatStampDate(date);

  return (
    <div
      style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: compact ? 3 : 4,
        padding: compact ? '6px 12px' : '8px 14px',
        borderRadius: 8,
        border: '1.5px solid #16a34a',
        backgroundColor: '#f0fdf4',
        color: '#15803d',
        fontFamily: "'Source Sans 3', 'Segoe UI', sans-serif",
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        <svg
          width={compact ? 18 : 22}
          height={compact ? 18 : 22}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          style={{ flexShrink: 0 }}
        >
          <circle cx="12" cy="12" r="11" fill="#16a34a" />
          <path
            d="M7.5 12.5L10.5 15.5L16.5 9"
            stroke="#ffffff"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span
          style={{
            fontSize: compact ? 11.5 : 12.5,
            fontWeight: 700,
            letterSpacing: '0.1px',
            lineHeight: 1.2,
          }}
        >
          {label}
        </span>
      </div>
      {formattedDate && (
        <span style={{ fontSize: 10.5, color: '#166534', lineHeight: 1.1 }}>
          {formattedDate}
        </span>
      )}
    </div>
  );
};

export default ApprovalStamp;
