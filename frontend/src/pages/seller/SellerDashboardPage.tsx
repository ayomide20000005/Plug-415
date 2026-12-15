import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { PlusCircle } from 'lucide-react';
import { apiRequest, formatNaira } from '../../services/api';

interface SellerStats {
  total_products: number;
  active_products: number;
  low_stock_products: number;
  total_revenue_kobo: number;
  units_sold: number;
  pending_orders: number;
  wallet_balance_kobo: number;
}

export const SellerDashboardPage: React.FC = () => {
  const [stats, setStats] = useState<SellerStats | null>(null);

  useEffect(() => {
    apiRequest<SellerStats>('/api/seller/dashboard')
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  if (!stats) return <div className="empty-state">Loading seller dashboard...</div>;

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="page-title">Seller Dashboard</h1>
          <p className="muted" style={{ margin: 0 }}>Overview of your campus store performance.</p>
        </div>
        <Link to="/seller/products/new" className="btn btn-primary btn-sm">
          <PlusCircle size={15} /> Add Product
        </Link>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Total Sales Revenue</div>
          <div className="stat-value" style={{ color: 'var(--emerald)' }}>
            {formatNaira(stats.total_revenue_kobo)}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Wallet Balance</div>
          <div className="stat-value">{formatNaira(stats.wallet_balance_kobo)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Units Sold</div>
          <div className="stat-value">{stats.units_sold}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Pending Orders</div>
          <div className="stat-value" style={{ color: stats.pending_orders > 0 ? 'var(--amber)' : undefined }}>
            {stats.pending_orders}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Active Listings</div>
          <div className="stat-value">
            {stats.active_products} / {stats.total_products}
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Low Stock (&le; 3)</div>
          <div className="stat-value" style={{ color: stats.low_stock_products > 0 ? 'var(--danger)' : undefined }}>
            {stats.low_stock_products}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <h3 style={{ margin: '0 0 10px' }}>Quick Actions</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <Link to="/seller/products/new" className="btn btn-primary btn-sm">List New Merchandise</Link>
            <Link to="/seller/orders" className="btn btn-secondary btn-sm">Manage Store Orders</Link>
            <Link to="/seller/sales" className="btn btn-secondary btn-sm">View Sales History</Link>
            <Link to="/seller/store" className="btn btn-secondary btn-sm">Edit Store Profile</Link>
          </div>
        </div>
      </div>
    </div>
  );
};
