import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import ProductImage from './ProductImage';
import Stars from './Stars';
import Price from './Price';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { discountPct, SIZE_ORDER } from '../utils';

export default function ProductCard({ product }) {
  const [hover, setHover] = useState(false);
  const { user, wishlist, toggleWishlist } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const off = discountPct(product);
  const wished = wishlist.includes(product._id);
  const total = product.sizes.reduce((n, s) => n + s.stock, 0);
  const sizes = [...product.sizes].sort((a, b) => SIZE_ORDER.indexOf(a.label) - SIZE_ORDER.indexOf(b.label));

  const onWish = async (e) => {
    e.preventDefault(); e.stopPropagation();
    if (!user) { nav('/login', { state: { from: '/wishlist', msg: 'Sign in to save items to your wishlist' } }); return; }
    const added = await toggleWishlist(product._id).catch(() => null);
    if (added !== null) toast(added ? 'Added to wishlist' : 'Removed from wishlist', 'info');
  };

  return (
    <Link to={`/product/${product.slug}`} className="card" onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}>
      <div className="card-img">
        <ProductImage product={product} variant={hover ? 'back' : 'front'} />
        {off >= 1 && <span className="badge badge-off">{off}% off</span>}
        {total === 0 && <span className="badge badge-out">Sold out</span>}
        <button className={`heart ${wished ? 'on' : ''}`} onClick={onWish} aria-label={wished ? 'Remove from wishlist' : 'Add to wishlist'}>{wished ? '♥' : '♡'}</button>
      </div>
      <div className="card-body">
        <div className="card-brand">{product.brand} · <span className={`cond cond-${product.condition.split(' ')[0].toLowerCase()}`}>{product.condition}</span></div>
        <h3 className="card-title">{product.title}</h3>
        <Stars value={product.rating} count={product.numReviews} size={14} />
        <Price product={product} />
        {product.sizes[0].label !== 'One Size' && (
          <div className="card-sizes">{sizes.map((s) => <span key={s.label} className={s.stock ? '' : 'na'}>{s.label}</span>)}</div>
        )}
        {total > 0 && total <= 4 && <div className="low">Only {total} left</div>}
      </div>
    </Link>
  );
}
