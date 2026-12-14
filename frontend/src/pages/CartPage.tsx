import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Package, ShoppingCart, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ApiError, apiRequest, formatNaira } from '../services/api';
import type { Cart } from '../types';

export const CartPage: React.FC = () => {
  const { user, cart, setCart, notify } = useApp();
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState<number | null>(null);

  const updateQty = async (itemId: number, quantity: number) => {
    setBusyId(itemId);
    try {
      const updated = await apiRequest<Cart>(`/api/cart/items/${itemId}`, {
        method: 'PUT',
        body: JSON.stringify({ quantity }),
      });
      setCart(updated);
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not update quantity.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const removeItem = async (itemId: number) => {
    setBusyId(itemId);
    try {
      const updated = await apiRequest<Cart>(`/api/cart/items/${itemId}`, { method: 'DELETE' });
      setCart(updated);
      notify('Item removed from cart.', 'info');
    } catch (err) {
      notify(err instanceof ApiError ? err.message : 'Could not remove item.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const clearCart = async () => {
    if (!window.confirm('Clear all items from your shopping cart?')) return;
    const updated = await apiRequest<Cart>('/api/cart', { method: 'DELETE' });
    setCart(updated);
    notify('Shopping cart cleared.', 'info');
  };

  const hasIssues = cart.items.some(
    (i) => i.is_own_product || i.status !== 'active' || i.quantity > i.stock_quantity
  );

  return (
    <div className="container">
      <div className="section-header">
        <h1 className="page-title">Shopping Cart</h1>
        {cart.items.length > 0 && (
          <button type="button" className="btn btn-ghost btn-sm" onClick={clearCart}>
            Clear Cart
          </button>
        )}
      </div>

      {cart.items.length === 0 ? (
        <div className="empty-state">
          <ShoppingCart size={42} style={{ margin: '0 auto 10px', opacity: 0.5 }} />
          <h3 style={{ margin: '0 0 6px' }}>Your cart is empty</h3>
          <p className="muted" style={{ margin: '0 0 16px' }}>
            Explore campus hoodies, tees, bags, and student-designed merchandise.
          </p>
          <Link to="/catalog" className="btn btn-primary">
            Browse Catalogue
          </Link>
        </div>
      ) : (
        <div className="split-grid">
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {cart.items.map((item) => (
              <div key={item.id} className="card">
                <div
                  className="card-body"
                  style={{ display: 'flex', gap: 14, alignItems: 'center', flexWrap: 'wrap' }}
                >
                  <Link
                    to={`/product/${item.product_slug}`}
                    style={{
                      width: 78,
                      height: 78,
                      borderRadius: 8,
                      overflow: 'hidden',
                      background: 'var(--surface-muted)',
                      flexShrink: 0,
                    }}
                  >
                    {item.main_image_url ? (
                      <img
                        src={item.main_image_url}
                        alt={item.product_name}
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <div className="product-thumb-placeholder">
                        <Package size={24} />
                      </div>
                    )}
                  </Link>

                  <div style={{ flex: '1 1 180px' }}>
                    <Link to={`/product/${item.product_slug}`} style={{ fontWeight: 700 }}>
                      {item.product_name}
                    </Link>
                    <div className="muted" style={{ fontSize: '0.84rem' }}>
                      {item.store_name || 'Campus Store'} &middot; {formatNaira(item.unit_price_kobo)} each
                    </div>
                    {item.is_own_product && (
                      <div className="badge badge-danger" style={{ marginTop: 4 }}>
                        Cannot purchase your own product
                      </div>
                    )}
                    {item.quantity > item.stock_quantity && (
                      <div className="badge badge-danger" style={{ marginTop: 4 }}>
                        Only {item.stock_quantity} left in stock
                      </div>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyId === item.id || item.quantity <= 1}
                      onClick={() => updateQty(item.id, item.quantity - 1)}
                    >
                      -
                    </button>
                    <span style={{ minWidth: 26, textAlign: 'center', fontWeight: 700 }}>
                      {item.quantity}
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      disabled={busyId === item.id || item.quantity >= item.stock_quantity}
                      onClick={() => updateQty(item.id, item.quantity + 1)}
                    >
                      +
                    </button>
                  </div>

                  <div style={{ textAlign: 'right', minWidth: 105 }}>
                    <div style={{ fontWeight: 800 }}>{formatNaira(item.line_total_kobo)}</div>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ color: 'var(--danger)', marginTop: 4 }}
                      disabled={busyId === item.id}
                      onClick={() => removeItem(item.id)}
                    >
                      <Trash2 size={14} /> Remove
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="card">
            <div className="card-body">
              <h2 style={{ margin: '0 0 14px', fontSize: '1.15rem' }}>Order Summary</h2>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                <span className="muted">Items ({cart.item_count})</span>
                <span>{formatNaira(cart.subtotal_kobo)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 14 }}>
                <span className="muted">Campus Pickup Fee</span>
                <span className="badge badge-emerald">Free</span>
              </div>
              <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '12px 0' }} />
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.15rem', fontWeight: 800, marginBottom: 18 }}>
                <span>Total</span>
                <span>{formatNaira(cart.total_kobo)}</span>
              </div>

              {user ? (
                <button
                  type="button"
                  className="btn btn-primary btn-lg"
                  style={{ width: '100%' }}
                  disabled={hasIssues}
                  onClick={() => navigate('/checkout')}
                >
                  Proceed to Checkout <ArrowRight size={17} />
                </button>
              ) : (
                <Link
                  to="/login"
                  state={{ from: '/checkout' }}
                  className="btn btn-primary btn-lg"
                  style={{ width: '100%' }}
                >
                  Sign In to Checkout <ArrowRight size={17} />
                </Link>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
