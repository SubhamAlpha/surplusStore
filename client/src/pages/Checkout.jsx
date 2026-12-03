import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import ProductImage from '../components/ProductImage';
import PayLedgerModal from '../components/PayLedgerModal';
import Spinner from '../components/Spinner';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { addDays, inr } from '../utils';

const EMPTY = { fullName: '', phone: '', line1: '', line2: '', city: '', state: '', pincode: '' };

export default function Checkout() {
  const [sp] = useSearchParams();
  const nav = useNavigate();
  const toast = useToast();
  const { user } = useAuth();
  const { cart, refresh } = useCart();

  const buyId = sp.get('buy');
  const [buyProduct, setBuyProduct] = useState(null);
  const [addresses, setAddresses] = useState([]);
  const [sel, setSel] = useState('');
  const [form, setForm] = useState({ ...EMPTY, fullName: user?.name || '' });
  const [errors, setErrors] = useState({});
  const [payMethod, setPayMethod] = useState('online');
  const [coupon, setCoupon] = useState('');
  const [applied, setApplied] = useState('');
  const [couponMsg, setCouponMsg] = useState(null);
  const [totals, setTotals] = useState(null);
  const [busy, setBusy] = useState(false);
  const [pending, setPending] = useState(null); // order awaiting online payment

  // Items: either "Buy now" (query string) or the cart
  const buyItem = buyId ? { productId: buyId, size: sp.get('size'), qty: Number(sp.get('qty')) || 1 } : null;
  useEffect(() => { if (buyId) api.get(`/products/${buyId}`).then((d) => setBuyProduct(d.product)).catch(() => nav('/')); }, [buyId, nav]);
  useEffect(() => { api.get('/auth/me').then((d) => { setAddresses(d.user.addresses); if (d.user.addresses[0]) setSel(d.user.addresses[0]._id); }); }, []);

  const lines = useMemo(() => {
    if (buyItem) return buyProduct ? [{ product: buyProduct, size: buyItem.size, qty: buyItem.qty, lineTotal: buyProduct.price * buyItem.qty }] : [];
    return cart.items;
  }, [buyItem?.productId, buyItem?.size, buyItem?.qty, buyProduct, cart.items]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = (extra = {}) => ({ ...(buyItem ? { items: [buyItem] } : {}), coupon: applied || undefined, ...extra });

  useEffect(() => {
    if (!lines.length) return;
    api.post('/orders/quote', body()).then((d) => setTotals(d.totals)).catch((e) => { setTotals(null); toast(e.message, 'error'); });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines.length, applied, buyItem?.qty]);

  const applyCoupon = async (e) => {
    e.preventDefault();
    if (!coupon.trim()) return;
    try {
      const d = await api.post('/orders/quote', body({ coupon: coupon.trim() }));
      if (d.totals.couponError) setCouponMsg({ ok: false, text: d.totals.couponError });
      else { setApplied(d.totals.coupon); setCouponMsg({ ok: true, text: `${d.totals.coupon} applied. You saved ${inr(d.totals.discountPrice)}` }); }
    } catch (err) { setCouponMsg({ ok: false, text: err.message }); }
  };

  const validate = () => {
    const f = form; const er = {};
    if (!f.fullName.trim()) er.fullName = 'Enter your full name';
    if (!/^\d{10}$/.test(f.phone)) er.phone = 'Enter a 10-digit mobile number';
    if (!f.line1.trim()) er.line1 = 'Enter your address';
    if (!f.city.trim()) er.city = 'Enter your city';
    if (!f.state.trim()) er.state = 'Enter your state';
    if (!/^\d{6}$/.test(f.pincode)) er.pincode = 'Enter a 6-digit pincode';
    setErrors(er);
    return !Object.keys(er).length;
  };

  const place = async () => {
    let address = addresses.find((a) => a._id === sel);
    if (!address) {
      if (!validate()) { toast('Please fix the address details', 'error'); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
      address = form;
      try { const d = await api.post('/auth/addresses', form); setAddresses(d.addresses); } catch { /* address saving is best-effort */ }
    }
    setBusy(true);
    try {
      const { order } = await api.post('/orders', body({ shippingAddress: address }));
      if (payMethod === 'cod') {
        const d = await api.post('/payments/cod', { orderId: order._id });
        await refresh();
        nav(`/orders/${d.order._id}?placed=1`, { replace: true });
      } else setPending(order);
    } catch (e) { toast(e.message, 'error'); } finally { setBusy(false); }
  };

  if (!lines.length && !buyId) return <div className="page"><div className="empty big"><h2>Nothing to check out</h2><Link className="btn btn-primary" to="/products">Browse products</Link></div></div>;
  if (!totals || !lines.length) return <Spinner />;
  const F = (k, label, props = {}) => (
    <label className={`field ${errors[k] ? 'err' : ''}`}>{label}<input value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} {...props} />{errors[k] && <span className="err-msg">{errors[k]}</span>}</label>
  );

  return (
    <div className="page checkout">
      <h1 className="co-title">Checkout</h1>
      <div className="co-grid">
        <div className="co-main">
          <section className="panel co-sec">
            <h2><span className="n">1</span> Delivery address</h2>
            {addresses.map((a) => (
              <label key={a._id} className={`addr ${sel === a._id ? 'on' : ''}`}>
                <input type="radio" name="addr" checked={sel === a._id} onChange={() => setSel(a._id)} />
                <span><b>{a.fullName}</b> · {a.phone}<br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}, {a.city}, {a.state} {a.pincode}</span>
              </label>
            ))}
            <label className={`addr ${sel === '' ? 'on' : ''}`}>
              <input type="radio" name="addr" checked={sel === ''} onChange={() => setSel('')} /><span><b>Add a new address</b></span>
            </label>
            {sel === '' && (
              <div className="addr-form">
                {F('fullName', 'Full name', { autoComplete: 'name' })}
                {F('phone', 'Mobile number', { inputMode: 'numeric', maxLength: 10, autoComplete: 'tel' })}
                {F('line1', 'Flat, house no., building', { autoComplete: 'address-line1' })}
                {F('line2', 'Area, street (optional)', { autoComplete: 'address-line2' })}
                <div className="row3">{F('city', 'Town / city')}{F('state', 'State')}{F('pincode', 'Pincode', { inputMode: 'numeric', maxLength: 6 })}</div>
              </div>
            )}
          </section>

          <section className="panel co-sec">
            <h2><span className="n">2</span> Payment method</h2>
            <label className={`addr ${payMethod === 'online' ? 'on' : ''}`}><input type="radio" name="pm" checked={payMethod === 'online'} onChange={() => setPayMethod('online')} />
              <span><b>Pay online</b> – Card, UPI, Netbanking <em className="tag">PayLedger · test mode</em><br /><small className="muted">You'll complete payment in a secure pop-up. No real money is charged.</small></span></label>
            <label className={`addr ${payMethod === 'cod' ? 'on' : ''}`}><input type="radio" name="pm" checked={payMethod === 'cod'} onChange={() => setPayMethod('cod')} disabled={totals.totalPrice > 5000} />
              <span><b>Cash on delivery</b><br /><small className="muted">{totals.totalPrice > 5000 ? 'Not available above ₹5,000' : 'Pay when your order arrives.'}</small></span></label>
          </section>

          <section className="panel co-sec">
            <h2><span className="n">3</span> Review items &amp; delivery</h2>
            {lines.map((l) => (
              <div className="co-line" key={`${l.product._id}${l.size}`}>
                <div className="co-img"><ProductImage product={l.product} /></div>
                <div><b>{l.product.title}</b><div className="muted">Size {l.size} · Qty {l.qty}</div><div className="deliv">Arriving <b>{addDays(4)}</b></div></div>
                <b>{inr(l.lineTotal)}</b>
              </div>
            ))}
          </section>
        </div>

        <aside className="panel summary co-sum">
          <button className="btn btn-buy btn-block" onClick={place} disabled={busy}>{busy ? 'Placing…' : payMethod === 'cod' ? 'Place your order' : 'Place order & pay'}</button>
          <h3>Order summary</h3>
          <dl className="sum">
            <dt>Items</dt><dd>{inr(totals.itemsPrice)}</dd>
            {totals.discountPrice > 0 && (<><dt>Coupon ({totals.coupon})</dt><dd className="green">−{inr(totals.discountPrice)}</dd></>)}
            <dt>Delivery</dt><dd>{totals.shippingPrice ? inr(totals.shippingPrice) : <span className="green">FREE</span>}</dd>
            <dt>GST (5%)</dt><dd>{inr(totals.taxPrice)}</dd>
            <dt className="total">Order total</dt><dd className="total">{inr(totals.totalPrice)}</dd>
          </dl>
          <form className="coupon" onSubmit={applyCoupon}>
            <input value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} placeholder="Coupon code" aria-label="Coupon code" />
            <button className="btn btn-sm">Apply</button>
          </form>
          {couponMsg && <div className={couponMsg.ok ? 'green sm' : 'red sm'}>{couponMsg.text}</div>}
          <small className="muted">Try <b>WELCOME10</b> or <b>SURPLUS50</b></small>
        </aside>
      </div>

      {pending && (
        <PayLedgerModal
          order={pending}
          onClose={() => { const id = pending._id; setPending(null); toast('Payment not completed. Your order is saved. You can retry from Your Orders.', 'info'); nav(`/orders/${id}`); }}
          onPaid={async (o) => { setPending(null); await refresh(); nav(`/orders/${o._id}?placed=1`, { replace: true }); }}
        />
      )}
    </div>
  );
}
