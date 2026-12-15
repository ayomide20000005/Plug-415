import React, { useEffect, useState } from 'react';
import { Edit, Package, PlusCircle, Trash2, Upload, X } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { useApp } from '../../context/AppContext';
import { ApiError, apiRequest, formatNaira } from '../../services/api';
import type { Product } from '../../types';

export const AdminProductsPage: React.FC = () => {
  const { categories, refreshCategories, notify } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priceNaira, setPriceNaira] = useState('');
  const [stockQuantity, setStockQuantity] = useState('10');
  const [categoryId, setCategoryId] = useState<number>(0);
  const [statusVal, setStatusVal] = useState<string>('active');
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

  const resetForm = () => {
    setEditingProduct(null);
    setName('');
    setDescription('');
    setPriceNaira('');
    setStockQuantity('10');
    setCategoryId(categories[0]?.id || 0);
    setStatusVal('active');
    setMainImageUrl('');
  };

  const openCreateForm = () => {
    resetForm();
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openEditForm = (p: Product) => {
    setEditingProduct(p);
    setName(p.name);
    setDescription(p.description || '');
    setPriceNaira((p.price_kobo / 100).toString());
    setStockQuantity(String(p.stock_quantity));
    setCategoryId(p.category_id);
    setStatusVal(p.status);
    setMainImageUrl(p.main_image_url || '');
    setFormOpen(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const closeForm = () => {
    setFormOpen(false);
    resetForm();
  };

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
      notify('Product picture uploaded.', 'success');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name,
        description,
        price_naira: Number(priceNaira),
        stock_quantity: Number(stockQuantity),
        category_id: Number(categoryId),
        status: statusVal,
        main_image_url: mainImageUrl || null,
      };

      if (editingProduct) {
        await apiRequest(`/api/admin/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify(`Updated "${name}" successfully.`, 'success');
      } else {
        await apiRequest('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify(`Official product "${name}" added to marketplace.`, 'success');
      }

      closeForm();
      load();
      refreshCategories();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not save product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Delete or archive "${p.name}"?`)) return;
    try {
      const res = await apiRequest<{ message: string }>(`/api/admin/products/${p.id}`, {
        method: 'DELETE',
      });
      notify(res.message, 'info');
      if (editingProduct?.id === p.id) closeForm();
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
          <p className="muted" style={{ margin: 0 }}>
            Add official departmental merchandise or edit any product&apos;s name, price, stock, and picture.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={() => (formOpen && !editingProduct ? closeForm() : openCreateForm())}
        >
          <PlusCircle size={15} /> {formOpen && !editingProduct ? 'Close Form' : 'Add Official Product'}
        </button>
      </div>

      {formOpen && (
        <div className="card" style={{ marginBottom: 22, borderColor: 'var(--primary)' }}>
          <div className="card-body">
            <div className="section-header" style={{ marginBottom: 14 }}>
              <h3 style={{ margin: 0 }}>
                {editingProduct ? `Edit Product: ${editingProduct.name}` : 'Add New Official Product'}
              </h3>
              <button type="button" className="btn btn-ghost btn-sm" onClick={closeForm}>
                <X size={16} /> Cancel
              </button>
            </div>

            <form onSubmit={handleSubmit}>
              <div className="form-grid-2">
                <div className="form-group">
                  <label className="form-label" htmlFor="admin-prod-name">Product Name *</label>
                  <input
                    id="admin-prod-name"
                    className="form-input"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. CSC 415 Departmental Hoodie"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="admin-prod-cat">Category *</label>
                  <select
                    id="admin-prod-cat"
                    className="form-select"
                    value={categoryId}
                    onChange={(e) => setCategoryId(Number(e.target.value))}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="admin-prod-price">Price (₦ Naira) *</label>
                  <input
                    id="admin-prod-price"
                    type="number"
                    step="0.01"
                    min={0}
                    required
                    className="form-input"
                    value={priceNaira}
                    onChange={(e) => setPriceNaira(e.target.value)}
                    placeholder="15000"
                  />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="admin-prod-stock">Stock Quantity *</label>
                  <input
                    id="admin-prod-stock"
                    type="number"
                    min={0}
                    required
                    className="form-input"
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                  />
                </div>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="admin-prod-status">Availability Status</label>
                <select
                  id="admin-prod-status"
                  className="form-select"
                  value={statusVal}
                  onChange={(e) => setStatusVal(e.target.value)}
                >
                  <option value="active">Active (Visible for Purchase)</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="out_of_stock">Out of Stock</option>
                  {editingProduct && <option value="archived">Archived</option>}
                </select>
              </div>

              <div className="form-group">
                <label className="form-label" htmlFor="admin-prod-desc">Description</label>
                <textarea
                  id="admin-prod-desc"
                  rows={3}
                  className="form-textarea"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Sizes, material details, pickup instructions..."
                />
              </div>

              <div className="form-group">
                <label className="form-label">Product Picture (JPEG, PNG, or WebP, max 5 MB)</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                  {mainImageUrl ? (
                    <img
                      src={mainImageUrl}
                      alt="Product preview"
                      style={{
                        width: 96,
                        height: 96,
                        borderRadius: 8,
                        objectFit: 'cover',
                        border: '1px solid var(--border)',
                      }}
                    />
                  ) : (
                    <div
                      style={{
                        width: 96,
                        height: 96,
                        borderRadius: 8,
                        background: 'var(--surface-muted)',
                        border: '1px dashed var(--border-strong)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: 'var(--text-soft)',
                      }}
                    >
                      <Package size={28} />
                    </div>
                  )}
                  <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                    <Upload size={14} />{' '}
                    {uploading ? 'Uploading...' : mainImageUrl ? 'Replace Picture' : 'Upload Picture'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      style={{ display: 'none' }}
                      onChange={handleUpload}
                      disabled={uploading}
                    />
                  </label>
                </div>
              </div>

              <div style={{ display: 'flex', gap: 10 }}>
                <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
                  {saving
                    ? 'Saving...'
                    : editingProduct
                    ? 'Save Product Changes'
                    : 'Create Official Product'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={closeForm}>
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {loading ? (
        <div className="empty-state">Loading products...</div>
      ) : products.length === 0 ? (
        <div className="empty-state">No products on the platform yet.</div>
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
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      {p.main_image_url ? (
                        <img
                          src={p.main_image_url}
                          alt={p.name}
                          style={{ width: 46, height: 46, borderRadius: 6, objectFit: 'cover', flexShrink: 0 }}
                        />
                      ) : (
                        <div
                          style={{
                            width: 46,
                            height: 46,
                            borderRadius: 6,
                            background: 'var(--surface-muted)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                          }}
                        >
                          <Package size={18} />
                        </div>
                      )}
                      <div>
                        <strong>{p.name}</strong>
                        <div className="muted" style={{ fontSize: '0.78rem' }}>{p.sku}</div>
                      </div>
                    </div>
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
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => openEditForm(p)}
                      >
                        <Edit size={14} /> Edit
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost btn-sm"
                        style={{ color: 'var(--danger)' }}
                        onClick={() => handleDelete(p)}
                        title="Delete or archive product"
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
