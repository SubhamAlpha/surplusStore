import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api';
import ProductImage, { VARIANTS } from '../components/ProductImage';
import ProductCard from '../components/ProductCard';
import Price from '../components/Price';
import Stars from '../components/Stars';
import Spinner from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { addDays, dateFmt, SIZE_ORDER } from '../utils';

const SIZE_CHART = [['S', '38', '27.5', '18'], ['M', '40', '28.5', '19'], ['L', '42', '29.5', '20'], ['XL', '44', '30.5', '21'], ['XXL', '46', '31.5', '22']];

function Gallery({ product }) {
  const [view, setView] = useState('front');
  const [zoom, setZoom] = useState(null);
  const move = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    setZoom({ x: ((e.clientX - r.left) / r.width) * 100, y: ((e.clientY - r.top) / r.height) * 100 });
  };
  return (
    <div className="gallery">
      <div className="thumbs">
        {VARIANTS.map((v) => (
          <button key={v} className={view === v ? 'on' : ''} onMouseEnter={() => setView(v)} onClick={() => setView(v)} aria-label={`${v} view`}>
            <ProductImage product={product} variant={v} />
          </button>
        ))}
      </div>
      <div className="stage" onMouseMove={move} onMouseLeave={() => setZoom(null)}>
        <div className="stage-inner" style={zoom ? { transform: 'scale(1.9)', transformOrigin: `${zoom.x}% ${zoom.y}%` } : undefined}>
          <ProductImage product={product} variant={view} />
        </div>
        <span className="stage-hint">Hover to zoom</span>
      </div>
    </div>
  );
}

