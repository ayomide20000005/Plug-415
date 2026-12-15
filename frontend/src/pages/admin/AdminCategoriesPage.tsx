import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { useApp } from '../../context/AppContext';
import { ApiError, apiRequest } from '../../services/api';
import type { Category } from '../../types';

export const AdminCategoriesPage: React.FC = () => {
  const { refreshCategories, notify } = useApp();
  const [cats, setCats] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    apiRequest<Category[]>('/api/admin/categories')
      .then(setCats)
      .catch(() => setCats([]));
  };

  useEffect(load, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/admin/categories', {
        method: 'POST',
        body: JSON.stringify({ name, description, is_active: true }),
      });
      setName('');
      setDescription('');
      notify('Category created.', 'success');
      load();
      refreshCategories();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not create category.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const toggleActive = async (c: Category) => {
    try {
      await apiRequest(`/api/admin/categories/${c.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !c.is_active }),
      });
      notify('Category updated.', 'info');
      load();
      refreshCategories();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Update failed.', 'error');
    }
  };

  const remove = async (c: Category) => {
    if (!window.confirm(`Delete category "${c.name}"?`)) return;
    try {
      await apiRequest(`/api/admin/categories/${c.id}`, { method: 'DELETE' });
      notify('Category deleted.', 'info');
      load();
      refreshCategories();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div>
      <h1 className="page-title">Product Categories</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>Organize campus merchandise categories.</p>

      <div className="card" style={{ marginBottom: 20 }}>
        <div className="card-body">
          <form onSubmit={handleCreate} className="form-grid-2">
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">New Category Name *</label>
              <input className="form-input" required value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Footwear & Slides" />
            </div>
            <div className="form-group" style={{ marginBottom: 0 }}>
              <label className="form-label">Description</label>
              <input className="form-input" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Short description" />
            </div>
            <div>
              <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
                {saving ? 'Adding...' : 'Add Category'}
              </button>
            </div>
          </form>
        </div>
      </div>

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Slug</th>
              <th>Products</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {cats.map((c) => (
              <tr key={c.id}>
                <td>
                  <strong>{c.name}</strong>
                  <div className="muted" style={{ fontSize: '0.8rem' }}>{c.description}</div>
                </td>
                <td><code>{c.slug}</code></td>
                <td>{c.product_count}</td>
                <td><StatusBadge status={c.is_active ? 'active' : 'draft'} /></td>
                <td>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleActive(c)}>
                      {c.is_active ? 'Disable' : 'Enable'}
                    </button>
                    <button type="button" className="btn btn-ghost btn-sm" style={{ color: 'var(--danger)' }} onClick={() => remove(c)}>
                      <Trash2 size={14} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
