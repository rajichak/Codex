var dates = require('./dates');
var invoice = require('./invoice');

function round2(value) {
  return Math.round((Number(value) + 1e-9) * 100) / 100;
}

function amount(value) {
  if (value == null || (typeof value === 'string' && value.trim() === '')) return null;
  var number = Number(value);
  return isFinite(number) ? number : null;
}

function addIssue(issues, severity, category, reference, message) {
  issues.push({
    severity: severity,
    category: category,
    reference: reference,
    message: message
  });
}

function labelForOrder(order) {
  return 'Order #' + (order.id == null ? 'unknown' : order.id);
}

function compareInvoice(order, issues) {
  var reference = labelForOrder(order);
  var stored = {
    subtotal: amount(order.subtotal),
    discount: amount(order.discount),
    tax: amount(order.tax),
    total: amount(order.total)
  };

  if (stored.subtotal === null || stored.discount === null ||
      stored.tax === null || stored.total === null) {
    addIssue(issues, 'error', 'Order totals', reference,
      'One or more saved subtotal, discount, GST, or total values are missing or invalid.');
    return;
  }

  var expectedTotal = round2(stored.subtotal - stored.discount + stored.tax);
  if (Math.abs(round2(expectedTotal - stored.total)) >= 0.01) {
    addIssue(issues, 'error', 'Order totals', reference,
      'Saved total is ₹' + stored.total.toFixed(2) +
      '; subtotal minus discount plus GST is ₹' + expectedTotal.toFixed(2) + '.');
  }

  try {
    var figures = invoice.computeInvoiceFigures(order);
    var fields = ['subtotal', 'discount', 'tax', 'total'];
    var mismatches = [];
    for (var i = 0; i < fields.length; i++) {
      var field = fields[i];
      var invoiceValue = amount(figures[field]);
      if (invoiceValue === null || Math.abs(round2(invoiceValue - stored[field])) >= 0.01) {
        mismatches.push(field === 'tax' ? 'GST' : field);
      }
    }
    if (mismatches.length) {
      addIssue(issues, 'error', 'Invoice reconciliation', reference,
        'Invoice and saved order differ in: ' + mismatches.join(', ') + '.');
    }
  } catch (error) {
    addIssue(issues, 'error', 'Invoice reconciliation', reference,
      'Invoice figures could not be calculated from the saved line items.');
  }
}

function checkLineItems(order, issues) {
  var items = order.items;
  if (!Array.isArray(items) || !items.length) {
    addIssue(issues, 'error', 'Order lines', labelForOrder(order),
      'Order has no valid line-item list.');
    return;
  }

  for (var i = 0; i < items.length; i++) {
    var item = items[i] || {};
    var quantity = amount(item.qty);
    var price = amount(item.price);
    if (quantity === null || !Number.isSafeInteger(quantity) || quantity < 1 ||
        price === null || price < 0) {
      addIssue(issues, 'error', 'Order lines', labelForOrder(order),
        'Line ' + (i + 1) + ' has an invalid quantity or unit price.');
    }
  }
}

