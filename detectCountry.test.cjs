const assert = require('node:assert/strict');
const { test } = require('node:test');
const { getClientIp, detectCountry, fillMissingCountry } = require('./src/utils/detectCountry');
const req = { headers: { 'x-forwarded-for': '8.8.8.8, 10.0.0.1' } };

test('extracts forwarded client IP and handles direct IPv4/IPv6', () => {
  assert.equal(getClientIp(req), '8.8.8.8');
  assert.equal(getClientIp({ socket: { remoteAddress: '::ffff:8.8.4.4' } }), '8.8.4.4');
  assert.equal(getClientIp({ socket: { remoteAddress: '2606:4700:4700::1111' } }), '2606:4700:4700::1111');
  for (const ip of ['127.0.0.1', '10.0.0.1', '172.16.0.1', '192.168.1.1', '169.254.1.1', '::1', 'fd00::1', 'fe80::1', 'not-an-ip']) {
    assert.equal(getClientIp({ socket: { remoteAddress: ip } }), null);
  }
});

test('looks up the visitor IP and returns normalized country fields', async () => {
  const fields = await detectCountry(req, async (url, options) => {
    assert.equal(url, 'https://ipwho.is/8.8.8.8?fields=success,country_code');
    assert.ok(options.signal);
    return { ok: true, json: async () => ({ success: true, country_code: 'pk' }) };
  });
  assert.deepEqual(fields, { countryCode: 'PK', country: 'Pakistan' });
});

test('invalid IP, API errors, invalid responses and timeouts are nonfatal', async () => {
  assert.deepEqual(await detectCountry({}, () => { throw Error('must not call'); }), {});
  for (const response of [{ ok: false }, { ok: true, json: async () => ({ success: false }) }, { ok: true, json: async () => ({ success: true, country_code: 'ZZ' }) }]) {
    assert.deepEqual(await detectCountry(req, async () => response), {});
  }
  assert.deepEqual(await detectCountry(req, async () => { throw Error('timeout'); }), {});
});

test('fills missing countries once without saving IP or overwriting known countries', async () => {
  let calls = 0;
  const user = { _id: 'user1', constructor: { updateOne: async (filter, update) => {
    assert.deepEqual(filter, { _id: 'user1', countryCode: null });
    assert.deepEqual(update, { $set: { countryCode: 'PK', country: 'Pakistan' } });
    return { matchedCount: 1 };
  } } };
  const lookup = async () => { calls++; return { countryCode: 'PK', country: 'Pakistan' }; };
  await fillMissingCountry(user, req, lookup);
  await fillMissingCountry(user, req, lookup);
  assert.equal(calls, 1);
  assert.equal(user.country, 'Pakistan');
  await fillMissingCountry({}, req, async () => { throw Error('network'); });
});
