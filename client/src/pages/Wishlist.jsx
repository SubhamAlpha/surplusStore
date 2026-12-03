import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import ProductCard from '../components/ProductCard';
import Spinner from '../components/Spinner';
import { useAuth } from '../context/AuthContext';

export default function Wishlist() {
  const { wishlist } = useAuth();
  const [items, setItems] = useState(null);
  useEffect(() => { api.get('/wishlist').then((d) => setItems(d.wishlist)).catch(() => setItems([])); }, []);
  if (!items) return <Spinner />;
  const shown = items.filter((p) => wishlist.includes(p._id));
  return (
    <div className="page">
      <h1>Your wishlist</h1>
      {shown.length === 0 ? <div className="empty"><h3>Nothing saved yet</h3><p>Tap the heart on any product to save it here.</p><Link className="btn btn-primary" to="/products">Discover products</Link></div>
        : <div className="grid">{shown.map((p) => <ProductCard key={p._id} product={p} />)}</div>}
    </div>
  );
}
