// Usage: npm run seed            (wipes users/products/orders/carts and inserts demo data)
//        npm run seed:destroy    (wipes only)
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Product = require('../models/Product');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const GatewayOrder = require('../models/GatewayOrder');

const SHIRT_SIZES = (stock) => ['S', 'M', 'L', 'XL', 'XXL'].map((label, i) => ({ label, stock: stock[i] ?? 0 }));
const TEE_SIZES = SHIRT_SIZES;
const ONE = (n) => [{ label: 'One Size', stock: n }];

// [title, category, brand, condition, price, mrp, colorName, hex, sizes, material, fit, desc, featured]
const shirts = [
  ['Oxford Button-Down Shirt', 'Shirts', 'Northline', 'New with tags', 649, 1799, 'Sky Blue', '#7fb2dd', SHIRT_SIZES([4, 8, 10, 6, 2]), '100% cotton oxford', 'Regular fit', 'Export-surplus oxford shirt with a soft collar and chest pocket. Crisp enough for office, relaxed enough for weekends.', true],
  ['Slim Fit Formal Shirt', 'Shirts', 'Kestrel & Co', 'New with tags', 799, 2199, 'White', '#f4f4f0', SHIRT_SIZES([3, 7, 9, 5, 0]), 'Cotton-poly blend, wrinkle resistant', 'Slim fit', 'Wrinkle-resistant formal shirt from an overrun batch. Spread collar and single-button cuffs.', true],
  ['Checked Flannel Shirt', 'Shirts', 'Urban Weave', 'Like new', 549, 1499, 'Red Check', '#b2362f', SHIRT_SIZES([0, 5, 6, 4, 3]), 'Brushed cotton flannel', 'Relaxed fit', 'Warm brushed flannel in a classic red check. Worn once for a photo shoot, in perfect condition.', false],
  ['Linen Casual Shirt', 'Shirts', 'Tidewater', 'New with tags', 699, 1899, 'Sand', '#d8c3a0', SHIRT_SIZES([2, 6, 8, 4, 1]), '55% linen, 45% cotton', 'Regular fit', 'Breathable linen blend for hot days. Surplus from a summer export order.', false],
  ['Denim Western Shirt', 'Shirts', 'Brass Anchor', 'Gently used', 499, 1999, 'Indigo', '#2f4a73', SHIRT_SIZES([0, 3, 4, 2, 0]), 'Mid-weight denim', 'Regular fit', 'Pearl-snap denim shirt, lightly worn and professionally laundered. A rare find.', false],
  ['Mandarin Collar Kurta Shirt', 'Shirts', 'Loomcraft', 'New with tags', 599, 1599, 'Olive', '#6b7a45', SHIRT_SIZES([3, 7, 7, 5, 2]), 'Handloom cotton', 'Regular fit', 'Band-collar short kurta shirt in handloom cotton. Overrun from a festive collection.', false],
  ['Striped Business Shirt', 'Shirts', 'Kestrel & Co', 'New with tags', 749, 1999, 'Navy Stripe', '#27406b', SHIRT_SIZES([4, 8, 8, 6, 3]), 'Pure cotton poplin', 'Slim fit', 'Fine navy pinstripes on cotton poplin. Surplus from a corporate uniform order.', true],
  ['Hawaiian Print Shirt', 'Shirts', 'Tidewater', 'New with tags', 449, 1299, 'Teal Print', '#1f8a8a', SHIRT_SIZES([5, 6, 6, 3, 0]), 'Viscose rayon', 'Relaxed fit', 'Loud, fun and incredibly light. Perfect for beach trips and Friday dress-down days.', false],
  ['Cuban Collar Linen Shirt', 'Shirts', 'Northline', 'Like new', 599, 1699, 'Dusty Pink', '#d9a3a0', SHIRT_SIZES([2, 4, 5, 2, 0]), 'Linen-cotton blend', 'Relaxed fit', 'Camp-collar shirt tried on once and returned. Tags removed, condition as new.', false],
  ['Corduroy Overshirt', 'Shirts', 'Urban Weave', 'New with tags', 899, 2499, 'Mustard', '#c9962e', SHIRT_SIZES([0, 4, 5, 3, 2]), 'Cotton corduroy', 'Boxy fit', 'Heavyweight corduroy overshirt that doubles as a light jacket.', true],
  ['Chambray Work Shirt', 'Shirts', 'Brass Anchor', 'Used', 349, 1399, 'Faded Blue', '#6d8fb3', SHIRT_SIZES([1, 3, 4, 2, 0]), 'Cotton chambray', 'Regular fit', 'Pre-loved chambray with natural fading. Priced low for small marks near the cuff.', false],
  ['Pastel Check Slim Shirt', 'Shirts', 'Loomcraft', 'New with tags', 579, 1599, 'Lavender', '#a79bd1', SHIRT_SIZES([3, 5, 7, 4, 1]), 'Cotton blend', 'Slim fit', 'Soft pastel micro-check, excellent for smart-casual wear.', false],
  ['Classic Polo T-Shirt', 'T-Shirts', 'Northline', 'New with tags', 349, 999, 'Forest Green', '#2f6b47', TEE_SIZES([6, 10, 12, 8, 4]), 'Piqué cotton', 'Regular fit', 'Classic piqué polo with ribbed collar. Overstock from a sportswear line.', true],
  ['Heavyweight Crew Neck Tee', 'T-Shirts', 'Urban Weave', 'New with tags', 299, 899, 'Charcoal', '#3d3f44', TEE_SIZES([8, 12, 12, 9, 5]), '240 GSM combed cotton', 'Boxy fit', 'Thick, structured tee that holds its shape wash after wash.', true],
  ['Graphic Print Tee', 'T-Shirts', 'Tidewater', 'New with tags', 249, 799, 'Off White', '#ece7da', TEE_SIZES([5, 8, 8, 6, 0]), 'Jersey cotton', 'Regular fit', 'Retro surf graphic on soft jersey cotton. Last pieces from a discontinued print.', false],
  ['Striped Breton Tee', 'T-Shirts', 'Kestrel & Co', 'Like new', 279, 899, 'Navy/White', '#31456b', TEE_SIZES([0, 5, 6, 3, 2]), 'Cotton jersey', 'Regular fit', 'Timeless Breton stripes, worn a couple of times and cared for.', false],
  ['Oversized Drop-Shoulder Tee', 'T-Shirts', 'Loomcraft', 'New with tags', 329, 999, 'Black', '#18181a', TEE_SIZES([6, 9, 9, 7, 4]), '220 GSM cotton', 'Oversized', 'Streetwear silhouette with dropped shoulders and a deep hem.', false],
];

