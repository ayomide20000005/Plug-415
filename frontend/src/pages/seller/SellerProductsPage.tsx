import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Edit, Package, PlusCircle, Trash2 } from 'lucide-react';
import { StatusBadge } from '../../components/StatusBadge';
import { useApp } from '../../context/AppContext';
import { ApiError, apiRequest, formatNaira } from '../../services/api';
import type { Product } from '../../types';

export const SellerProductsPage: React.FC = () => {
  const { notify } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    setLoading(true);
    apiRequest<Product[]>('/api/seller/products')
      .then(setProducts)
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  };

  useEffect(load, []);

  const handleDelete = async (p: Product) => {
    if (!window.confirm(`Delete or archive "${p.name}"?`)) return;
    try {
      const res = await apiRequest<{ message: string }>(`/api/seller/products/${p.id}`, {
        method: 'DELETE',
      });
      notify(res.message, 'info');
      load();
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Delete failed.', 'error');
    }
  };

  return (
    <div>
      <div className="section-header">
        <div>
          <h1 className="page-title">My Product Listings</h1>
          <p className="muted" style={{ margin: 0 }}>Manage your campus merchandise catalog and stock levels.</p>
        </div>
        <Link to="/seller/products/new" className="btn btn-primary btn-sm">
          <PlusCircle size={15} /> Add Product
        </Link>
      </div>

      {loading ? (
        <div className="empty-state">Loading your products...</div>
      ) : products.length === 0 ? (
        <div className="empty-state">
          <Package size={38} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
          <p>You have not listed any products yet.</p>
          <Link to="/seller/products/new" className="btn btn-primary btn-sm">Create Your First Listing</Link>
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Product</th>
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
                          style={{ width: 44, height: 44, borderRadius: 6, objectFit: 'cover' }}
                        />
                      ) : (
                        <div style={{ width: 44, height: 44, borderRadius: 6, background: 'var(--surface-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Package size={18} />
                        </div>
                      )}
                      <div>
                        <strong>{p.name}</strong>
                        <div className="muted" style={{ fontSize: '0.78rem' }}>{p.sku}</div>
                      </div>
                    </div>
                  </td>
                  <td>{p.category_name}</td>
                  <td><strong>{formatNaira(p.price_kobo)}</strong></td>
                  <td>{p.stock_quantity}</td>
                  <td><StatusBadge status={p.status} /></td>
                  <td>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <Link to={`/seller/products/${p.id}/edit`} className="btn btn-secondary btn-sm">
                        <Edit size={14} /> Edit
                      </Link>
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
