# Realty 25 AZ shared chrome, 0.1.0-preview

Draft extraction for R25-2382. No existing consumer is changed. The homepage header (including separate mobile Text action) is proposed as baseline; interior pages currently omit it. Current live menu and footer preserved, not redesigned. Not a release.

Build-time consumers embed header.html and footer.html around their own body with id=main; include chrome.css, navigation.js and market-tape.js; include existing favicon and apple-touch-icon. Templates use canonical absolute destinations. Do not fetch or inject HTML at runtime. Pin a reviewed tag/commit and record in each consumer. Copy or pin reviewed font and image bytes at release assembly; preview references canonical assets only. Consumer body CSS, routes and private access remain untouched. Preserve aria-current per consumer route. Home-only testimonials and iOS markdown download behavior out of scope.

Tape is fetched read-only from canonical public JSON; unknown/malformed signals or unavailable fetch show unavailable rather than invented values. Cross-origin fetch must be proven from target hosting and cache behavior tested before integration. No public write service. DGD publishes weekly source; chrome version does not change for weekly data.

Gate: live homepage/pricing and Housing Signal baseline inspected Dec 31, desktop 1363px, no reported overflow. Housing Signal showed Dec 23 7.40% while main showed Dec 30 7.44%. Preview must pass Chromium and WebKit 320/390/901/1280, link order/destination, app regressions, CSP/CORS, keyboard nav, no-JS access, private audience preservation, and explicit go before merge/deploy. First draft has not passed those gates.
