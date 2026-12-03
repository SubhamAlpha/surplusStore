import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { api } from '../api';
import ProductImage from '../components/ProductImage';
import PayLedgerModal from '../components/PayLedgerModal';
import Spinner from '../components/Spinner';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { dateFmt, inr, STATUS_LABEL } from '../utils';

const STEPS = ['processing', 'shipped', 'delivered'];

export default function OrderDetail() {
  const { id } = useParams();
  const [sp] = useSearchParams();
  const toast = useToast();
  const { refresh } = useCart();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState('');
  const [paying, setPaying] = useState(false);

  const load = () => api.get(`/orders/${id}`).then((d) => setOrder(d.order)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  // the webhook may land a moment after the redirect: poll briefly while payment is unconfirmed
  useEffect(() => {
    if (!order || order.status !== 'pending_payment') return;
    const t = setInterval(load, 3000);
    return () => clearInterval(t);
  }, [order?.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const cancel = async () => {
    if (!window.confirm('Cancel this order?')) return;
    try { const d = await api.put(`/orders/${id}/cancel`); setOrder(d.order); toast('Order cancelled', 'info'); } catch (e) { toast(e.message, 'error'); }
  };

  if (error) return <div className="page"><div className="alert alert-err">{error}</div></div>;
  if (!order) return <Spinner />;
  const idx = STEPS.indexOf(order.status);
  const p = order.payment;

  return (
    <div className="page narrow">
      {sp.get('placed') && order.status !== 'cancelled' && (
        <div className="success-banner"><div className="tick">✓</div><div><h2>Order placed, thank you!</h2><p>{p.method === 'cod' ? 'Pay in cash on delivery.' : 'Your payment was verified.'} Confirmation for order #{String(order._id).slice(-8).toUpperCase()}. Estimated delivery in 3–5 days.</p></div></div>
      )}
      <h1>Order details</h1>
      <div className="muted">Ordered {dateFmt(order.createdAt)} · Order # {String(order._id).slice(-8).toUpperCase()}</div>

      {order.status === 'cancelled' ? (
        <div className="alert alert-err">This order was cancelled.{p.status === 'refunded' && ' Your refund has been initiated.'} {p.failureReason}</div>
      ) : order.status === 'pending_payment' ? (
        <div className="alert alert-warn">Payment is pending. {p.failureReason && <b>Last attempt: {p.failureReason}. </b>}<button className="btn btn-sm btn-primary" onClick={() => setPaying(true)}>Complete payment</button> <button className="link" onClick={cancel}>Cancel order</button></div>
      ) : (
        <ol className="timeline">
          {['Ordered', ...STEPS.map((s) => STATUS_LABEL[s])].map((label, i) => (
            <li key={label} className={i === 0 || i - 1 <= idx ? 'done' : ''}><i>{i === 0 || i - 1 <= idx ? '✓' : i + 1}</i><span>{label}</span></li>
          ))}
        </ol>
      )}

      <div className="panel">
        <div className="od-grid">
          <div><h4>Shipping address</h4><p>{order.shippingAddress.fullName}<br />{order.shippingAddress.line1}{order.shippingAddress.line2 ? `, ${order.shippingAddress.line2}` : ''}<br />{order.shippingAddress.city}, {order.shippingAddress.state} {order.shippingAddress.pincode}<br />Phone: {order.shippingAddress.phone}</p></div>
          <div><h4>Payment</h4><p>{p.method === 'cod' ? 'Cash on delivery' : p.method ? `${p.method.toUpperCase()} via ${p.gateway}` : 'Awaiting payment'}<br />Status: <b className={`pay-${p.status}`}>{p.status === 'pending' && p.method === 'cod' ? 'Pay on delivery' : p.status}</b>{p.paymentId && !p.paymentId.startsWith('cod_') && <><br /><small className="muted">Ref: {p.paymentId}</small></>}</p></div>
          <div><h4>Order summary</h4>
            <dl className="sum"><dt>Items</dt><dd>{inr(order.itemsPrice)}</dd>{order.discountPrice > 0 && <><dt>Coupon ({order.coupon})</dt><dd className="green">−{inr(order.discountPrice)}</dd></>}<dt>Delivery</dt><dd>{order.shippingPrice ? inr(order.shippingPrice) : 'FREE'}</dd><dt>GST</dt><dd>{inr(order.taxPrice)}</dd><dt className="total">Total</dt><dd className="total">{inr(order.totalPrice)}</dd></dl></div>
        </div>
      </div>

      <div className="panel">
        {order.items.map((it, i) => (
          <div className="co-line" key={i}>
            <div className="co-img"><ProductImage product={{ title: it.title, category: it.category, color: { hex: it.colorHex }, images: it.image ? [it.image] : [] }} /></div>
            <div><Link to={`/product/${it.slug}`}><b>{it.title}</b></Link><div className="muted">Size {it.size} · Qty {it.qty} · {inr(it.price)} each</div></div>
            <b>{inr(it.price * it.qty)}</b>
          </div>
        ))}
      </div>

      <div className="actions">
        <Link to="/orders" className="btn btn-ghost">All orders</Link>
        {['processing'].includes(order.status) && <button className="btn btn-ghost" onClick={cancel}>Cancel order</button>}
        <Link to="/products" className="btn btn-primary">Continue shopping</Link>
      </div>

      {paying && <PayLedgerModal order={order} onClose={() => { setPaying(false); load(); }} onPaid={(o) => { setPaying(false); setOrder(o); refresh(); toast('Payment successful'); }} />}
    </div>
  );
}