function ReviewSection({ product, onChange }) {
  const { user } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ rating: 5, title: '', comment: '' });
  const [busy, setBusy] = useState(false);
  const dist = [5, 4, 3, 2, 1].map((n) => ({ n, c: product.reviews.filter((r) => r.rating === n).length }));
  const mine = user && product.reviews.some((r) => r.user === user.id);

  const submit = async (e) => {
    e.preventDefault(); setBusy(true);
    try { const d = await api.post(`/products/${product._id}/reviews`, form); onChange(d.product); toast('Thanks for your review!'); setForm({ rating: 5, title: '', comment: '' }); }
    catch (err) { toast(err.message, 'error'); } finally { setBusy(false); }
  };
  const remove = async (id) => { const d = await api.del(`/products/${product._id}/reviews/${id}`); onChange(d.product); };

  return (
    <section className="panel reviews" id="reviews">
      <h2>Customer reviews</h2>
      <div className="rev-grid">
        <div className="rev-sum">
          <div className="big">{product.rating || '–'} <small>out of 5</small></div>
          <Stars value={product.rating} count={`${product.numReviews} ratings`} size={20} />
          {dist.map(({ n, c }) => (
            <div className="bar-row" key={n}><span>{n} star</span><div className="bar"><i style={{ width: `${product.numReviews ? (c / product.numReviews) * 100 : 0}%` }} /></div><span>{product.numReviews ? Math.round((c / product.numReviews) * 100) : 0}%</span></div>
          ))}
          {user && !mine ? (
            <form className="rev-form" onSubmit={submit}>
              <h4>Write a review</h4>
              <div className="rate-pick" role="radiogroup" aria-label="Rating">{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} className={n <= form.rating ? 'on' : ''} onClick={() => setForm({ ...form, rating: n })} aria-label={`${n} stars`}>★</button>)}</div>
              <input placeholder="Headline" maxLength={100} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} />
              <textarea placeholder="What did you like or dislike?" rows={3} maxLength={1000} value={form.comment} onChange={(e) => setForm({ ...form, comment: e.target.value })} />
              <button className="btn btn-primary" disabled={busy}>Submit</button>
            </form>
          ) : !user ? <p className="muted"><Link to="/login" state={{ from: `/product/${product.slug}` }}>Sign in</Link> to write a review.</p> : <p className="muted">You have reviewed this product.</p>}
        </div>
        <div className="rev-list">
          {product.reviews.length === 0 && <p className="muted">No reviews yet. Be the first to review.</p>}
          {product.reviews.map((r) => (
            <article key={r._id} className="rev">
              <div className="rev-who"><span className="avatar">{r.name[0]}</span>{r.name}</div>
              <div className="rev-head"><Stars value={r.rating} size={14} /><b>{r.title}</b></div>
              <small className="muted">Reviewed on {dateFmt(r.createdAt)} {r.verifiedPurchase && <span className="verified">Verified Purchase</span>}</small>
              <p>{r.comment}</p>
              {user && (user.id === r.user || user.role === 'admin') && <button className="link" onClick={() => remove(r._id)}>Delete</button>}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function ProductDetail() {
  const { slug } = useParams();
  const nav = useNavigate();
  const { user, wishlist, toggleWishlist } = useAuth();
  const { add, busy } = useCart();
  const toast = useToast();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [size, setSize] = useState('');
  const [qty, setQty] = useState(1);
  const [sizeErr, setSizeErr] = useState(false);
  const [chart, setChart] = useState(false);

  useEffect(() => {
    setData(null); setSize(''); setQty(1); setError(''); window.scrollTo({ top: 0 });
    api.get(`/products/${slug}`).then(setData).catch((e) => setError(e.message));
  }, [slug]);

  const product = data?.product;
  const sizes = useMemo(() => (product ? [...product.sizes].sort((a, b) => SIZE_ORDER.indexOf(a.label) - SIZE_ORDER.indexOf(b.label)) : []), [product]);
  const oneSize = sizes.length === 1 && sizes[0].label === 'One Size';
  useEffect(() => { if (oneSize && sizes[0].stock > 0) setSize('One Size'); }, [oneSize, sizes]);

  if (error) return <div className="page"><div className="alert alert-err">{error}</div><Link to="/products" className="btn btn-primary">Back to shop</Link></div>;
  if (!product) return <Spinner />;

  const chosen = sizes.find((s) => s.label === size);
  const total = sizes.reduce((n, s) => n + s.stock, 0);
  const maxQty = Math.min(10, chosen?.stock || 1);
  const apparel = ['Shirts', 'T-Shirts'].includes(product.category);
  const wished = wishlist.includes(product._id);

  const need = () => { if (!size) { setSizeErr(true); toast('Please select a size', 'error'); return false; } return true; };
  const addToCart = async () => {
    if (!need()) return;
    try { await add(product, size, qty); toast(`Added to cart: ${product.title} (${size})`); } catch (e) { toast(e.message, 'error'); }
  };
  const buyNow = () => { if (!need()) return; nav(`/checkout?buy=${product._id}&size=${encodeURIComponent(size)}&qty=${qty}`); };
  const wish = async () => {
    if (!user) return nav('/login', { state: { from: `/product/${product.slug}`, msg: 'Sign in to save items to your wishlist' } });
    const on = await toggleWishlist(product._id); toast(on ? 'Added to wishlist' : 'Removed from wishlist', 'info');
  };

  return (
    <div className="page pdp">
      <nav className="crumbs"><Link to="/">Home</Link> › <Link to={`/products?category=${encodeURIComponent(product.category)}`}>{product.category}</Link> › <span>{product.title}</span></nav>

      <div className="pdp-main">
        <Gallery product={product} />

        <div className="pdp-info">
          <div className="brand-line">Brand: <Link to={`/products?search=${encodeURIComponent(product.brand)}`}>{product.brand}</Link></div>
          <h1>{product.title}</h1>
          <a href="#reviews" className="rating-line"><Stars value={product.rating} count={`${product.numReviews} ratings`} /></a>
          <hr />
          <Price product={product} large />
          <small className="muted">Inclusive of all taxes · {product.price < 999 ? 'Free delivery on orders over ₹999' : 'FREE delivery'}</small>

          <div className="meta-chips">
            <span className={`cond cond-${product.condition.split(' ')[0].toLowerCase()}`}>{product.condition}</span>
            <span className="chip-static"><i className="swatch" style={{ background: product.color?.hex }} />{product.color?.name}</span>
          </div>

          <div className={`sizes ${sizeErr ? 'err' : ''}`}>
            <div className="sizes-head"><b>{oneSize ? 'Size' : 'Select size'}{size && !oneSize ? `: ${size}` : ''}</b>{apparel && <button className="link" onClick={() => setChart(true)}>Size chart</button>}</div>
            <div className="size-grid">
              {sizes.map((s) => (
                <button key={s.label} disabled={s.stock === 0} className={`size ${size === s.label ? 'on' : ''}`} onClick={() => { setSize(s.label); setSizeErr(false); setQty(1); }} aria-pressed={size === s.label} title={s.stock === 0 ? 'Out of stock' : s.stock <= 2 ? `Only ${s.stock} left` : ''}>
                  {s.label}{s.stock > 0 && s.stock <= 2 && <i>{s.stock} left</i>}
                </button>
              ))}
            </div>
            {sizeErr && <div className="err-msg">Please choose a size to continue</div>}
          </div>

          <ul className="bullets">{product.highlights.map((h, i) => <li key={i}>{h}</li>)}</ul>
        </div>

        <aside className="buybox">
          <Price product={product} large />
          <div className="deliver">FREE delivery <b>{addDays(4)}</b>. <br />Order within 6 hrs for fastest dispatch.</div>
          {total === 0 ? <div className="stock out">Currently unavailable</div> : chosen && chosen.stock <= 3 ? <div className="stock low">Only {chosen.stock} left in stock</div> : <div className="stock in">In stock</div>}
          <label className="qty">Quantity:
            <select value={qty} onChange={(e) => setQty(Number(e.target.value))} disabled={!chosen}>{Array.from({ length: maxQty }, (_, i) => <option key={i + 1}>{i + 1}</option>)}</select>
          </label>
          <button className="btn btn-cart btn-block" onClick={addToCart} disabled={total === 0 || busy}>Add to Cart</button>
          <button className="btn btn-buy btn-block" onClick={buyNow} disabled={total === 0}>Buy Now</button>
          <ul className="trust"><li>🔒 Secure transaction</li><li>↩ 7-day easy returns</li><li>✔ Inspected before dispatch</li><li>Sold by <b>SurplusKart</b></li></ul>
          <button className="btn btn-ghost btn-block" onClick={wish}>{wished ? '♥ Saved to wishlist' : '♡ Add to wishlist'}</button>
        </aside>
      </div>

      <section className="panel about">
        <h2>Product details</h2>
        <p>{product.description}</p>
        <table className="spec"><tbody>
          {[['Brand', product.brand], ['Category', product.category], ['Condition', product.condition], ['Colour', product.color?.name], ['Material', product.details?.material], ['Fit / capacity', product.details?.fit], ['Care', product.details?.care], ['Country of origin', product.details?.origin]].filter(([, v]) => v).map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}
        </tbody></table>
        <div className="grade-note"><b>How we grade:</b> <em>New with tags</em> – unworn surplus. <em>Like new</em> – tried or worn once. <em>Gently used</em> – light signs of use. <em>Used</em> – visible wear, priced accordingly.</div>
      </section>

      <ReviewSection product={product} onChange={(p) => setData({ ...data, product: p })} />

      {data.related.length > 0 && (
        <section className="panel"><h2>Customers also viewed</h2><div className="grid grid-6">{data.related.map((p) => <ProductCard key={p._id} product={p} />)}</div></section>
      )}

      {chart && (
        <div className="pl-backdrop" onClick={() => setChart(false)} role="dialog" aria-modal="true" aria-label="Size chart">
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <button className="pl-x dark" onClick={() => setChart(false)} aria-label="Close">×</button>
            <h3>Size chart (inches)</h3>
            <table className="spec"><thead><tr><th>Size</th><th>Chest</th><th>Length</th><th>Shoulder</th></tr></thead><tbody>{SIZE_CHART.map((r) => <tr key={r[0]}>{r.map((c, i) => (i ? <td key={i}>{c}</td> : <th key={i}>{c}</th>))}</tr>)}</tbody></table>
            <p className="muted">Measurements are of the garment. If you are between sizes, choose the larger one.</p>
          </div>
        </div>
      )}
    </div>
  );
}
