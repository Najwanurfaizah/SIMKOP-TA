import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import {
  HiOutlineHome, HiOutlineDocumentText, HiOutlineUserGroup,
  HiOutlineCash, HiOutlineCreditCard, HiOutlineCalendar,
  HiOutlineChartBar, HiOutlineCog,
  HiOutlineUserAdd, HiOutlineClipboardList, HiOutlineArrowCircleRight,
  HiOutlineShieldCheck, HiOutlineUserCircle,
  HiOutlineBookOpen, HiOutlineChevronLeft, HiOutlineChevronRight, HiOutlineX
} from 'react-icons/hi';
import type { User } from '../types/auth';

interface AnggotaData {
  status_keanggotaan?: string;
  foto?: string | null;
  nama_lengkap?: string;
}

type ExtendedUser = User & {
  anggota?: AnggotaData;
  status_keanggotaan?: string;
};

interface NavItem {
  to: string;
  icon: React.ReactNode;
  label: string;
  badge?: string | number;
}

interface NavSection {
  section: string;
  items: NavItem[];
}

interface SidebarProps {
  isOpen?: boolean;
  isCollapsed?: boolean;
  onClose?: () => void;
  onToggleCollapse?: () => void;
}

const Sidebar = ({ isOpen = false, isCollapsed = false, onClose, onToggleCollapse }: SidebarProps) => {
  const { user } = useAuth();
  const extUser = user as ExtendedUser | null;

  const getNavItems = (): NavSection[] => {
    const role = extUser?.role;
    if (!role) return [];

    const items: Record<string, NavSection[]> = {
      admin: [
        { section: 'Menu Utama', items: [
          { to: '/dashboard', icon: <HiOutlineHome />, label: 'Dashboard' },
        ]},
        { section: 'Kelola Akun', items: [
          { to: '/kelola-akun/anggota', icon: <HiOutlineUserGroup />, label: 'Akun Anggota' },
          { to: '/kelola-akun/bendahara', icon: <HiOutlineShieldCheck />, label: 'Akun Bendahara' },
          { to: '/kelola-akun/ketua', icon: <HiOutlineUserCircle />, label: 'Akun Ketua' },
        ]},
        { section: 'Pengawasan', items: [
          { to: '/audit-log', icon: <HiOutlineClipboardList />, label: 'Audit Log' },
        ]}
      ],
      anggota: [
        { section: 'Menu Utama', items: [
          { to: '/dashboard', icon: <HiOutlineHome />, label: 'Dashboard' },
        ]},
        { section: 'Keuangan', items: [
          { to: '/simpanan', icon: <HiOutlineCash />, label: 'Simpanan' },
          { to: '/pinjaman', icon: <HiOutlineCreditCard />, label: 'Pinjaman' },
          { to: '/angsuran', icon: <HiOutlineCalendar />, label: 'Angsuran' },
          { to: '/buku-anggota', icon: <HiOutlineBookOpen />, label: 'Buku Anggota' },
        ]},
        { section: 'Administrasi', items: [
          { to: '/pengunduran-diri', icon: <HiOutlineArrowCircleRight />, label: 'Pengunduran Diri' },
        ]}
      ],
      bendahara: [
        { section: 'Menu Utama', items: [
          { to: '/dashboard', icon: <HiOutlineHome />, label: 'Dashboard' },
        ]},
        { section: 'Keanggotaan', items: [
          { to: '/calon-anggota', icon: <HiOutlineUserAdd />, label: 'Calon Anggota' },
          { to: '/anggota', icon: <HiOutlineUserGroup />, label: 'Anggota Aktif' },
          { to: '/migrasi-anggota', icon: <HiOutlineDocumentText />, label: 'Migrasi Anggota Lama' },
        ]},
        { section: 'Keuangan', items: [
          { to: '/simpanan/monitoring', icon: <HiOutlineCash />, label: 'Monitoring Simpanan' },
          { to: '/pinjaman/daftar', icon: <HiOutlineCreditCard />, label: 'Pinjaman' },
          { to: '/angsuran/monitoring', icon: <HiOutlineCalendar />, label: 'Monitoring Angsuran' },
        ]},
        { section: 'Administrasi', items: [
          { to: '/pengunduran-diri/daftar', icon: <HiOutlineArrowCircleRight />, label: 'Pengunduran Diri' },
          { to: '/laporan', icon: <HiOutlineChartBar />, label: 'Laporan' },
          { to: '/pengaturan', icon: <HiOutlineCog />, label: 'Pengaturan' },
        ]}
      ],
      ketua: [
        { section: 'Menu', items: [
          { to: '/dashboard', icon: <HiOutlineHome />, label: 'Dashboard' },
          { to: '/pinjaman/approval', icon: <HiOutlineClipboardList />, label: 'Approval Pinjaman' },
          { to: '/angsuran/monitoring', icon: <HiOutlineCalendar />, label: 'Monitoring Angsuran' },
          { to: '/pengunduran-diri/daftar', icon: <HiOutlineArrowCircleRight />, label: 'Pengunduran Diri' },
          { to: '/laporan', icon: <HiOutlineChartBar />, label: 'Laporan' },
          { to: '/audit-log', icon: <HiOutlineShieldCheck />, label: 'Audit Log' },
        ]}
      ]
    };

    return items[role] || [];
  };

  return (
    <aside className={`sidebar ${isOpen ? 'open' : ''} ${isCollapsed ? 'collapsed' : ''}`}>
      <div className="sidebar-brand">
        <div className="sidebar-brand-info">
          <img src="/logo.png" alt="Logo Koperasi" className="sidebar-logo-img" />
          {!isCollapsed && (
            <div className="sidebar-brand-text">
              <div className="sidebar-brand-name">SIMKOP FT UNAND</div>
              <div className="sidebar-brand-sub">Sistem Informasi Koperasi</div>
            </div>
          )}
        </div>
        {onToggleCollapse && (
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={onToggleCollapse}
            aria-label={isCollapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            title={isCollapsed ? 'Perluas menu' : 'Ciutkan menu'}
          >
            {isCollapsed ? <HiOutlineChevronRight size={18} /> : <HiOutlineChevronLeft size={18} />}
          </button>
        )}
        {onClose && (
          <button
            type="button"
            className="sidebar-close-btn"
            onClick={onClose}
            aria-label="Tutup menu navigasi"
          >
            <HiOutlineX size={20} />
          </button>
        )}
      </div>

      <nav className="sidebar-nav" aria-label="Menu utama">
        {getNavItems().map((section, sIdx) => (
          <div className="nav-section" key={sIdx}>
            {section.section && !isCollapsed && (
              <div className="nav-section-title">{section.section}</div>
            )}
            {section.items.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                title={isCollapsed ? item.label : undefined}
                onClick={() => onClose && onClose()}
                className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
              >
                <span className="nav-icon" aria-hidden="true">{item.icon}</span>
                {!isCollapsed && <span className="nav-label">{item.label}</span>}
                {!isCollapsed && item.badge && <span className="nav-badge">{item.badge}</span>}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
    </aside>
  );
};

export default Sidebar;
