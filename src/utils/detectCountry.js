const { isIP } = require('node:net');
const { getCountryFields } = require('./country');

// Approximate analytics only: forwarded headers must never grant access.
function getClientIp(req) {
  const forwarded = req.headers?.['x-forwarded-for'];
  const raw = typeof forwarded === 'string'
    ? forwarded.split(',')[0].trim()
    : req.socket?.remoteAddress;
  const ip = typeof raw === 'string' ? raw.replace(/^::ffff:/i, '') : '';
  if (!isIP(ip)) return null;
  if (isIP(ip) === 4) {
    const [a, b] = ip.split('.').map(Number);
    if (a === 0 || a === 10 || a === 127 || a >= 224 ||
        (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
        (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127)) return null;
  } else if (ip === '::' || ip === '::1' || /^(fc|fd|fe[89ab]|ff)/i.test(ip)) {
    return null;
  }
  return ip;
}

async function detectCountry(req, fetchImpl = globalThis.fetch) {
  const ip = getClientIp(req);
  if (!ip) return {};
  try {
    // Only the IP is sent; store country fields, not the user's IP address.
    const response = await fetchImpl(
      `https://ipwho.is/${encodeURIComponent(ip)}?fields=success,country_code`,
      { signal: AbortSignal.timeout(1500) }
    );
    if (!response.ok) return {};
    const data = await response.json();
    return data.success === true ? getCountryFields(data.country_code) : {};
  } catch {
    // Lookup outages, timeouts and rate limits must not prevent authentication.
    return {};
  }
}

async function fillMissingCountry(user, req, lookup = detectCountry) {
  if (user.countryCode) return;
  try {
    const fields = await lookup(req);
    if (!fields.countryCode) return;
    // Avoid overwriting a country recorded by a concurrent request.
    const result = await user.constructor.updateOne(
      { _id: user._id, countryCode: null },
      { $set: fields }
    );
    if (result.matchedCount) Object.assign(user, fields);
  } catch {
    // Country tracking is best effort and should not block login/session restore.
  }
}

module.exports = { getClientIp, detectCountry, fillMissingCountry };
