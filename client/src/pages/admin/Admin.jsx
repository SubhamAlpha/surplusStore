import { useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useNavigate, useParams } from 'react-router-dom';
import { api } from '../../api';
import ProductImage from '../../components/ProductImage';
import Spinner from '../../components/Spinner';
import { useToast } from '../../context/ToastContext';
import { dateFmt, inr, STATUS_LABEL } from '../../utils';

function Overview() {
  const [s, setS] = useState(null);
  useEffect(() => { api.get('/admin/stats').then(setS); }, []);
  if (!s) return <Spinner />;
  return (
    <>
      <div className="kpis">
        {[['Revenue (paid)', inr(s.revenue)], ['Orders', s.orders], ['Customers', s.customers], ['Products', s.products]].map(([k, v]) => <div className="kpi" key={k}><small>{k}</small><b>{v}</b></div>)}
      </div>
      <div className="two">
        <div className="panel"><h3>Top selling</h3>{s.topSelling.length === 0 && <p className="muted">No sales yet.</p>}<table className="tbl"><tbody>{s.topSelling.map((p) => <tr key={p._id}><td><Link to={`/product/${p.slug}`}>{p.title}</Link></td><td>{p.sold} sold</td></tr>)}</tbody></table></div>
        <div className="panel"><h3>Low stock</h3>{s.lowStock.length === 0 && <p className="muted">All good.</p>}<table className="tbl"><tbody>{s.lowStock.map((p) => <tr key={p._id}><td>{p.title}</td><td className="red">{p.sizes.filter((z) => z.stock <= 2).map((z) => `${z.label}: ${z.stock}`).join(', ')}</td></tr>)}</tbody></table></div>
      </div>
    </>
  );
}

function ProductList() {
  const [list, setList] = useState(null);
  const toast = useToast();
  const load = () => api.get('/products?limit=48&sort=newest').then((d) => setList(d.products));
  useEffect(() => { load(); }, []);
  const del = async (p) => { if (!window.confirm(`Delete “${p.title}”?`)) return; await api.del(`/products/${p._id}`); toast('Product deleted', 'info'); load(); };
  if (!list) return <Spinner />;
  return (
    <div className="panel">
      <div className="panel-head"><h3>Products ({list.length})</h3><Link to="/admin/products/new" className="btn btn-primary btn-sm">+ Add product</Link></div>
      <div className="tbl-wrap"><table className="tbl">
        <thead><tr><th></th><th>Title</th><th>Category</th><th>Price</th><th>Stock</th><th>Sold</th><th></th></tr></thead>
        <tbody>{list.map((p) => (
          <tr key={p._id}><td className="thumb"><ProductImage product={p} /></td><td><Link to={`/product/${p.slug}`}>{p.title}</Link><br /><small className="muted">{p.brand} · {p.condition}</small></td><td>{p.category}</td><td>{inr(p.price)}</td>
            <td>{p.sizes.map((s) => <span key={s.label} className={`stk ${s.stock === 0 ? 'z' : s.stock <= 2 ? 'l' : ''}`}>{s.label}:{s.stock}</span>)}</td><td>{p.sold}</td>
            <td className="nowrap"><Link className="link" to={`/admin/products/${p._id}`}>Edit</Link> · <button className="link red" onClick={() => del(p)}>Delete</button></td></tr>
        ))}</tbody></table></div>
    </div>
  );
}

const BLANK = { title: '', brand: '', category: 'Shirts', condition: 'New with tags', price: '', mrp: '', color: { name: '', hex: '#3b6ea5' }, description: '', highlights: '', material: '', fit: '', care: '', origin: 'India', sizes: [{ label: 'M', stock: 5 }], featured: false, images: '' };
const PRESETS = { Apparel: ['S', 'M', 'L', 'XL', 'XXL'].map((l) => ({ label: l, stock: 5 })), 'One size': [{ label: 'One Size', stock: 5 }] };

