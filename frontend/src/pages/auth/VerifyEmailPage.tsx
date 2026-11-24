import React, { useEffect, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { authService } from '../../services';
import { HiOutlineCheckCircle, HiOutlineXCircle } from 'react-icons/hi';

const VerifyEmailPage = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying'); // verifying, success, error
  const hasFetched = useRef(false);

  useEffect(() => {
    const verify = async () => {
      try {
        await authService.verifyEmail(token || '');
        setStatus('success');
        setTimeout(() => navigate('/dashboard'), 3000);
      } catch (err) {
        setStatus('error');
      }
    };
    if (!hasFetched.current) {
      hasFetched.current = true;
      verify();
    }
  }, [token, navigate]);

  return (
    <div className="auth-layout">
      <div className="auth-card" style={{ textAlign: 'center' }}>
        {status === 'verifying' && (
          <>
            <div className="spinner" style={{ margin: '0 auto 24px' }}></div>
            <h2 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Memverifikasi Email...</h2>
            <p style={{ color: 'var(--text-secondary)' }}>Mohon tunggu</p>
          </>
        )}
        {status === 'success' && (
          <>
            <HiOutlineCheckCircle style={{ fontSize: 64, color: 'var(--success)', marginBottom: 16 }} />
            <h2 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Email Berhasil Diverifikasi!</h2>
            <p style={{ color: 'var(--text-secondary)' }}>Anda akan dialihkan ke dashboard...</p>
          </>
        )}
        {status === 'error' && (
          <>
            <HiOutlineXCircle style={{ fontSize: 64, color: 'var(--danger)', marginBottom: 16 }} />
            <h2 style={{ color: 'var(--text-primary)', marginBottom: 8 }}>Verifikasi Gagal</h2>
            <p style={{ color: 'var(--text-secondary)' }}>Token tidak valid atau sudah kedaluwarsa.</p>
            <button onClick={() => navigate('/login')} className="btn btn-primary mt-16">Kembali ke Login</button>
          </>
        )}
      </div>
    </div>
  );
};

export default VerifyEmailPage;
