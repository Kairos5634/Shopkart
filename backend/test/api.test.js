const { test, before, after } = require('node:test'), assert = require('node:assert');
process.env.JWT_SECRET = 'test';
const app = require('../app');
let server, base;
before(() => { server = app.listen(0); base = `http://127.0.0.1:${server.address().port}/api`; });
after(() => server.close());
test('health is 503 without a database', async () => assert.equal((await fetch(base + '/health')).status, 503));
test('orders need login', async () => assert.equal((await fetch(base + '/orders')).status, 401));
test('short password rejected', async () => {
  const r = await fetch(base + '/register', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"email":"a@b.c","password":"1"}' });
  assert.equal(r.status, 400);
});
