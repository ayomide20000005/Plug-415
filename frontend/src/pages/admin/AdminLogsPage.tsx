import React, { useEffect, useState } from 'react';
import { apiRequest, formatDate, formatStatus } from '../../services/api';

interface AdminLog {
  id: number;
  admin_name: string;
  admin_email: string;
  action: string;
  target_type: string;
  target_id: string;
  details_json: string;
  ip_address: string | null;
  created_at: string;
}

export const AdminLogsPage: React.FC = () => {
  const [logs, setLogs] = useState<AdminLog[]>([]);

  useEffect(() => {
    apiRequest<AdminLog[]>('/api/admin/activity-logs')
      .then(setLogs)
      .catch(() => setLogs([]));
  }, []);

  return (
    <div>
      <h1 className="page-title">Administrative Activity Logs</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
        Immutable audit trail of platform administrative actions.
      </p>

      {logs.length === 0 ? (
        <div className="empty-state">No administrative actions recorded yet.</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Timestamp</th>
                <th>Administrator</th>
                <th>Action</th>
                <th>Target</th>
                <th>Details</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {logs.map((l) => (
                <tr key={l.id}>
                  <td>{formatDate(l.created_at)}</td>
                  <td>{l.admin_name}</td>
                  <td><strong>{formatStatus(l.action)}</strong></td>
                  <td>{l.target_type} #{l.target_id}</td>
                  <td><code style={{ fontSize: '0.78rem' }}>{l.details_json}</code></td>
                  <td>{l.ip_address || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
