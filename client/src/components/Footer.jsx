import { Link } from 'react-router-dom';

export default function Footer() {
  return (
    <footer className="footer">
      <button className="totop" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>Back to top</button>
      <div className="footer-cols">
        <div><h4>Shop</h4><Link to="/products?category=Shirts">Shirts</Link><Link to="/products?category=T-Shirts">T-Shirts</Link><Link to="/products?category=Bags">Bags</Link><Link to="/products?category=Backpacks">Backpacks</Link></div>
        <div><h4>Your account</h4><Link to="/account">Account</Link><Link to="/orders">Orders</Link><Link to="/wishlist">Wishlist</Link><Link to="/cart">Cart</Link></div>
        <div><h4>Why surplus?</h4><p>Export overruns and pre-loved bags, inspected and priced 50–80% below M.R.P. Less waste, more wardrobe.</p></div>
        <div><h4>Demo notice</h4><p>This is a capstone project. Payments use the PayLedger mock gateway: no real money moves.</p></div>
      </div>
      <div className="footer-base"><span className="logo-mark sm">S</span> surpluskart · MERN capstone project · © {new Date().getFullYear()}</div>
    </footer>
  );
}
