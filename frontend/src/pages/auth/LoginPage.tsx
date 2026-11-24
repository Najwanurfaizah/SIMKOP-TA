import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../contexts/AuthContext';
import toast from 'react-hot-toast';
import { HiOutlineIdentification, HiOutlineLockClosed, HiOutlineEye, HiOutlineEyeOff } from 'react-icons/hi';
import FormField from '../../components/FormField';
import InputWithIcon from '../../components/InputWithIcon';

const LoginPage = () => {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    try {
      await login(identifier, password);
      toast.success('Login berhasil!');
      navigate('/dashboard');
    } catch (err: any) {
      const msg = err.response?.data?.message || 'Login gagal';
      if (err.response?.status === 403 && (msg.includes('Keanggotaan Anda belum aktif') || msg.includes('Akun belum aktif'))) {
        toast.error('Keanggotaan Anda belum aktif. Silakan lacak status atau selesaikan pembayaran melalui fitur Cek Status.', { duration: 6000 });
      } else {
        toast.error(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-layout">
      <div className="auth-card">
        <div className="auth-logo">
          <h1>SIMKOP</h1>
          <p>Sistem Informasi Manajemen Koperasi</p>
        </div>

        <form onSubmit={handleSubmit}>
          <FormField label="NIP / NIK / Email" htmlFor="login-identifier">
            <InputWithIcon
              id="login-identifier"
              icon={<HiOutlineIdentification />}
              type="text"
              placeholder="Masukkan NIP, NIK, atau Email"
              value={identifier}
              onChange={(e) => setIdentifier(e.target.value)}
              required
            />
          </FormField>

          <FormField label="Password" htmlFor="login-password">
            <InputWithIcon
              id="login-password"
              icon={<HiOutlineLockClosed />}
              type={showPassword ? 'text' : 'password'}
              placeholder="Masukkan password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              rightElement={
                <button
                  type="button"
                  className="input-icon-btn"
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <HiOutlineEyeOff /> : <HiOutlineEye />}
                </button>
              }
            />
          </FormField>

          <div style={{ textAlign: 'right', marginBottom: '20px' }}>
            <Link to="/forgot-password" style={{ fontSize: '13px', color: 'var(--accent-primary)' }}>
              Lupa password?
            </Link>
          </div>

          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading} id="login-submit">
            {loading ? <span className="spinner spinner-sm"></span> : 'Masuk'}
          </button>
        </form>

        <div className="auth-divider"><span>atau</span></div>

        <p style={{ textAlign: 'center', color: 'var(--text-secondary)', fontSize: '14px' }}>
          Belum punya akun?{' '}
          <Link to="/register" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
            Daftar Sekarang
          </Link>
        </p>

        <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border-color)', textAlign: 'center' }}>
          <p style={{ color: 'var(--text-secondary)', fontSize: '13px', margin: 0 }}>
            Sudah mendaftar calon anggota?{' '}
            <Link to="/pendaftaran/lacak" style={{ color: 'var(--accent-primary)', fontWeight: 600 }}>
              Cek Status & Pembayaran
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
