// RideSeer waitlist service: a Cloudflare Worker (rideseer-waitlist) bound to the D1 database rideseer-waitlist as DB.
// POST /signup saves one signup. GET /preview shows the site's waitlist branch, for review before it goes live.
const ALLOWED_ORIGINS = ["https://rideseer.com", "https://www.rideseer.com"];
const PHONES = ["android", "iphone"];
const RIDES = ["", "motorcycle", "trike", "offroad", "vehicle"];

function cors(origin, self) {
  const ok = ALLOWED_ORIGINS.includes(origin) || origin === self;
  return ok
    ? { "Access-Control-Allow-Origin": origin, "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Allow-Headers": "Content-Type", "Vary": "Origin" }
    : {};
}

function json(body, status, headers) {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", ...headers } });
}

async function handleSignup(request, env) {
  const url = new URL(request.url);
  const origin = request.headers.get("Origin") || "";
  const h = cors(origin, url.origin);
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: h });
  if (request.method !== "POST") return json({ ok: false, error: "Use POST." }, 405, h);
  if (!h["Access-Control-Allow-Origin"]) return json({ ok: false, error: "Not allowed from this site." }, 403, h);

  const text = await request.text();
  if (text.length > 2000) return json({ ok: false, error: "That's too long." }, 413, h);
  let d;
  try { d = JSON.parse(text); } catch { return json({ ok: false, error: "Something went wrong. Please try again." }, 400, h); }

  if (d.website) return json({ ok: true }, 200, h); // bots fill the hidden field
  const email = String(d.email || "").trim().toLowerCase();
  const phone = String(d.phone || "");
  const ride = String(d.ride || "");
  const source = String(d.source || "").slice(0, 60);
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return json({ ok: false, error: "That email address doesn't look right." }, 400, h);
  if (!PHONES.includes(phone)) return json({ ok: false, error: "Pick Android or iPhone." }, 400, h);
  if (!RIDES.includes(ride)) return json({ ok: false, error: "Pick what you ride from the list." }, 400, h);

  const r = await env.DB.prepare("INSERT OR IGNORE INTO signups (email, phone, ride, source) VALUES (?, ?, ?, ?)")
    .bind(email, phone, ride || null, source || null).run();
  return json({ ok: true, already: r.meta.changes === 0 }, 200, h);
}

const BRANCH = "https://raw.githubusercontent.com/sm00thindian/rideseer-site/waitlist/";
const SITE = "https://rideseer.com/";

async function preview() {
  const get = async (f) => { const r = await fetch(BRANCH + f, { cf: { cacheTtl: 30 } }); if (!r.ok) throw new Error(f); return r.text(); };
  let [html, css, js] = await Promise.all([get("index.html"), get("style.css"), get("waitlist.js")]);
  css = css.split('url("fonts/').join('url("' + SITE + 'fonts/');
  js = js.replace("https://rideseer-waitlist.rideseer.workers.dev/signup", "/signup");
  html = html.replace('<link rel="stylesheet" href="style.css">', () => "<style>" + css + "</style>");
  html = html.replace('<script src="waitlist.js" defer></script>', () => "<script>" + js + "</script>");
  html = html.replace(/(src|href)="(?!https?:|mailto:|#)([^"]+)"/g, (m, a, p) => a + '="' + SITE + p.replace(/^\.?\//, "") + '"');
  html = html.replace("<head>", '<head>\n  <meta name="robots" content="noindex">');
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "X-Robots-Tag": "noindex", "Cache-Control": "no-store" } });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/signup") return handleSignup(request, env);
    if (url.pathname === "/preview") return preview();
    return new Response("RideSeer waitlist service", { status: 404 });
  }
};
