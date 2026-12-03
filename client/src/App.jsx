import { Link, Route, Routes, useLocation } from 'react-router-dom';
import { useEffect } from 'react';
import Header from './components/Header';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Products from './pages/Products';
import ProductDetail from './pages/ProductDetail';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Orders from './pages/Orders';
import OrderDetail from './pages/OrderDetail';
import Auth from './pages/Auth';
import Wishlist from './pages/Wishlist';
import Account from './pages/Account';
import Admin from './pages/admin/Admin';

function NotFound() {
  return <div className="page"><div className="empty big"><h2>Page not found</h2><p>The page you're looking for doesn't exist.</p><Link className="btn btn-primary" to="/">Go home</Link></div></div>;
}

export default function App() {
  const { pathname } = useLocation();
  const bare = pathname === '/login' || pathname === '/register';
  useEffect(() => { document.title = 'SurplusKart – Surplus shirts & pre-loved bags'; }, [pathname]);
  const guard = (el, admin) => <ProtectedRoute admin={admin}>{el}</ProtectedRoute>;

  return (
    <>
      {!bare && <Header />}
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/products" element={<Products />} />
          <Route path="/product/:slug" element={<ProductDetail />} />
          <Route path="/cart" element={<Cart />} />
          <Route path="/login" element={<Auth mode="login" />} />
          <Route path="/register" element={<Auth mode="register" />} />
          <Route path="/checkout" element={guard(<Checkout />)} />
          <Route path="/orders" element={guard(<Orders />)} />
          <Route path="/orders/:id" element={guard(<OrderDetail />)} />
          <Route path="/wishlist" element={guard(<Wishlist />)} />
          <Route path="/account" element={guard(<Account />)} />
          <Route path="/admin/*" element={guard(<Admin />, true)} />
          <Route path="*" element={<NotFound />} />
        </Routes>
      </main>
      {!bare && <Footer />}
    </>
  );
}
