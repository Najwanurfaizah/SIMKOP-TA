import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import toast from 'react-hot-toast';
import { HiOutlineMail } from 'react-icons/hi';

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.post('/auth/forgot-password', { email });
      setSent(true);
      toast.success('Cek email Anda untuk tautan reset password');
    } catch (err) {
      toast.error('Terjadi kesalahan');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-layout">
      <div className="auth-card">
        <div className="auth-logo">
          <h1>SIMKOP</h1>
          <p>Lupa Password</p>
        </div>

        {sent ? (
          <div style={{ textAlign: 'center' }}>
            <HiOutlineMail style={{ fontSize: 48, color: 'var(--accent-primary)', marginBottom: 16 }} />
            <h3 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Email Terkirim!</h3>
            <p style={{ color: 'var(--text-secondary)', marginBottom: 24 }}>
              Jika email terdaftar, tautan reset password telah dikirim ke <strong>{email}</strong>
            </p>
            <Link to="/login" className="btn btn-primary">Kembali ke Login</Link>
          </div>
        ) : (
          <form onSubmit={handleSubmit}>
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: '24px' }}>
              Masukkan email yang terdaftar. Kami akan mengirimkan tautan untuk mengatur ulang password.
            </p>
            <div className="form-group">
              <label className="form-label">Email</label>
              <input type="email" className="form-input" placeholder="Masukkan email" value={email} onChange={(e) => setEmail(e.target.value)} required id="forgot-email" />
            </div>
            <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>
              {loading ? <span className="spinner spinner-sm"></span> : 'Kirim Link Reset'}
            </button>
            <p style={{ textAlign: 'center', marginTop: '20px', color: 'var(--text-secondary)', fontSize: '14px' }}>
              <Link to="/login" style={{ color: 'var(--accent-primary)' }}>Kembali ke Login</Link>
            </p>
          </form>
        )}
      </div>
    </div>
  );
};

export default ForgotPasswordPage;
