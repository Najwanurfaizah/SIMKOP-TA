import React, { useState } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import api from '../api/axios';
import { 
  HiOutlineHome, HiOutlineDocumentText, HiOutlineUserGroup, 
  HiOutlineCash, HiOutlineCreditCard, HiOutlineCalendar,
  HiOutlineLogout, HiOutlineChartBar, HiOutlineCog,
  HiOutlineUserAdd, HiOutlineClipboardList, HiOutlineArrowCircleRight,
  HiOutlineExclamationCircle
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

const Sidebar = () => {
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [showLogoutModal, setShowLogoutModal] = useState<boolean>(false);

  const extUser = user as ExtendedUser | null;

  const handleLogout = () => {
    navigate('/');
    setTimeout(() => {
      logout();
    }, 0);
  };

  const roleLabel: Record<string, string> = {
    anggota: extUser?.anggota?.status_keanggotaan === 'calon' ? 'Calon Anggota' : 'Anggota',
    bendahara: 'Bendahara',
    ketua: 'Ketua'
  };

  const getNavItems = (): NavSection[] => {
    const role = extUser?.role;
    if (!role) return [];

    const isCalon = extUser?.anggota?.status_keanggotaan === 'calon' || extUser?.status_keanggotaan === 'calon';

    const items: Record<string, NavSection[]> = {
      anggota: [
        { section: 'Menu Utama', items: [
          { to: '/dashboard', icon: <HiOutlineHome />, label: 'Dashboard' },
          { to: '/profil', icon: <HiOutlineUserGroup />, label: 'Profil Saya' },
        ]},
        { section: 'Keuangan', items: [
          { to: '/simpanan', icon: <HiOutlineCash />, label: 'Simpanan' },
          { to: '/pinjaman', icon: <HiOutlineCreditCard />, label: 'Pinjaman' },
          { to: '/angsuran', icon: <HiOutlineCalendar />, label: 'Angsuran' },
        ]},
        { section: 'Administrasi', items: [
          { to: '/pengunduran-diri', icon: <HiOutlineArrowCircleRight />, label: 'Pengunduran Diri' },
        ]}
      ],
      bendahara: [
        { section: 'Menu Utama', items: [
          { to: '/dashboard', icon: <HiOutlineHome />, label: 'Dashboard' },
          { to: '/profil', icon: <HiOutlineUserGroup />, label: 'Profil' },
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
          { to: '/pengaturan', icon: <HiOutlineCog />, label: 'Pengaturan' },
        ]}
      ],
      ketua: [
        { section: 'Menu', items: [
          { to: '/dashboard', icon: <HiOutlineHome />, label: 'Dashboard' },
          { to: '/profil', icon: <HiOutlineUserGroup />, label: 'Profil' },
          { to: '/pinjaman/approval', icon: <HiOutlineClipboardList />, label: 'Approval Pinjaman' },
          { to: '/angsuran/monitoring', icon: <HiOutlineCalendar />, label: 'Monitoring Angsuran' },
        ]}
      ]
    };

    return items[role] || [];
  };

  return (
    <>
      <aside className="sidebar">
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

        {/* PROFILE SECTION AT BOTTOM */}
        <div style={{ padding: '16px 12px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px', padding: '10px 12px', marginBottom: '12px', background: 'rgba(0,0,0,0.15)', borderRadius: '8px' }}>
            {extUser?.anggota?.foto ? (
              <img 
                src={`${api.defaults.baseURL?.replace('/api', '')}/uploads/${extUser.anggota.foto}`} 
                alt="Foto Profil" 
                style={{ width: 38, height: 38, borderRadius: '50%', objectFit: 'cover', border: '1.5px solid var(--primary-600)' }} 
              />
            ) : (
              <div style={{ width: 38, height: 38, borderRadius: '50%', background: 'var(--primary-600)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'white', fontWeight: 'bold', fontSize: '15px' }}>
                {extUser?.anggota?.nama_lengkap ? extUser.anggota.nama_lengkap.charAt(0).toUpperCase() : (extUser?.nama_lengkap ? extUser.nama_lengkap.charAt(0).toUpperCase() : (extUser?.email?.charAt(0).toUpperCase() || 'U'))}
              </div>
            )}
            <div style={{ overflow: 'hidden' }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'white', whiteSpace: 'nowrap', textOverflow: 'ellipsis', overflow: 'hidden' }}>
                {extUser?.anggota?.nama_lengkap || extUser?.nama_lengkap || extUser?.email}
              </div>
              <div style={{ fontSize: 11, color: '#BFC6BA', marginTop: 1 }}>
                {extUser?.role ? (roleLabel[extUser.role] || 'User') : 'User'}
              </div>
            </div>
          </div>

          <button 
            onClick={() => setShowLogoutModal(true)}
            className="nav-item" 
            style={{ width: '100%', border: 'none', background: 'none', textAlign: 'left', fontFamily: 'Inter, sans-serif', color: '#fda4af' }}
          >
            <span className="nav-icon" style={{ color: '#fda4af' }}><HiOutlineLogout /></span>
            Keluar
          </button>
        </div>
      </aside>

      {/* LOGOUT CONFIRMATION MODAL */}
      {showLogoutModal && (
        <div style={{ position: 'fixed', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 99999, backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius-modal)', padding: '32px', maxWidth: 360, width: '90%', textAlign: 'center', boxShadow: 'var(--shadow-modal)' }}>
            <div style={{ fontSize: 48, marginBottom: 16, color: 'var(--primary-600)', display: 'flex', justifyContent: 'center' }}>
              <HiOutlineExclamationCircle />
            </div>
            <h3 style={{ color: 'var(--text-primary)', marginBottom: 8, fontSize: 18, fontWeight: 600 }}>Konfirmasi Keluar</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 24, fontSize: 14, lineHeight: 1.5 }}>
              Apakah Anda yakin ingin keluar dari aplikasi?
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button
                onClick={() => setShowLogoutModal(false)}
                className="btn btn-outline"
                style={{ flex: 1, padding: '10px 0' }}
              >
                Batal
              </button>
              <button
                onClick={handleLogout}
                className="btn btn-primary"
                style={{ flex: 1, padding: '10px 0' }}
              >
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default Sidebar;
