export default function Stars({ value = 0, count, size = 16 }) {
  const pct = Math.max(0, Math.min(100, (value / 5) * 100));
  return (
    <span className="stars" title={`${value} out of 5`} aria-label={`${value} out of 5 stars`}>
      <span className="stars-base" style={{ fontSize: size }}>★★★★★<span className="stars-fill" style={{ width: `${pct}%` }}>★★★★★</span></span>
      {count !== undefined && <span className="stars-count">{count}</span>}
    </span>
  );
}
