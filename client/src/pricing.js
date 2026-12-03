// Mirrors server/src/utils/pricing.js for guest-cart previews. The server is the source of truth at checkout.
export const FREE_SHIPPING_ABOVE = 999;
export function computeTotals(itemsPrice) {
  const shippingPrice = itemsPrice >= FREE_SHIPPING_ABOVE || itemsPrice === 0 ? 0 : 79;
  const taxPrice = Math.round(itemsPrice * 0.05);
  return { itemsPrice, discountPrice: 0, shippingPrice, taxPrice, totalPrice: itemsPrice + shippingPrice + taxPrice };
}
