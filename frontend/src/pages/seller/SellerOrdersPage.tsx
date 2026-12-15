import React, { useEffect, useState } from 'react';
import { StatusBadge } from '../../components/StatusBadge';
import { useApp } from '../../context/AppContext';
import { ApiError, apiRequest, formatDate, formatNaira } from '../../services/api';
import type { Order } from '../../types';

const NEXT_STATUS: Record<string, string[]> = {
  pending: ['confirmed', 'processing'],
  confirmed: ['processing', 'ready_for_collection'],
  processing: ['ready_for_collection', 'completed'],
  ready_for_collection: ['completed'],
  completed: [],
  cancelled: [],
};

export const SellerOrdersPage: React.FC = () => {
  const { notify } = useApp();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiRequest<Order[]>('/api/seller/orders')
      .then(setOrders)
      .catch(() => setOrders([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const advanceStatus = async (orderId: number, itemId: number, status: string) => {
    try {
      await apiRequest(`/api/seller/orders/${orderId}/items/${itemId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      notify(`Order item updated to ${status.replace(/_/g, ' ')}.`, 'success');
      load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Status update failed.', 'error');
    }
  };

  return (
    <div>
      <h1 className="page-title">Store Orders</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
        Only orders containing your own products are shown here.
      </p>

      {loading ? (
        <div className="empty-state">Loading store orders...</div>
      ) : orders.length === 0 ? (
        <div className="empty-state">No customer orders for your products yet.</div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {orders.map((order) => (
            <div key={order.id} className="card">
              <div className="card-body">
                <div className="section-header" style={{ marginBottom: 10 }}>
                  <div>
                    <strong>{order.order_number}</strong> &middot; {order.buyer_name} ({order.buyer_email})
                    <div className="muted" style={{ fontSize: '0.82rem' }}>
                      {formatDate(order.created_at)}
                      {order.delivery_note ? ` · Note: ${order.delivery_note}` : ''}
                    </div>
                  </div>
                  <div>
                    <StatusBadge status={order.payment_status} />{' '}
                    <strong>{formatNaira(order.total_kobo)}</strong>
                  </div>
                </div>

                <div className="table-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Qty</th>
                        <th>Revenue</th>
                        <th>Status</th>
                        <th>Update Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {order.items.map((item) => {
                        const options = NEXT_STATUS[item.item_status] || [];
                        return (
                          <tr key={item.id}>
                            <td>{item.product_name_snapshot}</td>
                            <td>{item.quantity}</td>
                            <td><strong>{formatNaira(item.line_total_kobo)}</strong></td>
                            <td><StatusBadge status={item.item_status} /></td>
                            <td>
                              {options.length > 0 ? (
                                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                  {options.map((st) => (
                                    <button
                                      key={st}
                                      type="button"
                                      className="btn btn-secondary btn-sm"
                                      onClick={() => advanceStatus(order.id, item.id, st)}
                                    >
                                      Mark {st.replace(/_/g, ' ')}
                                    </button>
                                  ))}
                                </div>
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
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
