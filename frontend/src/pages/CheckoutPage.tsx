import React, { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CreditCard, ShieldCheck, Wallet } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ApiError, apiRequest, formatNaira } from '../services/api';
import type { Order } from '../types';

function makeIdempotencyKey(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
}

export const CheckoutPage: React.FC = () => {
  const { user, cart, systemInfo, refreshUser, refreshCart, notify } = useApp();
  const navigate = useNavigate();

  const [paymentMethod, setPaymentMethod] = useState<'wallet' | 'paystack'>('wallet');
  const [deliveryNote, setDeliveryNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [idemKey, setIdemKey] = useState<string>(() => makeIdempotencyKey());

  const paystackAvailable = Boolean(systemInfo?.paystack_enabled);
  const insufficientBalance = useMemo(
    () => user !== null && paymentMethod === 'wallet' && user.wallet_balance_kobo < cart.total_kobo,
    [user, paymentMethod, cart.total_kobo]
  );

  if (cart.items.length === 0) {
    return (
      <div className="container">
        <div className="empty-state">
          <h2>Your cart is empty</h2>
          <p className="muted">Add merchandise to your cart before checking out.</p>
          <Link to="/catalog" className="btn btn-primary">Browse Catalogue</Link>
        </div>
      </div>
    );
  }

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);

    try {
      if (paymentMethod === 'wallet') {
        const order = await apiRequest<Order>('/api/checkout/wallet', {
          method: 'POST',
          body: JSON.stringify({
            payment_method: 'wallet',
            idempotency_key: idemKey,
            delivery_note: deliveryNote,
          }),
        });
        await Promise.all([refreshUser(), refreshCart()]);
        notify(`Order ${order.order_number} confirmed!`, 'success');
        navigate(`/orders/${order.id}/confirmation`);
      } else {
        const initRes = await apiRequest<{ authorization_url: string; reference: string }>(
          '/api/checkout/paystack/initialize',
          {
            method: 'POST',
            body: JSON.stringify({
              payment_method: 'paystack',
              idempotency_key: idemKey,
              delivery_note: deliveryNote,
            }),
          }
        );
        if (initRes.authorization_url) {
          window.location.href = initRes.authorization_url;
        } else {
          setError('Paystack did not return an authorization URL.');
        }
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Checkout failed. Please try again.');
      // Generate a fresh key on non-duplicate errors so user can retry after fixing cart
      setIdemKey(makeIdempotencyKey());
      await refreshCart();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="container">
      <h1 className="page-title">Checkout</h1>
      <p className="muted" style={{ marginTop: 0, marginBottom: 22 }}>
        Review your items and complete payment securely. All totals are verified by the server.
      </p>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleCheckout} className="split-grid">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
          <div className="card">
            <div className="card-body">
              <h2 style={{ margin: '0 0 14px', fontSize: '1.1rem' }}>Payment Method</h2>

              <label
                style={{
                  display: 'flex',
                  gap: 12,
                  alignItems: 'flex-start',
                  padding: 14,
                  borderRadius: 8,
                  border: paymentMethod === 'wallet' ? '2px solid var(--primary)' : '1px solid var(--border)',
                  background: paymentMethod === 'wallet' ? 'var(--primary-soft)' : 'var(--surface)',
                  cursor: 'pointer',
                  marginBottom: 12,
                }}
              >
                <input
                  type="radio"
                  name="payment_method"
                  checked={paymentMethod === 'wallet'}
                  onChange={() => setPaymentMethod('wallet')}
                  style={{ marginTop: 4 }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <Wallet size={17} color="var(--emerald)" /> Virtual Campus Wallet (Offline)
                  </div>
                  <div className="muted" style={{ fontSize: '0.86rem', marginTop: 3 }}>
                    Simulated campus credit — no real money is charged. Available balance:{' '}
                    <strong>{formatNaira(user?.wallet_balance_kobo || 0)}</strong>
                  </div>
                </div>
              </label>

              <label
                style={{
                  display: 'flex',
                  gap: 12,
                  alignItems: 'flex-start',
                  padding: 14,
                  borderRadius: 8,
                  border: paymentMethod === 'paystack' ? '2px solid var(--primary)' : '1px solid var(--border)',
                  background: paymentMethod === 'paystack' ? 'var(--primary-soft)' : 'var(--surface)',
                  opacity: paystackAvailable ? 1 : 0.6,
                  cursor: paystackAvailable ? 'pointer' : 'not-allowed',
                }}
              >
                <input
                  type="radio"
                  name="payment_method"
                  disabled={!paystackAvailable}
                  checked={paymentMethod === 'paystack'}
                  onChange={() => setPaymentMethod('paystack')}
                  style={{ marginTop: 4 }}
                />
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
                    <CreditCard size={17} /> Paystack Test Mode (Optional Online)
                  </div>
                  <div className="muted" style={{ fontSize: '0.86rem', marginTop: 3 }}>
                    {paystackAvailable
                      ? 'Redirect to Paystack Test checkout and verify server-side.'
                      : 'Not configured on host (.env). Offline Virtual Wallet is active.'}
                  </div>
                </div>
              </label>

              {insufficientBalance && (
                <div className="alert alert-error" style={{ marginTop: 14, marginBottom: 0 }}>
                  Insufficient virtual wallet balance. Your cart total is {formatNaira(cart.total_kobo)},
                  but your balance is {formatNaira(user?.wallet_balance_kobo || 0)}.
                </div>
              )}
            </div>
          </div>

          <div className="card">
            <div className="card-body">
              <h2 style={{ margin: '0 0 10px', fontSize: '1.1rem' }}>Campus Pickup / Delivery Note</h2>
              <div className="form-group" style={{ marginBottom: 0 }}>
                <label className="form-label" htmlFor="delivery-note">
                  Collection Point or Note (Optional)
                </label>
                <textarea
                  id="delivery-note"
                  rows={3}
                  className="form-textarea"
                  value={deliveryNote}
                  onChange={(e) => setDeliveryNote(e.target.value)}
                  placeholder="e.g. Computer Science Lab 2 pickup, or call me on arrival..."
                />
              </div>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-body">
            <h2 style={{ margin: '0 0 14px', fontSize: '1.1rem' }}>Order Summary</h2>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 14 }}>
              {cart.items.map((item) => (
                <div
                  key={item.id}
                  style={{ display: 'flex', justifyContent: 'space-between', gap: 10, fontSize: '0.9rem' }}
                >
                  <span>
                    {item.product_name} &times; {item.quantity}
                  </span>
                  <strong>{formatNaira(item.line_total_kobo)}</strong>
                </div>
              ))}
            </div>
            <hr style={{ border: 'none', borderTop: '1px solid var(--border)', margin: '12px 0' }} />
            <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '1.15rem', fontWeight: 800, marginBottom: 18 }}>
              <span>Total to Pay</span>
              <span>{formatNaira(cart.total_kobo)}</span>
            </div>

            <button
              type="submit"
              className="btn btn-primary btn-lg"
              style={{ width: '100%' }}
              disabled={submitting || insufficientBalance}
            >
              <ShieldCheck size={18} />
              {submitting
                ? 'Processing Transaction...'
                : paymentMethod === 'wallet'
                ? `Pay ${formatNaira(cart.total_kobo)} from Wallet`
                : `Continue to Paystack (${formatNaira(cart.total_kobo)})`}
            </button>

            <p className="muted" style={{ fontSize: '0.8rem', marginTop: 12, marginBottom: 0 }}>
              Protected by transactional stock locking and duplicate-submission idempotency.
            </p>
          </div>
        </div>
      </form>
    </div>
  );
};
