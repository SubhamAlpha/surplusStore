import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const strength = (p) => [p.length >= 8, /[A-Z]/.test(p), /\d/.test(p), /[^A-Za-z0-9]/.test(p)].filter(Boolean).length;

export default function Auth({ mode }) {
  const isReg = mode === 'register';
  const { login, register } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const from = loc.state?.from || '/';
  const [f, setF] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [show, setShow] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    const er = {};
    if (isReg && f.name.trim().length < 2) er.name = 'Enter your name';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email)) er.email = 'Enter a valid email address';
    if (isReg) {
      if (f.password.length < 8 || !/[A-Za-z]/.test(f.password) || !/\d/.test(f.password)) er.password = 'At least 8 characters with a letter and a number';
      if (f.confirm !== f.password) er.confirm = 'Passwords do not match';
    } else if (!f.password) er.password = 'Enter your password';
    setErrors(er); setError('');
    if (Object.keys(er).length) return;
    setBusy(true);
    try {
      if (isReg) await register(f.name.trim(), f.email, f.password); else await login(f.email, f.password);
      nav(from, { replace: true });
    } catch (err) { setError(err.message); if (err.details) setErrors(err.details); } finally { setBusy(false); }
  };
  const s = strength(f.password);
  const fill = (email, password) => setF({ ...f, email, password });

  return (
    <div className="auth">
      <Link to="/" className="logo dark"><span className="logo-mark">S</span><span>surplus<b>kart</b></span></Link>
      <form className="auth-card" onSubmit={submit} noValidate>
        <h1>{isReg ? 'Create account' : 'Sign in'}</h1>
        {loc.state?.msg && <div className="alert alert-info">{loc.state.msg}</div>}
        {error && <div className="alert alert-err" role="alert">{error}</div>}
        {isReg && <label className={`field ${errors.name ? 'err' : ''}`}>Your name<input value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} autoComplete="name" placeholder="First and last name" />{errors.name && <span className="err-msg">{errors.name}</span>}</label>}
        <label className={`field ${errors.email ? 'err' : ''}`}>Email<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} autoComplete="email" />{errors.email && <span className="err-msg">{errors.email}</span>}</label>
        <label className={`field ${errors.password ? 'err' : ''}`}>Password
          <span className="pw"><input type={show ? 'text' : 'password'} value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} autoComplete={isReg ? 'new-password' : 'current-password'} placeholder={isReg ? 'At least 8 characters' : ''} /><button type="button" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button></span>
          {errors.password && <span className="err-msg">{errors.password}</span>}
        </label>
        {isReg && (<>
          {f.password && <div className={`meter m${s}`}><i /><i /><i /><i /><span>{['Weak', 'Weak', 'Fair', 'Good', 'Strong'][s]}</span></div>}
          <label className={`field ${errors.confirm ? 'err' : ''}`}>Re-enter password<input type={show ? 'text' : 'password'} value={f.confirm} onChange={(e) => setF({ ...f, confirm: e.target.value })} autoComplete="new-password" />{errors.confirm && <span className="err-msg">{errors.confirm}</span>}</label>
        </>)}
        <button className="btn btn-primary btn-block" disabled={busy}>{busy ? 'Please wait…' : isReg ? 'Create your account' : 'Sign in'}</button>
        {!isReg && <div className="demo-box"><b>Demo accounts</b><button type="button" onClick={() => fill('demo@surpluskart.test', 'Demo@1234')}>Use shopper</button><button type="button" onClick={() => fill('admin@surpluskart.test', 'Admin@1234')}>Use admin</button></div>}
        <small className="muted">By continuing you agree to this demo's conditions of use. Passwords are hashed with bcrypt.</small>
      </form>
      <div className="auth-alt">{isReg ? 'Already have an account?' : 'New to SurplusKart?'}</div>
      <Link className="btn btn-ghost auth-alt-btn" to={isReg ? '/login' : '/register'} state={loc.state}>{isReg ? 'Sign in' : 'Create your account'}</Link>
    </div>
  );
}
