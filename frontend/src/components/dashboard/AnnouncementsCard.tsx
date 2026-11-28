import React from 'react';
import { HiOutlineSpeakerphone, HiOutlineCalendar } from 'react-icons/hi';
import type { PengumumanItem } from '../../services/pengaturanService';

interface AnnouncementsCardProps {
  announcements: PengumumanItem[];
  loading?: boolean;
}

const AnnouncementsCard: React.FC<AnnouncementsCardProps> = ({
  announcements,
  loading = false,
}) => {
  return (
    <section className="card" aria-label="Pengumuman Koperasi">
      <div className="dashboard-card-header" style={{ marginBottom: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span className="announcement-header-icon" aria-hidden="true">
            <HiOutlineSpeakerphone size={20} />
          </span>
          <div>
            <h2 className="dashboard-section-title" style={{ margin: 0 }}>
              Pengumuman Koperasi
            </h2>
            <p className="dashboard-card-subtitle">Informasi terbaru dari Pengurus KPRI FT UNAND</p>
          </div>
        </div>
      </div>

      {loading ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div className="skeleton" style={{ height: 84, borderRadius: 12 }} />
          <div className="skeleton" style={{ height: 84, borderRadius: 12 }} />
        </div>
      ) : announcements.length === 0 ? (
        <div className="dashboard-empty-state" style={{ padding: '24px 12px' }}>
          <div className="dashboard-empty-icon" aria-hidden="true">
            <HiOutlineSpeakerphone size={26} />
          </div>
          <p className="dashboard-empty-title">Belum ada pengumuman</p>
          <p className="dashboard-empty-desc" style={{ marginBottom: 0 }}>
            Pengumuman resmi koperasi seperti jadwal RAT dan informasi SHU akan tampil di sini.
          </p>
        </div>
      ) : (
        <div className="announcement-list">
          {announcements.map((item) => (
            <article key={item.id} className="announcement-item">
              <div className="announcement-meta">
                <span
                  className={`badge ${
                    item.kategori === 'RAT'
                      ? 'badge-success'
                      : item.kategori === 'SHU'
                      ? 'badge-warning'
                      : 'badge-info'
                  }`}
                >
                  {item.kategori}
                </span>
                <span className="announcement-date">
                  <HiOutlineCalendar size={14} aria-hidden="true" /> {item.tanggal}
                </span>
              </div>
              <h3 className="announcement-title">{item.judul}</h3>
              <p className="announcement-desc">{item.ringkasan}</p>
            </article>
          ))}
        </div>
      )}
    </section>
  );
};

export default AnnouncementsCard;
