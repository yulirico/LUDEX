const test = require('node:test');
const assert = require('node:assert/strict');
const { awardPoints } = require('../services/pointsService');

function createTransaction(rewardChanges) {
  const calls = [];
  return {
    calls,
    prepare(sql) {
      return {
        async run(...params) {
          calls.push({ sql, params });
          return { changes: calls.length === 1 ? rewardChanges : 1 };
        }
      };
    }
  };
}

test('awards points once when the reward record is new', async () => {
  const tx = createTransaction(1);

  assert.equal(await awardPoints(tx, 7, 'challenge', 'challenge-1', 20), true);
  assert.equal(tx.calls.length, 2);
  assert.deepEqual(tx.calls[1].params, [7, 20]);
});

test('does not increment points when the reward already exists', async () => {
  const tx = createTransaction(0);

  assert.equal(await awardPoints(tx, 7, 'challenge', 'challenge-1', 20), false);
  assert.equal(tx.calls.length, 1);
});
