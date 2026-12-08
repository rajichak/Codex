'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const invoice = require('../lib/invoice');
const pricing = require('../lib/pricing');

const cases = [
  {
    name: 'CURRENT BEHAVIOUR: #1001 uses 18% and 5% HSN slabs without a coupon',
    order: {
      id: 1001,
      coupon: '',
      items: [
        { id: 8, name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', price: 140, qty: 2, gstRate: null },
        { id: 2, name: 'Unpolished Toor Dal 1kg', sku: 'GRN-002', hsn: '0713', price: 165, qty: 2, gstRate: null }
      ]
    },
    expected: {
      subtotal: 610, discount: 0, tax: 66.9, cgst: 33.45, sgst: 33.45, total: 676.9,
      rows: [{ gstPercent: 18, line: 280, lineTax: 50.4 }, { gstPercent: 5, line: 330, lineTax: 16.5 }]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1002 applies SAVE10 before tax',
    order: {
      id: 1002,
      coupon: 'SAVE10',
      items: [
        { id: 1, name: 'Indrayani Basmati Rice 5kg', sku: 'GRN-001', hsn: '1006', price: 640, qty: 1, gstRate: null },
        { id: 4, name: 'Cold-Pressed Sunflower Oil 1L', sku: 'OIL-001', hsn: '1512', price: 190, qty: 2, gstRate: null }
      ]
    },
    expected: {
      subtotal: 1020, discount: 102, tax: 45.9, cgst: 22.95, sgst: 22.95, total: 963.9,
      rows: [{ gstPercent: 5, line: 640, lineTax: 28.8 }, { gstPercent: 5, line: 380, lineTax: 17.1 }]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1004 caps SAVE10 at ₹150 before tax',
    order: {
      id: 1004,
      coupon: 'SAVE10',
      items: [
        { id: 5, name: 'Cold-Pressed Groundnut Oil 5L', sku: 'OIL-002', hsn: '1508', price: 1120, qty: 2, gstRate: null }
      ]
    },
    expected: {
      subtotal: 2240, discount: 150, tax: 104.5, cgst: 52.25, sgst: 52.25, total: 2194.5,
      rows: [{ gstPercent: 5, line: 2240, lineTax: 104.5 }]
    }
  },
  {
    name: 'CURRENT BEHAVIOUR: #1008 taxes both lines at 18%',
    order: {
      id: 1008,
      coupon: '',
      items: [
        { id: 8, name: 'Assam CTC Masala Chai 250g', sku: 'BEV-001', hsn: '0902', price: 140, qty: 1, gstRate: null },
        { id: 12, name: 'Kokum Sherbet Concentrate 750ml', sku: 'BEV-003', hsn: '2106', price: 180, qty: 2, gstRate: null }
      ]
    },
    expected: {
      subtotal: 500, discount: 0, tax: 90, cgst: 45, sgst: 45, total: 590,
      rows: [{ gstPercent: 18, line: 140, lineTax: 25.2 }, { gstPercent: 18, line: 360, lineTax: 64.8 }]
    }
  }
];

for (const { name, order, expected } of cases) {
  test(name, () => {
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const result = invoice.computeInvoiceFigures(order);

    assert.deepEqual(
      { subtotal: result.subtotal, discount: result.discount, tax: result.tax, cgst: result.cgst, sgst: result.sgst, total: result.total },
      { subtotal: expected.subtotal, discount: expected.discount, tax: expected.tax, cgst: expected.cgst, sgst: expected.sgst, total: expected.total }
    );
    assert.deepEqual(
      result.rows.map(({ gstPercent, line, lineTax }) => ({ gstPercent, line, lineTax })),
      expected.rows
    );
    assert.equal(result.subtotal, checkout.subtotal);
    assert.equal(result.discount, checkout.discount);
    assert.equal(result.tax, checkout.tax);
    assert.equal(result.total, checkout.total);
  });
}

test('Invoice matches checkout totals and per-line HSN GST for every modeled order', () => {
  for (const { order } of cases) {
    const checkout = pricing.computeTotals(order.items, order.coupon);
    const result = invoice.computeInvoiceFigures(order);

    assert.deepEqual(
      { subtotal: result.subtotal, discount: result.discount, tax: result.tax, total: result.total },
      { subtotal: checkout.subtotal, discount: checkout.discount, tax: checkout.tax, total: checkout.total },
      'invoice and checkout totals should match for order #' + order.id
    );
    assert.deepEqual(
      result.rows.map(({ hsn, gstPercent, lineTax }) => ({ hsn, gstPercent, lineTax })),
      checkout.lines.map(({ hsn, gstPercent, tax }) => ({ hsn, gstPercent, lineTax: tax })),
      'invoice GST breakdown should match checkout for order #' + order.id
    );
  }
});
