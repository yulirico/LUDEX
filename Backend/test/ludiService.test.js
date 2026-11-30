const test = require('node:test');
const assert = require('node:assert/strict');
const { isTransientGeminiError, withTimeout } = require('../services/ludiService');

test('recognizes transient Gemini availability errors', () => {
  assert.equal(isTransientGeminiError({ status: 503 }), true);
  assert.equal(isTransientGeminiError({ code: 429 }), true);
  assert.equal(isTransientGeminiError({ error: { code: 'UNAVAILABLE' } }), true);
  assert.equal(isTransientGeminiError({ status: 400 }), false);
});

test('withTimeout rejects a promise that exceeds the limit', async () => {
  await assert.rejects(
    withTimeout(new Promise(resolve => setTimeout(resolve, 40)), 10),
    /tiempo limite/
  );
});
