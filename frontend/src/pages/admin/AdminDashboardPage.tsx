import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { StatusBadge } from '../../components/StatusBadge';
import { apiRequest, formatDate, formatNaira } from '../../services/api';
import type { Order } from '../../types';

interface AdminStats {
  total_users: number;
  total_sellers: number;
  total_products: number;
  official_products: number;
  low_stock_count: number;
  total_orders: number;
  gmv_kobo: number;
  platform_revenue_kobo: number;
  total_user_wallets_kobo: number;
  recent_orders: Order[];
}

export const AdminDashboardPage: React.FC = () => {
  const [stats, setStats] = useState<AdminStats | null>(null);

  useEffect(() => {
    apiRequest<AdminStats>('/api/admin/dashboard')
      .then(setStats)
      .catch(() => setStats(null));
  }, []);

  if (!stats) return <div className="empty-state">Loading administrator overview...</div>;

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="page-title">Administrator Dashboard</h1>
          <p className="muted" style={{ margin: 0 }}>Platform-wide metrics, inventory health, and recent orders.</p>
        </div>
        <Link to="/admin/products" className="btn btn-primary btn-sm">Add Official Product</Link>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <div className="stat-label">Gross Merchandise Volume</div>
          <div className="stat-value" style={{ color: 'var(--primary)' }}>{formatNaira(stats.gmv_kobo)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Platform Treasury (Official)</div>
          <div className="stat-value" style={{ color: 'var(--emerald)' }}>{formatNaira(stats.platform_revenue_kobo)}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Total Orders</div>
          <div className="stat-value">{stats.total_orders}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Users / Sellers</div>
          <div className="stat-value">{stats.total_users} / {stats.total_sellers}</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Products (Official)</div>
          <div className="stat-value">{stats.total_products} ({stats.official_products})</div>
        </div>
        <div className="stat-card">
          <div className="stat-label">Low Stock (&le; 3)</div>
          <div className="stat-value" style={{ color: stats.low_stock_count > 0 ? 'var(--danger)' : undefined }}>
            {stats.low_stock_count}
          </div>
        </div>
      </div>

      <h2 className="section-title" style={{ marginBottom: 12 }}>Recent Platform Orders</h2>
      {stats.recent_orders.length === 0 ? (
        <div className="empty-state">No orders placed yet.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Buyer</th>
                <th>Date</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {stats.recent_orders.map((o) => (
                <tr key={o.id}>
                  <td><strong>{o.order_number}</strong></td>
                  <td>{o.buyer_name}</td>
                  <td>{formatDate(o.created_at)}</td>
                  <td><strong>{formatNaira(o.total_kobo)}</strong></td>
                  <td><StatusBadge status={o.payment_status} /></td>
                  <td><StatusBadge status={o.order_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
