import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Product } from '../types';

export const CatalogPage: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const { categories } = useApp();

  const [query, setQuery] = useState('');
  const [sort, setSort] = useState('newest');
  const [officialOnly, setOfficialOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  const activeCategory = categories.find((c) => c.slug === slug);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (slug) params.set('category', slug);
    if (officialOnly) params.set('official_only', 'true');
    if (inStockOnly) params.set('in_stock_only', 'true');
    params.set('sort', sort);

    apiRequest<Product[]>(`/api/catalog/products?${params.toString()}`)
      .then(setProducts)
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [query, slug, sort, officialOnly, inStockOnly]);

  return (
    <div className="container">
      <div className="section-header">
        <div>
          <h1 className="page-title">
            {activeCategory ? activeCategory.name : 'Marketplace Catalogue'}
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            {activeCategory
              ? activeCategory.description
              : 'Browse official departmental gear and student-created campus merchandise.'}
          </p>
        </div>
      </div>

      <div className="category-pills">
        <Link to="/catalog" className={`pill ${!slug ? 'active' : ''}`}>
          All Categories
        </Link>
        {categories.map((cat) => (
          <Link
            key={cat.id}
            to={`/category/${cat.slug}`}
            className={`pill ${slug === cat.slug ? 'active' : ''}`}
          >
            {cat.name} ({cat.product_count})
          </Link>
        ))}
      </div>

      <div className="filter-bar">
        <div style={{ position: 'relative', flex: '1 1 240px', maxWidth: 420 }}>
          <Search
            size={16}
            style={{ position: 'absolute', left: 11, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-soft)' }}
          />
          <input
            type="search"
            className="form-input"
            style={{ paddingLeft: 34 }}
            placeholder="Search products, SKU, or keywords..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>

        <select
          className="form-select"
          style={{ width: 'auto', minWidth: 170 }}
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          aria-label="Sort products"
        >
          <option value="newest">Newest Arrivals</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
          <option value="name_asc">Name: A to Z</option>
        </select>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.9rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={officialOnly}
            onChange={(e) => setOfficialOnly(e.target.checked)}
          />
          Official Merch
        </label>

        <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: '0.9rem', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
          />
          In Stock Only
        </label>
      </div>

      {loading ? (
        <div className="empty-state">Loading products...</div>
      ) : products.length === 0 ? (
        <div className="empty-state">
          <p style={{ margin: '0 0 12px' }}>No merchandise matches your current filters.</p>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={() => {
              setQuery('');
              setOfficialOnly(false);
              setInStockOnly(false);
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="product-grid">
          {products.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      )}
    </div>
  );
};
