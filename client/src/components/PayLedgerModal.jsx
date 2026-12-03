import { useEffect, useState } from 'react';
import { api, GATEWAY_BASE } from '../api';
import { inr } from '../utils';

const BANKS = ['State Bank', 'HDFC Bank', 'ICICI Bank', 'Axis Bank', 'Kotak Bank', 'Test Bank (fails)'];
const TEST_CARDS = [
  { label: 'Success', number: '4111 1111 1111 1111' },
  { label: 'Declined', number: '4000 0000 0000 0002' },
  { label: 'No funds', number: '4000 0000 0000 9995' },
];

const fmtCard = (v) => v.replace(/\D/g, '').slice(0, 19).replace(/(.{4})/g, '$1 ').trim();
const fmtExp = (v) => { const d = v.replace(/\D/g, '').slice(0, 4); return d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; };

/**
 * Stands in for Razorpay's checkout.js pop-up.
 *  1. POST /api/payments/create-order -> gateway order id (amount computed server-side)
 *  2. browser -> gateway /v1/checkout/pay  -> { payment_id, order_id, signature }
 *  3. POST /api/payments/verify -> server recomputes the HMAC and marks the order paid
 */
export default function PayLedgerModal({ order, onPaid, onClose }) {
  const [gw, setGw] = useState(null);
  const [method, setMethod] = useState('card');
  const [card, setCard] = useState({ number: '4111 1111 1111 1111', expiry: '12/30', cvv: '123', name: '' });
  const [vpa, setVpa] = useState('');
  const [bank, setBank] = useState(BANKS[0]);
  const [phase, setPhase] = useState('idle'); // idle | processing | success
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    api.post('/payments/create-order', { orderId: order._id }).then((d) => live && setGw(d)).catch((e) => live && setError(e.message));
    return () => { live = false; };
  }, [order._id]);

  useEffect(() => {
    const k = (e) => e.key === 'Escape' && phase !== 'processing' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [phase, onClose]);

  const pay = async (e) => {
    e.preventDefault();
    if (!gw) return;
    setError(''); setPhase('processing');
    const details = method === 'card' ? card : method === 'upi' ? { vpa } : { bank: bank.includes('fails') ? 'FAIL' : bank };
    try {
      const res = await fetch(`${GATEWAY_BASE}/v1/checkout/pay`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ key_id: gw.keyId, order_id: gw.gatewayOrderId, method, details }),
      });
      const data = await res.json();
      if (!res.ok) {
        const msg = data?.error?.description || 'Payment failed';
        api.post('/payments/failed', { orderId: order._id, reason: msg }).catch(() => {});
        setError(msg); setPhase('idle');
        return;
      }
      const v = await api.post('/payments/verify', { orderId: order._id, gatewayOrderId: data.order_id, paymentId: data.payment_id, signature: data.signature, method });
      setPhase('success');
      setTimeout(() => onPaid(v.order), 900);
    } catch (err) {
      setError(err.message); setPhase('idle');
    }
  };

  return (
    <div className="pl-backdrop" role="dialog" aria-modal="true" aria-label="PayLedger checkout">
      <div className="pl-modal">
        <div className="pl-head">
          <div><div className="pl-brand"><span>PL</span> PayLedger <em>TEST MODE</em></div><small>SurplusKart · Order #{String(order._id).slice(-6).toUpperCase()}</small></div>
          <div className="pl-amt">{inr(order.totalPrice)}</div>
          {phase !== 'processing' && <button className="pl-x" onClick={onClose} aria-label="Close">×</button>}
        </div>

        {phase === 'success' ? (
          <div className="pl-done"><div className="tick">✓</div><h3>Payment successful</h3><p>Verifying signature & confirming your order…</p></div>
        ) : (
          <form onSubmit={pay} className="pl-body">
            <div className="pl-tabs" role="tablist">
              {[['card', 'Card'], ['upi', 'UPI'], ['netbanking', 'Netbanking']].map(([k, l]) => (
                <button type="button" key={k} role="tab" aria-selected={method === k} className={method === k ? 'on' : ''} onClick={() => { setMethod(k); setError(''); }}>{l}</button>
              ))}
            </div>

            {method === 'card' && (<>
              <label>Card number<input inputMode="numeric" value={card.number} onChange={(e) => setCard({ ...card, number: fmtCard(e.target.value) })} placeholder="1234 5678 9012 3456" /></label>
              <div className="row2">
                <label>Expiry<input value={card.expiry} onChange={(e) => setCard({ ...card, expiry: fmtExp(e.target.value) })} placeholder="MM/YY" /></label>
                <label>CVV<input type="password" inputMode="numeric" maxLength={4} value={card.cvv} onChange={(e) => setCard({ ...card, cvv: e.target.value.replace(/\D/g, '') })} placeholder="•••" /></label>
              </div>
              <label>Name on card<input value={card.name} onChange={(e) => setCard({ ...card, name: e.target.value })} placeholder="As printed on card" /></label>
              <div className="pl-hint">Test cards: {TEST_CARDS.map((t) => <button type="button" key={t.label} onClick={() => setCard({ ...card, number: t.number })}>{t.label}</button>)}</div>
            </>)}
            {method === 'upi' && (<>
              <label>UPI ID<input value={vpa} onChange={(e) => setVpa(e.target.value)} placeholder="name@bank" autoFocus /></label>
              <div className="pl-hint">Use any <code>name@bank</code> to succeed, or <button type="button" onClick={() => setVpa('failure@payledger')}>failure@payledger</button> to fail.</div>
            </>)}
            {method === 'netbanking' && (
              <label>Choose your bank<select value={bank} onChange={(e) => setBank(e.target.value)}>{BANKS.map((b) => <option key={b}>{b}</option>)}</select></label>
            )}

            {error && <div className="pl-err" role="alert">⚠ {error}</div>}
            <button className="pl-pay" disabled={!gw || phase === 'processing'}>
              {phase === 'processing' ? <><span className="spinner sm" /> Processing…</> : `Pay ${inr(order.totalPrice)}`}
            </button>
            <div className="pl-foot">🔒 Simulated secure payment · No real money is charged</div>
          </form>
        )}
      </div>
    </div>
  );
}
