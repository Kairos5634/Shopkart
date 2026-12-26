const { Schema, model } = require('mongoose');
exports.User = model('User', new Schema({ name: String,
  email: { type: String, unique: true, required: true, lowercase: true },
  password: { type: String, required: true }, role: { type: String, default: 'customer' } }));
exports.Product = model('Product', new Schema({ name: { type: String, required: true },
  category: String, price: { type: Number, required: true, min: 0 }, stock: { type: Number, default: 0, min: 0 } }));
exports.Order = model('Order', new Schema({ user: { type: Schema.Types.ObjectId, ref: 'User' },
  items: [{ product: Schema.Types.ObjectId, name: String, price: Number, qty: Number }],
  total: Number, address: String, status: { type: String, default: 'placed' } }, { timestamps: true }));