function ProductForm() {
  const { id } = useParams();
  const nav = useNavigate();
  const toast = useToast();
  const [f, setF] = useState(id ? null : BLANK);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (!id) return;
    api.get(`/products/${id}`).then(({ product: p }) => setF({ ...BLANK, ...p, price: p.price, mrp: p.mrp, highlights: (p.highlights || []).join('\n'), material: p.details?.material || '', fit: p.details?.fit || '', care: p.details?.care || '', origin: p.details?.origin || '', images: (p.images || []).join(', ') }));
  }, [id]);
  if (!f) return <Spinner />;
  const up = (k, v) => setF({ ...f, [k]: v });
  const setSize = (i, patch) => up('sizes', f.sizes.map((s, j) => (j === i ? { ...s, ...patch } : s)));

  const submit = async (e) => {
    e.preventDefault(); setBusy(true); setErrors({});
    const body = {
      title: f.title, brand: f.brand, category: f.category, condition: f.condition, price: Number(f.price), mrp: Number(f.mrp), color: f.color, description: f.description,
      highlights: f.highlights.split('\n').map((s) => s.trim()).filter(Boolean),
      details: { material: f.material, fit: f.fit, care: f.care, origin: f.origin },
      sizes: f.sizes.filter((s) => s.label.trim()).map((s) => ({ label: s.label.trim(), stock: Number(s.stock) || 0 })),
      featured: !!f.featured,
      images: f.images.split(',').map((s) => s.trim()).filter(Boolean),
    };
    try {
      if (id) await api.put(`/products/${id}`, body); else await api.post('/products', body);
      toast(id ? 'Product updated' : 'Product created'); nav('/admin/products');
    } catch (err) { setErrors(err.details || {}); toast(err.message, 'error'); } finally { setBusy(false); }
  };
  const T = (k, label, props = {}) => <label className={`field ${errors[k] ? 'err' : ''}`}>{label}<input value={f[k]} onChange={(e) => up(k, e.target.value)} {...props} />{errors[k] && <span className="err-msg">{errors[k]}</span>}</label>;

  return (
    <form className="panel pform" onSubmit={submit}>
      <h3>{id ? 'Edit product' : 'Add a product'}</h3>
      <div className="two">
        <div>
          {T('title', 'Title', { required: true, maxLength: 140 })}
          {T('brand', 'Brand', { required: true })}
          <div className="row2">
            <label className="field">Category<select value={f.category} onChange={(e) => up('category', e.target.value)}>{['Shirts', 'T-Shirts', 'Bags', 'Backpacks', 'Accessories'].map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="field">Condition<select value={f.condition} onChange={(e) => up('condition', e.target.value)}>{['New with tags', 'Like new', 'Gently used', 'Used'].map((c) => <option key={c}>{c}</option>)}</select></label>
          </div>
          <div className="row2">{T('price', 'Selling price (₹)', { type: 'number', min: 1, required: true })}{T('mrp', 'M.R.P. (₹)', { type: 'number', min: 1, required: true })}</div>
          <div className="row2">
            <label className="field">Colour name<input value={f.color.name} onChange={(e) => up('color', { ...f.color, name: e.target.value })} /></label>
            <label className="field">Colour<input type="color" value={f.color.hex} onChange={(e) => up('color', { ...f.color, hex: e.target.value })} /></label>
          </div>
          <label className="field">Photo URLs (optional, comma separated; an illustration is drawn if empty)<input value={f.images} onChange={(e) => up('images', e.target.value)} placeholder="https://…" /></label>
        </div>
        <div>
          <label className={`field ${errors.description ? 'err' : ''}`}>Description<textarea rows={4} required value={f.description} onChange={(e) => up('description', e.target.value)} /></label>
          <label className="field">Highlights (one per line)<textarea rows={4} value={f.highlights} onChange={(e) => up('highlights', e.target.value)} /></label>
          <div className="row2">{T('material', 'Material')}{T('fit', 'Fit / capacity')}</div>
          <div className="row2">{T('care', 'Care')}{T('origin', 'Origin')}</div>
        </div>
      </div>
      <div className="sizes-ed">
        <div className="sizes-head"><b>Sizes &amp; stock</b>{Object.entries(PRESETS).map(([k, v]) => <button type="button" key={k} className="link" onClick={() => up('sizes', v)}>Use {k}</button>)}</div>
        {errors.sizes && <span className="err-msg">{errors.sizes}</span>}
        {f.sizes.map((s, i) => (
          <div className="size-row" key={i}>
            <input value={s.label} onChange={(e) => setSize(i, { label: e.target.value })} placeholder="Size" aria-label="Size label" />
            <input type="number" min="0" value={s.stock} onChange={(e) => setSize(i, { stock: e.target.value })} aria-label="Stock" />
            <button type="button" className="link red" onClick={() => up('sizes', f.sizes.filter((_, j) => j !== i))}>Remove</button>
          </div>
        ))}
        <button type="button" className="link" onClick={() => up('sizes', [...f.sizes, { label: '', stock: 1 }])}>+ Add size</button>
      </div>
      <label className="check"><input type="checkbox" checked={f.featured} onChange={(e) => up('featured', e.target.checked)} /> Feature on home page</label>
      <div className="actions"><Link to="/admin/products" className="btn btn-ghost">Cancel</Link><button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save product'}</button></div>
    </form>
  );
}

