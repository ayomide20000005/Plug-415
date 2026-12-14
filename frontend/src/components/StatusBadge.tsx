import React from 'react';
import { formatStatus } from '../services/api';

const STATUS_CLASS: Record<string, string> = {
  active: 'badge-emerald',
  paid: 'badge-emerald',
  completed: 'badge-emerald',
  success: 'badge-emerald',
  confirmed: 'badge-blue',
  processing: 'badge-blue',
  ready_for_collection: 'badge-amber',
  pending: 'badge-amber',
  draft: 'badge-neutral',
  out_of_stock: 'badge-danger',
  cancelled: 'badge-danger',
  failed: 'badge-danger',
  refunded: 'badge-amber',
  archived: 'badge-neutral',
};

export const StatusBadge: React.FC<{ status: string }> = ({ status }) => {
  const cls = STATUS_CLASS[status] || 'badge-neutral';
  return <span className={`badge ${cls}`}>{formatStatus(status)}</span>;
};
