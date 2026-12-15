import React, { useEffect, useState } from 'react';
import { StatusBadge } from '../../components/StatusBadge';
import { apiRequest, formatDate, formatNaira, formatStatus } from '../../services/api';

interface AdminWallet {
  id: number;
  wallet_type: string;
  owner_name: string;
  owner_email: string;
  role: string;
  balance_kobo: number;
  updated_at: string;
}

interface AdminTxData {
  wallet_transactions: Array<{
    id: number;
    reference: string;
    wallet_owner: string;
    transaction_type: string;
    amount_kobo: number;
    balance_before_kobo: number;
    balance_after_kobo: number;
    status: string;
    description: string;
    created_at: string;
  }>;
  payment_records: Array<{
    id: number;
    order_id: number | null;
    user_name: string;
    provider: string;
    reference: string;
    amount_kobo: number;
    status: string;
    created_at: string;
  }>;
}

export const AdminFinancePage: React.FC = () => {
  const [wallets, setWallets] = useState<AdminWallet[]>([]);
  const [txData, setTxData] = useState<AdminTxData>({ wallet_transactions: [], payment_records: [] });

  useEffect(() => {
    apiRequest<AdminWallet[]>('/api/admin/wallets').then(setWallets).catch(() => setWallets([]));
    apiRequest<AdminTxData>('/api/admin/transactions')
      .then(setTxData)
      .catch(() => setTxData({ wallet_transactions: [], payment_records: [] }));
  }, []);

  return (
    <div>
      <h1 className="page-title">Wallets &amp; Transaction Ledger</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
        Inspect the Platform Treasury Wallet, student virtual wallets, and the complete audit ledger.
      </p>

      <h3 style={{ marginBottom: 10 }}>Wallet Balances</h3>
      <div className="table-wrap" style={{ marginBottom: 26 }}>
        <table>
          <thead>
            <tr>
              <th>Owner</th>
              <th>Type / Role</th>
              <th>Balance</th>
              <th>Last Updated</th>
            </tr>
          </thead>
          <tbody>
            {wallets.map((w) => (
              <tr key={w.id}>
                <td>
                  <strong>{w.owner_name}</strong>
                  <div className="muted" style={{ fontSize: '0.8rem' }}>{w.owner_email}</div>
                </td>
                <td>
                  <span className={`badge ${w.wallet_type === 'platform' ? 'badge-blue' : 'badge-neutral'}`}>
                    {w.wallet_type === 'platform' ? 'Platform Treasury' : w.role}
                  </span>
                </td>
                <td><strong>{formatNaira(w.balance_kobo)}</strong></td>
                <td>{formatDate(w.updated_at)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h3 style={{ marginBottom: 10 }}>Global Wallet Transactions</h3>
      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Reference</th>
              <th>Wallet Owner</th>
              <th>Type</th>
              <th>Amount</th>
              <th>Balance After</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {txData.wallet_transactions.map((t) => (
              <tr key={t.id}>
                <td>{formatDate(t.created_at)}</td>
                <td><code>{t.reference}</code></td>
                <td>{t.wallet_owner}</td>
                <td>{formatStatus(t.transaction_type)}</td>
                <td><strong>{formatNaira(t.amount_kobo)}</strong></td>
                <td>{formatNaira(t.balance_after_kobo)}</td>
                <td><StatusBadge status={t.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
