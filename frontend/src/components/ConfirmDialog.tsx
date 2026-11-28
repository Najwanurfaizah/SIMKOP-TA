import React, { useEffect } from 'react';
import {
  HiOutlineCheckCircle,
  HiOutlineExclamationCircle,
  HiOutlinePencilAlt,
  HiOutlineX,
} from 'react-icons/hi';

export type ConfirmDialogVariant = 'primary' | 'warning' | 'danger';

export interface ConfirmDialogProps {
  open: boolean;
  variant?: ConfirmDialogVariant;
  title: string;
  description: React.ReactNode;
  confirmText?: string;
  cancelText?: string;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}

const VARIANT_CONFIG: Record<
  ConfirmDialogVariant,
  { iconBg: string; iconColor: string; btnClass: string; icon: React.ReactNode }
> = {
  primary: {
    iconBg: '#DCFCE7',
    iconColor: '#047857',
    btnClass: 'btn btn-primary',
    icon: <HiOutlineCheckCircle size={30} />,
  },
  warning: {
    iconBg: '#FEF3C7',
    iconColor: '#B45309',
    btnClass: 'btn btn-accent',
    icon: <HiOutlinePencilAlt size={28} />,
  },
  danger: {
    iconBg: '#FEE2E2',
    iconColor: '#B91C1C',
    btnClass: 'btn btn-danger',
    icon: <HiOutlineExclamationCircle size={30} />,
  },
};

const ConfirmDialog: React.FC<ConfirmDialogProps> = ({
  open,
  variant = 'primary',
  title,
  description,
  confirmText = 'Ya, Lanjutkan',
  cancelText = 'Batal',
  loading = false,
  onConfirm,
  onCancel,
  children,
}) => {
  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !loading) onCancel();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, loading, onCancel]);

  if (!open) return null;

  const cfg = VARIANT_CONFIG[variant];

  return (
    <div
      className="simkop-dialog-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="simkop-dialog-title"
      onClick={() => {
        if (!loading) onCancel();
      }}
    >
      <div
        className="simkop-dialog-card"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className="simkop-dialog-close"
          onClick={onCancel}
          disabled={loading}
          aria-label="Tutup dialog"
        >
          <HiOutlineX size={20} />
        </button>

        <div
          className="simkop-dialog-icon"
          style={{ backgroundColor: cfg.iconBg, color: cfg.iconColor }}
          aria-hidden="true"
        >
          {cfg.icon}
        </div>

        <h3 id="simkop-dialog-title" className="simkop-dialog-title">
          {title}
        </h3>
        <div className="simkop-dialog-desc">{description}</div>

        {children && <div className="simkop-dialog-body">{children}</div>}

        <div className="simkop-dialog-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onCancel}
            disabled={loading}
            style={{ flex: 1, minHeight: 44 }}
          >
            {cancelText}
          </button>
          <button
            type="button"
            className={cfg.btnClass}
            onClick={onConfirm}
            disabled={loading}
            style={{ flex: 1, minHeight: 44 }}
          >
            {loading ? 'Memproses...' : confirmText}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ConfirmDialog;
