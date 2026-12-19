// Pure logic tests (no database needed): delivery fees, size chart, customer segments, card checks, AI JSON parser
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shipping, FREE_FROM, CITIES } from '../delivery.js';
import { chartFor, suggest } from '../sizecharts.js';
import { segmentOf } from '../segments.js';
import { checkCard } from '../shop.js';
import { parseJSON } from '../ai.js';
import { parseBudget, norm } from '../chat.js';

const yy = String((new Date().getFullYear() + 3) % 100).padStart(2, '0');
const card = (o = {}) => ({ number: '4242 4242 4242 4242', expiry: `12/${yy}`, cvc: '123', holder: 'Zahra M', ...o });
const day = 864e5;

test('delivery: city zones and free-delivery limit', () => {
  assert.equal(FREE_FROM, 5000);
  assert.equal(shipping('Lahore').fee, 250);
  assert.equal(shipping('Peshawar').fee, 350);
  assert.equal(shipping('Other city').fee, 450);
  assert.equal(shipping('Nowhere'), undefined);
  assert.ok(CITIES.length > 20);
});

test('size chart: only stitched S/M/L/XL items get a chart', () => {
  assert.equal(chartFor({ variants: [{ size: 'Free' }] }), null);
  const rows = chartFor({ variants: [{ size: 'S' }, { size: 'M' }, { size: 'L' }] });
  assert.deepEqual(rows.map((r) => r.size), ['S', 'M', 'L']);
});

test('size suggestion follows height, weight and fit preference', () => {
  const rows = chartFor({ variants: [{ size: 'S' }, { size: 'M' }, { size: 'L' }, { size: 'XL' }] });
  assert.equal(suggest(rows, 152, 50, 'regular').size, 'S');
  assert.equal(suggest(rows, 160, 60, 'regular').size, 'M');
  assert.equal(suggest(rows, 160, 60, 'loose').size, 'L');
  assert.equal(suggest(rows, 160, 60, 'slim').size, 'S');
  assert.match(suggest(rows, 200, 120, 'regular').reason, /outside the chart/);
});

test('customer segments', () => {
  const ago = (d) => new Date(Date.now() - d * day);
  assert.equal(segmentOf(0), 'prospect');
  assert.equal(segmentOf(1, ago(5), ago(5)), 'new');
  assert.equal(segmentOf(3, ago(100), ago(5)), 'repeat');
  assert.equal(segmentOf(2, ago(200), ago(90)), 'inactive');
  assert.equal(segmentOf(1, ago(40), ago(40)), 'other');
});

test('test-card validation', () => {
  assert.deepEqual(checkCard(card()), { brand: 'Visa', last4: '4242' });
  assert.equal(checkCard(card({ number: '5555555555554444' })).brand, 'Mastercard');
  assert.throws(() => checkCard(card({ number: '4242424242424241' })), /not valid/);
  assert.throws(() => checkCard(card({ number: '123' })), /not valid/);
  assert.throws(() => checkCard(card({ expiry: '13/30' })), /MM\/YY/);
  assert.throws(() => checkCard(card({ expiry: '01/20' })), /expired/);
  assert.throws(() => checkCard(card({ cvc: '12' })), /security code/);
  assert.throws(() => checkCard(card({ holder: 'A' })), /name on the card/);
  assert.throws(() => checkCard(card({ number: '4000000000000002' })), /declined/);
});

test('AI answer parser accepts plain and fenced JSON', () => {
  assert.deepEqual(parseJSON('{"a":1}'), { a: 1 });
  assert.deepEqual(parseJSON('```json\n{"a":2}\n```'), { a: 2 });
  assert.throws(() => parseJSON('not json at all'));
});

test('chat helpers: text clean-up and budget detection', () => {
  assert.equal(norm('  Hello,   WORLD!! '), 'hello world');
  const b = parseBudget('suit under 3000 rupees');
  assert.ok(b && JSON.stringify(b).includes('3000'), JSON.stringify(b));
});
