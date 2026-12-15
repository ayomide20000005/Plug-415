import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2 } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { ApiError, apiRequest, formatDate, formatNaira } from '../services/api';
import type { Order } from '../types';

export const OrderDetailPage: React.FC<{ isConfirmation?: boolean }> = ({ isConfirmation = false }) => {
  const { id } = useParams<{ id: string }>();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!id) return;
    apiRequest<Order>(`/api/orders/${id}`)
      .then(setOrder)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Order not found.'))
      .finally(() => setLoading(false));
  }, [id]);

  if (loading) return <div className="container"><div className="empty-state">Loading order...</div></div>;
  if (error || !order) {
    return (
      <div className="container">
        <div className="alert alert-error">{error || 'Order not found.'}</div>
        <Link to="/orders" className="btn btn-secondary btn-sm">Back to Orders</Link>
      </div>
    );
  }

  return (
    <div className="container" style={{ maxWidth: 900 }}>
      {isConfirmation && (
        <div className="alert alert-success" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <CheckCircle2 size={24} />
          <div>
            <strong>Order Confirmed!</strong> Your payment reference is{' '}
            <code>{order.transaction_reference}</code>. Inventory has been reserved and the seller has been credited.
          </div>
        </div>
      )}

      <div style={{ marginBottom: 14 }}>
        <Link to="/orders" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} /> Back to My Orders
        </Link>
      </div>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body">
          <div className="section-header" style={{ marginBottom: 12 }}>
            <div>
              <h1 className="page-title" style={{ fontSize: '1.4rem' }}>Order {order.order_number}</h1>
              <div className="muted" style={{ fontSize: '0.88rem' }}>
                Placed on {formatDate(order.created_at)} &middot; Ref: <code>{order.transaction_reference}</code>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <StatusBadge status={order.payment_status} />
              <StatusBadge status={order.order_status} />
            </div>
          </div>

          <div className="form-grid-2" style={{ fontSize: '0.9rem' }}>
            <div>
              <strong>Payment Method:</strong> {order.payment_method.toUpperCase()}
            </div>
            <div>
              <strong>Total Paid:</strong> {formatNaira(order.total_kobo)}
            </div>
            {order.delivery_note && (
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>Pickup / Delivery Note:</strong> {order.delivery_note}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Seller / Store</th>
              <th>Unit Price</th>
              <th>Qty</th>
              <th>Item Status</th>
              <th>Subtotal</th>
            </tr>
          </thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={item.id}>
                <td>
                  <strong>{item.product_name_snapshot}</strong>
                  <div className="muted" style={{ fontSize: '0.78rem' }}>SKU: {item.product_sku_snapshot}</div>
                </td>
                <td>{item.store_name || item.seller_name}</td>
                <td>{formatNaira(item.unit_price_kobo)}</td>
                <td>{item.quantity}</td>
                <td><StatusBadge status={item.item_status} /></td>
                <td><strong>{formatNaira(item.line_total_kobo)}</strong></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
