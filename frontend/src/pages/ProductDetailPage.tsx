import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Package, ShoppingBag, Store } from 'lucide-react';
import { StatusBadge } from '../components/StatusBadge';
import { useApp } from '../context/AppContext';
import { ApiError, apiRequest, formatNaira } from '../services/api';
import type { Product } from '../types';

export const ProductDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const { user, addToCart, notify } = useApp();
  const [product, setProduct] = useState<Product | null>(null);
  const [activeImage, setActiveImage] = useState<string | null>(null);
  const [qty, setQty] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    if (!slug) return;
    setLoading(true);
    apiRequest<Product>(`/api/catalog/products/${slug}`)
      .then((p) => {
        setProduct(p);
        setActiveImage(p.main_image_url || p.images[0]?.image_url || null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Product not found.'))
      .finally(() => setLoading(false));
  }, [slug]);

  if (loading) {
    return <div className="container"><div className="empty-state">Loading product details...</div></div>;
  }

  if (error || !product) {
    return (
      <div className="container">
        <div className="alert alert-error">{error || 'Product not found.'}</div>
        <Link to="/catalog" className="btn btn-secondary btn-sm">
          <ArrowLeft size={15} /> Back to Catalogue
        </Link>
      </div>
    );
  }

  const isOwn = user !== null && user.id === product.owner_user_id;
  const outOfStock = product.status !== 'active' || product.stock_quantity <= 0;

  const handleAdd = async () => {
    setAdding(true);
    try {
      await addToCart(product.id, qty);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Failed to add to cart.', 'error');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="container">
      <div style={{ marginBottom: 16 }}>
        <Link to="/catalog" className="btn btn-ghost btn-sm">
          <ArrowLeft size={15} /> Back to Catalogue
        </Link>
      </div>

      <div className="split-grid">
        <div>
          <div className="card" style={{ overflow: 'hidden' }}>
            <div style={{ aspectRatio: '1 / 1', background: 'var(--surface-muted)' }}>
              {activeImage ? (
                <img
                  src={activeImage}
                  alt={product.name}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <div className="product-thumb-placeholder">
                  <Package size={64} />
                </div>
              )}
            </div>
          </div>

          {product.images.length > 1 && (
            <div style={{ display: 'flex', gap: 10, marginTop: 12, flexWrap: 'wrap' }}>
              {product.images.map((img) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setActiveImage(img.image_url)}
                  style={{
                    width: 72,
                    height: 72,
                    padding: 0,
                    borderRadius: 8,
                    overflow: 'hidden',
                    border: activeImage === img.image_url ? '2px solid var(--primary)' : '1px solid var(--border)',
                    cursor: 'pointer',
                  }}
                >
                  <img src={img.image_url} alt={img.alt_text} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="card">
          <div className="card-body">
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 10 }}>
              <Link to={`/category/${product.category_slug}`} className="badge badge-neutral">
                {product.category_name}
              </Link>
              {product.is_official ? (
                <span className="badge badge-blue">Official Departmental Merch</span>
              ) : (
                <span className="badge badge-emerald">
                  <Store size={12} /> {product.store_name || product.owner_name}
                </span>
              )}
              <StatusBadge status={product.status} />
            </div>

            <h1 className="page-title" style={{ marginBottom: 4 }}>{product.name}</h1>
            <div className="muted" style={{ fontSize: '0.85rem', marginBottom: 14 }}>
              SKU: {product.sku} &middot; Sold by {product.store_name || product.owner_name}
            </div>

            <div style={{ fontSize: '1.8rem', fontWeight: 800, marginBottom: 16 }}>
              {formatNaira(product.price_kobo)}
            </div>

            <div style={{ marginBottom: 18 }}>
              {outOfStock ? (
                <div className="alert alert-error" style={{ marginBottom: 0 }}>
                  This item is currently out of stock and cannot be purchased.
                </div>
              ) : (
                <div className="alert alert-success" style={{ marginBottom: 0 }}>
                  Available in stock: <strong>{product.stock_quantity}</strong> unit(s) ready for campus collection.
                </div>
              )}
            </div>

            {isOwn && (
              <div className="alert alert-warning">
                You own this listing. Sellers cannot purchase their own products.
              </div>
            )}

            {!outOfStock && !isOwn && (
              <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 20 }}>
                <label className="form-label" htmlFor="qty-input" style={{ margin: 0 }}>
                  Qty
                </label>
                <input
                  id="qty-input"
                  type="number"
                  min={1}
                  max={product.stock_quantity}
                  value={qty}
                  onChange={(e) =>
                    setQty(Math.max(1, Math.min(product.stock_quantity, Number(e.target.value) || 1)))
                  }
                  className="form-input"
                  style={{ width: 84 }}
                />
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  style={{ flex: 1 }}
                  disabled={adding}
                  onClick={handleAdd}
                >
                  <ShoppingBag size={18} />
                  {adding ? 'Adding...' : 'Add to Cart'}
                </button>
              </div>
            )}

            <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '18px 0' }} />

            <h3 style={{ margin: '0 0 8px', fontSize: '1rem' }}>Description</h3>
            <p className="muted" style={{ whiteSpace: 'pre-line', margin: 0 }}>
              {product.description || 'No additional description provided.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
