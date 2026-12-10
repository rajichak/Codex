var test = require('node:test');
var assert = require('node:assert/strict');
var dayClose = require('../lib/day-close');
var demo = require('../data/day-close-demo.json');

test('day-close demo fixture uses synthetic records without email or phone identifiers', function () {
  var fixture = JSON.stringify(demo);

  assert.doesNotMatch(fixture, /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  assert.doesNotMatch(fixture, /(?:\+?\d[\s-]?){10,}/);
  assert.match(fixture, /Demo Wholesale/);
});

test('day-close demo totals exclude cancelled orders and separate pending value', function () {
  var report = dayClose.build(demo.data, demo.date, 'demo');

  assert.equal(report.ok, true);
  assert.equal(report.date, '2026-06-15');
  assert.equal(report.source, 'demo');
  assert.equal(report.summary.orderCount, 5);
  assert.equal(report.summary.completedOrderCount, 3);
  assert.equal(report.summary.pendingOrderCount, 1);
  assert.equal(report.summary.cancelledOrderCount, 1);
  assert.equal(report.summary.recordedOrderValue, 1837.5);
  assert.equal(report.summary.completedOrderValue, 1312.5);
  assert.equal(report.summary.pendingOrderValue, 525);
  assert.equal(report.summary.orderValueByMode.cash, 210);
  assert.equal(report.summary.orderValueByMode.upi, 1050);
  assert.equal(report.summary.orderValueByMode.khata, 525);
  assert.equal(report.summary.orderValueByMode.other, 52.5);
  assert.equal(report.summary.settlementsRecorded, 100);
});

test('day-close flags invoice, payment-mode, Khata, and inventory anomalies', function () {
  var report = dayClose.build(demo.data, demo.date, 'demo');
  var issues = report.issues;

  assert.ok(issues.some(function (issue) {
    return issue.category === 'Invoice reconciliation' && issue.reference === 'Order #1002';
  }));
  assert.ok(issues.some(function (issue) {
    return issue.category === 'Payment mode' && issue.reference === 'Order #1005';
  }));
  assert.ok(issues.some(function (issue) {
    return issue.category === 'Khata balance' && issue.reference === 'Demo Retail A' && /negative|balance is -₹/.test(issue.message);
  }));
  assert.ok(issues.some(function (issue) {
    return issue.category === 'Inventory' && issue.reference === 'Demo Tea 250g';
  }));
  assert.ok(report.errorCount > 0);
  assert.equal(report.warningCount, 1);
});

test('day-close checks stored records without mutating input data', function () {
  var input = JSON.parse(JSON.stringify(demo.data));
  var before = JSON.parse(JSON.stringify(input));

  dayClose.build(input, demo.date, 'demo');

  assert.deepEqual(input, before);
});

test('day-close reports malformed quantity and price data', function () {
  var input = JSON.parse(JSON.stringify(demo.data));
  input.orders[0].items[0].qty = 1.5;
  input.orders[0].items[0].price = 'not-a-price';

  var report = dayClose.build(input, demo.date, 'demo');

  assert.ok(report.issues.some(function (issue) {
    return issue.category === 'Order lines' && issue.reference === 'Order #1001';
  }));
});

test('day-close accepts valid ISO and DD/MM/YYYY dates and rejects invalid dates', function () {
  assert.equal(dayClose.build(demo.data, '2026-06-15').ok, true);
  assert.equal(dayClose.build(demo.data, '15/06/2026').ok, true);
  assert.deepEqual(dayClose.build(demo.data, '31/02/2026'), {
    ok: false,
    error: 'Choose a valid date.'
  });
});
