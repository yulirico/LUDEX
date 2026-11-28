const test = require('node:test');
const assert = require('node:assert/strict');
const { cleanText, integerInRange } = require('../middleware/validate');

test('cleanText trims valid text and rejects invalid values', () => {
  assert.equal(cleanText('  Ana  ', 100), 'Ana');
  assert.equal(cleanText('', 100), null);
  assert.equal(cleanText(42, 100), null);
  assert.equal(cleanText('x'.repeat(101), 100), null);
});

test('integerInRange validates integer options', () => {
  assert.equal(integerInRange(0, 0, 3), 0);
  assert.equal(integerInRange(3, 0, 3), 3);
  assert.equal(integerInRange(4, 0, 3), null);
  assert.equal(integerInRange('1', 0, 3), null);
});
