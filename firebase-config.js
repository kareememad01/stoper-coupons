// STOPER Coupons - Firebase web config (public identifiers, not secrets).
// Security is enforced by Firestore Rules (see firestore.rules).
window.STOPER_CONFIG = {
  firebase: {
    apiKey: 'AIzaSyCd1gaNnJwkPe9MAsWc84JxRMdYmxyiz-Q',
    authDomain: 'stoper-coupons.firebaseapp.com',
    projectId: 'stoper-coupons',
    storageBucket: 'stoper-coupons.firebasestorage.app',
    messagingSenderId: '336958585421',
    appId: '1:336958585421:web:13c59510c8fb74239afa04'
  },
  adminEmail: 'kareememad12007925@gmail.com',
  brand: 'STOPER'
};
window.db = null; window.auth = null;
window.initFirebase = function () {
  if (!firebase.apps.length) firebase.initializeApp(window.STOPER_CONFIG.firebase);
  window.db = firebase.firestore();
  if (firebase.auth) window.auth = firebase.auth();
  return window.db;
};
window.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); };
window.driveImg = function (url) {
  if (!url) return '';
  var m = String(url).match(/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]+)/) || String(url).match(/[?&]id=([A-Za-z0-9_-]+)/);
  if (m && String(url).indexOf('drive.google') > -1) return 'https://drive.google.com/thumbnail?id=' + m[1] + '&sz=w1200';
  return url;
};
window.fmtDate = function (ts) {
  if (!ts) return '-';
  var d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString('ar-EG', {dateStyle:'medium', timeStyle:'short'});
};
window.discountLabel = function (o) {
  if (!o) return '';
  if (o.discountType === 'percent') return 'خصم ' + o.discountValue + '%';
  if (o.discountType === 'fixed') return 'خصم ' + o.discountValue + ' ج.م';
  return o.discountText || 'عرض خاص';
};
window.makeQR = function (el, text, size) {
  el.innerHTML = '';
  new QRCode(el, {text: text, width: size || 200, height: size || 200, correctLevel: QRCode.CorrectLevel.M});
};
