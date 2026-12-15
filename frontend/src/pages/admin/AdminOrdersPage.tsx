import React, { useEffect, useState } from 'react';
import { StatusBadge } from '../../components/StatusBadge';
import { useApp } from '../../context/AppContext';
import { ApiError, apiRequest, formatDate, formatNaira } from '../../services/api';
import type { Order } from '../../types';

const TRANSITIONS: Record<string, string[]> = {
  pending: ['confirmed', 'processing', 'cancelled'],
  confirmed: ['processing', 'ready_for_collection', 'completed', 'cancelled'],
  processing: ['ready_for_collection', 'completed', 'cancelled'],
  ready_for_collection: ['completed', 'cancelled'],
  completed: [],
  cancelled: [],
};

export const AdminOrdersPage: React.FC = () => {
  const { notify } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiRequest<Order[]>('/api/admin/orders')
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const updateStatus = async (order: Order, nextStatus: string) => {
    if (
      nextStatus === 'cancelled' &&
      !window.confirm(`Cancel order ${order.order_number}? Stock will be restored and wallet payments refunded.`)
    ) {
      return;
    }
    try {
      await apiRequest(`/api/admin/orders/${order.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status: nextStatus }),
      });
      notify(`Order ${order.order_number} marked ${nextStatus.replace(/_/g, ' ')}.`, 'success');
      load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Status update failed.', 'error');
    }
  };

  return (
    <div>
      <h1 className="page-title">Global Order Management</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
        Inspect all platform orders, progress fulfillment statuses, or cancel and refund when needed.
      </p>

      {loading ? (
        <div className="empty-state">Loading orders...</div>
      ) : orders.length === 0 ? (
        <div className="empty-state">No orders have been placed yet.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Order #</th>
                <th>Buyer</th>
                <th>Items</th>
                <th>Total</th>
                <th>Payment</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {orders.map((o) => {
                const nextOpts = TRANSITIONS[o.order_status] || [];
                return (
                  <tr key={o.id}>
                    <td>
                      <strong>{o.order_number}</strong>
                      <div className="muted" style={{ fontSize: '0.78rem' }}>{formatDate(o.created_at)}</div>
                    </td>
                    <td>
                      {o.buyer_name}
                      <div className="muted" style={{ fontSize: '0.78rem' }}>{o.buyer_email}</div>
                    </td>
                    <td>
                      {o.items.map((it) => (
                        <div key={it.id} style={{ fontSize: '0.84rem' }}>
                          {it.product_name_snapshot} &times; {it.quantity}
                        </div>
                      ))}
                    </td>
                    <td><strong>{formatNaira(o.total_kobo)}</strong></td>
                    <td>
                      <StatusBadge status={o.payment_status} />
                      <div className="muted" style={{ fontSize: '0.75rem' }}>{o.payment_method}</div>
                    </td>
                    <td><StatusBadge status={o.order_status} /></td>
                    <td>
                      {nextOpts.length > 0 ? (
                        <select
                          className="form-select"
                          style={{ minWidth: 150, padding: '5px 8px', fontSize: '0.84rem' }}
                          defaultValue=""
                          onChange={(e) => {
                            if (e.target.value) {
                              updateStatus(o, e.target.value);
                              e.target.value = '';
                            }
                          }}
                        >
                          <option value="" disabled>Change status...</option>
                          {nextOpts.map((st) => (
                            <option key={st} value={st}>{st.replace(/_/g, ' ')}</option>
                          ))}
                        </select>
                      ) : (
                        <span className="muted">—</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
