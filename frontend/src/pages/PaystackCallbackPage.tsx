import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useApp } from '../context/AppContext';
import { ApiError, apiRequest } from '../services/api';
import type { Order } from '../types';

export const PaystackCallbackPage: React.FC = () => {
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { refreshUser, refreshCart, notify } = useApp();
  const [error, setError] = useState('');

  useEffect(() => {
    const ref = params.get('reference') || params.get('trxref');
    if (!ref) {
      setError('Missing Paystack transaction reference.');
      return;
    }

    apiRequest<{ status: string; order: Order }>(`/api/checkout/paystack/verify/${encodeURIComponent(ref)}`)
      .then(async (res) => {
        await Promise.all([refreshUser(), refreshCart()]);
        notify('Paystack payment verified!', 'success');
        navigate(`/orders/${res.order.id}/confirmation`, { replace: true });
      })
      .catch((err) => {
        setError(err instanceof ApiError ? err.message : 'Payment verification failed.');
      });
  }, [params, navigate, refreshUser, refreshCart, notify]);

  return (
    <div className="container" style={{ maxWidth: 520 }}>
      <div className="card">
        <div className="card-body" style={{ textAlign: 'center' }}>
          {error ? (
            <>
              <div className="alert alert-error">{error}</div>
              <Link to="/cart" className="btn btn-primary">Return to Cart</Link>
            </>
          ) : (
            <>
              <h2>Verifying Paystack Payment...</h2>
              <p className="muted">
                Please wait while the Plug415 server independently verifies your transaction.
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
