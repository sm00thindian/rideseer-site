# Waitlist service

`worker.js` is the Cloudflare Worker `rideseer-waitlist` (https://rideseer-waitlist.rideseer.workers.dev). It takes signups from the form on the home page (`waitlist.js`) and saves them to the D1 database `rideseer-waitlist`, table `signups` (email, phone, ride, source, created_at). The Worker's D1 binding is named `DB`.

Count signups in the Cloudflare dashboard: Storage & Databases → D1 → rideseer-waitlist → Console, then
`SELECT phone, COUNT(*) FROM signups GROUP BY phone;`

Add `?ref=name` to links you share (for example `https://rideseer.com/?ref=reddit-advrider`) and the `source` column shows which post brought each signup.
