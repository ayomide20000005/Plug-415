import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, ShoppingBag } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { apiRequest, formatDate, formatNaira } from '../services/api';
import type { Order } from '../types';

export const OrdersPage: React.FC = () => {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<Order[]>('/api/orders')
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container">
      <div className="section-header">
        <div>
          <h1 className="page-title">My Order History</h1>
          <p className="muted" style={{ margin: 0 }}>Track your campus merchandise orders and statuses.</p>
        </div>
        <Link to="/catalog" className="btn btn-primary btn-sm">Continue Shopping</Link>
      </div>

      {loading ? (
        <div className="empty-state">Loading your orders...</div>
      ) : orders.length === 0 ? (
        <div className="empty-state">
          <ShoppingBag size={40} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
          <p>You have not placed any orders yet.</p>
          <Link to="/catalog" className="btn btn-primary btn-sm">Browse Merchandise</Link>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Date</th>
                <th>Items</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Order Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => (
                <tr key={o.id}>
                  <td><strong>{o.order_number}</strong></td>
                  <td>{formatDate(o.created_at)}</td>
                  <td>{o.items.reduce((sum, i) => sum + i.quantity, 0)} item(s)</td>
                  <td><strong>{formatNaira(o.total_kobo)}</strong></td>
                  <td>
                    <StatusBadge status={o.payment_status} />{' '}
                    <span className="muted" style={{ fontSize: '0.78rem' }}>({o.payment_method})</span>
                  </td>
                  <td><StatusBadge status={o.order_status} /></td>
                  <td>
                    <Link to={`/orders/${o.id}`} className="btn btn-secondary btn-sm">
                      <Eye size={14} /> Details
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
