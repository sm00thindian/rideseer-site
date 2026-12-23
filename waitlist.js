// Waitlist signup: posts to the RideSeer waitlist service (a Cloudflare Worker that saves to a D1 database).
(function () {
  var ENDPOINT = "https://rideseer-waitlist.rideseer.workers.dev/signup";
  var form = document.getElementById("waitlist");
  if (!form) return;
  var msg = document.getElementById("wl-msg");
  var button = form.querySelector("button");

  // Where the visitor came from, so we can tell which posts brought signups (?ref=reddit-advrider, or the referring site).
  function source() {
    var ref = new URLSearchParams(location.search).get("ref");
    if (ref) return ref.slice(0, 60);
    try {
      if (document.referrer) {
        var host = new URL(document.referrer).hostname;
        if (host && host !== location.hostname) return host.slice(0, 60);
      }
    } catch (e) {}
    return "";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var data = new FormData(form);
    if (!data.get("phone")) {
      msg.textContent = "Pick Android or iPhone, so we know which one to build for.";
      return;
    }
    button.disabled = true;
    msg.textContent = "Saving...";
    fetch(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: data.get("email"),
        phone: data.get("phone"),
        ride: data.get("ride") || "",
        website: data.get("website") || "",
        source: source()
      })
    })
      .then(function (r) { return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok, body: j }; }); })
      .then(function (res) {
        if (res.ok && res.body.ok) {
          form.reset();
          msg.textContent = res.body.already
            ? "You're already on the list. Thanks for riding along."
            : "You're on the list. We'll email you when RideSeer is ready for your phone.";
        } else {
          msg.textContent = res.body.error || "That didn't go through. Please try again.";
        }
      })
      .catch(function () {
        msg.textContent = "That didn't go through. Check your signal and try again.";
      })
      .then(function () { button.disabled = false; });
  });
})();