function OrdersAdmin() {
  const [orders, setOrders] = useState(null);
  const toast = useToast();
  const load = () => api.get('/admin/orders').then((d) => setOrders(d.orders));
  useEffect(() => { load(); }, []);
  const setStatus = async (o, status) => { try { await api.put(`/admin/orders/${o._id}/status`, { status }); toast(`Order marked ${STATUS_LABEL[status]}`); load(); } catch (e) { toast(e.message, 'error'); } };
  if (!orders) return <Spinner />;
  return (
    <div className="panel"><h3>Orders ({orders.length})</h3>
      {orders.length === 0 && <p className="muted">No orders yet. Place one from the storefront!</p>}
      <div className="tbl-wrap"><table className="tbl"><thead><tr><th>Order</th><th>Date</th><th>Customer</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
        <tbody>{orders.map((o) => (
          <tr key={o._id}><td><Link to={`/orders/${o._id}`}>#{String(o._id).slice(-6).toUpperCase()}</Link></td><td>{dateFmt(o.createdAt)}</td><td>{o.user?.name}<br /><small className="muted">{o.user?.email}</small></td>
            <td>{o.items.map((i) => `${i.title} (${i.size}) ×${i.qty}`).join(', ')}</td><td>{inr(o.totalPrice)}</td><td><span className={`pay-${o.payment.status}`}>{o.payment.method === 'cod' && o.payment.status === 'pending' ? 'COD' : o.payment.status}</span></td>
            <td><select value={o.status} onChange={(e) => setStatus(o, e.target.value)} disabled={o.status === 'cancelled' || o.status === 'delivered'}>{['processing', 'shipped', 'delivered', 'cancelled'].map((s) => <option key={s} value={s}>{STATUS_LABEL[s]}</option>)}</select></td></tr>
        ))}</tbody></table></div>
    </div>
  );
}

export default function Admin() {
  return (
    <div className="page admin">
      <h1>Seller dashboard</h1>
      <nav className="tabs"><NavLink to="/admin" end>Overview</NavLink><NavLink to="/admin/products">Products</NavLink><NavLink to="/admin/orders">Orders</NavLink></nav>
      <Routes>
        <Route index element={<Overview />} />
        <Route path="products" element={<ProductList />} />
        <Route path="products/new" element={<ProductForm />} />
        <Route path="products/:id" element={<ProductForm />} />
        <Route path="orders" element={<OrdersAdmin />} />
      </Routes>
    </div>
  );
}
