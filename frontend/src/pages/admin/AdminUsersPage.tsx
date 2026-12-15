import React, { useEffect, useState } from 'react';
import { StatusBadge } from '../../components/StatusBadge';
import { useApp } from '../../context/AppContext';
import { ApiError, apiRequest, formatDate, formatNaira } from '../../services/api';
import type { User } from '../../types';

export const AdminUsersPage: React.FC = () => {
  const { user: currentAdmin, notify } = useApp();
  const [users, setUsers] = useState<User[]>([]);

  const load = () => {
    apiRequest<User[]>('/api/admin/users')
      .then(setUsers)
      .catch(() => setUsers([]));
  };

  useEffect(load, []);

  const toggleStatus = async (u: User) => {
    try {
      await apiRequest(`/api/admin/users/${u.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: !u.is_active }),
      });
      notify(`User ${u.email} ${u.is_active ? 'suspended' : 'reactivated'}.`, 'info');
      load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Action failed.', 'error');
    }
  };

  return (
    <div>
      <h1 className="page-title">Registered Users</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>View registered students, wallet balances, and account status.</p>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name &amp; Email</th>
              <th>Role</th>
              <th>Department / Matric</th>
              <th>Wallet Balance</th>
              <th>Status</th>
              <th>Joined</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {users.map((u) => (
              <tr key={u.id}>
                <td>
                  <strong>{u.full_name}</strong>
                  <div className="muted" style={{ fontSize: '0.8rem' }}>{u.email}</div>
                </td>
                <td><span className="badge badge-blue" style={{ textTransform: 'capitalize' }}>{u.role}</span></td>
                <td>{u.department || '—'} {u.matric_number ? `(${u.matric_number})` : ''}</td>
                <td><strong>{formatNaira(u.wallet_balance_kobo)}</strong></td>
                <td><StatusBadge status={u.is_active ? 'active' : 'cancelled'} /></td>
                <td>{formatDate(u.created_at)}</td>
                <td>
                  {u.id !== currentAdmin?.id ? (
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleStatus(u)}>
                      {u.is_active ? 'Suspend' : 'Activate'}
                    </button>
                  ) : (
                    <span className="muted">Current</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
