import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { Package, ShoppingBag } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ApiError, formatNaira } from '../services/api';
import type { Product } from '../types';

export const ProductCard: React.FC<{ product: Product }> = ({ product }) => {
  const { user, addToCart, notify } = useApp();
  const [adding, setAdding] = useState(false);

  const isOwn = user !== null && user.id === product.owner_user_id;
  const outOfStock = product.status !== 'active' || product.stock_quantity <= 0;

  const handleAdd = async (e: React.MouseEvent) => {
    e.preventDefault();
    if (adding || outOfStock || isOwn) return;
    setAdding(true);
    try {
      await addToCart(product.id, 1);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not add item to cart.', 'error');
    } finally {
      setAdding(false);
    }
  };

  return (
    <div className="product-card">
      <Link to={`/product/${product.slug}`} className="product-thumb">
        {product.main_image_url ? (
          <img src={product.main_image_url} alt={product.name} loading="lazy" />
        ) : (
          <div className="product-thumb-placeholder">
            <Package size={40} />
          </div>
        )}
      </Link>

      <div className="product-card-body">
        <div className="product-meta">
          <span>{product.category_name}</span>
          {product.is_official ? (
            <span className="badge badge-blue">Official</span>
          ) : (
            <span className="badge badge-neutral">{product.store_name || 'Student Seller'}</span>
          )}
        </div>

        <Link to={`/product/${product.slug}`}>
          <h3 className="product-title">{product.name}</h3>
        </Link>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <span className="product-price">{formatNaira(product.price_kobo)}</span>
          {outOfStock ? (
            <span className="badge badge-danger">Out of Stock</span>
          ) : product.stock_quantity <= 3 ? (
            <span className="badge badge-amber">Only {product.stock_quantity} left</span>
          ) : (
            <span className="badge badge-emerald">{product.stock_quantity} in stock</span>
          )}
        </div>

        <button
          type="button"
          className="btn btn-primary btn-sm"
          style={{ width: '100%', marginTop: 4 }}
          disabled={adding || outOfStock || isOwn}
          onClick={handleAdd}
        >
          <ShoppingBag size={15} />
          {isOwn
            ? 'Your Listing'
            : outOfStock
            ? 'Unavailable'
            : adding
            ? 'Adding...'
            : 'Add to Cart'}
        </button>
      </div>
    </div>
  );
};
