const mongoose = require('mongoose'), bcrypt = require('bcryptjs');
const { User, Product } = require('./models');
(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  if (!await Product.countDocuments()) await Product.insertMany([
    ['Wireless mouse','Electronics',599],['Mechanical keyboard','Electronics',2499],['Steel bottle','Home',399],
    ['Desk lamp','Home',899],['Backpack','Bags',1299],['Running shoes','Footwear',1999]
  ].map(([name, category, price]) => ({ name, category, price, stock: 25 })));
  const { ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (ADMIN_EMAIL && ADMIN_PASSWORD) await User.updateOne({ email: ADMIN_EMAIL.toLowerCase() },
    { name: 'Admin', role: 'admin', password: await bcrypt.hash(ADMIN_PASSWORD, 10) }, { upsert: true });
  console.log('Seeded'); await mongoose.disconnect();
})();