const bags = [
  ['Waxed Canvas Messenger Bag', 'Bags', 'Canvas & Co', 'Gently used', 1299, 3999, 'Olive Green', '#5d6b3f', ONE(3), 'Waxed canvas, leather trims', 'Capacity: 14 L, fits 14" laptop', 'Pre-loved waxed canvas messenger with developing patina. Adjustable strap, two buckle closures, padded laptop sleeve. Minor scuffs on the base.', true],
  ['Leather Office Tote', 'Bags', 'Voyager Lane', 'Like new', 2199, 6499, 'Tan', '#a9743f', ONE(2), 'Full-grain leather', 'Capacity: 18 L, fits 15" laptop', 'Used for one month then stored. Spacious structured tote with zip top and two inner pockets.', true],
  ['Weekender Duffel', 'Bags', 'Trailmate', 'New with tags', 1599, 4299, 'Charcoal', '#43464d', ONE(5), 'Water-resistant 600D polyester', 'Capacity: 40 L', 'Surplus from an airline-promo run. Shoe compartment, padded straps and a trolley sleeve.', false],
  ['Vintage Leather Satchel', 'Bags', 'Voyager Lane', 'Used', 1799, 5999, 'Brown', '#6f4528', ONE(1), 'Genuine leather', 'Capacity: 12 L', 'One of one. Pre-owned satchel with honest wear on the corners that adds character.', false],
  ['Canvas Crossbody Sling', 'Bags', 'Canvas & Co', 'New with tags', 649, 1799, 'Khaki', '#b8a779', ONE(8), 'Cotton canvas', 'Capacity: 4 L', 'Compact sling for phone, wallet and keys. Surplus from a boutique order.', false],
  ['Foldable Travel Duffel', 'Bags', 'Trailmate', 'New with tags', 899, 2499, 'Navy', '#243b5e', ONE(6), 'Ripstop nylon', 'Capacity: 32 L, packs into its own pouch', 'Lightweight duffel that folds flat. Great as a spare for shopping trips.', false],
  ['Laptop Briefcase', 'Bags', 'Kestrel & Co', 'Gently used', 1099, 3499, 'Black', '#202125', ONE(2), 'Ballistic nylon', 'Capacity: 16 L, fits 15.6" laptop', 'Ex-corporate briefcase, cleaned and inspected. Smooth zips and solid handles.', false],
  ['Mini Leather Handbag', 'Bags', 'Voyager Lane', 'Like new', 1499, 4499, 'Burgundy', '#6e2437', ONE(2), 'Vegan leather', 'Capacity: 3 L', 'Small structured handbag with detachable strap. Used for a single event.', false],
  ['Hiking Backpack 35L', 'Backpacks', 'Ridgeback', 'New with tags', 1899, 5499, 'Forest', '#2c5a3a', ONE(4), 'Ripstop nylon, YKK zips', 'Capacity: 35 L, rain cover included', 'Ventilated back panel, hip belt and hydration sleeve. Overstock from a trekking-gear importer.', true],
  ['Everyday Laptop Backpack', 'Backpacks', 'Ridgeback', 'New with tags', 999, 2999, 'Graphite', '#3a3c40', ONE(9), 'Water-repellent polyester', 'Capacity: 24 L, fits 15.6" laptop', 'USB charging port, anti-theft back pocket and padded sleeve.', true],
  ['Retro Canvas Rucksack', 'Backpacks', 'Canvas & Co', 'Gently used', 849, 2799, 'Mustard', '#c28f2c', ONE(2), 'Heavy canvas, leather straps', 'Capacity: 20 L', 'Pre-loved rucksack with a drawstring top and magnetic flap. Slight fading, strong stitching.', false],
  ['Kids School Backpack', 'Backpacks', 'Trailmate', 'New with tags', 549, 1599, 'Sky Blue', '#5aa4d4', ONE(10), 'Durable polyester', 'Capacity: 18 L', 'Lightweight with padded straps and a bottle pocket. Surplus from a school-supply order.', false],
  ['Anti-Theft Travel Backpack', 'Backpacks', 'Ridgeback', 'Like new', 1299, 3799, 'Black', '#1c1d20', ONE(3), 'Cut-resistant fabric', 'Capacity: 28 L', 'Hidden zips and RFID pocket. Used on one trip, in near-perfect shape.', false],
  ['Leather Card Wallet', 'Accessories', 'Voyager Lane', 'New with tags', 299, 999, 'Brown', '#7a4a2a', ONE(15), 'Genuine leather', '6 card slots, 1 note compartment', 'Slim wallet from a gifting overrun.', false],
  ['Canvas Belt', 'Accessories', 'Brass Anchor', 'New with tags', 199, 699, 'Khaki', '#bfae82', [{ label: 'M', stock: 6 }, { label: 'L', stock: 6 }, { label: 'XL', stock: 3 }], 'Cotton webbing, metal buckle', 'Adjustable', 'Sturdy canvas belt with brushed-metal buckle.', false],
];

