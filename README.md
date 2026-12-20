# STOPER Coupons 🎟️

Arabic RTL coupons & offers system with QR for shops — public offers page + admin dashboard, live on Firebase (free Spark plan) and GitHub Pages.

## Links
- Public offers page: https://kareememad01.github.io/stoper-coupons/
- Admin dashboard: https://kareememad01.github.io/stoper-coupons/admin.html
- Privacy: https://kareememad01.github.io/stoper-coupons/privacy.html
- Firebase project: `stoper-coupons` (Firestore eur3, Google sign-in)

## How it works
1. Shop owner signs in to the admin with the authorized Google account.
2. Owner edits shop name/logo/cover/WhatsApp in Settings, and adds offers (image upload compressed in-browser or image/Drive link, % / fixed / free-text discount, start/end, total limit, per-customer limit 1–5, terms, pause/publish).
3. Customers open the public page (share it or print its QR from Admin → QR للطباعة), claim a coupon with name + mobile, and get a unique `STP-XXXXXX` code + QR. Coupons are also saved on the customer's device under «كوبوناتي».
4. In store, staff verify/redeem by typing the code or scanning the QR with the camera (manual entry always works). Redemption is single-use and timestamped; a second redeem is rejected.
5. Admin shows stats (active offers, claimed, redeemed, conversion), searchable claims with CSV export, and per-offer printable QR links (`?offer=<id>`).

## Security model (firestore.rules)
- Public: read published offers + shop settings; create a validated claim only (active offer, in date range, under total limit, per-customer slot marker, atomic claimed-count increment). Claim document ID = the unique code, so codes cannot collide/overwrite.
- Admin only (verified email in rules): read/redeem/delete claims, all offer/settings writes.
- No secrets in public code; the Firebase web config is a public identifier.

## Selling / reusing for a new shop
Create a new Firebase project + repo copy, replace `firebase-config.js`, publish `firestore.rules` with the new admin email, enable Google sign-in, add the hosting domain under Authentication → Settings → Authorized domains, enable GitHub Pages, then sign in and use «إنشاء بيانات تجريبية» or add real offers.

## Owner checklist
Replace the sample shop name/logo/cover/address/WhatsApp and sample offers with real ones from the admin — no code changes needed.
