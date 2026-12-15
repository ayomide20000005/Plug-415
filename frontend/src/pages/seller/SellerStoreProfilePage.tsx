import React, { useEffect, useState } from 'react';
import { Store, Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ApiError, apiRequest } from '../../services/api';
import type { SellerProfile } from '../../types';

export const SellerStoreProfilePage: React.FC = () => {
  const { refreshUser, notify } = useApp();
  const [profile, setProfile] = useState<SellerProfile | null>(null);
  const [storeName, setStoreName] = useState('');
  const [storeDescription, setStoreDescription] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  useEffect(() => {
    apiRequest<SellerProfile>('/api/seller/profile')
      .then((p) => {
        setProfile(p);
        setStoreName(p.store_name);
        setStoreDescription(p.store_description);
      })
      .catch(() => setProfile(null));
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const updated = await apiRequest<SellerProfile>('/api/seller/profile', {
        method: 'PUT',
        body: JSON.stringify({ store_name: storeName, store_description: storeDescription }),
      });
      setProfile(updated);
      await refreshUser();
      notify('Store profile updated.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Update failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const updated = await apiRequest<SellerProfile>('/api/seller/profile/logo', {
        method: 'POST',
        body: fd,
      });
      setProfile(updated);
      await refreshUser();
      notify('Store logo updated.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Logo upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  if (!profile) return <div className="empty-state">Loading store profile...</div>;

  return (
    <div style={{ maxWidth: 640 }}>
      <h1 className="page-title">Store Profile</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
        Customize how your campus store appears to shoppers.
      </p>

      <div className="card">
        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
            {profile.logo_url ? (
              <img
                src={profile.logo_url}
                alt={profile.store_name}
                style={{ width: 72, height: 72, borderRadius: 12, objectFit: 'cover', border: '1px solid var(--border)' }}
              />
            ) : (
              <div style={{ width: 72, height: 72, borderRadius: 12, background: 'var(--primary-soft)', color: 'var(--primary)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Store size={30} />
              </div>
            )}
            <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
              <Upload size={14} /> {uploading ? 'Uploading...' : 'Upload Store Logo'}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                style={{ display: 'none' }}
                onChange={handleLogoUpload}
                disabled={uploading}
              />
            </label>
          </div>

          <form onSubmit={handleSave}>
            <div className="form-group">
              <label className="form-label" htmlFor="sp-name">Store Name</label>
              <input
                id="sp-name"
                className="form-input"
                required
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="sp-desc">Store Description</label>
              <textarea
                id="sp-desc"
                rows={4}
                className="form-textarea"
                value={storeDescription}
                onChange={(e) => setStoreDescription(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? 'Saving...' : 'Save Store Profile'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
