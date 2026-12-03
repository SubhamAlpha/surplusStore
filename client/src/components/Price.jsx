import { inr, discountPct } from '../utils';

export default function Price({ product, large = false }) {
  const off = discountPct(product);
  return (
    <div className={`price ${large ? 'price-lg' : ''}`}>
      <span className="price-now"><sup>₹</sup>{Number(product.price).toLocaleString('en-IN')}</span>
      {off > 0 && (<>
        <span className="price-mrp">M.R.P.: <s>{inr(product.mrp)}</s></span>
        <span className="price-off">({off}% off)</span>
      </>)}
    </div>
  );
}
