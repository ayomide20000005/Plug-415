import React, { useEffect, useState } from 'react';
import { PlusCircle, Trash2, Upload } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { useApp } from '../../context/AppContext';
import { ApiError, apiRequest, formatNaira } from '../../services/api';
import type { Product } from '../../types';

export const AdminProductsPage: React.FC = () => {
  const { categories, refreshCategories, notify } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priceNaira, setPriceNaira] = useState('');
  const [stockQuantity, setStockQuantity] = useState('10');
  const [categoryId, setCategoryId] = useState<number>(0);
  const [mainImageUrl, setMainImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    apiRequest<Product[]>('/api/admin/products')
      .then(setProducts)
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);
  useEffect(() => {
    if (categories.length > 0 && categoryId === 0) setCategoryId(categories[0].id);
  }, [categories, categoryId]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest<{ image_url: string }>('/api/admin/upload-image', {
        method: 'POST',
        body: fd,
      });
      setMainImageUrl(res.image_url);
      notify('Image uploaded.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiRequest('/api/admin/products', {
        method: 'POST',
        body: JSON.stringify({
          name,
          description,
          price_naira: Number(priceNaira),
          stock_quantity: Number(stockQuantity),
          category_id: Number(categoryId),
          status: 'active',
          main_image_url: mainImageUrl || null,
        }),
      });
      notify('Official departmental product created.', 'success');
      setName('');
      setDescription('');
      setPriceNaira('');
      setStockQuantity('10');
      setMainImageUrl('');
      setShowForm(false);
      load();
      refreshCategories();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Creation failed.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const quickUpdateStock = async (p: Product) => {
    const raw = window.prompt(`Enter new stock quantity for "${p.name}":`, String(p.stock_quantity));
    if (raw === null) return;
    const val = Number(raw);
    if (!Number.isInteger(val) || val < 0) {
      notify('Stock must be a non-negative integer.', 'error');
      return;
    }
    try {
      await apiRequest(`/api/admin/products/${p.id}`, {
        method: 'PUT',
        body: JSON.stringify({ stock_quantity: val }),
      });
      notify('Stock updated.', 'success');
      load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Stock update failed.', 'error');
    }
  };

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Delete or archive "${p.name}"?`)) return;
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/products/${p.id}`, {
        method: 'DELETE',
      });
      notify(res.message, 'info');
      load();
      refreshCategories();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="page-title">Products &amp; Inventory</h1>
          <p className="muted" style={{ margin: 0 }}>Manage official departmental gear and all student listings.</p>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowForm((v) => !v)}>
          <PlusCircle size={15} /> {showForm ? 'Close Form' : 'Add Official Product'}
        </button>
      </div>

      {showForm && (
        <div className="card" style={{ marginBottom: 20 }}>
          <div className="card-body">
            <h3 style={{ margin: '0 0 14px' }}>New Official Departmental Product</h3>
            <form onSubmit={handleCreate}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label">Product Name *</label>
                  <input className="form-input" required value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Category *</label>
                  <select className="form-select" value={categoryId} onChange={(e) => setCategoryId(Number(e.target.value))}>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Price (₦) *</label>
                  <input type="number" step="0.01" min={0} required className="form-input" value={priceNaira} onChange={(e) => setPriceNaira(e.target.value)} />
                </div>
                <div className="form-group">
                  <label className="form-label">Stock Quantity *</label>
                  <input type="number" min={0} required className="form-input" value={stockQuantity} onChange={(e) => setStockQuantity(e.target.value)} />
                </div>
              </div>
              <div className="form-group">
                <label className="form-label">Description</label>
                <textarea rows={3} className="form-textarea" value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                {mainImageUrl && <img src={mainImageUrl} alt="Preview" style={{ width: 64, height: 64, borderRadius: 6, objectFit: 'cover' }} />}
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={14} /> {uploading ? 'Uploading...' : 'Upload Image'}
                  <input type="file" accept="image/jpeg,image/png,image/webp" style={{ display: 'none' }} onChange={handleUpload} />
                </label>
              </div>
              <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
                {saving ? 'Creating...' : 'Create Official Product'}
              </button>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <div className="empty-state">Loading products...</div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
                <th>Owner / Store</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td>
                    <strong>{p.name}</strong>
                    <div className="muted" style={{ fontSize: '0.78rem' }}>{p.sku}</div>
                  </td>
                  <td>
                    {p.is_official ? (
                      <span className="badge badge-blue">Official</span>
                    ) : (
                      <span>{p.store_name || p.owner_name}</span>
                    )}
                  </td>
                  <td>{p.category_name}</td>
                  <td><strong>{formatNaira(p.price_kobo)}</strong></td>
                  <td>{p.stock_quantity}</td>
                  <td><StatusBadge status={p.status} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => quickUpdateStock(p)}>
                        Stock
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: 'var(--danger)' }}
                        onClick={() => handleDelete(p)}
                      >
                        <Trash2 size={14} />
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
