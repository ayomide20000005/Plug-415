import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Store } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ApiError, apiRequest } from '../services/api';
import type { User } from '../types';

export const ProfilePage: React.FC = () => {
  const { user, setUser, notify } = useApp();
  const [fullName, setFullName] = useState(user?.full_name || '');
  const [phone, setPhone] = useState(user?.phone || '');
  const [department, setDepartment] = useState(user?.department || '');
  const [matricNumber, setMatricNumber] = useState(user?.matric_number || '');
  const [saving, setSaving] = useState(false);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const handleProfileSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiRequest<User>('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({
          full_name: fullName,
          phone: phone || null,
          department: department || null,
          matric_number: matricNumber || null,
        }),
      });
      setUser(updated);
      notify('Profile updated.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Failed to update profile.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwSaving(true);
    try {
      await apiRequest('/api/auth/change-password', {
        method: 'POST',
        body: JSON.stringify({
          current_password: currentPassword,
          new_password: newPassword,
          new_password_confirmation: confirmPassword,
        }),
      });
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      notify('Password changed successfully.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not change password.', 'error');
    } finally {
      setPwSaving(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 880 }}>
      <div className="section-header">
        <div>
          <h1 className="page-title">My Profile</h1>
          <p className="muted" style={{ margin: 0 }}>
            {user?.email} &middot; Role: <strong style={{ textTransform: 'capitalize' }}>{user?.role}</strong>
          </p>
        </div>
        {user?.role === 'shopper' && !user.seller_profile && (
          <Link to="/seller/activate" className="btn btn-primary btn-sm">
            <Store size={15} /> Activate Student Seller Store
          </Link>
        )}
      </div>

      <div className="split-grid">
        <div className="card">
          <div className="card-body">
            <h2 style={{ margin: '0 0 14px', fontSize: '1.1rem' }}>Account Details</h2>
            <form onSubmit={handleProfileSave}>
              <div className="form-group">
                <label className="form-label" htmlFor="p-name">Full Name</label>
                <input id="p-name" className="form-input" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="p-phone">Phone</label>
                <input id="p-phone" className="form-input" value={phone} onChange={(e) => setPhone(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="p-dept">Department</label>
                <input id="p-dept" className="form-input" value={department} onChange={(e) => setDepartment(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="p-matric">Matric Number</label>
                <input id="p-matric" className="form-input" value={matricNumber} onChange={(e) => setMatricNumber(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </form>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <h2 style={{ margin: '0 0 14px', fontSize: '1.1rem' }}>Change Password</h2>
            <form onSubmit={handlePasswordChange}>
              <div className="form-group">
                <label className="form-label" htmlFor="pw-cur">Current Password</label>
                <input id="pw-cur" type="password" required className="form-input" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="pw-new">New Password</label>
                <input id="pw-new" type="password" required minLength={8} className="form-input" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="pw-conf">Confirm New Password</label>
                <input id="pw-conf" type="password" required minLength={8} className="form-input" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-secondary" disabled={pwSaving}>
                {pwSaving ? 'Updating...' : 'Update Password'}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
};
