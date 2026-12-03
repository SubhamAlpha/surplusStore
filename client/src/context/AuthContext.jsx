import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, getToken, setToken } from '../api';

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(!!getToken());
  const [wishlist, setWishlist] = useState([]);

  const logout = useCallback(() => { setToken(null); setUser(null); setWishlist([]); }, []);

  useEffect(() => {
    if (!getToken()) return;
    api.get('/auth/me').then((d) => setUser(d.user)).catch(() => logout()).finally(() => setLoading(false));
  }, [logout]);

  useEffect(() => {
    if (!user) return;
    api.get('/wishlist').then((d) => setWishlist(d.wishlist.map((p) => p._id))).catch(() => {});
  }, [user]);

  useEffect(() => {
    const h = () => logout();
    window.addEventListener('sk:unauthorized', h);
    return () => window.removeEventListener('sk:unauthorized', h);
  }, [logout]);

  const authenticate = async (path, body) => {
    const d = await api.post(path, body);
    setToken(d.token);
    setUser(d.user);
    return d.user;
  };

  const toggleWishlist = async (id) => {
    const d = await api.post(`/wishlist/${id}`);
    setWishlist(d.ids.map(String));
    return d.wishlisted;
  };

  return (
    <AuthCtx.Provider value={{
      user, loading, wishlist, logout, toggleWishlist,
      login: (email, password) => authenticate('/auth/login', { email, password }),
      register: (name, email, password) => authenticate('/auth/register', { name, email, password }),
    }}>
      {children}
    </AuthCtx.Provider>
  );
}
