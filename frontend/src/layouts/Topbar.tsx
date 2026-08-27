import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { HiOutlineBell, HiOutlineChevronDown, HiOutlineUser, HiOutlineKey, HiOutlineLogout, HiOutlineExclamationCircle } from 'react-icons/hi';
import api from '../api/axios';

interface Notifikasi {
  id: number;
  judul: string;
  pesan: string;
  is_read: boolean;
  link?: string | null;
  created_at: string;
}

const Topbar = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [showNotifications, setShowNotifications] = useState<boolean>(false);
  const [notifications, setNotifications] = useState<Notifikasi[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const notifRef = useRef<HTMLDivElement>(null);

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
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchNotifications = async () => {
    try {
      const res = await api.get<{ notifikasi: Notifikasi[]; unreadCount: number }>('/notifikasi');
      setNotifications(res.data.notifikasi || []);
      setUnreadCount(res.data.unreadCount || 0);
    } catch (err) { /* silent */ }
  };

  const markAsRead = async (id: number) => {
    try {
      await api.put(`/notifikasi/${id}/read`);
      fetchNotifications();
    } catch (err) { /* silent */ }
  };

  const markAllAsRead = async () => {
    try {
      await api.put('/notifikasi/read-all');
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
        <h3 style={{ fontSize: '16px', fontWeight: 600, color: 'var(--text-secondary)' }}>
          Selamat datang di SIMKOP
        </h3>
      </div>
      
      <div className="topbar-right">
        {/* Notifications */}
        <div className="dropdown" ref={notifRef}>
          <div className="topbar-notification" onClick={() => setShowNotifications(!showNotifications)}>
            <HiOutlineBell />
            {unreadCount > 0 && <span className="notification-count">{unreadCount > 9 ? '9+' : unreadCount}</span>}
          </div>
          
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
                <div style={{ padding: '32px', textAlign: 'center', color: 'var(--text-muted)' }}>
                  Tidak ada notifikasi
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
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Topbar;
