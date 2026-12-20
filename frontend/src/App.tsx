import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import { AuthProvider } from './contexts/AuthContext';

// Layouts
import MainLayout from './layouts/MainLayout';
import ProtectedRoute from './components/ProtectedRoute';

// Auth Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import VerifyEmailPage from './pages/auth/VerifyEmailPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import UbahPasswordPage from './pages/auth/UbahPasswordPage';
import AktivasiAkunPage from './pages/auth/AktivasiAkunPage';

// Main Pages
import DashboardPage from './pages/dashboard/DashboardPage';
import StatusPendaftaranPage from './pages/pendaftaran/StatusPendaftaranPage';
import CalonAnggotaPage from './pages/pendaftaran/CalonAnggotaPage';
import ProfilPage from './pages/anggota/ProfilPage';
import DaftarAnggotaPage from './pages/anggota/DaftarAnggotaPage';
import SimpananPage from './pages/simpanan/SimpananPage';
import MonitoringSimpananPage from './pages/simpanan/MonitoringSimpananPage';
import PinjamanPage from './pages/pinjaman/PinjamanPage';
import DaftarPinjamanPage from './pages/pinjaman/DaftarPinjamanPage';
import ApprovalPinjamanPage from './pages/pinjaman/ApprovalPinjamanPage';
import DetailPinjamanPage from './pages/pinjaman/DetailPinjamanPage';
import AngsuranPage from './pages/angsuran/AngsuranPage';
import MonitoringAngsuranPage from './pages/angsuran/MonitoringAngsuranPage';
import PengunduranDiriPage from './pages/pengunduran-diri/PengunduranDiriPage';
import DaftarPengunduranPage from './pages/pengunduran-diri/DaftarPengunduranPage';
import LaporanPage from './pages/laporan/LaporanPage';
import PengaturanPage from './pages/pengaturan/PengaturanPage';
import MigrasiAnggotaPage from './pages/anggota/MigrasiAnggotaPage';
import KelolaAkunPage from './pages/admin/KelolaAkunPage';
import AuditLogPage from './pages/admin/AuditLogPage';
import BukuAnggotaPage from './pages/anggota/BukuAnggotaPage';

const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toaster position="top-right" toastOptions={{
          style: { background: 'var(--bg-card)', color: 'var(--text-primary)', border: '1px solid var(--border-color)' },
          success: { iconTheme: { primary: 'var(--success)', secondary: 'white' } },
          error: { iconTheme: { primary: 'var(--danger)', secondary: 'white' } },
        }} />
        
        <Routes>
          {/* Public Routes */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
          <Route path="/verify-email/:token" element={<VerifyEmailPage />} />
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/reset-password/:token" element={<ResetPasswordPage />} />
          <Route path="/aktivasi/:token" element={<AktivasiAkunPage />} />
          <Route path="/pendaftaran/status/:token" element={<StatusPendaftaranPage />} />
          <Route path="/pendaftaran/lacak" element={<StatusPendaftaranPage />} />
          <Route path="/" element={<LandingPage />} />

          {/* Protected Routes inside MainLayout */}
          <Route element={<MainLayout />}>
            {/* Common Routes */}
            <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
            <Route path="/ubah-password" element={<ProtectedRoute><UbahPasswordPage /></ProtectedRoute>} />
            <Route path="/profil" element={<ProtectedRoute roles={['anggota', 'bendahara', 'ketua', 'admin']}><ProfilPage /></ProtectedRoute>} />
            
            {/* Admin Routes */}
            <Route path="/kelola-akun" element={<Navigate to="/kelola-akun/anggota" replace />} />
            <Route path="/kelola-akun/:tab" element={<ProtectedRoute roles={['admin']}><KelolaAkunPage /></ProtectedRoute>} />
            <Route path="/audit-log" element={<ProtectedRoute roles={['admin', 'ketua']}><AuditLogPage /></ProtectedRoute>} />
            
            {/* Calon Anggota Routes */}
            <Route path="/pendaftaran/status" element={<ProtectedRoute roles={['anggota']}><StatusPendaftaranPage /></ProtectedRoute>} />
            
            {/* Anggota Routes */}
            <Route path="/buku-anggota" element={<ProtectedRoute roles={['anggota', 'bendahara', 'ketua', 'admin']}><BukuAnggotaPage /></ProtectedRoute>} />
            <Route path="/anggota/:id/buku" element={<ProtectedRoute roles={['bendahara', 'ketua', 'admin']}><BukuAnggotaPage /></ProtectedRoute>} />
            <Route path="/simpanan" element={<ProtectedRoute roles={['anggota']}><SimpananPage /></ProtectedRoute>} />
            <Route path="/pinjaman" element={<ProtectedRoute roles={['anggota']}><PinjamanPage /></ProtectedRoute>} />
            <Route path="/angsuran" element={<ProtectedRoute roles={['anggota']}><AngsuranPage /></ProtectedRoute>} />
            <Route path="/pengunduran-diri" element={<ProtectedRoute roles={['anggota']}><PengunduranDiriPage /></ProtectedRoute>} />
            
            {/* Bendahara Routes */}
            <Route path="/calon-anggota" element={<ProtectedRoute roles={['bendahara']}><CalonAnggotaPage /></ProtectedRoute>} />
            <Route path="/anggota" element={<ProtectedRoute roles={['bendahara']}><DaftarAnggotaPage /></ProtectedRoute>} />
            <Route path="/simpanan/monitoring" element={<ProtectedRoute roles={['bendahara']}><MonitoringSimpananPage /></ProtectedRoute>} />
            <Route path="/pinjaman/daftar" element={<ProtectedRoute roles={['bendahara']}><DaftarPinjamanPage /></ProtectedRoute>} />
            <Route path="/angsuran/monitoring" element={<ProtectedRoute roles={['bendahara', 'ketua']}><MonitoringAngsuranPage /></ProtectedRoute>} />
            <Route path="/pengunduran-diri/daftar" element={<ProtectedRoute roles={['bendahara', 'ketua']}><DaftarPengunduranPage /></ProtectedRoute>} />
            <Route path="/laporan" element={<ProtectedRoute roles={['bendahara', 'ketua']}><LaporanPage /></ProtectedRoute>} />
            <Route path="/pengaturan" element={<ProtectedRoute roles={['bendahara']}><PengaturanPage /></ProtectedRoute>} />
            <Route path="/migrasi-anggota" element={<ProtectedRoute roles={['bendahara']}><MigrasiAnggotaPage /></ProtectedRoute>} />

            
            {/* Ketua Routes */}
            <Route path="/pinjaman/approval" element={<ProtectedRoute roles={['ketua']}><ApprovalPinjamanPage /></ProtectedRoute>} />
            
            {/* Shared Detail Routes */}
            <Route path="/pinjaman/:id" element={<ProtectedRoute roles={['anggota', 'bendahara', 'ketua']}><DetailPinjamanPage /></ProtectedRoute>} />
            <Route path="/pinjaman/approval/:id" element={<ProtectedRoute roles={['ketua']}><DetailPinjamanPage /></ProtectedRoute>} />
          </Route>

          {/* Catch all */}
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
