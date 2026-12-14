import React, { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Shield } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ApiError, apiRequest } from '../services/api';
import type { User } from '../types';

export const LoginPage: React.FC<{ adminMode?: boolean }> = ({ adminMode = false }) => {
  const { setUser, refreshCart, notify } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const user = await apiRequest<User>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      if (adminMode && user.role !== 'admin') {
        setError('This account does not have platform administrator privileges.');
        return;
      }
      setUser(user);
      await refreshCart();
      notify(`Welcome back, ${user.full_name}!`, 'success');
      if (adminMode || user.role === 'admin') {
        navigate(from || '/admin');
      } else {
        navigate(from || '/');
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Login failed.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 460 }}>
      <div className="card">
        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            {adminMode && <Shield size={22} color="var(--primary)" />}
            <h1 className="page-title" style={{ margin: 0, fontSize: '1.45rem' }}>
              {adminMode ? 'Administrator Sign In' : 'Sign In to Plug415'}
            </h1>
          </div>
          <p className="muted" style={{ marginTop: 0, marginBottom: 20 }}>
            {adminMode
              ? 'Restricted access for platform administrators.'
              : 'Access your shopping cart, virtual wallet, orders, and student store.'}
          </p>

          {error && <div className="alert alert-error">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                type="email"
                required
                className="form-input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="student@campus.edu.ng"
              />
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="login-password">Password</label>
              <input
                id="login-password"
                type="password"
                required
                className="form-input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%', marginTop: 6 }}
              disabled={submitting}
            >
              {submitting ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {!adminMode && (
            <p className="muted" style={{ textAlign: 'center', marginTop: 18, marginBottom: 0, fontSize: '0.9rem' }}>
              New to Plug415?{' '}
              <Link to="/register" style={{ color: 'var(--primary)', fontWeight: 600 }}>
                Create a free account
              </Link>
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
