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
            <Package size={36} />
          </div>
        )}
        <div className="product-thumb-badges">
          <span className={`badge ${product.is_official ? 'badge-solid-blue' : 'badge-solid-dark'}`}>
            {product.is_official ? 'Official' : product.store_name || 'Student'}
          </span>
          {outOfStock ? (
            <span className="badge badge-danger">Sold Out</span>
          ) : product.stock_quantity <= 3 ? (
            <span className="badge badge-amber">{product.stock_quantity} left</span>
          ) : null}
        </div>
      </Link>

      <div className="product-card-body">
        <div className="product-meta">
          <span>{product.category_name}</span>
          {!outOfStock && <span>{product.stock_quantity} in stock</span>}
        </div>

        <Link to={`/product/${product.slug}`}>
          <h3 className="product-title" title={product.name}>{product.name}</h3>
        </Link>

        <div className="product-footer">
          <span className="product-price">{formatNaira(product.price_kobo)}</span>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={adding || outOfStock || isOwn}
            onClick={handleAdd}
            title={isOwn ? 'Your listing' : outOfStock ? 'Out of stock' : 'Add to cart'}
          >
            <ShoppingBag size={14} />
            {isOwn ? 'Yours' : outOfStock ? 'Out' : adding ? '...' : 'Add'}
          </button>
        </div>
      </div>
    </div>
  );
};
