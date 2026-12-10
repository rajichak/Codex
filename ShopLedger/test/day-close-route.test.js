var test = require('node:test');
var assert = require('node:assert/strict');
var http = require('node:http');
var express = require('express');
var reportRoutes = require('../routes/reports');
var store = require('../lib/store');

function request(server, path, cookie) {
  return new Promise(function (resolve, reject) {
    var options = { host: '127.0.0.1', port: server.address().port, path: path };
    if (cookie) options.headers = { Cookie: cookie };
    http.get(options, function (res) {
      var chunks = [];
      res.on('data', function (chunk) { chunks.push(chunk); });
      res.on('end', function () {
        resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString() });
      });
    }).on('error', reject);
  });
}

test('demo day-close endpoint serves the synthetic report without opening the live store', async function (t) {
  var originalRead = store.read;
  store.read = function () { throw new Error('Demo endpoint must not read the live store'); };
  t.after(function () { store.read = originalRead; });

  var app = express();
  app.use('/api', reportRoutes);
  var server = http.createServer(app);
  await new Promise(function (resolve) { server.listen(0, '127.0.0.1', resolve); });
  t.after(function () { return new Promise(function (resolve) { server.close(resolve); }); });

  var response = await request(server, '/api/day-close/demo');
  var report = JSON.parse(response.body);

  assert.equal(response.status, 200);
  assert.equal(report.ok, true);
  assert.equal(report.source, 'demo');
  assert.equal(report.date, '2026-06-15');
  assert.ok(report.issueCount > 0);
});

test('day-close demo is protected by the server API authentication middleware', async function (t) {
  var testKey = 'day-close-route-test-key';
  var config = require('../config');
  var previousKey = config.adminKey;
  config.adminKey = testKey;
  var app;
  try {
    app = require('../server');
  } finally {
    config.adminKey = previousKey;
  }

  var auth = require('../lib/auth');
  var server = http.createServer(app);
  await new Promise(function (resolve) { server.listen(0, '127.0.0.1', resolve); });
  t.after(function () { return new Promise(function (resolve) { server.close(resolve); }); });

  var page = await request(server, '/');
  assert.equal(page.status, 200);
  assert.match(page.body, /id="tab-close"/);
  assert.match(page.body, /Day-Close Checker/);
  assert.equal((await request(server, '/api/day-close/demo')).status, 401);

  var token = auth.createSessionToken(testKey, Math.floor(Date.now() / 1000) + 60);
  var response = await request(server, '/api/day-close/demo', auth.cookieName + '=' + token);
  var report = JSON.parse(response.body);
  assert.equal(response.status, 200);
  assert.equal(report.source, 'demo');
  assert.equal(report.date, '2026-06-15');
});
