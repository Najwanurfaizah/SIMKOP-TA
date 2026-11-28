import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { HiOutlineBell, HiOutlineChevronDown, HiOutlineUser, HiOutlineKey, HiOutlineLogout, HiOutlineExclamationCircle, HiOutlineMenu } from 'react-icons/hi';
import { notifikasiService, UPLOAD_BASE_URL } from '../services';

interface Notifikasi {
  id: number;
  judul: string;
  pesan: string;
  is_read: boolean;
  link?: string | null;
  created_at: string;
}

interface TopbarProps {
  onMenuClick?: () => void;
}

const Topbar = ({ onMenuClick }: TopbarProps) => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const getPageTitle = (pathname: string): string => {
    if (pathname.startsWith('/dashboard')) return 'Dashboard';
    if (pathname.startsWith('/simpanan/monitoring')) return 'Monitoring Simpanan';
    if (pathname.startsWith('/simpanan')) return 'Simpanan';
    if (pathname.startsWith('/pinjaman/approval')) return 'Approval Pinjaman';
    if (pathname.startsWith('/pinjaman/daftar')) return 'Daftar Pinjaman';
    if (pathname.startsWith('/pinjaman')) return 'Pinjaman';
    if (pathname.startsWith('/angsuran/monitoring')) return 'Monitoring Angsuran';
    if (pathname.startsWith('/angsuran')) return 'Angsuran';
    if (pathname.startsWith('/buku-anggota')) return 'Buku Anggota';
    if (pathname.startsWith('/pengunduran-diri')) return 'Pengunduran Diri';
    if (pathname.startsWith('/calon-anggota')) return 'Calon Anggota';
    if (pathname.startsWith('/migrasi-anggota')) return 'Migrasi Anggota Lama';
    if (pathname.startsWith('/anggota')) return 'Anggota Aktif';
    if (pathname.startsWith('/laporan')) return 'Laporan';
    if (pathname.startsWith('/pengaturan')) return 'Pengaturan';
    if (pathname.startsWith('/kelola-akun')) return 'Kelola Akun';
    if (pathname.startsWith('/profil')) return 'Profil Saya';
    if (pathname.startsWith('/ubah-password')) return 'Ubah Password';
    return 'SIMKOP FT UNAND';
  };
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<Notifikasi[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const [showProfile, setShowProfile] = useState<boolean>(false);
  const [showLogoutModal, setShowLogoutModal] = useState<boolean>(false);

  const roleLabel: Record<string, string> = {
    anggota: 'Anggota',
    bendahara: 'Bendahara',
    ketua: 'Ketua',
    admin: 'Administrator'
  };
  const displayName = user?.anggota?.nama_lengkap || user?.nama_lengkap || user?.email || 'Pengguna';
  const currentRoleText = user?.role ? (roleLabel[user.role] || 'User') : 'User';
  const showRoleUnderName = !displayName.toLowerCase().includes(currentRoleText.toLowerCase());
  const noAnggota = user?.anggota?.no_anggota || user?.no_anggota || null;
  const fotoUrl = (user?.anggota as { foto?: string | null } | null | undefined)?.foto
    ? `${UPLOAD_BASE_URL}/${(user?.anggota as { foto?: string | null }).foto}`
    : null;
  const initial = displayName.charAt(0).toUpperCase();

  const goTo = (path: string) => {
    setShowProfile(false);
    navigate(path);
  };

  const renderAvatar = (size: number) =>
    fotoUrl ? (
      <img
        src={fotoUrl}
        alt="Foto Profil"
        style={{ width: size, height: size, borderRadius: '50%', objectFit: 'cover', flexShrink: 0 }}
      />
    ) : (
      <div
        style={{
          width: size, height: size, borderRadius: '50%', background: 'var(--primary-600)',
          color: 'white', fontWeight: 700, fontSize: size * 0.42, flexShrink: 0,
          display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}
      >
        {initial}
      </div>
    );

  const handleLogout = () => {
    navigate('/');
    setTimeout(() => {
      logout();
    }, 0);
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setShowNotifications(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setShowProfile(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await notifikasiService.getAll();
      setNotifications(res.data.notifikasi || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) { /* silent */ }
  };

  const markAsRead = async (id: number) => {
    try {
      await notifikasiService.markAsRead(id);
      fetchNotifications();
    } catch (err) { /* silent */ }
  };

  const markAllAsRead = async () => {
    try {
      await notifikasiService.markAllAsRead();
      fetchNotifications();
    } catch (err) { /* silent */ }
  };

  const timeAgo = (dateStr: string) => {
    const diff = (new Date().getTime() - new Date(dateStr).getTime()) / 1000;
    if (diff < 60) return 'Baru saja';
    if (diff < 3600) return `${Math.floor(diff / 60)} menit lalu`;
    if (diff < 86400) return `${Math.floor(diff / 3600)} jam lalu`;
    return `${Math.floor(diff / 86400)} hari lalu`;
  };

  return (
    <header className="topbar">
      <div className="topbar-left">
        <button
          type="button"
          className="topbar-menu-btn"
          onClick={onMenuClick}
          aria-label="Buka menu navigasi"
        >
          <HiOutlineMenu />
        </button>
        <h2 className="topbar-title">
          {getPageTitle(location.pathname)}
        </h2>
      </div>
      
      <div className="topbar-right">
        {/* Notifications */}
        <div className="dropdown" ref={notifRef}>
          <button
            type="button"
            className="topbar-notification"
            onClick={() => { setShowNotifications(!showNotifications); setShowProfile(false); }}
            aria-label={`Notifikasi${unreadCount > 0 ? ` (${unreadCount} belum dibaca)` : ''}`}
            aria-expanded={showNotifications}
            style={{ border: 'none', background: 'transparent' }}
          >
            <HiOutlineBell />
            {unreadCount > 0 && <span className="notification-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
          </button>
          
          {showNotifications && (
            <div className="notification-panel">
              <div className="notification-panel-header">
                <h3>Notifikasi</h3>
                {unreadCount > 0 && (
                  <button onClick={markAllAsRead} className="btn btn-sm btn-secondary">
                    Tandai Semua
                  </button>
                )}
              </div>
              {notifications.length === 0 ? (
                <div style={{ padding: '24px 16px', textAlign: 'center', color: 'var(--text-secondary)', fontSize: 14 }}>
                  Tidak ada notifikasi baru
                </div>
              ) : (
                notifications.slice(0, 10).map((notif) => (
                  <div
                    key={notif.id}
                    className={`notification-item ${!notif.is_read ? 'unread' : ''}`}
                    onClick={() => {
                      markAsRead(notif.id);
                      if (notif.link) navigate(notif.link);
                      setShowNotifications(false);
                    }}
                  >
                    <div className="notif-title">{notif.judul}</div>
                    <div className="notif-message">{notif.pesan}</div>
                    <div className="notif-time">{timeAgo(notif.created_at)}</div>
                  </div>
                ))
              )}
              {user?.role === 'bendahara' && (
                <div style={{ padding: '10px 14px', borderTop: '1px solid var(--border-color)', background: 'var(--bg-primary)', display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => { setShowNotifications(false); navigate('/calon-anggota'); }}
                  >
                    Calon Anggota
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => { setShowNotifications(false); navigate('/pinjaman/daftar?status=diajukan'); }}
                  >
                    Review Pinjaman
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-secondary"
                    onClick={() => { setShowNotifications(false); navigate('/pengunduran-diri/daftar'); }}
                  >
                    Pengunduran Diri
                  </button>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Profil pengguna */}
        <div className="dropdown" ref={profileRef}>
          <button
            type="button"
            className="topbar-profile-btn"
            onClick={() => { setShowProfile(!showProfile); setShowNotifications(false); }}
            aria-haspopup="menu"
            aria-expanded={showProfile}
          >
            {renderAvatar(34)}
            <span className="topbar-profile-name">
              <span className="topbar-profile-fullname">{displayName}</span>
              {showRoleUnderName && (
                <span className="topbar-profile-role">{currentRoleText}</span>
              )}
            </span>
            <HiOutlineChevronDown className="topbar-profile-chevron" />
          </button>

          {showProfile && (
            <div className="dropdown-menu profile-menu" role="menu">
              <div className="profile-menu-header">
                {renderAvatar(44)}
                <div style={{ minWidth: 0 }}>
                  <div className="profile-menu-name">{displayName}</div>
                  <div className="profile-menu-sub">
                    {user?.role ? (roleLabel[user.role] || 'User') : 'User'}
                    {noAnggota ? ` • ${noAnggota}` : ''}
                  </div>
                </div>
              </div>
              <div className="dropdown-divider" />
              <div className="dropdown-item" role="menuitem" onClick={() => goTo('/profil')}>
                <HiOutlineUser /> Profil Saya
              </div>
              <div className="dropdown-item" role="menuitem" onClick={() => goTo('/ubah-password')}>
                <HiOutlineKey /> Ubah Password
              </div>
              <div className="dropdown-divider" />
              <div
                className="dropdown-item"
                role="menuitem"
                style={{ color: 'var(--danger, #dc2626)' }}
                onClick={() => { setShowProfile(false); setShowLogoutModal(true); }}
              >
                <HiOutlineLogout /> Keluar
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal konfirmasi keluar */}
      {showLogoutModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.6)', display: 'flex', justifyContent: 'center', alignItems: 'center', zIndex: 99999, backdropFilter: 'blur(4px)' }}>
          <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius-modal)', padding: '32px', maxWidth: 360, width: '90%', textAlign: 'center', boxShadow: 'var(--shadow-modal)' }}>
            <div style={{ fontSize: 48, marginBottom: 16, color: 'var(--primary-600)', display: 'flex', justifyContent: 'center' }}>
              <HiOutlineExclamationCircle />
            </div>
            <h3 style={{ color: 'var(--text-primary)', marginBottom: 8, fontSize: 18, fontWeight: 600 }}>Konfirmasi Keluar</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 24, fontSize: 14, lineHeight: 1.5 }}>
              Apakah Anda yakin ingin keluar dari aplikasi?
            </p>
            <div style={{ display: 'flex', gap: 12, justifyContent: 'center' }}>
              <button onClick={() => setShowLogoutModal(false)} className="btn btn-outline" style={{ flex: 1, padding: '10px 0' }}>
                Batal
              </button>
              <button onClick={handleLogout} className="btn btn-primary" style={{ flex: 1, padding: '10px 0' }}>
                Ya, Keluar
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  );
};

export default Topbar;
