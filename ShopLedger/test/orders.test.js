var test = require('node:test');
var assert = require('node:assert/strict');
var orders = require('../lib/orders');

test('new order status defaults to completed only when omitted', function () {
  assert.equal(orders.normalizeNewOrderStatus(undefined), 'completed');
  assert.equal(orders.normalizeNewOrderStatus(null), 'completed');
  assert.equal(orders.normalizeNewOrderStatus(''), 'completed');
});

test('new orders accept only completed or pending status', function () {
  assert.equal(orders.normalizeNewOrderStatus('completed'), 'completed');
  assert.equal(orders.normalizeNewOrderStatus('pending'), 'pending');
  assert.equal(orders.normalizeNewOrderStatus('cancelled'), null);
  assert.equal(orders.normalizeNewOrderStatus('unknown'), null);
  assert.equal(orders.normalizeNewOrderStatus(1), null);
});

test('payment mode defaults to cash and only accepts cash, upi, or khata', function () {
  assert.equal(orders.normalizePaymentMode(undefined), 'cash');
  assert.equal(orders.normalizePaymentMode(''), 'cash');
  assert.equal(orders.normalizePaymentMode('CASH'), 'cash');
  assert.equal(orders.normalizePaymentMode(' UPI '), 'upi');
  assert.equal(orders.normalizePaymentMode('Khata'), 'khata');
  assert.equal(orders.normalizePaymentMode('giftcard'), null);
  assert.equal(orders.normalizePaymentMode('khata ' + '\t'), 'khata');
  assert.equal(orders.normalizePaymentMode(123), null);
});

test('order quantities must be positive whole numbers', function () {
  assert.equal(orders.parseOrderQuantity(1), 1);
  assert.equal(orders.parseOrderQuantity('3'), 3);
  assert.equal(orders.parseOrderQuantity(0), null);
  assert.equal(orders.parseOrderQuantity(-2), null);
  assert.equal(orders.parseOrderQuantity(1.5), null);
  assert.equal(orders.parseOrderQuantity('abc'), null);
  assert.equal(orders.parseOrderQuantity('2 units'), null);
  assert.equal(orders.parseOrderQuantity(true), null);
  assert.equal(orders.parseOrderQuantity(null), null);
});

function createKhataOrderDb(totalBilled, totalSettled) {
  return {
    products: [{ id: 1, stock: 4, reserved: 0 }],
    customers: [{
      id: 7,
      name: 'Priya Sharma',
      openingBalance: 0,
      totalBilled: totalBilled,
      totalSettled: totalSettled
    }],
    orders: [{
      id: 1001,
      status: 'completed',
      paymentMode: 'khata',
      customerId: 7,
      total: 100,
      items: [{ id: 1, qty: 1 }]
    }]
  };
}

test('refuses cancelling a settled Khata order without changing order, stock, or ledger', function () {
  var db = createKhataOrderDb(100, 100);
  var before = JSON.parse(JSON.stringify(db));

  var result = orders.cancel(db, 1001, 'Customer paid already');

  assert.equal(result.ok, false);
  assert.match(result.error, /balance of -₹100\.00/);
  assert.deepEqual(db, before);
});

test('cancels a Khata order when its reversal keeps balance nonnegative', function () {
  var db = createKhataOrderDb(200, 0);

  var result = orders.cancel(db, 1001, 'Cancelled before payment');

  assert.equal(result.ok, true);
  assert.equal(result.order.status, 'cancelled');
  assert.equal(db.products[0].stock, 5);
  assert.equal(db.customers[0].totalBilled, 100);
  assert.equal(db.customers[0].balance, 100);
});
