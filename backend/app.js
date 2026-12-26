const express = require('express'), bcrypt = require('bcryptjs'), jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { User, Product, Order } = require('./models');
const app = express();
app.use(express.json({ limit: '50kb' }));
const fail = (status, msg) => Object.assign(new Error(msg), { status });
const sign = u => ({ token: jwt.sign({ id: u.id, role: u.role }, process.env.JWT_SECRET, { expiresIn: '1d' }), name: u.name, role: u.role });
const auth = (role) => (req, res, next) => {
  try { req.user = jwt.verify((req.headers.authorization || '').slice(7), process.env.JWT_SECRET); }
  catch { throw fail(401, 'Please log in'); }
  if (role && req.user.role !== role) throw fail(403, 'Not allowed');
  next();
};
app.get('/api/health', (req, res) => {
  const up = mongoose.connection.readyState === 1;
  res.status(up ? 200 : 503).json({ status: up ? 'ok' : 'db down', version: process.env.APP_VERSION || 'dev' });
});
app.post('/api/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  if (typeof email !== 'string' || typeof password !== 'string' || password.length < 8) throw fail(400, 'Email and a password of 8+ characters are needed');
  if (await User.exists({ email: email.toLowerCase() })) throw fail(409, 'Email already registered');
  res.status(201).json(sign(await User.create({ name: String(name || email), email, password: await bcrypt.hash(password, 10) })));
});
app.post('/api/login', async (req, res) => {
  const { email, password } = req.body || {};
  const u = await User.findOne({ email: String(email).toLowerCase() });
  if (!u || !await bcrypt.compare(String(password), u.password)) throw fail(401, 'Wrong email or password');
  res.json(sign(u));
});
app.get('/api/products', async (req, res) => {
  const q = String(req.query.q || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  res.json(await Product.find(q ? { name: new RegExp(q, 'i') } : {}).limit(100));
});
app.post('/api/products', auth('admin'), async (req, res) => {
  const { name, category, price, stock } = req.body || {};
  res.status(201).json(await Product.create({ name, category, price, stock }));
});
app.post('/api/orders', auth(), async (req, res) => {
  const { items, address } = req.body || {};
  if (!Array.isArray(items) || !items.length || !address) throw fail(400, 'Cart and address are needed');
  if (!items.every(i => mongoose.isValidObjectId(i.id) && Number.isInteger(i.qty) && i.qty > 0)) throw fail(400, 'Invalid cart');
  let order;
  await mongoose.connection.transaction(async session => {
    const lines = [];
    for (const { id, qty } of items) {
      const p = await Product.findOneAndUpdate({ _id: id, stock: { $gte: qty } }, { $inc: { stock: -qty } }, { session });
      if (!p) throw fail(409, 'An item is out of stock');
      lines.push({ product: p._id, name: p.name, price: p.price, qty });
    }
    const total = lines.reduce((s, l) => s + l.price * l.qty, 0);
    [order] = await Order.create([{ user: req.user.id, items: lines, total, address: String(address) }], { session });
  });
  res.status(201).json(order);
});
app.get('/api/orders', auth(), async (req, res) => res.json(await Order.find({ user: req.user.id }).sort('-createdAt')));
app.use((err, req, res, next) => {
  if (!err.status) console.error(err);
  res.status(err.status || 500).json({ error: err.status ? err.message : 'Server error' });
});
module.exports = app;
