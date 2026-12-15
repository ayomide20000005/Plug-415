import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { useApp } from '../context/AppContext';
import { apiRequest } from '../services/api';
import type { Product } from '../types';

export const CatalogPage: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams] = useSearchParams();
  const { categories } = useApp();

  const [query, setQuery] = useState(searchParams.get('q') || '');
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
      <div className="section-header" style={{ marginBottom: 12 }}>
        <div>
          <h1 className="page-title">
            {activeCategory ? activeCategory.name : 'Catalogue'}
          </h1>
          <span className="muted" style={{ fontSize: '0.85rem' }}>
            {loading ? 'Loading...' : `${products.length} product${products.length === 1 ? '' : 's'} found`}
          </span>
        </div>
      </div>

      <div className="filter-panel">
        <div className="category-pills">
          <Link to="/catalog" className={`pill ${!slug ? 'active' : ''}`}>
            All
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
          <div style={{ position: 'relative', flex: '1 1 220px', maxWidth: 380 }}>
            <Search
              size={15}
              style={{
                position: 'absolute',
                left: 10,
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--text-soft)',
              }}
            />
            <input
              type="search"
              className="form-input"
              style={{ paddingLeft: 32 }}
              placeholder="Search products or SKU..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>

          <select
            className="form-select"
            style={{ width: 'auto', minWidth: 155 }}
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort products"
          >
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low → High</option>
            <option value="price_desc">Price: High → Low</option>
            <option value="name_asc">Name: A → Z</option>
          </select>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={officialOnly} onChange={(e) => setOfficialOnly(e.target.checked)} />
            Official
          </label>

          <label style={{ display: 'inline-flex', alignItems: 'center', gap: 5, fontSize: '0.85rem', cursor: 'pointer' }}>
            <input type="checkbox" checked={inStockOnly} onChange={(e) => setInStockOnly(e.target.checked)} />
            In Stock
          </label>
        </div>
      </div>

      {loading ? (
        <div className="empty-state">Loading products...</div>
      ) : products.length === 0 ? (
        <div className="empty-state">
          <p style={{ margin: '0 0 10px' }}>No merchandise matches your filters.</p>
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
