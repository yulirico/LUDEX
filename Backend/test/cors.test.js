const test = require('node:test');
const assert = require('node:assert/strict');
const { isSameOriginRequest } = require('../middleware/cors');

test('allows an origin matching the request host', () => {
  assert.equal(isSameOriginRequest('http://localhost:4000', 'localhost:4000'), true);
});

test('allows a forwarded host used by a TLS-terminating tunnel', () => {
  assert.equal(
    isSameOriginRequest('https://app.example.com', 'localhost:4000', 'app.example.com'),
    true
  );
});

test('does not treat a different or invalid origin as same-origin', () => {
  assert.equal(isSameOriginRequest('https://attacker.example', 'app.example.com'), false);
  assert.equal(isSameOriginRequest('null', 'app.example.com'), false);
});
