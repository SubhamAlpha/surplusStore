const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../middleware/auth');

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const str = (v) => (typeof v === 'string' ? v : '');

const userPayload = (u) => ({ id: u._id, name: u.name, email: u.email, role: u.role });

exports.register = asyncHandler(async (req, res) => {
  const name = str(req.body.name).trim();
  const email = str(req.body.email).trim().toLowerCase();
  const password = str(req.body.password);
  const errors = {};
  if (name.length < 2) errors.name = 'Name must be at least 2 characters';
  if (!EMAIL_RE.test(email)) errors.email = 'Enter a valid email address';
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
    errors.password = 'Password must be 8+ characters with a letter and a number';
  if (Object.keys(errors).length) throw new ApiError(400, 'Validation failed', errors);

  if (await User.findOne({ email })) throw new ApiError(409, 'An account with this email already exists');
  // role is never taken from the request body (prevents privilege escalation)
  const user = await User.create({ name, email, password });
  res.status(201).json({ token: signToken(user._id), user: userPayload(user) });
});

exports.login = asyncHandler(async (req, res) => {
  const email = str(req.body.email).trim().toLowerCase();
  const password = str(req.body.password);
  const user = await User.findOne({ email }).select('+password');
  // same message for unknown email / wrong password: no user enumeration
  if (!user || !(await user.matchPassword(password))) throw new ApiError(401, 'Invalid email or password');
  res.json({ token: signToken(user._id), user: userPayload(user) });
});

exports.me = asyncHandler(async (req, res) => {
  res.json({ user: { ...userPayload(req.user), addresses: req.user.addresses } });
});

exports.updateProfile = asyncHandler(async (req, res) => {
  const name = str(req.body.name).trim();
  if (name.length < 2) throw new ApiError(400, 'Name must be at least 2 characters');
  req.user.name = name;
  await req.user.save();
  res.json({ user: userPayload(req.user) });
});

exports.addAddress = asyncHandler(async (req, res) => {
  const { fullName, phone, line1, line2, city, state, pincode } = req.body;
  if (!/^\d{6}$/.test(str(pincode))) throw new ApiError(400, 'Pincode must be 6 digits');
  if (!/^\d{10}$/.test(str(phone))) throw new ApiError(400, 'Phone must be 10 digits');
  req.user.addresses.push({ fullName, phone, line1, line2, city, state, pincode });
  await req.user.save();
  res.status(201).json({ addresses: req.user.addresses });
});

exports.deleteAddress = asyncHandler(async (req, res) => {
  req.user.addresses.pull({ _id: req.params.id });
  await req.user.save();
  res.json({ addresses: req.user.addresses });
});
