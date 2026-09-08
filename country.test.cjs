const assert = require('node:assert/strict');
const { test } = require('node:test');
const { getCountryFields } = require('./src/utils/country');

test('normalizes country codes and derives consistent names', () => {
  assert.deepEqual(getCountryFields(' pk '), { countryCode: 'PK', country: 'Pakistan' });
  assert.deepEqual(getCountryFields('US'), { countryCode: 'US', country: 'United States' });
});

test('keeps country optional for older clients', () => {
  for (const input of [undefined, null, '']) assert.deepEqual(getCountryFields(input), {});
});

test('rejects unknown codes, country names and non-string input', () => {
  for (const input of ['XX', 'ZZ', 'Pakistan', 123, {}, ['PK']]) {
    assert.throws(() => getCountryFields(input), { code: 'INVALID_COUNTRY' });
  }
});
