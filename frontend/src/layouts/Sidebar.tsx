import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { 
  HiOutlineHome, HiOutlineDocumentText, HiOutlineUserGroup, 
  HiOutlineCash, HiOutlineCreditCard, HiOutlineCalendar,
  HiOutlineChartBar, HiOutlineCog,
  HiOutlineUserAdd, HiOutlineClipboardList, HiOutlineArrowCircleRight,
  HiOutlineShieldCheck, HiOutlineUserCircle,
  HiOutlineBookOpen
} from 'react-icons/hi';
import type { User, Role } from '../types/auth';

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
  onClose?: () => void;
}

const Sidebar = ({ isOpen = false, onClose }: SidebarProps) => {
  const { user } = useAuth();

  const extUser = user as ExtendedUser | null;

  const roleLabel: Record<string, string> = {
    anggota: extUser?.anggota?.status_keanggotaan === 'calon' ? 'Calon Anggota' : 'Anggota',
    bendahara: 'Bendahara',
    ketua: 'Ketua',
    admin: 'Administrator'
  };

  const getNavItems = (): NavSection[] => {
    const role = extUser?.role;
    if (!role) return [];

    const isCalon = extUser?.anggota?.status_keanggotaan === 'calon' || extUser?.status_keanggotaan === 'calon';

    const items: Record<string, NavSection[]> = {
      admin: [
        { section: 'Menu Utama', items: [
          { to: '/dashboard', icon: <HiOutlineHome />, label: 'Dashboard' },
        ]},
        { section: 'Kelola Akun', items: [
          { to: '/kelola-akun/anggota', icon: <HiOutlineUserGroup />, label: 'Akun Anggota' },
          { to: '/kelola-akun/bendahara', icon: <HiOutlineShieldCheck />, label: 'Akun Bendahara' },
          { to: '/kelola-akun/ketua', icon: <HiOutlineUserCircle />, label: 'Akun Ketua' },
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
        ]}
      ]
    };

    return items[role] || [];
  };

  return (
    <>
      <aside className={`sidebar ${isOpen ? 'open' : ''}`}>
        <div className="sidebar-brand" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', padding: '24px 16px', gap: '12px' }}>
          <img src="/logo.png" alt="Logo Koperasi" style={{ height: 50, width: 'auto' }} />
          <div style={{ textAlign: 'left' }}>
            <div style={{ fontSize: 15, fontWeight: 'bold', color: 'white', lineHeight: '1.2' }}>SIMKOP FT UNAND</div>
            <div style={{ fontSize: 10, color: '#BFC6BA', marginTop: '2px' }}>Sistem Informasi Koperasi</div>
          </div>
        </div>
        
        <nav className="sidebar-nav">
          {getNavItems().map((section, sIdx) => (
            <div className="nav-section" key={sIdx}>
              {section.section && <div className="nav-section-title">{section.section}</div>}
              {section.items.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  onClick={() => onClose && onClose()}
                  className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
                >
                  <span className="nav-icon">{item.icon}</span>
                  {item.label}
                  {item.badge && <span className="nav-badge">{item.badge}</span>}
                </NavLink>
              ))}
            </div>
          ))}
        </nav>
      </aside>
    </>
  );
};

export default Sidebar;