exports.build = function (db, dateInput, source) {
  var dateKey = dates.toSortableDateKey(dateInput);
  if (!dateKey) {
    return { ok: false, error: 'Choose a valid date.' };
  }

  var issues = [];
  var summary = {
    orderCount: 0,
    completedOrderCount: 0,
    pendingOrderCount: 0,
    cancelledOrderCount: 0,
    recordedOrderValue: 0,
    completedOrderValue: 0,
    pendingOrderValue: 0,
    discountTotal: 0,
    gstTotal: 0,
    settlementsRecorded: 0,
    settlementsByMode: { cash: 0, upi: 0, other: 0 },
    orderValueByMode: { cash: 0, upi: 0, khata: 0, other: 0 }
  };
  var allOrders = db.orders || [];

  for (var i = 0; i < allOrders.length; i++) {
    var order = allOrders[i];
    if (dates.toSortableDateKey(order.date) !== dateKey) continue;

    summary.orderCount++;
    var status = order.status || 'completed';
    if (status === 'cancelled') {
      summary.cancelledOrderCount++;
      continue;
    }

    if (status !== 'completed' && status !== 'pending') {
      addIssue(issues, 'warning', 'Order status', labelForOrder(order),
        'Saved status “' + String(status) + '” is not a recognized order status.');
    }

    var orderTotal = amount(order.total);
    if (orderTotal === null) {
      addIssue(issues, 'error', 'Order totals', labelForOrder(order),
        'Saved order total is missing or invalid.');
    } else {
      summary.recordedOrderValue = round2(summary.recordedOrderValue + orderTotal);
      if (status === 'pending') {
        summary.pendingOrderCount++;
        summary.pendingOrderValue = round2(summary.pendingOrderValue + orderTotal);
      } else {
        summary.completedOrderCount++;
        summary.completedOrderValue = round2(summary.completedOrderValue + orderTotal);
      }

      var mode = String(order.paymentMode || 'cash').toLowerCase();
      if (mode === 'cash' || mode === 'upi' || mode === 'khata') {
        summary.orderValueByMode[mode] = round2(summary.orderValueByMode[mode] + orderTotal);
      } else {
        summary.orderValueByMode.other = round2(summary.orderValueByMode.other + orderTotal);
        addIssue(issues, 'warning', 'Payment mode', labelForOrder(order),
          'Saved payment mode “' + String(order.paymentMode) + '” is not cash, UPI, or Khata.');
      }
    }

    var discountAmount = amount(order.discount == null ? 0 : order.discount);
    var taxAmount = amount(order.tax == null ? 0 : order.tax);
    if (discountAmount === null || taxAmount === null) {
      addIssue(issues, 'error', 'Order totals', labelForOrder(order),
        'Saved discount or GST amount is invalid.');
    } else {
      summary.discountTotal = round2(summary.discountTotal + discountAmount);
      summary.gstTotal = round2(summary.gstTotal + taxAmount);
    }
    checkLineItems(order, issues);
    compareInvoice(order, issues);
  }

  var settlements = db.settlements || [];
  for (var j = 0; j < settlements.length; j++) {
    var settlement = settlements[j];
    if (dates.toSortableDateKey(settlement.date) !== dateKey) continue;
    var settlementAmount = amount(settlement.amount);
    if (settlementAmount === null || settlementAmount <= 0) {
      addIssue(issues, 'error', 'Khata settlement',
        'Settlement #' + (settlement.id == null ? 'unknown' : settlement.id),
        'Saved settlement amount is missing, invalid, or not positive.');
      continue;
    }
    summary.settlementsRecorded = round2(summary.settlementsRecorded + settlementAmount);
    var settlementMode = String(settlement.mode || 'upi').toLowerCase();
    if (settlementMode === 'cash' || settlementMode === 'upi') {
      summary.settlementsByMode[settlementMode] = round2(summary.settlementsByMode[settlementMode] + settlementAmount);
    } else {
      summary.settlementsByMode.other = round2(summary.settlementsByMode.other + settlementAmount);
    }
  }

  var customers = db.customers || [];
  for (var k = 0; k < customers.length; k++) {
    var customer = customers[k];
    var calculatedBalance = round2(
      Number(customer.openingBalance || 0) +
      Number(customer.totalBilled || 0) -
      Number(customer.totalSettled || 0)
    );
    var customerName = String(customer.name || ('Customer #' + customer.id));
    var storedBalance = amount(customer.balance);

    if (storedBalance !== null && Math.abs(round2(storedBalance - calculatedBalance)) >= 0.01) {
      addIssue(issues, 'error', 'Khata balance', customerName,
        'Saved balance is ₹' + storedBalance.toFixed(2) +
        '; ledger entries calculate to ₹' + calculatedBalance.toFixed(2) + '.');
    }
    if (calculatedBalance < 0) {
      addIssue(issues, 'error', 'Khata balance', customerName,
        'Calculated balance is -₹' + Math.abs(calculatedBalance).toFixed(2) +
        '. Review settlements, cancellations, and refunds.');
    }
  }

  var products = db.products || [];
  for (var m = 0; m < products.length; m++) {
    var product = products[m];
    var stock = amount(product.stock == null ? 0 : product.stock);
    var reserved = amount(product.reserved == null ? 0 : product.reserved);
    var productLabel = String(product.name || ('Product #' + product.id));
    if (stock === null || reserved === null || stock < 0 || reserved < 0 || reserved > stock) {
      addIssue(issues, 'error', 'Inventory', productLabel,
        'Physical and reserved quantities are invalid or reserved stock exceeds physical stock.');
    }
  }

  var errorCount = 0;
  var warningCount = 0;
  for (var n = 0; n < issues.length; n++) {
    if (issues[n].severity === 'error') errorCount++;
    else warningCount++;
  }

  var dateParts = dateKey.split('-');
  return {
    ok: true,
    date: dateKey,
    dateLabel: dateParts[2] + '/' + dateParts[1] + '/' + dateParts[0],
    source: source || 'live',
    summary: summary,
    issueCount: issues.length,
    errorCount: errorCount,
    warningCount: warningCount,
    issues: issues,
    scopeNote: 'Orders and settlements use the selected date; Khata and inventory use current saved snapshots. This checks POS records only and cannot verify physical cash, bank deposits, or shelf counts without imported external records.'
  };
};
