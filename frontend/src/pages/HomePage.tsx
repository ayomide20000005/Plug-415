import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Search, ShieldCheck, Store, Wallet } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Product } from '../types';

export const HomePage: React.FC = () => {
  const { user, categories } = useApp();
  const navigate = useNavigate();

  const [searchText, setSearchText] = useState('');
  const [selectedTab, setSelectedTab] = useState<string>('all');
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams({ sort: 'newest' });
    if (selectedTab === 'official') {
      params.set('official_only', 'true');
    } else if (selectedTab !== 'all') {
      params.set('category', selectedTab);
    }

    apiRequest<Product[]>(`/api/catalog/products?${params.toString()}`)
      .then((list) => setProducts(list.slice(0, 8)))
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [selectedTab]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchText.trim();
    navigate(q ? `/catalog?q=${encodeURIComponent(q)}` : '/catalog');
  };

  return (
    <div className="container">
      {/* Compact Hero with Inline Search + Feature Chips */}
      <section className="hero">
        <div className="hero-grid">
          <div>
            <h1>Plug415 Campus Marketplace</h1>
            <p>
              Official departmental gear &amp; student-made merch on your local campus network.
            </p>
            <form onSubmit={handleSearch} className="hero-search">
              <input
                type="search"
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder="Search hoodies, polos, totes, caps..."
                aria-label="Search marketplace"
              />
              <button type="submit" className="btn btn-primary">
                <Search size={15} /> Search
              </button>
            </form>
            <div className="hero-actions">
              <Link to="/catalog" className="btn btn-secondary btn-sm">
                Full Catalogue <ArrowRight size={14} />
              </Link>
              {!user ? (
                <Link to="/register" className="btn btn-primary btn-sm">
                  Sign Up (₦50k Credit)
                </Link>
              ) : user.role === 'shopper' && !user.seller_profile ? (
                <Link to="/seller/activate" className="btn btn-secondary btn-sm">
                  <Store size={14} /> Open Store
                </Link>
              ) : (
                <Link to="/seller" className="btn btn-secondary btn-sm">
                  <Store size={14} /> Seller Studio
                </Link>
              )}
            </div>
          </div>

          <div className="hero-highlights">
            <div className="hero-chip">
              <Wallet size={18} color="#34d399" />
              <div>
                <strong>₦50,000 Virtual Wallet</strong>
                <span>Instant offline campus checkout</span>
              </div>
            </div>
            <div className="hero-chip">
              <Store size={18} color="#93c5fd" />
              <div>
                <strong>Student Stores</strong>
                <span>List merch &amp; earn virtual revenue</span>
              </div>
            </div>
            <div className="hero-chip">
              <ShieldCheck size={18} color="#fcd34d" />
              <div>
                <strong>Safe Inventory Lock</strong>
                <span>Zero overselling on last-unit drops</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Structured Categories Container */}
      {categories.length > 0 && (
        <section className="section-block">
          <div className="section-header">
            <h2 className="section-title">Categories</h2>
            <Link to="/catalog" className="btn btn-ghost btn-sm">
              All Items <ArrowRight size={14} />
            </Link>
          </div>
          <div className="category-grid">
            {categories.map((cat) => (
              <Link key={cat.id} to={`/category/${cat.slug}`} className="category-tile">
                <span className="category-tile-title">{cat.name}</span>
                <span className="category-tile-count">
                  {cat.product_count} {cat.product_count === 1 ? 'item' : 'items'}
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Tabbed Merchandise Shelf */}
      <section className="section-block">
        <div className="section-header">
          <h2 className="section-title">Browse Merchandise</h2>
          <Link to="/catalog" className="btn btn-secondary btn-sm">
            View Full Catalogue
          </Link>
        </div>

        <div className="category-pills" style={{ marginBottom: 14 }}>
          <button
            type="button"
            className={`pill ${selectedTab === 'all' ? 'active' : ''}`}
            onClick={() => setSelectedTab('all')}
          >
            All
          </button>
          <button
            type="button"
            className={`pill ${selectedTab === 'official' ? 'active' : ''}`}
            onClick={() => setSelectedTab('official')}
          >
            Official Merch
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              className={`pill ${selectedTab === cat.slug ? 'active' : ''}`}
              onClick={() => setSelectedTab(cat.slug)}
            >
              {cat.name}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="empty-state">Loading products...</div>
        ) : products.length === 0 ? (
          <div className="empty-state">
            <p style={{ margin: '0 0 10px' }}>No items in this category yet.</p>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setSelectedTab('all')}>
              Show All Products
            </button>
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
