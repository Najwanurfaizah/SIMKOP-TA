import React from 'react';
import { Link } from 'react-router-dom';
import {
  HiOutlineOfficeBuilding,
  HiOutlineShieldCheck,
  HiOutlineUserGroup,
} from 'react-icons/hi';
import './LandingPage.css';

const LandingPage = () => {
  return (
    <div className="landing-wrapper">
      {/* NAVBAR */}
      <header className="landing-header">
        <div className="header-container">
          <div className="header-brand">
            <img src="/logo.png" alt="Logo Koperasi" className="brand-logo" />
            <div className="brand-text">
              <span className="brand-title">KPRI SIMKOP</span>
              <span className="brand-subtitle">Fakultas Teknik Universitas Andalas</span>
            </div>
          </div>
          <nav className="header-actions" aria-label="Akses sistem">
            <Link to="/login" className="btn-action btn-outline">
              Masuk Sistem
            </Link>
            <Link to="/register" className="btn-action btn-solid">
              Pendaftaran Anggota
            </Link>
          </nav>
        </div>
      </header>

      <main className="landing-main">
        {/* HERO SECTION */}
        <section className="hero-banner">
          <div className="hero-container">
            <div className="hero-content">
              <div className="hero-eyebrow">
                <span className="hero-eyebrow-dot" aria-hidden="true" />
                Portal Resmi KPRI FT UNAND
              </div>
              <h1 className="hero-heading">
                Sistem Informasi Manajemen Koperasi Pegawai Negeri
              </h1>
              <div className="hero-line" aria-hidden="true" />
              <p className="hero-subheading">
                Portal digital KPRI Fakultas Teknik Universitas Andalas untuk memudahkan
                pengelolaan administrasi keanggotaan, simpan pinjam, dan informasi koperasi.
              </p>
            </div>
          </div>
        </section>

        {/* SECTION INFORMASI KOPERASI */}
        <section className="features-section" aria-labelledby="layanan-heading">
          <div className="features-container">
            <div className="section-header">
              <h2 id="layanan-heading">Layanan Keanggotaan</h2>
              <p className="section-subtitle">
                Mendukung tata kelola koperasi yang tertib, transparan, dan mudah diakses anggota.
              </p>
            </div>

            <div className="features-grid">
              <article className="feature-box">
                <div className="feature-icon-container" aria-hidden="true">
                  <HiOutlineOfficeBuilding className="feature-icon" />
                </div>
                <div className="feature-details">
                  <h3>Kelembagaan Resmi</h3>
                  <p>
                    Sistem ini beroperasi penuh di bawah regulasi dan tata kelola resmi
                    Koperasi Pegawai Negeri Fakultas Teknik.
                  </p>
                </div>
              </article>

              <article className="feature-box">
                <div className="feature-icon-container" aria-hidden="true">
                  <HiOutlineShieldCheck className="feature-icon" />
                </div>
                <div className="feature-details">
                  <h3>Keamanan Data</h3>
                  <p>
                    Pencatatan data simpanan dan pinjaman dilakukan secara digital dengan
                    standar akurasi dan keamanan yang tinggi.
                  </p>
                </div>
              </article>

              <article className="feature-box">
                <div className="feature-icon-container" aria-hidden="true">
                  <HiOutlineUserGroup className="feature-icon" />
                </div>
                <div className="feature-details">
                  <h3>Kesejahteraan</h3>
                  <p>
                    Menyediakan fasilitas pinjaman dengan margin jasa ringan serta mekanisme
                    pembagian SHU yang adil.
                  </p>
                </div>
              </article>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="landing-footer">
        <div className="footer-container">
          <div className="footer-info">
            <p className="footer-inst">KPRI SIMKOP Fakultas Teknik Universitas Andalas</p>
            <p className="footer-addr">
              Gedung Koperasi Fakultas Teknik, Kampus Limau Manih, Padang, Sumatera Barat 25163
            </p>
          </div>
          <div className="footer-copy">
            <p>&copy; {new Date().getFullYear()} KPRI FT UNAND. Hak Cipta Dilindungi.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
