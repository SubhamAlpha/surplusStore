import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, qs } from '../api';
import ProductCard from '../components/ProductCard';
import Pagination from '../components/Pagination';
import Spinner from '../components/Spinner';
import Stars from '../components/Stars';
import { SIZE_ORDER } from '../utils';

const CONDITIONS = ['New with tags', 'Like new', 'Gently used', 'Used'];
const SORTS = [['relevance', 'Featured'], ['price_asc', 'Price: Low to High'], ['price_desc', 'Price: High to Low'], ['discount', 'Biggest discount'], ['rating', 'Avg. customer review'], ['newest', 'Newest arrivals']];
const csv = (v) => (v ? v.split(',').filter(Boolean) : []);

export default function Products() {
  const [params, setParams] = useSearchParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [price, setPrice] = useState({ min: params.get('minPrice') || '', max: params.get('maxPrice') || '' });
  const [showFilters, setShowFilters] = useState(false);

  const get = (k) => params.get(k) || '';
  const selected = { category: csv(get('category')), size: csv(get('size')), condition: csv(get('condition')) };

  useEffect(() => {
    setLoading(true);
    const query = { search: get('search'), category: get('category'), size: get('size'), condition: get('condition'), minPrice: get('minPrice'), maxPrice: get('maxPrice'), rating: get('rating'), inStock: get('inStock'), sort: get('sort'), page: get('page'), limit: 12 };
    api.get(`/products${qs(query)}`).then((d) => { setData(d); setError(''); }).catch((e) => setError(e.message)).finally(() => setLoading(false));
    window.scrollTo({ top: 0 });
    setPrice({ min: get('minPrice'), max: get('maxPrice') });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const set = (patch) => {
    const next = new URLSearchParams(params);
    Object.entries(patch).forEach(([k, v]) => { if (v === '' || v === null || v === undefined || (Array.isArray(v) && !v.length)) next.delete(k); else next.set(k, Array.isArray(v) ? v.join(',') : v); });
    if (!('page' in patch)) next.delete('page');
    setParams(next);
  };
  const toggle = (key, val) => { const cur = selected[key]; set({ [key]: cur.includes(val) ? cur.filter((x) => x !== val) : [...cur, val] }); };
  const applyPrice = (e) => { e.preventDefault(); set({ minPrice: price.min, maxPrice: price.max }); };
  const clearAll = () => setParams(get('search') ? { search: get('search') } : {});
  const active = ['category', 'size', 'condition', 'minPrice', 'maxPrice', 'rating', 'inStock'].some((k) => get(k));

  const title = get('search') ? `Results for “${get('search')}”` : selected.category.length === 1 ? selected.category[0] : 'All products';

  return (
    <div className="page listing">
      <button className="btn btn-ghost filter-toggle" onClick={() => setShowFilters((s) => !s)}>{showFilters ? 'Hide filters' : 'Filters & sort'}</button>
      <aside className={`filters ${showFilters ? 'open' : ''}`} aria-label="Filters">
        <div className="f-head"><h3>Filters</h3>{active && <button className="link" onClick={clearAll}>Clear all</button>}</div>

        <div className="f-group"><h4>Category</h4>
          {(data?.facets.categories || []).map((c) => (
            <label key={c.name} className="check"><input type="checkbox" checked={selected.category.includes(c.name)} onChange={() => toggle('category', c.name)} />{c.name} <em>({c.count})</em></label>
          ))}
        </div>

        <div className="f-group"><h4>Size</h4>
          <div className="chips">
            {[...(data?.facets.sizes || [])].sort((a, b) => SIZE_ORDER.indexOf(a) - SIZE_ORDER.indexOf(b)).map((s) => (
              <button key={s} className={`chip ${selected.size.includes(s) ? 'on' : ''}`} onClick={() => toggle('size', s)} aria-pressed={selected.size.includes(s)}>{s}</button>
            ))}
          </div>
        </div>

        <div className="f-group"><h4>Condition</h4>
          {CONDITIONS.map((c) => <label key={c} className="check"><input type="checkbox" checked={selected.condition.includes(c)} onChange={() => toggle('condition', c)} />{c}</label>)}
        </div>

        <div className="f-group"><h4>Price</h4>
          <div className="quick">
            {[['Under ₹500', '', 500], ['₹500 – ₹1,000', 500, 1000], ['₹1,000 – ₹2,000', 1000, 2000], ['Over ₹2,000', 2000, '']].map(([l, a, b]) => (
              <button key={l} className="link" onClick={() => set({ minPrice: a, maxPrice: b })}>{l}</button>
            ))}
          </div>
          <form className="price-in" onSubmit={applyPrice}>
            <input type="number" min="0" placeholder="Min" value={price.min} onChange={(e) => setPrice({ ...price, min: e.target.value })} aria-label="Minimum price" />
            <input type="number" min="0" placeholder="Max" value={price.max} onChange={(e) => setPrice({ ...price, max: e.target.value })} aria-label="Maximum price" />
            <button className="btn btn-sm">Go</button>
          </form>
        </div>

        <div className="f-group"><h4>Customer reviews</h4>
          {[4, 3].map((r) => (
            <button key={r} className={`rating-opt ${get('rating') === String(r) ? 'on' : ''}`} onClick={() => set({ rating: get('rating') === String(r) ? '' : r })}><Stars value={r} size={15} /> &amp; up</button>
          ))}
        </div>

        <div className="f-group"><label className="check"><input type="checkbox" checked={get('inStock') === 'true'} onChange={(e) => set({ inStock: e.target.checked ? 'true' : '' })} />Hide sold out items</label></div>
      </aside>

      <section className="results">
        <div className="results-bar">
          <div><h1>{title}</h1>{data && <small>{data.total} {data.total === 1 ? 'result' : 'results'}</small>}</div>
          <label className="sort">Sort by <select value={get('sort') || 'relevance'} onChange={(e) => set({ sort: e.target.value === 'relevance' ? '' : e.target.value })}>{SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
        </div>

        {active && (
          <div className="pills">
            {[...selected.category.map((v) => ['category', v]), ...selected.size.map((v) => ['size', `Size ${v}`, v]), ...selected.condition.map((v) => ['condition', v])].map(([k, label, raw]) => (
              <button key={k + label} className="pill" onClick={() => toggle(k, raw || label)}>{label} ✕</button>
            ))}
            {(get('minPrice') || get('maxPrice')) && <button className="pill" onClick={() => set({ minPrice: '', maxPrice: '' })}>₹{get('minPrice') || 0} – {get('maxPrice') ? `₹${get('maxPrice')}` : 'any'} ✕</button>}
            {get('rating') && <button className="pill" onClick={() => set({ rating: '' })}>{get('rating')}★ &amp; up ✕</button>}
            {get('inStock') && <button className="pill" onClick={() => set({ inStock: '' })}>In stock ✕</button>}
          </div>
        )}

        {error && <div className="alert alert-err">{error}</div>}
        {loading && !data ? <Spinner /> : (
          <>
            <div className={`grid ${loading ? 'dim' : ''}`}>{data?.products.map((p) => <ProductCard key={p._id} product={p} />)}</div>
            {data && data.products.length === 0 && (
              <div className="empty"><h3>No results found</h3><p>Try removing a filter or searching for something else like “shirt” or “backpack”.</p><button className="btn btn-primary" onClick={clearAll}>Clear filters</button> <Link className="btn btn-ghost" to="/products">Browse all</Link></div>
            )}
            {data && <Pagination page={data.page} pages={data.pages} onChange={(p) => set({ page: p })} />}
          </>
        )}
      </section>
    </div>
  );
}
