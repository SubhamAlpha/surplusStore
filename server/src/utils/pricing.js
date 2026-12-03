// All amounts are whole rupees (INR). The gateway receives paise (x100).
const FREE_SHIPPING_ABOVE = 999;
const SHIPPING_FEE = 79;
const GST_RATE = 0.05;

const COUPONS = {
  WELCOME10: { type: 'percent', value: 10, maxDiscount: 300, minItems: 0, label: '10% off (max ₹300)' },
  SURPLUS50: { type: 'flat', value: 50, minItems: 499, label: '₹50 off on orders above ₹499' },
};

function applyCoupon(code, itemsPrice) {
  if (!code) return { discount: 0, coupon: null };
  const c = COUPONS[String(code).toUpperCase()];
  if (!c) return { discount: 0, coupon: null, error: 'Invalid coupon code' };
  if (itemsPrice < c.minItems) return { discount: 0, coupon: null, error: `Coupon needs a minimum order of ₹${c.minItems}` };
  let discount = c.type === 'percent' ? Math.round((itemsPrice * c.value) / 100) : c.value;
  if (c.maxDiscount) discount = Math.min(discount, c.maxDiscount);
  return { discount: Math.min(discount, itemsPrice), coupon: String(code).toUpperCase() };
}

function computeTotals(itemsPrice, couponCode) {
  const { discount, coupon, error } = applyCoupon(couponCode, itemsPrice);
  const taxable = itemsPrice - discount;
  const shippingPrice = taxable >= FREE_SHIPPING_ABOVE || taxable === 0 ? 0 : SHIPPING_FEE;
  const taxPrice = Math.round(taxable * GST_RATE);
  const totalPrice = taxable + shippingPrice + taxPrice;
  return { itemsPrice, discountPrice: discount, coupon, couponError: error, shippingPrice, taxPrice, totalPrice };
}

module.exports = { computeTotals, applyCoupon, COUPONS, FREE_SHIPPING_ABOVE, SHIPPING_FEE, GST_RATE };
