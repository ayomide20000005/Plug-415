import React, { useEffect, useState } from 'react';
import { Wallet as WalletIcon } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { apiRequest, formatDate, formatNaira, formatStatus } from '../services/api';
import type { Wallet } from '../types';

const CREDIT_TYPES = new Set(['initial_credit', 'seller_credit', 'platform_credit', 'refund_credit']);

export const WalletPage: React.FC = () => {
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<Wallet>('/api/wallet')
      .then(setWallet)
      .catch(() => setWallet(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="container"><div className="empty-state">Loading wallet...</div></div>;
  if (!wallet) return <div className="container"><div className="alert alert-error">Could not load wallet.</div></div>;

  return (
    <div className="container">
      <div className="card" style={{ marginBottom: 22, background: 'linear-gradient(135deg, #064e3b 0%, #059669 100%)', color: '#fff' }}>
        <div className="card-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, opacity: 0.9, fontSize: '0.9rem' }}>
            <WalletIcon size={18} /> Virtual Campus Wallet (Simulated Demonstration Currency)
          </div>
          <div style={{ fontSize: '2.2rem', fontWeight: 800, marginTop: 8 }}>
            {formatNaira(wallet.balance_kobo)}
          </div>
          <div style={{ fontSize: '0.84rem', opacity: 0.85, marginTop: 4 }}>
            All purchases, student seller sales credits, and refunds are recorded in the immutable ledger below.
          </div>
        </div>
      </div>

      <h2 className="section-title" style={{ marginBottom: 14 }}>Transaction Ledger</h2>

      {wallet.transactions.length === 0 ? (
        <div className="empty-state">No wallet transactions recorded yet.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Date</th>
                <th>Reference</th>
                <th>Type</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Balance After</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {wallet.transactions.map((tx) => {
                const isCredit = CREDIT_TYPES.has(tx.transaction_type);
                return (
                  <tr key={tx.id}>
                    <td>{formatDate(tx.created_at)}</td>
                    <td><code>{tx.reference}</code></td>
                    <td>{formatStatus(tx.transaction_type)}</td>
                    <td>{tx.description}</td>
                    <td style={{ fontWeight: 700, color: isCredit ? 'var(--emerald)' : 'var(--danger)' }}>
                      {isCredit ? '+' : '-'}{formatNaira(tx.amount_kobo)}
                    </td>
                    <td>{formatNaira(tx.balance_after_kobo)}</td>
                    <td><StatusBadge status={tx.status} /></td>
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
