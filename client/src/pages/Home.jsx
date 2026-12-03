import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { api, qs } from '../api';
import ProductCard from '../components/ProductCard';
import ProductImage from '../components/ProductImage';
import Spinner from '../components/Spinner';
import { inr } from '../utils';

const SLIDES = [
  { tag: 'Export surplus', h: 'Brand-quality shirts at surplus prices', p: 'Overruns and unworn stock from export orders. Up to 70% off M.R.P.', to: '/products?category=Shirts&sort=discount', cta: 'Shop shirts', pick: 'Oxford', bg: 'linear-gradient(120deg,#16324a,#2b5f86)' },
  { tag: 'Pre-loved bags', h: 'Good bags deserve a second life', p: 'Inspected, cleaned and honestly graded. Leather, canvas and more.', to: '/products?category=Bags', cta: 'Shop bags', pick: 'Messenger', bg: 'linear-gradient(120deg,#3b2a1c,#7a5232)' },
  { tag: 'Everyday carry', h: 'Backpacks for work, trails and travel', p: 'Laptop-ready and trek-ready packs from overstocked importers.', to: '/products?category=Backpacks', cta: 'Shop backpacks', pick: 'Hiking', bg: 'linear-gradient(120deg,#1d3b2a,#3f7b57)' },
];

function Row({ title, link, products }) {
  const ref = useRef(null);
  const by = (d) => ref.current?.scrollBy({ left: d * ref.current.clientWidth * 0.85, behavior: 'smooth' });
  if (!products.length) return null;
  return (
    <section className="panel">
      <div className="panel-head"><h2>{title}</h2>{link && <Link to={link}>See all</Link>}</div>
      <div className="row-wrap">
        <button className="row-arrow l" onClick={() => by(-1)} aria-label="Scroll left">‹</button>
        <div className="row" ref={ref}>{products.map((p) => <div className="row-item" key={p._id}><ProductCard product={p} /></div>)}</div>
        <button className="row-arrow r" onClick={() => by(1)} aria-label="Scroll right">›</button>
      </div>
    </section>
  );
}

export default function Home() {
  const [slide, setSlide] = useState(0);
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get(`/products${qs({ sort: 'discount', limit: 10, inStock: true })}`),
      api.get(`/products${qs({ featured: true, limit: 10 })}`),
      api.get(`/products${qs({ category: ['Bags', 'Backpacks'], condition: ['Like new', 'Gently used', 'Used'], limit: 10 })}`),
      api.get(`/products${qs({ sort: 'newest', limit: 10 })}`),
      api.get('/products?limit=48'),
    ]).then(([deals, featured, preloved, fresh, all]) => setData({ deals: deals.products, featured: featured.products, preloved: preloved.products, fresh: fresh.products, all: all.products, facets: all.facets }))
      .catch((e) => setError(e.message));
  }, []);

  useEffect(() => {
    const t = setInterval(() => setSlide((s) => (s + 1) % SLIDES.length), 6000);
    return () => clearInterval(t);
  }, []);

  if (error) return <div className="page"><div className="alert alert-err">{error}</div></div>;
  if (!data) return <Spinner />;
  const s = SLIDES[slide];
  const pick = (k) => data.all.find((p) => p.title.includes(k)) || data.all[0];
  const tile = (cat, k) => ({ cat, p: data.all.find((x) => x.category === cat && (!k || x.title.includes(k))) || data.all[0] });
  const tiles = [tile('Shirts', 'Oxford'), tile('T-Shirts', 'Polo'), tile('Bags', 'Messenger'), tile('Backpacks', 'Hiking')];

  return (
    <div className="home">
      <section className="hero" style={{ background: s.bg }}>
        <div className="hero-in">
          <div className="hero-copy" key={slide}>
            <span className="hero-tag">{s.tag}</span>
            <h1>{s.h}</h1>
            <p>{s.p}</p>
            <Link className="btn btn-accent btn-lg" to={s.to}>{s.cta} →</Link>
          </div>
          <div className="hero-art" key={`a${slide}`}><ProductImage product={pick(s.pick)} /></div>
        </div>
        <div className="hero-dots">{SLIDES.map((_, i) => <button key={i} className={i === slide ? 'on' : ''} onClick={() => setSlide(i)} aria-label={`Slide ${i + 1}`} />)}</div>
        <div className="hero-fade" />
      </section>

      <div className="home-grid">
        <div className="tiles">
          {tiles.map(({ cat, p }) => (
            <Link to={`/products?category=${encodeURIComponent(cat)}`} className="tile" key={cat}>
              <h3>{cat}</h3>
              <div className="tile-img"><ProductImage product={p} /></div>
              <span>Shop {cat.toLowerCase()}</span>
            </Link>
          ))}
          <div className="tile tile-info">
            <h3>Why surplus?</h3>
            <ul>
              <li>✔ Genuine export overruns</li>
              <li>✔ Every item inspected</li>
              <li>✔ Condition graded honestly</li>
              <li>✔ Free delivery over ₹999</li>
              <li>✔ 7-day easy returns</li>
            </ul>
            <Link to="/register" className="btn btn-primary btn-block">Create free account</Link>
          </div>
          <div className="tile tile-promo">
            <h3>Coupons</h3>
            <p><b>WELCOME10</b> – 10% off (max ₹300)</p>
            <p><b>SURPLUS50</b> – ₹50 off above {inr(499)}</p>
            <small>Apply at checkout</small>
          </div>
        </div>

        <Row title="Today's deals" link="/products?sort=discount&inStock=true" products={data.deals} />
        <Row title="Best sellers" link="/products" products={data.featured} />
        <Row title="Pre-loved bags & backpacks" link="/products?condition=Like%20new,Gently%20used,Used" products={data.preloved} />
        <Row title="New arrivals" link="/products?sort=newest" products={data.fresh} />
      </div>
    </div>
  );
}
