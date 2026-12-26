const mongoose = require('mongoose'), app = require('./app');
const { MONGO_URI, JWT_SECRET, PORT = 5000 } = process.env;
if (!MONGO_URI || !JWT_SECRET) { console.error('Set MONGO_URI and JWT_SECRET'); process.exit(1); }
mongoose.connect(MONGO_URI).then(() => app.listen(PORT, () => console.log('API on ' + PORT)))
  .catch(e => { console.error(e.message); process.exit(1); });
process.on('SIGTERM', () => mongoose.disconnect().then(() => process.exit(0)));
