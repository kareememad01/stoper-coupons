initFirebase();
function $(id){return document.getElementById(id);}
var offers=[], claims=[], settings={}, editingId=null, pendingClaim=null, unsubs=[], scanStream=null, scanTimer=null;
var PUBLIC_URL = location.origin + location.pathname.replace(/admin\.html$/,'') + 'index.html';
function show(id,msg){var e=$(id);e.textContent=msg||'';e.style.display=msg?'block':'none';}
function arm(btn){
  if(!btn) return true;
  if(btn.dataset.armed){btn.dataset.armed='';return true;}
  btn.dataset.armed='1';var old=btn.textContent;btn.textContent='⚠️ اضغط مرة أخرى للتأكيد';
  setTimeout(function(){btn.dataset.armed='';btn.textContent=old;},3500);
  return false;
}
function toLocalInput(d){var p=function(n){return String(n).padStart(2,'0');};return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate())+'T'+p(d.getHours())+':'+p(d.getMinutes());}
function tsToInput(ts){return ts&&ts.toDate?toLocalInput(ts.toDate()):'';}
function compressImage(file,cb){
  var img=new Image(), url=URL.createObjectURL(file);
  img.onload=function(){
    var max=900, scale=Math.min(1,max/Math.max(img.width,img.height));
    var c=document.createElement('canvas');c.width=Math.round(img.width*scale);c.height=Math.round(img.height*scale);
    c.getContext('2d').drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);
    var data=c.toDataURL('image/jpeg',0.72);
    if(data.length>750000) data=c.toDataURL('image/jpeg',0.5);
    cb(data);
  };
  img.onerror=function(){alert('تعذر قراءة الصورة');};
  img.src=url;
}
function bindImage(fileId,urlId,previewId){
  $(fileId).addEventListener('change',function(){var f=this.files[0];if(!f)return;compressImage(f,function(data){$(urlId).value=data;var p=$(previewId);p.src=data;p.style.display='block';});});
  $(urlId).addEventListener('input',function(){var p=$(previewId);if(this.value&&this.value.indexOf('data:')!==0){p.src=driveImg(this.value);p.style.display='block';}});
}
bindImage('oImageFile','oImage','oPreview');bindImage('sLogoFile','sLogo','sLogoPreview');bindImage('sCoverFile','sCover','sCoverPreview');
// Auth — popup-first on ALL devices. signInWithRedirect is unreliable when
// the app domain differs from the Firebase authDomain: modern browsers
// partition third-party storage, so getRedirectResult() returns null and
// the user lands back on the login screen in a loop (the reported bug).
function googleProvider(){var p=new firebase.auth.GoogleAuthProvider();p.setCustomParameters({prompt:'select_account'});return p;}
auth.getRedirectResult().catch(function(e){show('loginError','تعذر تسجيل الدخول: '+e.message);});
$('loginBtn').addEventListener('click',async function(){
  show('loginError','');this.disabled=true;this.textContent='جاري فتح تسجيل الدخول بجوجل…';
  try{
    await auth.signInWithPopup(googleProvider());
  }catch(e){
    if(e.code==='auth/popup-blocked'){
      show('loginError','المتصفح منع نافذة تسجيل الدخول. اسمح بالنوافذ المنبثقة لهذا الموقع، أو افتح الرابط في كروم/سفاري مباشرة (مش من داخل واتساب/فيسبوك) وحاول تاني.');
    }else if(e.code==='auth/popup-closed-by-user'||e.code==='auth/cancelled-popup-request'){
      show('loginError','تم إغلاق نافذة تسجيل الدخول قبل إتمامها. اضغط الزر وحاول تاني واختر حساب المدير.');
    }else if(e.code==='auth/unauthorized-domain'){
      show('loginError','هذا الدومين غير مصرح به في إعدادات Firebase Authentication.');
    }else{
      show('loginError','تعذر تسجيل الدخول: '+e.message);
    }
  }
  this.disabled=false;this.textContent='تسجيل الدخول بجوجل';
});
$('logoutBtn').addEventListener('click',function(){auth.signOut();});
auth.onAuthStateChanged(async function(user){
  unsubs.forEach(function(u){u();});unsubs=[];
  if(!user){$('loginView').style.display='block';$('dashView').style.display='none';$('logoutBtn').style.display='none';$('userBox').textContent='';return;}
  if(user.email!==STOPER_CONFIG.adminEmail){
    show('loginError','⛔ الحساب '+user.email+' غير مصرح له. سجّل دخولك ببريد المدير.');
    await auth.signOut();return;
  }
  $('loginView').style.display='none';$('dashView').style.display='block';$('logoutBtn').style.display='inline-block';
  $('userBox').textContent=user.email;
  startListeners();resetOfferForm();renderPrintQR();
});
document.querySelectorAll('#tabs button').forEach(function(b){b.addEventListener('click',function(){
  document.querySelectorAll('#tabs button').forEach(function(x){x.classList.remove('active');});b.classList.add('active');
  document.querySelectorAll('.tabpane').forEach(function(p){p.style.display='none';});
  $('pane-'+b.dataset.tab).style.display='block';
  if(b.dataset.tab!=='redeem') stopScan();
});});
function startListeners(){
  unsubs.push(db.collection('offers').onSnapshot(function(snap){
    offers=[];snap.forEach(function(d){var o=d.data();o.id=d.id;offers.push(o);});
    offers.sort(function(a,b){return (b.createdAt?b.createdAt.toMillis():0)-(a.createdAt?a.createdAt.toMillis():0);});
    renderOffers();renderStats();renderQrOptions();
  }));
  unsubs.push(db.collection('claims').onSnapshot(function(snap){
    claims=[];snap.forEach(function(d){var c=d.data();c.id=d.id;claims.push(c);});
    claims.sort(function(a,b){return (b.createdAt?b.createdAt.toMillis():0)-(a.createdAt?a.createdAt.toMillis():0);});
    renderClaims();renderStats();
  },function(e){console.error(e);}));
  unsubs.push(db.collection('settings').doc('shop').onSnapshot(function(d){
    settings=d.exists?d.data():{};fillSettings();renderPrintQR();
  }));
}
function animateNum(el,target,suffix){
  var start=performance.now(),dur=750;
  function tick(now){var p=Math.min(1,(now-start)/dur);var eased=1-Math.pow(1-p,3);
    el.textContent=Math.round(target*eased)+(suffix||'');
    if(p<1)requestAnimationFrame(tick);}
  requestAnimationFrame(tick);
}
function renderStats(){
  var now=new Date();
  animateNum($('stOffers'),offers.filter(function(o){return o.active&&(!o.endAt||o.endAt.toDate()>now);}).length);
  animateNum($('stClaimed'),claims.length);
  var red=claims.filter(function(c){return c.status==='redeemed';}).length;
  animateNum($('stRedeemed'),red);
  animateNum($('stConv'),claims.length?Math.round(red/claims.length*100):0,'%');
}
function resetOfferForm(){
  editingId=null;$('offerForm').reset();$('offerFormTitle').textContent='إضافة عرض جديد';$('oPreview').style.display='none';
  var now=new Date(),end=new Date(Date.now()+30*864e5);
  $('oStart').value=toLocalInput(now);$('oEnd').value=toLocalInput(end);
  $('oTotal').value=100;$('oPer').value=1;$('oValue').value=20;$('oActive').value='true';
}
$('offerReset').addEventListener('click',resetOfferForm);
$('offerForm').addEventListener('submit',async function(e){
  e.preventDefault();show('offerError','');show('offerOk','');
  var start=new Date($('oStart').value),end=new Date($('oEnd').value);
  if(!(start<end))return show('offerError','تاريخ الانتهاء لازم يكون بعد تاريخ البداية.');
  var data={
    title:$('oTitle').value.trim(),category:$('oCategory').value.trim(),description:$('oDesc').value.trim(),
    terms:$('oTerms').value.trim(),image:$('oImage').value.trim(),
    discountType:$('oType').value,discountValue:Number($('oValue').value||0),discountText:$('oText').value.trim(),
    startAt:firebase.firestore.Timestamp.fromDate(start),endAt:firebase.firestore.Timestamp.fromDate(end),
    totalLimit:Math.max(0,parseInt($('oTotal').value||'0',10)),
    perCustomerLimit:Math.min(5,Math.max(1,parseInt($('oPer').value||'1',10))),
    active:$('oActive').value==='true',
    updatedAt:firebase.firestore.FieldValue.serverTimestamp()
  };
  if(data.image.length>900000)return show('offerError','الصورة كبيرة جداً — جرّب صورة أصغر أو رابط صورة.');
  $('offerSave').disabled=true;
  try{
    if(editingId){await db.collection('offers').doc(editingId).update(data);show('offerOk','✅ تم تحديث العرض — ظهر التعديل في صفحة العملاء مباشرة.');}
    else{data.claimedCount=0;data.createdAt=firebase.firestore.FieldValue.serverTimestamp();await db.collection('offers').add(data);show('offerOk','✅ تم نشر العرض في صفحة العملاء.');}
    resetOfferForm();
  }catch(ex){show('offerError','تعذر الحفظ: '+ex.message);}
  $('offerSave').disabled=false;
});
function offerStatus(o){var now=new Date();if(!o.active)return'⏸️ موقوف';if(o.endAt&&o.endAt.toDate()<now)return'⏰ منتهي';if(o.startAt&&o.startAt.toDate()>now)return'🔜 لم يبدأ';if(o.totalLimit>0&&(o.claimedCount||0)>=o.totalLimit)return'🚫 نفد';return'✅ نشط';}
function renderOffers(){
  $('offersBody').innerHTML=offers.length?offers.map(function(o){
    return '<tr><td><b>'+esc(o.title)+'</b><br><span class="muted">'+esc(o.category||'')+'</span></td>'
    +'<td>'+esc(discountLabel(o))+'</td><td>'+offerStatus(o)+'</td>'
    +'<td>'+(o.claimedCount||0)+(o.totalLimit>0?' / '+o.totalLimit:'')+'</td><td>'+fmtDate(o.endAt)+'</td>'
    +'<td><div class="row-actions"><button class="btn secondary small" onclick="editOffer(\''+o.id+'\')">✏️ تعديل</button>'
    +'<button class="btn secondary small" onclick="toggleOffer(\''+o.id+'\')">'+(o.active?'⏸️ إيقاف':'▶️ نشر')+'</button>'
    +'<a class="btn secondary small" target="_blank" href="'+PUBLIC_URL+'?offer='+o.id+'">👁️ معاينة</a>'
    +'<button class="btn danger small" onclick="deleteOffer(\''+o.id+'\',this)">🗑️ حذف</button></div></td></tr>';
  }).join(''):'<tr><td colspan="6" class="muted">لا توجد عروض بعد — أضف أول عرض أو أنشئ البيانات التجريبية.</td></tr>';
}
window.editOffer=function(id){var o=offers.find(function(x){return x.id===id;});if(!o)return;editingId=id;
  $('offerFormTitle').textContent='تعديل: '+o.title;$('oTitle').value=o.title||'';$('oCategory').value=o.category||'';
  $('oDesc').value=o.description||'';$('oTerms').value=o.terms||'';$('oImage').value=o.image||'';
  $('oType').value=o.discountType||'percent';$('oValue').value=o.discountValue||0;$('oText').value=o.discountText||'';
  $('oStart').value=tsToInput(o.startAt);$('oEnd').value=tsToInput(o.endAt);
  $('oTotal').value=o.totalLimit||0;$('oPer').value=o.perCustomerLimit||1;$('oActive').value=String(!!o.active);
  if(o.image){$('oPreview').src=driveImg(o.image);$('oPreview').style.display='block';}
  window.scrollTo({top:0,behavior:'smooth'});
};
window.toggleOffer=async function(id){var o=offers.find(function(x){return x.id===id;});await db.collection('offers').doc(id).update({active:!o.active,updatedAt:firebase.firestore.FieldValue.serverTimestamp()});};
window.deleteOffer=async function(id,btn){if(!arm(btn))return;await db.collection('offers').doc(id).delete();if(editingId===id)resetOfferForm();};
$('seedBtn').addEventListener('click',async function(){
  if(!arm(this))return;
  this.disabled=true;
  try{
    var now=Date.now(),day=864e5;
    await db.collection('settings').doc('shop').set({
      name:'محل تجريبي — عدّله من لوحة التحكم',tagline:'عروض وكوبونات خصم حصرية 🎉 احجز كوبونك وخد كود + QR توريه في المحل',
      logo:'https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=400&q=80',
      cover:'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600&q=80',
      whatsapp:'',address:'العنوان التجريبي — عدّله من الإعدادات',updatedAt:firebase.firestore.FieldValue.serverTimestamp()
    },{merge:true});
    var samples=[
      {title:'خصم 25% على تشكيلة مختارة (تجريبي)',category:'عروض المحل',description:'عرض تجريبي قابل للتعديل من لوحة التحكم — غيّر العنوان والصورة والشروط بما يناسب محلك.',terms:'كوبون واحد لكل فاتورة، لا يسري مع عروض أخرى.',image:'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1200&q=80',discountType:'percent',discountValue:25,discountText:'',totalLimit:100,perCustomerLimit:1,days:30},
      {title:'خصم 100 جنيه على فاتورة فوق 500 (تجريبي)',category:'كوبونات',description:'مثال على خصم بمبلغ ثابت وكمية محدودة.',terms:'يسري على فاتورة بقيمة 500 جنيه أو أكثر.',image:'https://images.unsplash.com/photo-1556742049-0cfed4f6a45d?w=1200&q=80',discountType:'fixed',discountValue:100,discountText:'',totalLimit:50,perCustomerLimit:1,days:21},
      {title:'اشتري قطعة وخد التانية بنص التمن (تجريبي)',category:'عروض خاصة',description:'مثال على عرض بنص حر بدل النسبة أو المبلغ.',terms:'الخصم على القطعة الأقل سعراً.',image:'https://images.unsplash.com/photo-1483985988355-763728e1935b?w=1200&q=80',discountType:'text',discountValue:0,discountText:'التانية بنص التمن',totalLimit:0,perCustomerLimit:2,days:14}
    ];
    for(var i=0;i<samples.length;i++){var s=samples[i];var d=s.days;delete s.days;
      s.startAt=firebase.firestore.Timestamp.fromMillis(now-day);s.endAt=firebase.firestore.Timestamp.fromMillis(now+d*day);
      s.active=true;s.claimedCount=0;s.createdAt=firebase.firestore.FieldValue.serverTimestamp();s.updatedAt=firebase.firestore.FieldValue.serverTimestamp();
      await db.collection('offers').add(s);}
    show('offerOk','✅ تم إنشاء البيانات التجريبية — عدّلها من هنا وستتحدث صفحة العملاء مباشرة.');
  }catch(e){show('offerError','تعذر إنشاء البيانات التجريبية: '+e.message);}
  this.disabled=false;
});
function cleanCode(v){var s=String(v||'').trim().toUpperCase();var m=s.match(/STP-[A-Z0-9]{6}/);return m?m[0]:s;}
$('redeemForm').addEventListener('submit',function(e){e.preventDefault();verifyCode($('redeemCode').value);});
async function verifyCode(raw){
  show('redeemError','');show('redeemOk','');$('redeemResult').innerHTML='';pendingClaim=null;
  var code=cleanCode(raw);$('redeemCode').value=code;
  if(!/^STP-[A-Z0-9]{6}$/.test(code))return show('redeemError','اكتب كوداً صحيحاً بصيغة STP-XXXXXX');
  try{
    var doc=await db.collection('claims').doc(code).get();
    if(!doc.exists)return show('redeemError','❌ الكود غير موجود. تأكد من الحروف والأرقام.');
    var c=doc.data();pendingClaim=c;
    var expired=c.expiresAt&&c.expiresAt.toDate()<new Date();
    var status=c.status==='redeemed'?'<span class="chip bad">🚫 مستبدل قبل كده — '+fmtDate(c.redeemedAt)+'</span>'
      :expired?'<span class="chip bad">⏰ الكوبون منتهي الصلاحية</span>'
      :'<span class="chip ok">✅ صالح للاستبدال</span>';
    $('redeemResult').innerHTML='<div class="coupon"><div style="font-weight:900;font-size:20px">'+esc(c.offerTitle)+'</div>'
      +'<div class="muted">'+esc(c.discountLabel)+'</div><div class="code" style="font-size:28px">'+esc(c.code)+'</div>'
      +'<p>العميل: <b>'+esc(c.name)+'</b> • <span dir="ltr">'+esc(c.mobile)+'</span><br>حُجز: '+fmtDate(c.createdAt)+' • ينتهي: '+fmtDate(c.expiresAt)+'</p>'
      +'<p>'+status+'</p>'
      +(c.status!=='redeemed'&&!expired?'<button class="btn green" id="confirmRedeem" type="button">✅ تأكيد الاستبدال الآن</button>':'')
      +'</div>';
    var btn=$('confirmRedeem');if(btn)btn.addEventListener('click',confirmRedeem);
    if(c.status==='redeemed')show('redeemError','🚫 هذا الكوبون تم استبداله من قبل ولا يمكن استخدامه مرة أخرى.');
    else if(expired)show('redeemError','⏰ هذا الكوبون منتهي الصلاحية.');
  }catch(e){show('redeemError','تعذر التحقق: '+e.message);}
}
async function confirmRedeem(){
  if(!pendingClaim)return;var code=pendingClaim.code;
  var btn=$('confirmRedeem');if(btn)btn.disabled=true;
  try{
    await db.runTransaction(async function(tx){
      var ref=db.collection('claims').doc(code);var doc=await tx.get(ref);
      if(!doc.exists)throw new Error('الكود غير موجود');
      var c=doc.data();
      if(c.status==='redeemed')throw new Error('الكوبون مستبدل من قبل');
      if(c.expiresAt&&c.expiresAt.toDate()<new Date())throw new Error('الكوبون منتهي الصلاحية');
      tx.update(ref,{status:'redeemed',redeemedAt:firebase.firestore.FieldValue.serverTimestamp()});
    });
    await verifyCode(code);
    show('redeemOk','🎉 تم استبدال الكوبون '+code+' بنجاح.');show('redeemError','');
  }catch(e){show('redeemError','❌ '+e.message);if(btn)btn.disabled=false;}
}
$('scanBtn').addEventListener('click',async function(){
  show('redeemError','');
  if(!navigator.mediaDevices||!navigator.mediaDevices.getUserMedia)return show('redeemError','الكاميرا غير متاحة في هذا المتصفح — اكتب الكود يدوياً.');
  try{
    scanStream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}});
    $('scanWrap').style.display='block';var v=$('scanVideo');v.srcObject=scanStream;await v.play();
    var detector=('BarcodeDetector' in window)?new BarcodeDetector({formats:['qr_code']}):null;
    var canvas=document.createElement('canvas');
    scanTimer=setInterval(async function(){
      if(v.readyState<2)return;var text='';
      try{
        if(detector){var codes=await detector.detect(v);if(codes.length)text=codes[0].rawValue;}
        else if(window.jsQR){canvas.width=v.videoWidth;canvas.height=v.videoHeight;var ctx=canvas.getContext('2d');ctx.drawImage(v,0,0);var img=ctx.getImageData(0,0,canvas.width,canvas.height);var r=jsQR(img.data,img.width,img.height);if(r)text=r.data;}
      }catch(e){}
      if(text){stopScan();verifyCode(text);}
    },350);
  }catch(e){show('redeemError','تعذر تشغيل الكاميرا ('+e.message+') — اكتب الكود يدوياً.');}
});
function stopScan(){if(scanTimer)clearInterval(scanTimer);scanTimer=null;if(scanStream)scanStream.getTracks().forEach(function(t){t.stop();});scanStream=null;$('scanWrap').style.display='none';}
$('scanStop').addEventListener('click',stopScan);
function renderClaims(){
  var q=($('claimSearch').value||'').trim().toLowerCase(),f=$('claimFilter').value;
  var list=claims.filter(function(c){return(!f||c.status===f)&&(!q||(c.code+' '+c.name+' '+c.mobile+' '+c.offerTitle).toLowerCase().indexOf(q)>-1);});
  $('claimsCount').textContent='عرض '+list.length+' من '+claims.length+' حجز';
  $('claimsBody').innerHTML=list.length?list.map(function(c){
    return '<tr><td dir="ltr" style="font-weight:900">'+esc(c.code)+'</td><td><b>'+esc(c.name)+'</b><br><span dir="ltr">'+esc(c.mobile)+'</span></td>'
    +'<td>'+esc(c.offerTitle)+'<br><span class="muted">'+esc(c.discountLabel)+'</span></td><td>'+fmtDate(c.createdAt)+'</td>'
    +'<td>'+(c.status==='redeemed'?'<span class="chip ok">✅ مستبدل<br>'+fmtDate(c.redeemedAt)+'</span>':'<span class="chip warn">🎫 محجوز</span>')+'</td>'
    +'<td><div class="row-actions"><button class="btn secondary small" onclick="gotoRedeem(\''+c.code+'\')">استبدال</button>'
    +'<button class="btn danger small" onclick="deleteClaim(\''+c.code+'\',this)">🗑️ حذف</button></div></td></tr>';
  }).join(''):'<tr><td colspan="6" class="muted">لا توجد حجوزات مطابقة.</td></tr>';
}
$('claimSearch').addEventListener('input',renderClaims);$('claimFilter').addEventListener('change',renderClaims);
window.gotoRedeem=function(code){document.querySelector('[data-tab="redeem"]').click();verifyCode(code);};
window.deleteClaim=async function(code,btn){
  if(!arm(btn))return;
  var c=claims.find(function(x){return x.code===code;});
  var batch=db.batch();batch.delete(db.collection('claims').doc(code));
  var keys=await db.collection('claimKeys').where('code','==',code).get();
  keys.forEach(function(d){batch.delete(d.ref);});
  if(c&&c.offerId){var o=offers.find(function(x){return x.id===c.offerId;});
    if(o&&(o.claimedCount||0)>0)batch.update(db.collection('offers').doc(c.offerId),{claimedCount:firebase.firestore.FieldValue.increment(-1)});}
  await batch.commit();
};
$('csvBtn').addEventListener('click',function(){
  var rows=[['code','name','mobile','offer','discount','status','claimedAt','redeemedAt']];
  claims.forEach(function(c){rows.push([c.code,c.name,c.mobile,c.offerTitle,c.discountLabel,c.status,c.createdAt?c.createdAt.toDate().toISOString():'',c.redeemedAt?c.redeemedAt.toDate().toISOString():'']);});
  var csv='\ufeff'+rows.map(function(r){return r.map(function(x){return '"'+String(x==null?'':x).replace(/"/g,'""')+'"';}).join(',');}).join('\n');
  var a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='stoper-claims.csv';a.click();
});
function fillSettings(){
  if(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#settingsForm'))return;
  $('sName').value=settings.name||'';$('sTagline').value=settings.tagline||'';$('sWhatsapp').value=settings.whatsapp||'';
  $('sAddress').value=settings.address||'';$('sLogo').value=settings.logo||'';$('sCover').value=settings.cover||'';
  if(settings.logo)$('sLogoPreview').src=driveImg(settings.logo);
  if(settings.cover)$('sCoverPreview').src=driveImg(settings.cover);
}
$('settingsForm').addEventListener('submit',async function(e){
  e.preventDefault();show('settingsError','');show('settingsOk','');
  var data={name:$('sName').value.trim(),tagline:$('sTagline').value.trim(),whatsapp:$('sWhatsapp').value.trim(),
    address:$('sAddress').value.trim(),logo:$('sLogo').value.trim(),cover:$('sCover').value.trim(),
    updatedAt:firebase.firestore.FieldValue.serverTimestamp()};
  if(data.logo.length>900000||data.cover.length>900000)return show('settingsError','إحدى الصور كبيرة جداً — جرّب صورة أصغر أو رابطاً.');
  try{await db.collection('settings').doc('shop').set(data,{merge:true});show('settingsOk','✅ تم حفظ الإعدادات وظهرت في صفحة العملاء مباشرة.');}
  catch(ex){show('settingsError','تعذر الحفظ: '+ex.message);}
});
function renderQrOptions(){
  var sel=$('qrOffer'),cur=sel.value;
  sel.innerHTML='<option value="">صفحة العروض كلها</option>'+offers.map(function(o){return '<option value="'+o.id+'">'+esc(o.title)+'</option>';}).join('');
  sel.value=cur;renderPrintQR();
}
function renderPrintQR(){
  var id=$('qrOffer')?$('qrOffer').value:'',url=PUBLIC_URL+(id?'?offer='+id:'');
  var o=offers.find(function(x){return x.id===id;});
  $('printShop').textContent=settings.name||'STOPER';
  $('printText').textContent=o?('امسح الكود واحجز عرض: '+o.title+' 🎟️'):'امسح الكود وشوف عروضنا واحجز كوبون الخصم 🎟️';
  $('printUrl').textContent=url;
  if(window.QRCode)makeQR($('printQR'),url,240);
}
$('qrOffer').addEventListener('change',renderPrintQR);
$('printBtn').addEventListener('click',function(){window.print();});
