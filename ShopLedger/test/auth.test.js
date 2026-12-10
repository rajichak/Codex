var test = require('node:test');
var assert = require('node:assert/strict');
var http = require('node:http');
var express = require('express');
var auth = require('../lib/auth');

var TEST_KEY = 'test-admin-key-for-auth-tests';

function request(server, method, path, body, cookie) {
  var address = server.address();
  var payload = body == null ? null : JSON.stringify(body);
  var headers = {};
  if (payload) headers['Content-Type'] = 'application/json';
  if (cookie) headers.Cookie = cookie;

  return new Promise(function (resolve, reject) {
    var req = http.request({
      host: '127.0.0.1',
      port: address.port,
      method: method,
      path: path,
      headers: headers
    }, function (res) {
      var chunks = [];
      res.on('data', function (chunk) { chunks.push(chunk); });
      res.on('end', function () {
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString()
        });
      });
    });
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function makeServer(key) {
  var app = express();
  app.use(express.json());
  app.post('/api/auth/login', auth.createLoginHandler(key));
  app.get('/api/auth/status', auth.createStatusHandler(key));
  app.post('/api/auth/logout', auth.createLogoutHandler);
  app.use('/api', auth.createApiMiddleware(key));
  app.get('/api/private', function (req, res) { res.json({ ok: true }); });
  app.get('/orders/:id/invoice', auth.createApiMiddleware(key), function (req, res) {
    res.send('test invoice');
  });
  return http.createServer(app);
}

test('session tokens accept only signed, unexpired timestamps', function () {
  var valid = auth.createSessionToken(TEST_KEY, 2000);
  assert.equal(auth.verifySessionToken(valid, TEST_KEY, 1999), true);
  assert.equal(auth.verifySessionToken(valid, TEST_KEY, 2000), false);
  assert.equal(auth.verifySessionToken(valid, 'another-key', 1999), false);
  assert.equal(auth.verifySessionToken(valid + 'x', TEST_KEY, 1999), false);
  assert.equal(auth.verifySessionToken('not-a-token', TEST_KEY, 1999), false);
});

test('API and invoice routes deny missing credentials, accept login cookie, and logout', async function (t) {
  var server = makeServer(TEST_KEY);
  await new Promise(function (resolve) { server.listen(0, '127.0.0.1', resolve); });
  t.after(function () { return new Promise(function (resolve) { server.close(resolve); }); });

  assert.equal((await request(server, 'GET', '/api/private')).status, 401);
  assert.equal((await request(server, 'GET', '/orders/1008/invoice')).status, 401);

  var badLogin = await request(server, 'POST', '/api/auth/login', { key: 'wrong' });
  assert.equal(badLogin.status, 401);
  assert.equal(badLogin.headers['set-cookie'], undefined);

  var login = await request(server, 'POST', '/api/auth/login', { key: TEST_KEY });
  assert.equal(login.status, 200);
  var setCookie = login.headers['set-cookie'][0];
  assert.match(setCookie, /HttpOnly/);
  assert.match(setCookie, /SameSite=Strict/);
  assert.match(setCookie, /Path=\//);
  var cookie = setCookie.split(';')[0];

  assert.equal((await request(server, 'GET', '/api/auth/status', null, cookie)).status, 204);
  assert.equal((await request(server, 'GET', '/api/private', null, cookie)).status, 200);
  assert.equal((await request(server, 'GET', '/orders/1008/invoice', null, cookie)).status, 200);

  var logout = await request(server, 'POST', '/api/auth/logout', {}, cookie);
  assert.equal(logout.status, 204);
  assert.match(logout.headers['set-cookie'][0], /Max-Age=0/);
});

test('API auth fails closed when ADMIN_KEY is not configured', async function (t) {
  var server = makeServer(null);
  await new Promise(function (resolve) { server.listen(0, '127.0.0.1', resolve); });
  t.after(function () { return new Promise(function (resolve) { server.close(resolve); }); });

  assert.equal((await request(server, 'POST', '/api/auth/login', { key: TEST_KEY })).status, 503);
  assert.equal((await request(server, 'GET', '/api/auth/status')).status, 503);
  assert.equal((await request(server, 'GET', '/api/private')).status, 503);
});
