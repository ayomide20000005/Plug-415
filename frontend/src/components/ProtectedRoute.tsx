import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useApp } from '../context/AppContext';

interface ProtectedProps {
  children: React.ReactNode;
  requireRole?: 'seller' | 'admin';
}

export const ProtectedRoute: React.FC<ProtectedProps> = ({ children, requireRole }) => {
  const { user, authLoading } = useApp();
  const location = useLocation();

  if (authLoading) {
    return (
      <div className="container" style={{ padding: '48px 16px', textAlign: 'center' }}>
        Loading session...
      </div>
    );
  }

  if (!user) {
    const loginPath = requireRole === 'admin' ? '/admin/login' : '/login';
    return <Navigate to={loginPath} state={{ from: location.pathname }} replace />;
  }

  if (requireRole === 'admin' && user.role !== 'admin') {
    return (
      <div className="container" style={{ padding: '48px 16px' }}>
        <div className="alert alert-error">
          Administrator privileges are required to access this page.
        </div>
      </div>
    );
  }

  if (requireRole === 'seller' && user.role !== 'admin' && (!user.seller_profile || !user.seller_profile.is_active)) {
    return <Navigate to="/seller/activate" replace />;
  }

  return <>{children}</>;
};
