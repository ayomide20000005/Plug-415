import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ApiError, apiRequest } from '../../services/api';
import type { User } from '../../types';

export const SellerActivatePage: React.FC = () => {
  const { user, setUser, notify } = useApp();
  const navigate = useNavigate();

  const [storeName, setStoreName] = useState('');
  const [storeDescription, setStoreDescription] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user?.seller_profile) {
    navigate('/seller', { replace: true });
    return null;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const updatedUser = await apiRequest<User>('/api/seller/activate', {
        method: 'POST',
        body: JSON.stringify({
          store_name: storeName,
          store_description: storeDescription,
        }),
      });
      setUser(updatedUser);
      notify('Your student seller store is now live!', 'success');
      navigate('/seller');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Activation failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 560 }}>
      <div className="card">
        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <Store size={24} color="var(--primary)" />
            <h1 className="page-title" style={{ margin: 0, fontSize: '1.45rem' }}>
              Launch Your Campus Store
            </h1>
          </div>
          <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
            Activate student seller tools on your existing account. You can keep shopping as usual
            while listing your own campus merchandise and receiving virtual sales revenue into your wallet.
          </p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="store-name">Store Name *</label>
              <input
                id="store-name"
                className="form-input"
                required
                minLength={2}
                maxLength={120}
                value={storeName}
                onChange={(e) => setStoreName(e.target.value)}
                placeholder="e.g. Lagos Tech Prints"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="store-desc">Store Description</label>
              <textarea
                id="store-desc"
                rows={4}
                className="form-textarea"
                value={storeDescription}
                onChange={(e) => setStoreDescription(e.target.value)}
                placeholder="Tell classmates what kind of merchandise you sell and where you handle campus pickups..."
              />
            </div>

            <button type="submit" className="btn btn-primary btn-lg" style={{ width: '100%' }} disabled={submitting}>
              {submitting ? 'Activating Store...' : 'Activate Student Seller Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
