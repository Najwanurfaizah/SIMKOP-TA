import React, { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { authService } from '../../services';
import toast from 'react-hot-toast';
import { HiOutlineLockClosed } from 'react-icons/hi';
import FormField from '../../components/FormField';
import InputWithIcon from '../../components/InputWithIcon';

const ResetPasswordPage = () => {
  const { token } = useParams<{ token: string }>();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (password !== confirmPassword) {
      toast.error('Password tidak cocok');
      return;
    }
    if (password.length < 6) {
      toast.error('Password minimal 6 karakter');
      return;
    }

    setLoading(true);
    try {
      await authService.resetPassword(token || '', password);
      toast.success('Password berhasil direset!');
      navigate('/login');
    } catch (err: any) {
      toast.error(err.response?.data?.message || 'Token tidak valid');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-layout">
      <div className="auth-card">
        <div className="auth-logo">
          <h1>SIMKOP</h1>
          <p>Reset Password</p>
        </div>
        <form onSubmit={handleSubmit}>
          <FormField label="Password Baru" htmlFor="reset-password">
            <InputWithIcon id="reset-password" icon={<HiOutlineLockClosed />} type="password" placeholder="Minimal 6 karakter" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </FormField>
          <FormField label="Konfirmasi Password" htmlFor="reset-confirm">
            <InputWithIcon id="reset-confirm" icon={<HiOutlineLockClosed />} type="password" placeholder="Ulangi password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
          </FormField>
          <button type="submit" className="btn btn-primary btn-block btn-lg" disabled={loading}>
            {loading ? <span className="spinner spinner-sm"></span> : 'Reset Password'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default ResetPasswordPage;
