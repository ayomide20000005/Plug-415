import React, { useEffect, useState } from 'react';
import { StatusBadge } from '../../components/StatusBadge';
import { useApp } from '../../context/AppContext';
import { ApiError, apiRequest, formatNaira } from '../../services/api';

interface AdminSellerRow {
  id: number;
  user_id: number;
  owner_name: string;
  owner_email: string;
  store_name: string;
  store_description: string;
  is_verified: boolean;
  is_active: boolean;
  product_count: number;
  total_sales_kobo: number;
  wallet_balance_kobo: number;
}

export const AdminSellersPage: React.FC = () => {
  const { notify } = useApp();
  const [sellers, setSellers] = useState<AdminSellerRow[]>([]);

  const load = () => {
    apiRequest<AdminSellerRow[]>('/api/admin/sellers')
      .then(setSellers)
      .catch(() => setSellers([]));
  };

  useEffect(load, []);

  const updateSeller = async (id: number, patch: { is_active?: boolean; is_verified?: boolean }) => {
    try {
      await apiRequest(`/api/admin/sellers/${id}`, {
        method: 'PATCH',
        body: JSON.stringify(patch),
      });
      notify('Seller updated.', 'success');
      load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Update failed.', 'error');
    }
  };

  return (
    <div>
      <h1 className="page-title">Student Sellers</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
        Manage campus student stores, verification badges, and seller access.
      </p>

      {sellers.length === 0 ? (
        <div className="empty-state">No student sellers have activated stores yet.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Store Name</th>
                <th>Owner</th>
                <th>Listings</th>
                <th>Total Sales</th>
                <th>Wallet</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sellers.map((s) => (
                <tr key={s.id}>
                  <td>
                    <strong>{s.store_name}</strong>
                    <div className="muted" style={{ fontSize: '0.8rem' }}>{s.store_description}</div>
                  </td>
                  <td>
                    {s.owner_name}
                    <div className="muted" style={{ fontSize: '0.8rem' }}>{s.owner_email}</div>
                  </td>
                  <td>{s.product_count}</td>
                  <td><strong>{formatNaira(s.total_sales_kobo)}</strong></td>
                  <td>{formatNaira(s.wallet_balance_kobo)}</td>
                  <td>
                    <StatusBadge status={s.is_active ? 'active' : 'cancelled'} />{' '}
                    {s.is_verified && <span className="badge badge-blue">Verified</span>}
                  </td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => updateSeller(s.id, { is_verified: !s.is_verified })}
                      >
                        {s.is_verified ? 'Unverify' : 'Verify'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => updateSeller(s.id, { is_active: !s.is_active })}
                      >
                        {s.is_active ? 'Suspend' : 'Enable'}
                      </button>
                    </div>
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