const REVIEWERS = ['Aarav S.', 'Meera K.', 'Rohan P.', 'Isha D.', 'Kabir N.'];
const COMMENTS = [
  [5, 'Better than expected', 'Fabric quality is great and the fit matches the size chart. Surplus pricing is a steal.'],
  [4, 'Good value', 'Looks exactly like the photos. Stitching is neat. Would buy again.'],
  [5, 'Love it', 'Feels premium. Got compliments on the first day.'],
  [3, 'Decent', 'Good for the price, a little loose around the shoulders so consider sizing down.'],
  [4, 'Solid purchase', 'Arrived quickly and nicely packed. Condition matched the description.'],
];

async function run() {
  await connectDB();
  await Promise.all([User.deleteMany({}), Product.deleteMany({}), Order.deleteMany({}), Cart.deleteMany({}), GatewayOrder.deleteMany({})]);
  console.log('Collections cleared');
  if (process.argv.includes('--destroy')) return;

  await User.create({ name: 'Store Admin', email: 'admin@surpluskart.test', password: 'Admin@1234', role: 'admin' });
  await User.create({ name: 'Demo Shopper', email: 'demo@surpluskart.test', password: 'Demo@1234' });
  const reviewers = [];
  for (let i = 0; i < REVIEWERS.length; i++) {
    reviewers.push(await User.create({ name: REVIEWERS[i], email: `reviewer${i + 1}@surpluskart.test`, password: 'Review@1234' }));
  }

  let n = 0;
  for (const [title, category, brand, condition, price, mrp, cname, hex, sizes, material, fit, description, featured] of [...shirts, ...bags]) {
    const isBag = ['Bags', 'Backpacks', 'Accessories'].includes(category);
    const product = new Product({
      title, category, brand, condition, price, mrp, description, featured,
      color: { name: cname, hex },
      sizes,
      highlights: isBag
        ? [`Condition: ${condition}`, material, fit, 'Inspected and cleaned before listing']
        : [`Condition: ${condition}`, material, fit, 'Genuine export surplus, not a second', 'Machine washable'],
      details: {
        material, fit,
        care: isBag ? 'Wipe with a damp cloth. Do not machine wash.' : 'Machine wash cold, tumble dry low, iron on medium.',
        origin: 'India',
        measurements: isBag ? fit : 'Size chart available on the product page',
      },
      sold: (n * 7) % 31,
    });
    // 2-4 seeded reviews each
    const count = 2 + (n % 3);
    for (let k = 0; k < count; k++) {
      const [rating, rtitle, comment] = COMMENTS[(n + k) % COMMENTS.length];
      product.reviews.push({ user: reviewers[(n + k) % reviewers.length]._id, name: reviewers[(n + k) % reviewers.length].name, rating, title: rtitle, comment, verifiedPurchase: k % 2 === 0 });
    }
    product.recalcRating();
    await product.save();
    n++;
  }
  console.log(`Seeded ${n} products and ${reviewers.length + 2} users`);
  console.log('Admin: admin@surpluskart.test / Admin@1234');
  console.log('Demo : demo@surpluskart.test  / Demo@1234');
}

run()
  .catch((e) => { console.error(e); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
