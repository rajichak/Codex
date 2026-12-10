var test = require('node:test');
var assert = require('node:assert/strict');
var ledger = require('../lib/ledger');

function createDb() {
  return {
    customers: [{
      id: 7,
      name: 'Priya Sharma',
      openingBalance: 20,
      totalBilled: 100,
      totalSettled: 20
    }],
    nextSettlementId: 3,
    settlements: []
  };
}

test('rejects a settlement above outstanding balance without changing ledger data', function () {
  var db = createDb();
  var before = JSON.parse(JSON.stringify(db));

  var result = ledger.recordSettlement(db, 7, '100.01', 'upi', 'too much');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'You have only ₹100.00 outstanding. Enter ₹100.00 or less.');
  assert.deepEqual(db, before);
});

test('accepts payment equal to outstanding balance and leaves zero due', function () {
  var db = createDb();

  var result = ledger.recordSettlement(db, 7, '100.00', 'upi', 'settled');

  assert.equal(result.ok, true);
  assert.equal(result.customer.totalSettled, 120);
  assert.equal(result.customer.balance, 0);
  assert.equal(db.settlements.length, 1);
  assert.equal(db.settlements[0].amount, 100);
});

test('accepts a partial payment and reports the remaining outstanding amount', function () {
  var db = createDb();

  var result = ledger.recordSettlement(db, 7, '35.50', 'cash', 'part payment');

  assert.equal(result.ok, true);
  assert.equal(result.customer.balance, 64.5);
  assert.equal(result.customer.totalSettled, 55.5);
});

test('rejects a payment when no outstanding balance remains', function () {
  var db = createDb();
  db.customers[0].totalSettled = 120;
  var before = JSON.parse(JSON.stringify(db));

  var result = ledger.recordSettlement(db, 7, '0.01', 'upi', 'credit attempt');

  assert.equal(result.ok, false);
  assert.equal(result.error, 'You have only ₹0.00 outstanding. Enter ₹0.00 or less.');
  assert.deepEqual(db, before);
});
