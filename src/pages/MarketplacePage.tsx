import React, { useEffect, useMemo, useState } from 'react';
import { Calendar, Filter, LayoutGrid, Search, SlidersHorizontal, X } from 'lucide-react';
import { ProductCard } from '../components/ProductCard';
import { SeoHead } from '../components/SeoHead';
import { useApp } from '../context/AppContext';
import { apiFetch } from '../lib/api';
import type { Category, MarketplaceEvent, Product } from '../types';

export const MarketplacePage: React.FC = () => {
  const { currentPath, navigate, notify } = useApp();

  const urlParams = new URLSearchParams(currentPath.split('?')[1] || '');
  const [query, setQuery] = useState(urlParams.get('q') || '');
  const [category, setCategory] = useState(urlParams.get('category') || 'all');
  const [eventFilter, setEventFilter] = useState(urlParams.get('event') || 'all');
  const [arrangeBy, setArrangeBy] = useState<'product' | 'event'>(
    urlParams.get('arrange') === 'event' ? 'event' : 'product'
  );
  const [format, setFormat] = useState('all');
  const [license, setLicense] = useState('all');
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [minRating, setMinRating] = useState('');
  const [sort, setSort] = useState('popular');
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [events, setEvents] = useState<MarketplaceEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    const p = new URLSearchParams(currentPath.split('?')[1] || '');
    setQuery(p.get('q') || '');
    setCategory(p.get('category') || 'all');
    setEventFilter(p.get('event') || 'all');
    if (p.get('arrange') === 'event') setArrangeBy('event');
  }, [currentPath]);

  useEffect(() => {
    apiFetch<{ categories: Category[] }>('/api/categories')
      .then((res) => setCategories(res.categories || []))
      .catch(() => {});
    apiFetch<{ events: MarketplaceEvent[] }>('/api/events')
      .then((res) => setEvents(res.events || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (query.trim()) params.set('q', query.trim());
    if (category && category !== 'all') params.set('category', category);
    if (eventFilter && eventFilter !== 'all') params.set('event', eventFilter);
    if (format !== 'all') params.set('format', format);
    if (license !== 'all') params.set('license', license);
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (minRating) params.set('minRating', minRating);
    params.set('sort', sort);

    apiFetch<{ products: Product[] }>(`/api/products?${params.toString()}`)
      .then((res) => {
        if (active) setProducts(res.products || []);
      })
      .catch((err) => {
        if (active) notify(err instanceof Error ? err.message : 'Failed to load products.', 'error');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [query, category, eventFilter, format, license, minPrice, maxPrice, minRating, sort, notify]);

  const productsByEvent = useMemo(() => {
    const groups = new Map<string, Product[]>();
    for (const p of products) {
      const key = p.event_name?.trim() || 'Marketplace Showcase';
      const existing = groups.get(key) || [];
      existing.push(p);
      groups.set(key, existing);
    }
    return Array.from(groups.entries()).map(([eventName, items]) => ({
      eventName,
      items,
    }));
  }, [products]);

  const resetFilters = () => {
    setQuery('');
    setCategory('all');
    setEventFilter('all');
    setArrangeBy('product');
    setFormat('all');
    setLicense('all');
    setMinPrice('');
    setMaxPrice('');
    setMinRating('');
    setSort('popular');
    navigate('/shop');
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <SeoHead
        title="Marketplace — Browse Digital Products | ATOZ Market"
        description="Search and filter verified digital downloads including eBooks, music, videos, images, templates, graphics, and presets."
      />

      {/* Top Search & Sort Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white">
            Digital Product Marketplace
          </h1>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400 tabular-nums">
            {products.length} {products.length === 1 ? 'product' : 'products'} available for instant download
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, tag, creator..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div className="inline-flex rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
            <button
              type="button"
              onClick={() => setArrangeBy('product')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                arrangeBy === 'product'
                  ? 'bg-[#2B2BD6] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              By Product
            </button>
            <button
              type="button"
              onClick={() => setArrangeBy('event')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                arrangeBy === 'event'
                  ? 'bg-[#2B2BD6] text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Calendar className="w-3.5 h-3.5" />
              By Event
            </button>
          </div>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort products"
            className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm text-slate-800 dark:text-slate-100"
          >
            <option value="popular">Most Popular</option>
            <option value="title_asc">Product Name (A–Z)</option>
            <option value="newest">Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="rating">Highest Rated</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
          </button>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Filter Sidebar */}
        <aside
          className={`lg:col-span-3 space-y-6 ${
            mobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-5 space-y-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
                <Filter className="w-4 h-4 text-[#2B2BD6] dark:text-[#00C6B8]" />
                Refine Results
              </h2>
              <button
                type="button"
                onClick={resetFilters}
                className="text-xs font-semibold text-[#2B2BD6] dark:text-[#00C6B8] hover:underline"
              >
                Reset
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Event / Collection
              </label>
              <select
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              >
                <option value="all">All Events</option>
                {events.map((ev) => (
                  <option key={ev.event_name} value={ev.event_name}>
                    {ev.event_name} ({ev.product_count})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Category
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              >
                <option value="all">All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name} ({c.product_count})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                File Format
              </label>
              <select
                value={format}
                onChange={(e) => setFormat(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              >
                <option value="all">All Formats</option>
                <option value="PDF">PDF / eBooks & Docs</option>
                <option value="WAV">WAV / Lossless Audio</option>
                <option value="FLAC">FLAC / Lossless Audio</option>
                <option value="MP4">MP4 / Video</option>
                <option value="HTML">HTML / Templates & Slides</option>
                <option value="SVG">SVG / Graphics, Fonts & Icons</option>
                <option value="GLTF">GLTF / 3D Assets</option>
                <option value="XMP">XMP / Presets</option>
                <option value="JSON">JSON / Software</option>
                <option value="PPTX">PPTX / Presentations</option>
                <option value="OTF">OTF / Fonts</option>
                <option value="PNG">PNG / Artwork & Images</option>
                <option value="JPEG">JPEG / Artwork & Photos</option>
                <option value="WEBP">WEBP / Digital Art</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Price Range (USD)
              </label>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="number"
                  min="0"
                  placeholder="Min"
                  value={minPrice}
                  onChange={(e) => setMinPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm tabular-nums"
                />
                <input
                  type="number"
                  min="0"
                  placeholder="Max"
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                Minimum Rating
              </label>
              <select
                value={minRating}
                onChange={(e) => setMinRating(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              >
                <option value="">Any Rating</option>
                <option value="4.8">4.8★ & above</option>
                <option value="4.5">4.5★ & above</option>
                <option value="4.0">4.0★ & above</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1.5">
                License
              </label>
              <select
                value={license}
                onChange={(e) => setLicense(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm text-slate-900 dark:text-white"
              >
                <option value="all">All Licenses</option>
                <option value="Commercial">Commercial</option>
                <option value="Royalty-Free">Royalty-Free</option>
                <option value="Extended">Extended</option>
              </select>
            </div>
          </div>
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-9">
          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-80 rounded-2xl bg-slate-200/70 dark:bg-slate-800/60 animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="rounded-2xl bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 p-12 text-center">
              <X className="w-10 h-10 text-slate-400 mx-auto mb-3" />
              <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                No digital products match your filters
              </h3>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                Try clearing one of your filters or searching a broader keyword.
              </p>
              <button
                type="button"
                onClick={resetFilters}
                className="mt-4 px-5 py-2.5 rounded-xl bg-[#2B2BD6] text-white text-sm font-semibold"
              >
                Reset All Filters
              </button>
            </div>
          ) : arrangeBy === 'event' ? (
            <div className="space-y-10">
              {productsByEvent.map((group) => (
                <section key={group.eventName} className="space-y-4">
                  <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-2.5">
                    <div className="flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-[#2B2BD6] dark:text-[#00C6B8]" />
                      <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                        {group.eventName}
                      </h2>
                    </div>
                    <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      {group.items.length} {group.items.length === 1 ? 'product' : 'products'}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
                    {group.items.map((product) => (
                      <ProductCard key={product.id} product={product} />
                    ))}
                  </div>
                </section>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {products.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
