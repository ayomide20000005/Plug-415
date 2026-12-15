import React, { useEffect, useState } from 'react';
import { StatusBadge } from '../../components/StatusBadge';
import { apiRequest, formatDate, formatNaira } from '../../services/api';

interface SalesData {
  sales: Array<{
    id: number;
    order_number: string;
    buyer_name: string;
    product_name: string;
    quantity: number;
    unit_price_kobo: number;
    line_total_kobo: number;
    item_status: string;
    payment_status: string;
    created_at: string;
  }>;
  wallet_credits: Array<{
    id: number;
    reference: string;
    transaction_type: string;
    amount_kobo: number;
    status: string;
    description: string;
    created_at: string;
  }>;
}

export const SellerSalesPage: React.FC = () => {
  const [data, setData] = useState<SalesData | null>(null);

  useEffect(() => {
    apiRequest<SalesData>('/api/seller/sales')
      .then(setData)
      .catch(() => setData({ sales: [], wallet_credits: [] }));
  }, []);

  if (!data) return <div className="empty-state">Loading sales history...</div>;

  return (
    <div>
      <h1 className="page-title">Sales History &amp; Revenue Credits</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
        Every completed sale automatically credits your virtual wallet with an auditable ledger reference.
      </p>

      <h3 style={{ marginBottom: 10 }}>Sold Items</h3>
      {data.sales.length === 0 ? (
        <div className="empty-state" style={{ marginBottom: 24 }}>No sales recorded yet.</div>
      ) : (
        <div className="table-wrap" style={{ marginBottom: 26 }}>
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Order #</th>
                <th>Buyer</th>
                <th>Product</th>
                <th>Qty</th>
                <th>Revenue</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.sales.map((s) => (
                <tr key={s.id}>
                  <td>{formatDate(s.created_at)}</td>
                  <td><code>{s.order_number}</code></td>
                  <td>{s.buyer_name}</td>
                  <td>{s.product_name}</td>
                  <td>{s.quantity}</td>
                  <td><strong>{formatNaira(s.line_total_kobo)}</strong></td>
                  <td><StatusBadge status={s.item_status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h3 style={{ marginBottom: 10 }}>Seller Wallet Credits</h3>
      {data.wallet_credits.length === 0 ? (
        <div className="empty-state">No revenue credits yet.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Reference</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {data.wallet_credits.map((c) => (
                <tr key={c.id}>
                  <td>{formatDate(c.created_at)}</td>
                  <td><code>{c.reference}</code></td>
                  <td>{c.description}</td>
                  <td style={{ fontWeight: 700, color: c.transaction_type === 'seller_credit' ? 'var(--emerald)' : 'var(--danger)' }}>
                    {c.transaction_type === 'seller_credit' ? '+' : '-'}{formatNaira(c.amount_kobo)}
                  </td>
                  <td><StatusBadge status={c.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
