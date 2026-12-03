export default function Pagination({ page, pages, onChange }) {
  if (pages <= 1) return null;
  const items = [];
  for (let i = 1; i <= pages; i++) if (i === 1 || i === pages || Math.abs(i - page) <= 1) items.push(i);
  const out = [];
  items.forEach((n, i) => { if (i && n - items[i - 1] > 1) out.push('…' + n); out.push(n); });
  return (
    <nav className="pager" aria-label="Pagination">
      <button disabled={page <= 1} onClick={() => onChange(page - 1)}>‹ Previous</button>
      {out.map((n) => (typeof n === 'string' ? <span key={n} className="gap">…</span> : <button key={n} className={n === page ? 'on' : ''} onClick={() => onChange(n)} aria-current={n === page ? 'page' : undefined}>{n}</button>))}
      <button disabled={page >= pages} onClick={() => onChange(page + 1)}>Next ›</button>
    </nav>
  );
}
