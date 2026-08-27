import React from 'react';
import { Link } from 'react-router-dom';
import { HiOutlineOfficeBuilding, HiOutlineShieldCheck, HiOutlineUserGroup, HiOutlineChevronRight } from 'react-icons/hi';
import './LandingPage.css';

const LandingPage = () => {
  return (
    <div className="landing-wrapper">
      
      {/* HEADER NAV - STRICT AND CLEAN */}
      <header className="landing-header">
        <div className="header-container">
          <div className="header-brand">
            <img src="/logo.png" alt="Logo Koperasi" className="brand-logo" />
            <div className="brand-text">
              <span className="brand-title">KPRI SIMKOP</span>
              <span className="brand-subtitle">FAKULTAS TEKNIK UNIVERSITAS ANDALAS</span>
            </div>
          </div>
          <div className="header-actions">
            <Link to="/login" className="btn-action btn-outline">Masuk Sistem</Link>
            <Link to="/register" className="btn-action btn-solid">Pendaftaran Anggota</Link>
          </div>
        </div>
      </header>

      <main className="landing-main">
        {/* HERO BANNER - DARK, FORMAL, NO DUPLICATE BUTTONS */}
        <section className="hero-banner">
          <div className="hero-container">
            <div className="hero-content">
              <h1 className="hero-heading">Sistem Informasi Manajemen Koperasi Pegawai Negeri</h1>
              <div className="hero-line"></div>
              <p className="hero-subheading">
                Portal resmi pengelolaan administrasi, fasilitas simpan pinjam, dan distribusi Sisa Hasil Usaha (SHU) secara transparan, profesional, dan akuntabel.
              </p>
            </div>
          </div>
        </section>

        {/* FEATURES - STRICT GRID, STRONG BORDERS */}
        <section className="features-section">
          <div className="features-container">
            <div className="section-header">
              <h2>Layanan Keanggotaan</h2>
            </div>
            <div className="features-grid">
              
              <div className="feature-box">
                <div className="feature-icon-container">
                  <HiOutlineOfficeBuilding className="feature-icon" />
                </div>
                <div className="feature-details">
                  <h3>Kelembagaan Resmi</h3>
                  <p>Sistem ini beroperasi penuh di bawah regulasi dan tata kelola resmi Koperasi Pegawai Negeri Fakultas Teknik.</p>
                </div>
              </div>
              
              <div className="feature-box">
                <div className="feature-icon-container">
                  <HiOutlineShieldCheck className="feature-icon" />
                </div>
                <div className="feature-details">
                  <h3>Keamanan Data</h3>
                  <p>Pencatatan data simpanan dan pinjaman dilakukan secara digital dengan standar akurasi dan keamanan yang tinggi.</p>
                </div>
              </div>
              
              <div className="feature-box">
                <div className="feature-icon-container">
                  <HiOutlineUserGroup className="feature-icon" />
                </div>
                <div className="feature-details">
                  <h3>Kesejahteraan</h3>
                  <p>Menyediakan fasilitas pinjaman dengan margin jasa ringan serta mekanisme pembagian SHU yang adil.</p>
                </div>
              </div>

            </div>
          </div>
        </section>
      </main>

      {/* FOOTER - MINIMAL, NO DUPLICATE LOGO */}
      <footer className="landing-footer">
        <div className="footer-container">
          <div className="footer-info">
            <p className="footer-inst">KPRI SIMKOP Fakultas Teknik Universitas Andalas</p>
            <p className="footer-addr">Gedung Koperasi Fakultas Teknik, Kampus Limau Manih, Padang, Sumatera Barat 25163</p>
          </div>
          <div className="footer-copy">
            <p>&copy; {new Date().getFullYear()} Hak Cipta Dilindungi.</p>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
