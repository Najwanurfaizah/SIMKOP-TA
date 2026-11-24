import React, { useState } from 'react';
import { useAuth } from '../../contexts/AuthContext';
import { authService } from '../../services';
import toast from 'react-hot-toast';
import { HiOutlineLockClosed } from 'react-icons/hi';
import FormField from '../../components/FormField';
import InputWithIcon from '../../components/InputWithIcon';

const UbahPasswordPage = () => {
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (form.newPassword !== form.confirmPassword) {
      toast.error('Password baru tidak cocok');
      return;
    }
    if (form.newPassword.length < 8) {
      toast.error('Password minimal 8 karakter');
      return;
    }

    setLoading(true);
    try {
      await authService.changePassword(form.currentPassword, form.newPassword);
      toast.success('Password berhasil diubah!');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (err: any) { 
      toast.error(err.response?.data?.message || 'Gagal'); 
    } finally { 
      setLoading(false); 
    }
  };

  return (
    <div>
      <div className="page-header"><h1 className="page-title">Ubah Password</h1></div>
      <div className="card" style={{ maxWidth: 500 }}>
        <form onSubmit={handleSubmit}>
          <FormField label="Password Saat Ini" htmlFor="ubah-current">
            <InputWithIcon id="ubah-current" icon={<HiOutlineLockClosed />} type="password" value={form.currentPassword} onChange={(e) => setForm({ ...form, currentPassword: e.target.value })} required />
          </FormField>
          <FormField label="Password Baru" htmlFor="ubah-new">
            <InputWithIcon id="ubah-new" icon={<HiOutlineLockClosed />} type="password" value={form.newPassword} onChange={(e) => setForm({ ...form, newPassword: e.target.value })} required />
          </FormField>
          <FormField label="Konfirmasi Password Baru" htmlFor="ubah-confirm">
            <InputWithIcon id="ubah-confirm" icon={<HiOutlineLockClosed />} type="password" value={form.confirmPassword} onChange={(e) => setForm({ ...form, confirmPassword: e.target.value })} required />
          </FormField>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {loading ? <span className="spinner spinner-sm"></span> : 'Ubah Password'}
          </button>
        </form>
      </div>
    </div>
  );
};

export default UbahPasswordPage;
