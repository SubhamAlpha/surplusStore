import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate, useSearchParams } from 'react-router-dom';
import { api, qs } from '../api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { inr } from '../utils';

const CATS = ['Shirts', 'T-Shirts', 'Bags', 'Backpacks', 'Accessories'];

function SearchBox() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const [q, setQ] = useState(params.get('search') || '');
  const [cat, setCat] = useState('');
  const [sugs, setSugs] = useState([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const box = useRef(null);

  useEffect(() => {
    if (q.trim().length < 2) { setSugs([]); return; }
    const t = setTimeout(() => {
      api.get(`/products/suggest${qs({ q })}`).then((d) => { setSugs(d.suggestions); setActive(-1); }).catch(() => {});
    }, 180);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const h = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);

  const submit = (e) => {
    e?.preventDefault();
    setOpen(false);
    nav(`/products${qs({ search: q.trim(), category: cat })}`);
  };

  const onKey = (e) => {
    if (!open || !sugs.length) return;
    if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(sugs.length - 1, a + 1)); }
    if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(-1, a - 1)); }
    if (e.key === 'Enter' && active >= 0) { e.preventDefault(); setOpen(false); nav(`/product/${sugs[active].slug}`); }
    if (e.key === 'Escape') setOpen(false);
  };

  return (
    <form className="search" onSubmit={submit} ref={box} role="search">
      <select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Search category">
        <option value="">All</option>
        {CATS.map((c) => <option key={c}>{c}</option>)}
      </select>
      <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} onKeyDown={onKey}
        placeholder="Search shirts, bags, brands…" aria-label="Search products" autoComplete="off" />
      <button type="submit" aria-label="Search">🔍</button>
      {open && sugs.length > 0 && (
        <ul className="suggest">
          {sugs.map((s, i) => (
            <li key={s._id} className={i === active ? 'on' : ''} onMouseEnter={() => setActive(i)}>
              <Link to={`/product/${s.slug}`} onClick={() => setOpen(false)}>
                <span className="dot" style={{ background: s.color?.hex }} />
                <span className="t">{s.title}</span>
                <span className="c">{s.category}</span>
                <span className="p">{inr(s.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

export default function Header() {
  const { user, logout } = useAuth();
  const { cart } = useCart();
  const nav = useNavigate();

  return (
    <header className="header">
      <div className="topbar">
        <Link to="/" className="logo" aria-label="SurplusKart home">
          <span className="logo-mark">S</span><span>surplus<b>kart</b></span>
        </Link>
        <SearchBox />
        <div className="acct">
          <div className="menu">
            <Link to={user ? '/account' : '/login'} className="hbtn">
              <small>Hello, {user ? user.name.split(' ')[0] : 'sign in'}</small>
              <strong>Account ▾</strong>
            </Link>
            <div className="menu-pop">
              {user ? (<>
                <Link to="/account">Your account</Link>
                <Link to="/orders">Your orders</Link>
                <Link to="/wishlist">Your wishlist</Link>
                {user.role === 'admin' && <Link to="/admin">Seller dashboard</Link>}
                <button onClick={() => { logout(); nav('/'); }}>Sign out</button>
              </>) : (<>
                <Link to="/login" className="pop-cta">Sign in</Link>
                <small>New customer? <Link to="/register">Start here.</Link></small>
              </>)}
            </div>
          </div>
          <Link to="/orders" className="hbtn hide-sm"><small>Returns</small><strong>&amp; Orders</strong></Link>
          <Link to="/cart" className="cartbtn" aria-label={`Cart with ${cart.count} items`}>
            <span className="cart-ico">🛒<b>{cart.count}</b></span><strong>Cart</strong>
          </Link>
        </div>
      </div>
      <nav className="subnav" aria-label="Categories">
        <NavLink to="/products" end>All products</NavLink>
        {CATS.map((c) => <NavLink key={c} to={`/products?category=${encodeURIComponent(c)}`}>{c}</NavLink>)}
        <NavLink to="/products?sort=discount&inStock=true">Today's deals</NavLink>
        <NavLink to="/products?condition=Like%20new,Gently%20used,Used">Pre-loved</NavLink>
        <span className="subnav-note">Free delivery over ₹999 · Cash on delivery available</span>
      </nav>
    </header>
  );
}
