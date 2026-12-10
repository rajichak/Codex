var dates = require('./dates');
var inventory = require('./inventory');
var ledger = require('./ledger');

exports.normalizeNewOrderStatus = function (status) {
  var normalized = status == null || status === '' ? 'completed' : status;
  if (typeof normalized !== 'string' ||
      (normalized !== 'completed' && normalized !== 'pending')) return null;
  return normalized;
};

exports.normalizePaymentMode = function (paymentMode) {
  if (paymentMode == null || paymentMode === '') return 'cash';
  if (typeof paymentMode !== 'string') return null;
  var normalized = paymentMode.trim().toLowerCase();
  if (normalized !== 'cash' && normalized !== 'upi' && normalized !== 'khata') return null;
  return normalized;
};

exports.parseOrderQuantity = function (value) {
  if (typeof value !== 'number' && typeof value !== 'string') return null;
  var quantity = Number(value);
  return Number.isSafeInteger(quantity) && quantity >= 1 ? quantity : null;
};

exports.add = function (db, orderData) {
  var order = {
    id: db.nextOrderId++,
    date: orderData.date || dates.today(),
    customer: orderData.customer || 'Walk-in',
    customerId: orderData.customerId || null,
    paymentMode: orderData.paymentMode || 'cash',
    status: orderData.status || 'completed',
    items: orderData.items || [],
    coupon: orderData.coupon || '',
    subtotal: orderData.subtotal,
    discount: orderData.discount,
    tax: orderData.tax,
    total: orderData.total
  };

  db.orders.push(order);
  return order;
};

exports.get = function (db, id) {
  for (var i = 0; i < db.orders.length; i++) {
    if (db.orders[i].id == id) return db.orders[i];
  }
  return null;
};

// Added Aug 2021 (Rohit): cancel an order and release its inventory
exports.cancel = function (db, id, reason) {
  var order = exports.get(db, id);
  if (!order) return { ok: false, error: 'Order not found' };
  if (order.status === 'cancelled') {
    return { ok: false, error: 'Order #' + order.id + ' is already cancelled' };
  }

  // Prevent a paid Khata order reversal from turning payments into an
  // untracked negative balance. Check this before changing order or stock.
  if (order.paymentMode === 'khata' && order.customerId) {
    var reversal = ledger.reverseOrderDebit(db, order.customerId, order.total);
    if (reversal && !reversal.ok) return reversal;
  }

  order.status = 'cancelled';
  order.cancelledAt = dates.today();
  order.cancelReason = reason || 'Cancelled by operator';

  // Restore the physical stock deducted when this order was placed.
  inventory.restore(db.products, order.items);

  return { ok: true, order: order };
};

// Lists orders with optional search, status, and date range filters (newest first)
exports.list = function (db, filters) {
  var opts = filters || {};
  var list = db.orders.slice();

  if (opts.status && opts.status !== 'all') {
    list = list.filter(function (o) {
      return (o.status || 'completed') === opts.status;
    });
  }

  if (opts.search) {
    var q = String(opts.search).toLowerCase().trim();
    list = list.filter(function (o) {
      var idMatch = String(o.id).indexOf(q) !== -1;
      var custMatch = String(o.customer || 'Walk-in').toLowerCase().indexOf(q) !== -1;
      var couponMatch = String(o.coupon || '').toLowerCase().indexOf(q) !== -1;
      return idMatch || custMatch || couponMatch;
    });
  }

  if (opts.from) {
    var fromKey = dates.toSortableDateKey(opts.from);
    if (!fromKey) return [];
    list = list.filter(function (o) {
      var orderKey = dates.toSortableDateKey(o.date);
      return orderKey !== '' && orderKey >= fromKey;
    });
  }

  if (opts.to) {
    var toKey = dates.toSortableDateKey(opts.to);
    if (!toKey) return [];
    list = list.filter(function (o) {
      var orderKey = dates.toSortableDateKey(o.date);
      return orderKey !== '' && orderKey <= toKey;
    });
  }

  // Newest first; use descending order ID to stabilize same-day orders.
  return list.sort(function (a, b) {
    var aKey = dates.toSortableDateKey(a.date);
    var bKey = dates.toSortableDateKey(b.date);
    if (aKey !== bKey) {
      if (!aKey) return 1;
      if (!bKey) return -1;
      return aKey < bKey ? 1 : -1;
    }
    return Number(b.id || 0) - Number(a.id || 0);
  });
};
