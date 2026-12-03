import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { useAuth } from './AuthContext';
import { computeTotals } from '../pricing';

const CartCtx = createContext(null);
export const useCart = () => useContext(CartCtx);

const GUEST_KEY = 'sk_guest_cart';
const readGuest = () => { try { return JSON.parse(localStorage.getItem(GUEST_KEY)) || []; } catch { return []; } };
const writeGuest = (items) => { try { localStorage.setItem(GUEST_KEY, JSON.stringify(items)); } catch { /* ignore */ } };

// Logged-in users: cart lives in MongoDB. Guests: cart lives in localStorage and is merged on login.
export function CartProvider({ children }) {
  const { user } = useAuth();
  const [serverCart, setServerCart] = useState({ items: [], count: 0, totals: computeTotals(0) });
  const [guest, setGuest] = useState(readGuest);
  const [busy, setBusy] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) return;
    setServerCart(await api.get('/cart'));
  }, [user]);

  useEffect(() => {
    if (!user) { setServerCart({ items: [], count: 0, totals: computeTotals(0) }); return; }
    (async () => {
      const pending = readGuest();
      for (const g of pending) {
        try { await api.post('/cart', { productId: g.product._id, size: g.size, qty: g.qty }); } catch { /* skip unavailable */ }
      }
      if (pending.length) { writeGuest([]); setGuest([]); }
      await refresh();
    })().catch(() => {});
  }, [user, refresh]);

  const guestView = useMemo(() => {
    const items = guest.map((g) => {
      const sz = g.product.sizes?.find((s) => s.label === g.size);
      const available = sz ? sz.stock : 0;
      return { ...g, available, lineTotal: g.product.price * g.qty, problem: available === 0 ? 'Out of stock' : g.qty > available ? `Only ${available} left` : null };
    });
    return { items, count: items.reduce((n, i) => n + i.qty, 0), totals: computeTotals(items.reduce((n, i) => n + i.lineTotal, 0)) };
  }, [guest]);

  const cart = user ? serverCart : guestView;

  const add = async (product, size, qty = 1) => {
    setBusy(true);
    try {
      if (user) setServerCart(await api.post('/cart', { productId: product._id, size, qty }));
      else {
        const next = [...guest];
        const ex = next.find((g) => g.product._id === product._id && g.size === size);
        const max = product.sizes.find((s) => s.label === size)?.stock || 1;
        if (ex) ex.qty = Math.min(10, max, ex.qty + qty);
        else next.push({ product: { _id: product._id, title: product.title, slug: product.slug, price: product.price, mrp: product.mrp, images: product.images, color: product.color, category: product.category, sizes: product.sizes }, size, qty: Math.min(qty, max) });
        setGuest(next); writeGuest(next);
      }
    } finally { setBusy(false); }
  };

  const setQty = async (productId, size, qty) => {
    if (user) setServerCart(await api.put('/cart', { productId, size, qty }));
    else {
      const next = guest.map((g) => {
        if (g.product._id !== productId || g.size !== size) return g;
        const stock = g.product.sizes?.find((s) => s.label === size)?.stock || 0;
        return { ...g, qty: Math.max(1, Math.min(10, stock, qty)) };
      });
      setGuest(next); writeGuest(next);
    }
  };

  const remove = async (productId, size) => {
    if (user) setServerCart(await api.del(`/cart/item?productId=${productId}&size=${encodeURIComponent(size)}`));
    else { const next = guest.filter((g) => !(g.product._id === productId && g.size === size)); setGuest(next); writeGuest(next); }
  };

  return <CartCtx.Provider value={{ cart, add, setQty, remove, refresh, busy }}>{children}</CartCtx.Provider>;
}
