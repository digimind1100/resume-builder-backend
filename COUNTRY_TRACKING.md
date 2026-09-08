Country tracking uses https://ipwhois.io/documentation (the HTTPS ipwho.is endpoint).
No API key is required. Only the visitor IP is sent; country and countryCode are
stored in MongoDB. The free service has a daily quota; lookup failures leave the
country unknown and never prevent authentication. Requests time out after 1.5s.

Email and Google signup detect country before creating the user. Successful login
and authenticated /auth/me requests fill missing countries. Known countries are
preserved. No historical location is inferred for users who have not returned.

The deployment proxy must supply X-Forwarded-For with the original visitor first
(the usual client, proxy1, proxy2 ordering). The direct socket IP is used when no
forwarded header exists. This is approximate analytics, never an authorization
signal. Local/private addresses are skipped. Verify a new account from a known
country after deployment, especially if adding another reverse proxy.

Run: node --test country.test.cjs detectCountry.test.cjs
