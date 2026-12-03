import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import ProductImage from '../components/ProductImage';
import Spinner from '../components/Spinner';
import { dateFmt, inr, STATUS_LABEL } from '../utils';

export default function Orders() {
  const [orders, setOrders] = useState(null);
  useEffect(() => { api.get('/orders/mine').then((d) => setOrders(d.orders)).catch(() => setOrders([])); }, []);
  if (!orders) return <Spinner />;
  return (
    <div className="page narrow">
      <h1>Your orders</h1>
      {orders.length === 0 && <div className="empty"><h3>No orders yet</h3><p>When you place an order it will show up here.</p><Link className="btn btn-primary" to="/products">Start shopping</Link></div>}
      {orders.map((o) => (
        <div className="panel order-card" key={o._id}>
          <div className="order-head">
            <div><small>ORDER PLACED</small><div>{dateFmt(o.createdAt)}</div></div>
            <div><small>TOTAL</small><div>{inr(o.totalPrice)}</div></div>
            <div className="hide-sm"><small>SHIP TO</small><div>{o.shippingAddress.fullName}</div></div>
            <div className="grow"><small>ORDER # {String(o._id).slice(-8).toUpperCase()}</small><div><Link to={`/orders/${o._id}`}>View order details</Link></div></div>
          </div>
          <div className="order-body">
            <div className={`status s-${o.status}`}>{STATUS_LABEL[o.status]}</div>
            {o.items.map((it, i) => (
              <div className="co-line" key={i}>
                <div className="co-img"><ProductImage product={{ title: it.title, category: it.category, color: { hex: it.colorHex }, images: it.image ? [it.image] : [] }} /></div>
                <div><Link to={`/product/${it.slug}`}><b>{it.title}</b></Link><div className="muted">Size {it.size} · Qty {it.qty}</div></div>
                <Link to={`/product/${it.slug}`} className="btn btn-sm">Buy it again</Link>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
