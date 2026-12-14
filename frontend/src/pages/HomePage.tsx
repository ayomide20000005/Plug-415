import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Store, Wallet } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Product } from '../types';

export const HomePage: React.FC = () => {
  const { user, categories } = useApp();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest<Product[]>('/api/catalog/products?sort=newest')
      .then((list) => setProducts(list.slice(0, 8)))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="container">
      <section className="hero">
        <h1>Official Departmental Gear &amp; Student-Made Campus Merch</h1>
        <p>
          Plug415 is your local-network campus marketplace. Shop hoodies, tees, totes, and tech
          accessories using your ₦50,000 simulated virtual wallet—or launch your own student store
          in under a minute.
        </p>
        <div className="hero-actions">
          <Link to="/catalog" className="btn btn-primary btn-lg">
            Browse Catalogue <ArrowRight size={17} />
          </Link>
          {!user ? (
            <Link to="/register" className="btn btn-secondary btn-lg">
              Create Account (₦50,000 Credit)
            </Link>
          ) : user.role === 'shopper' && !user.seller_profile ? (
            <Link to="/seller/activate" className="btn btn-secondary btn-lg">
              <Store size={17} /> Open a Student Store
            </Link>
          ) : (
            <Link to="/seller" className="btn btn-secondary btn-lg">
              <Store size={17} /> Go to Seller Studio
            </Link>
          )}
        </div>
      </section>

      <section className="stat-grid" aria-label="Marketplace highlights">
        <div className="stat-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--primary)', fontWeight: 700 }}>
            <Wallet size={18} /> ₦50,000 Virtual Credit
          </div>
          <p className="muted" style={{ margin: '6px 0 0', fontSize: '0.88rem' }}>
            Every new student receives simulated credit with a full transaction ledger.
          </p>
        </div>
        <div className="stat-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--emerald)', fontWeight: 700 }}>
            <Store size={18} /> Student Sellers
          </div>
          <p className="muted" style={{ margin: '6px 0 0', fontSize: '0.88rem' }}>
            List your own campus merch, manage inventory, and earn virtual revenue automatically.
          </p>
        </div>
        <div className="stat-card">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--amber)', fontWeight: 700 }}>
            <ShieldCheck size={18} /> Transactional Integrity
          </div>
          <p className="muted" style={{ margin: '6px 0 0', fontSize: '0.88rem' }}>
            Atomic SQLite checkout prevents overselling even during concurrent last-unit purchases.
          </p>
        </div>
      </section>

      {categories.length > 0 && (
        <section style={{ marginBottom: 32 }}>
          <div className="section-header">
            <h2 className="section-title">Shop by Category</h2>
            <Link to="/catalog" className="btn btn-ghost btn-sm">
              View All <ArrowRight size={14} />
            </Link>
          </div>
          <div className="category-pills">
            {categories.map((cat) => (
              <Link key={cat.id} to={`/category/${cat.slug}`} className="pill">
                {cat.name} ({cat.product_count})
              </Link>
            ))}
          </div>
        </section>
      )}

      <section>
        <div className="section-header">
          <h2 className="section-title">Latest Campus Merchandise</h2>
          <Link to="/catalog" className="btn btn-secondary btn-sm">
            Explore Full Catalogue
          </Link>
        </div>

        {loading ? (
          <div className="empty-state">Loading marketplace items...</div>
        ) : products.length === 0 ? (
          <div className="empty-state">
            <p style={{ marginBottom: 12 }}>No products have been listed yet.</p>
            <Link to="/seller/activate" className="btn btn-primary btn-sm">
              Be the first student seller
            </Link>
          </div>
        ) : (
          <div className="product-grid">
            {products.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
