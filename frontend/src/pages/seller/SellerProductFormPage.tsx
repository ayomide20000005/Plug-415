import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Upload } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { ApiError, apiRequest } from '../../services/api';
import type { Product } from '../../types';

export const SellerProductFormPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const { categories, refreshCategories, notify } = useApp();

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priceNaira, setPriceNaira] = useState('');
  const [stockQuantity, setStockQuantity] = useState('1');
  const [categoryId, setCategoryId] = useState<number>(0);
  const [statusVal, setStatusVal] = useState('active');
  const [mainImageUrl, setMainImageUrl] = useState<string>('');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (categories.length > 0 && categoryId === 0) {
      setCategoryId(categories[0].id);
    }
  }, [categories, categoryId]);

  useEffect(() => {
    if (!isEdit || !id) return;
    apiRequest<Product>(`/api/catalog/products/${id}`)
      .then((p) => {
        setName(p.name);
        setDescription(p.description);
        setPriceNaira((p.price_kobo / 100).toString());
        setStockQuantity(p.stock_quantity.toString());
        setCategoryId(p.category_id);
        setStatusVal(p.status);
        setMainImageUrl(p.main_image_url || '');
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load product.'));
  }, [isEdit, id]);

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError('');
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await apiRequest<{ image_url: string }>('/api/seller/upload-image', {
        method: 'POST',
        body: fd,
      });
      setMainImageUrl(res.image_url);
      notify('Product image uploaded.', 'success');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Image upload failed.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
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
      if (isEdit && id) {
        await apiRequest(`/api/seller/products/${id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        notify('Product updated.', 'success');
      } else {
        await apiRequest('/api/seller/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        notify('Product published to marketplace!', 'success');
      }
      await refreshCategories();
      navigate('/seller/products');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save product.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div style={{ maxWidth: 720 }}>
      <h1 className="page-title">{isEdit ? 'Edit Product' : 'Add New Product'}</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 18 }}>
        Images are stored locally on the Plug415 host server (JPEG, PNG, or WebP, max 5 MB).
      </p>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="card">
        <div className="card-body">
          <form onSubmit={handleSubmit}>
            <div className="form-group">
              <label className="form-label" htmlFor="prod-name">Product Name *</label>
              <input
                id="prod-name"
                className="form-input"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Custom Graphic Oversized Tee"
              />
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="prod-cat">Category *</label>
                <select
                  id="prod-cat"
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
                <label className="form-label" htmlFor="prod-status">Availability Status</label>
                <select
                  id="prod-status"
                  className="form-select"
                  value={statusVal}
                  onChange={(e) => setStatusVal(e.target.value)}
                >
                  <option value="active">Active (Visible for Purchase)</option>
                  <option value="draft">Draft (Hidden)</option>
                  <option value="out_of_stock">Out of Stock</option>
                </select>
              </div>
            </div>

            <div className="form-grid-2">
              <div className="form-group">
                <label className="form-label" htmlFor="prod-price">Price (₦ Naira) *</label>
                <input
                  id="prod-price"
                  type="number"
                  step="0.01"
                  min={0}
                  required
                  className="form-input"
                  value={priceNaira}
                  onChange={(e) => setPriceNaira(e.target.value)}
                  placeholder="8500"
                />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="prod-stock">Stock Quantity *</label>
                <input
                  id="prod-stock"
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
              <label className="form-label" htmlFor="prod-desc">Description</label>
              <textarea
                id="prod-desc"
                rows={4}
                className="form-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Sizes available, fabric quality, pickup instructions..."
              />
            </div>

            <div className="form-group">
              <label className="form-label">Product Photograph</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                {mainImageUrl && (
                  <img
                    src={mainImageUrl}
                    alt="Preview"
                    style={{ width: 92, height: 92, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--border)' }}
                  />
                )}
                <label className="btn btn-secondary btn-sm" style={{ cursor: 'pointer' }}>
                  <Upload size={15} />
                  {uploading ? 'Uploading...' : mainImageUrl ? 'Replace Image' : 'Upload Image'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    style={{ display: 'none' }}
                    onChange={handleImageUpload}
                    disabled={uploading}
                  />
                </label>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 10, marginTop: 18 }}>
              <button type="submit" className="btn btn-primary" disabled={saving || uploading}>
                {saving ? 'Saving...' : isEdit ? 'Save Changes' : 'Publish Product'}
              </button>
              <button type="button" className="btn btn-secondary" onClick={() => navigate('/seller/products')}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};
