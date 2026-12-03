import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function Account() {
  const { user } = useAuth();
  const toast = useToast();
  const [addresses, setAddresses] = useState([]);
  useEffect(() => { api.get('/auth/me').then((d) => setAddresses(d.user.addresses)); }, []);
  const del = async (id) => { const d = await api.del(`/auth/addresses/${id}`); setAddresses(d.addresses); toast('Address removed', 'info'); };
  return (
    <div className="page narrow">
      <h1>Your account</h1>
      <div className="acct-tiles">
        <Link to="/orders" className="panel tile-link"><h3>📦 Your orders</h3><p>Track, return or buy things again</p></Link>
        <Link to="/wishlist" className="panel tile-link"><h3>♡ Your wishlist</h3><p>Items you've saved</p></Link>
        {user.role === 'admin' && <Link to="/admin" className="panel tile-link"><h3>🏷 Seller dashboard</h3><p>Manage products and orders</p></Link>}
      </div>
      <div className="panel"><h3>Login &amp; security</h3><p><b>Name:</b> {user.name}<br /><b>Email:</b> {user.email}<br /><b>Role:</b> {user.role}</p></div>
      <div className="panel"><h3>Your addresses</h3>
        {addresses.length === 0 && <p className="muted">No saved addresses. You can add one at checkout.</p>}
        <div className="addr-list">{addresses.map((a) => (
          <div className="addr-card" key={a._id}><b>{a.fullName}</b><br />{a.line1}{a.line2 ? `, ${a.line2}` : ''}<br />{a.city}, {a.state} {a.pincode}<br />Phone: {a.phone}<br /><button className="link" onClick={() => del(a._id)}>Remove</button></div>
        ))}</div>
      </div>
    </div>
  );
}
