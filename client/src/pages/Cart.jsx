import { Link, useNavigate } from 'react-router-dom';
import ProductImage from '../components/ProductImage';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { inr } from '../utils';
import { FREE_SHIPPING_ABOVE } from '../pricing';

export default function Cart() {
  const { cart, setQty, remove } = useCart();
  const { user, toggleWishlist, wishlist } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const { items, totals } = cart;
  const blocked = items.some((i) => i.problem);
  const remaining = Math.max(0, FREE_SHIPPING_ABOVE - totals.itemsPrice);

  const wrap = (fn) => async (...a) => { try { await fn(...a); } catch (e) { toast(e.message, 'error'); } };
  const saveForLater = wrap(async (it) => {
    if (!user) return nav('/login', { state: { from: '/cart', msg: 'Sign in to save items for later' } });
    if (!wishlist.includes(it.product._id)) await toggleWishlist(it.product._id);
    await remove(it.product._id, it.size);
    toast('Moved to your wishlist', 'info');
  });

  if (!items.length) {
    return (
      <div className="page"><div className="empty big"><div className="empty-ico">🛒</div><h2>Your cart is empty</h2><p>Shirts, tees and bags are waiting. Fill it up!</p>
        <Link to="/products" className="btn btn-primary">Continue shopping</Link>{!user && <> <Link to="/login" className="btn btn-ghost">Sign in to see saved items</Link></>}</div></div>
    );
  }

  return (
    <div className="page cart">
      <div className="panel cart-list">
        <div className="panel-head"><h1>Shopping Cart</h1><span className="muted hide-sm">Price</span></div>
        {items.map((it) => (
          <div className="cart-row" key={`${it.product._id}-${it.size}`}>
            <Link to={`/product/${it.product.slug}`} className="cart-img"><ProductImage product={it.product} /></Link>
            <div className="cart-mid">
              <Link to={`/product/${it.product.slug}`} className="cart-title">{it.product.title}</Link>
              {it.problem ? <div className="stock out">{it.problem}</div> : <div className="stock in">In stock</div>}
              <div className="muted">Size: <b>{it.size}</b> · Colour: {it.product.color?.name}</div>
              <div className="cart-actions">
                <select value={it.qty} onChange={(e) => wrap(setQty)(it.product._id, it.size, Number(e.target.value))} aria-label="Quantity">
                  {Array.from({ length: Math.max(1, Math.min(10, it.available || it.qty)) }, (_, i) => <option key={i + 1}>{i + 1}</option>)}
                </select>
                <button className="link" onClick={() => wrap(remove)(it.product._id, it.size)}>Delete</button>
                <button className="link" onClick={() => saveForLater(it)}>Save for later</button>
              </div>
            </div>
            <div className="cart-price"><b>{inr(it.lineTotal)}</b>{it.qty > 1 && <small>{inr(it.product.price)} each</small>}</div>
          </div>
        ))}
        <div className="subtotal-line">Subtotal ({cart.count} {cart.count === 1 ? 'item' : 'items'}): <b>{inr(totals.itemsPrice)}</b></div>
      </div>

      <aside className="panel summary">
        {remaining > 0 ? (
          <div className="ship-bar"><span>Add <b>{inr(remaining)}</b> more for <b>FREE delivery</b></span><div className="bar"><i style={{ width: `${Math.min(100, (totals.itemsPrice / FREE_SHIPPING_ABOVE) * 100)}%` }} /></div></div>
        ) : <div className="ship-ok">✔ Your order qualifies for FREE delivery</div>}
        <div className="subtotal-line">Subtotal ({cart.count} items): <b>{inr(totals.itemsPrice)}</b></div>
        {blocked && <div className="alert alert-err">Some items are unavailable. Update or remove them to continue.</div>}
        <button className="btn btn-buy btn-block" disabled={blocked} onClick={() => nav('/checkout')}>Proceed to Buy</button>
        {!user && <small className="muted">You'll be asked to sign in. Your cart is saved.</small>}
      </aside>
    </div>
  );
}
