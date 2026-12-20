initFirebase();
var offers = [], selectedOffer = null, shopSettings = {}, offersLoaded = false;
var DEFAULTS = {
  name: 'محل تجريبي — عدّله من لوحة التحكم',
  tagline: 'عروض وكوبونات خصم حصرية 🎉 احجز كوبونك وخد كود + QR توريه في المحل',
  logo: 'https://images.unsplash.com/photo-1472851294608-062f824d29cc?w=400&q=80',
  cover: 'https://images.unsplash.com/photo-1441986300917-64674bd600d8?w=1600&q=80',
  whatsapp: '', address: ''
};
function $(id){return document.getElementById(id);}
function normMobile(v){
  var s = String(v||'').replace(/[٠-٩]/g,function(c){return '٠١٢٣٤٥٦٧٨٩'.indexOf(c);}).replace(/[^0-9+]/g,'');
  if (s.indexOf('+20')===0) s='0'+s.slice(3);
  if (s.indexOf('0020')===0) s='0'+s.slice(4);
  if (s.indexOf('20')===0 && s.length===12) s='0'+s.slice(2);
  return s.replace(/\D/g,'');
}
function offerState(o){
  var now=new Date(), start=o.startAt&&o.startAt.toDate?o.startAt.toDate():null, end=o.endAt&&o.endAt.toDate?o.endAt.toDate():null;
  if (end && now>end) return {key:'expired',label:'⏰ انتهى العرض'};
  if (start && now<start) return {key:'soon',label:'🔜 يبدأ '+fmtDate(o.startAt)};
  if (o.totalLimit>0 && (o.claimedCount||0)>=o.totalLimit) return {key:'soldout',label:'🚫 نفدت الكوبونات'};
  return {key:'active',label:'✅ متاح الآن'};
}
function remaining(o){ return o.totalLimit>0 ? Math.max(0,o.totalLimit-(o.claimedCount||0)) : null; }
function daysLeft(o){
  if(!o.endAt||!o.endAt.toDate) return '';
  var ms=o.endAt.toDate()-new Date(); if(ms<=0) return '';
  var d=Math.floor(ms/864e5), h=Math.floor(ms/36e5);
  if(d>=2) return 'باقي '+d+' يوم';
  if(d===1) return 'باقي يوم واحد';
  return 'باقي '+Math.max(1,h)+' ساعة';
}
function applySettings(s){
  shopSettings = Object.assign({}, DEFAULTS, s||{});
  $('shopName').textContent = shopSettings.name;
  $('shopTagline').textContent = shopSettings.tagline||'';
  $('shopLogo').src = driveImg(shopSettings.logo||DEFAULTS.logo);
  $('shopCover').src = driveImg(shopSettings.cover||DEFAULTS.cover);
  $('shopAddress').textContent = shopSettings.address ? '📍 '+shopSettings.address : '';
  document.title = shopSettings.name+' | عروض وكوبونات STOPER';
  var wa = normMobile(shopSettings.whatsapp);
  if (wa){ var b=$('waBtn'); b.style.display='inline-flex'; b.href='https://wa.me/'+(wa.indexOf('0')===0?'20'+wa.slice(1):wa)+'?text='+encodeURIComponent('أهلاً، عندي استفسار عن عروض '+shopSettings.name); }
}
function loadError(msg){
  $('offersGrid').innerHTML='';
  $('offersCount').textContent='';
  var st=$('offersState'); st.style.display='block';
  st.innerHTML='⚠️ '+msg+'<br><br><button class="btn" onclick="location.reload()">🔄 إعادة المحاولة</button>';
}
setTimeout(function(){ if(!offersLoaded) loadError('التحميل أخد وقت طويل. تأكد من اتصال الإنترنت وحاول تاني.'); }, 15000);
db.collection('settings').doc('shop').onSnapshot(function(d){ applySettings(d.exists?d.data():{}); },function(){applySettings({});});
db.collection('offers').where('active','==',true).onSnapshot(function(snap){
  offersLoaded=true;
  offers=[]; snap.forEach(function(d){ var o=d.data(); o.id=d.id; offers.push(o); });
  offers.sort(function(a,b){ var sa=offerState(a).key==='active'?0:1, sb=offerState(b).key==='active'?0:1; return sa-sb || ((a.endAt?a.endAt.toMillis():0)-(b.endAt?b.endAt.toMillis():0)); });
  renderOffers();
  var q=new URLSearchParams(location.search).get('offer');
  if (q && !window._deepOpened){ var o=offers.find(function(x){return x.id===q;}); if(o){window._deepOpened=true; openClaim(o.id);} }
},function(err){ console.error(err); loadError('تعذر تحميل العروض حالياً.'); });
function renderOffers(){
  var q=($('search').value||'').trim();
  var list=offers.filter(function(o){return !q || (o.title+' '+(o.category||'')+' '+(o.description||'')).indexOf(q)>-1;});
  $('offersCount').textContent = offers.length ? ('يوجد '+offers.length+' عرض — التحديث مباشر من المحل') : '';
  $('offersState').style.display = list.length?'none':'block';
  if(!list.length) $('offersState').innerHTML = offers.length?'لا توجد نتائج مطابقة لبحثك 🔎':'لا توجد عروض منشورة حالياً. تابعنا قريباً 🎟️<br><span style="font-size:14px">لصاحب المحل: سجّل دخولك من «الإدارة» وأنشئ البيانات التجريبية أو أول عرض.</span>';
  $('offersGrid').innerHTML=list.map(function(o){
    var st=offerState(o), rem=remaining(o), pct=o.totalLimit>0?Math.min(100,Math.round((o.claimedCount||0)/o.totalLimit*100)):0, dl=daysLeft(o);
    var btn = st.key==='active' ? '<button class="btn" onclick="openClaim(\''+o.id+'\')">🎟️ احجز الكوبون</button>' : '<button class="btn secondary" disabled>'+st.label+'</button>';
    return '<article class="card" id="offer-'+o.id+'">'
      +'<div class="card-img">'+(o.image?'<img loading="lazy" src="'+esc(driveImg(o.image))+'" alt="'+esc(o.title)+'">':'')
      +'<span class="badge">'+esc(discountLabel(o))+'</span>'+(o.category?'<span class="cat">'+esc(o.category)+'</span>':'')+'</div>'
      +'<div class="card-body"><h3>'+esc(o.title)+'</h3>'
      +(o.description?'<p class="muted" style="margin:0">'+esc(o.description)+'</p>':'')
      +'<div class="meta"><span class="chip '+(st.key==='active'?'ok':st.key==='soon'?'warn':'bad')+'">'+st.label+'</span>'
      +(dl&&st.key==='active'?'<span class="chip warn">⏳ '+dl+'</span>':'')
      +'<span class="chip">حتى '+fmtDate(o.endAt)+'</span>'
      +(rem!==null?'<span class="chip '+(rem<=5?'warn':'')+'">🎫 المتبقي '+rem+' من '+o.totalLimit+'</span>':'<span class="chip">🎫 كمية مفتوحة</span>')
      +'<span class="chip">👤 حد أقصى '+o.perCustomerLimit+' لكل عميل</span></div>'
      +(o.totalLimit>0?'<div class="progress"><i style="width:'+pct+'%"></i></div>':'')
      +(o.terms?'<div class="terms"><b>الشروط:</b> '+esc(o.terms)+'</div>':'')
      +'<div class="card-foot">'+btn+'</div></div></article>';
  }).join('');
}
$('search').addEventListener('input',renderOffers);
window.openClaim=function(id){
  selectedOffer=offers.find(function(o){return o.id===id;});
  if(!selectedOffer) return;
  var st=offerState(selectedOffer);
  if(st.key!=='active'){ alert(st.label); return; }
  $('claimTitle').textContent='احجز: '+selectedOffer.title;
  $('claimSub').textContent=discountLabel(selectedOffer)+' • صالح حتى '+fmtDate(selectedOffer.endAt)+(selectedOffer.terms?' • '+selectedOffer.terms:'');
  $('claimError').style.display='none';
  $('claimFormWrap').style.display='block'; $('claimDone').style.display='none';
  var saved=JSON.parse(localStorage.getItem('stoper_customer')||'{}');
  if(saved.name) $('cName').value=saved.name;
  if(saved.mobile) $('cMobile').value=saved.mobile;
  $('claimModal').classList.add('open');
};
document.querySelectorAll('[data-close]').forEach(function(b){b.addEventListener('click',function(){$('claimModal').classList.remove('open');});});
$('claimModal').addEventListener('click',function(e){if(e.target===this)this.classList.remove('open');});
function genCode(){
  var chars='ABCDEFGHJKMNPQRSTUVWXYZ23456789', s='';
  var arr=new Uint32Array(6); crypto.getRandomValues(arr);
  for(var i=0;i<6;i++) s+=chars[arr[i]%chars.length];
  return 'STP-'+s;
}
$('claimForm').addEventListener('submit',async function(e){
  e.preventDefault();
  var o=selectedOffer; if(!o) return;
  var name=$('cName').value.trim(), mobile=normMobile($('cMobile').value);
  var err=$('claimError'); err.style.display='none';
  function fail(m){err.textContent=m;err.style.display='block';}
  if(name.length<2) return fail('من فضلك اكتب اسمك.');
  if(!/^01[0125][0-9]{8}$/.test(mobile) && !/^[0-9]{10,15}$/.test(mobile)) return fail('من فضلك اكتب رقم موبايل صحيح (مثال: 01012345678).');
  var st=offerState(o); if(st.key!=='active') return fail(st.label);
  var btn=$('claimSubmit'); btn.disabled=true; btn.textContent='جاري حجز الكوبون…';
  localStorage.setItem('stoper_customer',JSON.stringify({name:name,mobile:mobile}));
  var limit=Math.min(5,Math.max(1,o.perCustomerLimit||1)), lastErr=null, done=null;
  for(var slot=1;slot<=limit && !done;slot++){
    var code=genCode();
    try{
      var batch=db.batch();
      batch.set(db.collection('claims').doc(code),{
        code:code, offerId:o.id, offerTitle:o.title, discountLabel:discountLabel(o),
        name:name, mobile:mobile, slot:slot, slotKey:String(slot), status:'claimed',
        createdAt:firebase.firestore.FieldValue.serverTimestamp(), redeemedAt:null, expiresAt:o.endAt
      });
      batch.set(db.collection('claimKeys').doc(o.id+'_'+mobile+'_'+slot),{
        code:code, offerId:o.id, mobile:mobile, slot:slot, slotKey:String(slot),
        createdAt:firebase.firestore.FieldValue.serverTimestamp()
      });
      batch.update(db.collection('offers').doc(o.id),{claimedCount:firebase.firestore.FieldValue.increment(1)});
      await batch.commit();
      done={code:code,offerId:o.id,offerTitle:o.title,discountLabel:discountLabel(o),name:name,mobile:mobile,expiresAt:o.endAt?o.endAt.toMillis():null,claimedAt:Date.now()};
    }catch(ex){ lastErr=ex; console.warn('claim attempt slot',slot,ex); }
  }
  btn.disabled=false; btn.textContent='🎟️ تأكيد الحجز واستلام الكود';
  if(!done){
    var fresh=offers.find(function(x){return x.id===o.id;});
    if(fresh && offerState(fresh).key==='soldout') return fail('🚫 للأسف نفدت كوبونات هذا العرض.');
    if(fresh && offerState(fresh).key==='expired') return fail('⏰ انتهى هذا العرض.');
    return fail('⚠️ الرقم ده حجز العرض ده قبل كده (الحد الأقصى '+limit+' لكل عميل)، أو حصل تعارض مؤقت. لو ده أول حجز ليك جرّب تاني بعد لحظات.');
  }
  var mine=JSON.parse(localStorage.getItem('stoper_my_coupons')||'[]'); mine.unshift(done);
  localStorage.setItem('stoper_my_coupons',JSON.stringify(mine.slice(0,50)));
  renderMine();
  $('claimFormWrap').style.display='none'; $('claimDone').style.display='block';
  $('doneOffer').textContent=done.offerTitle+' — '+done.discountLabel;
  $('doneCode').textContent=done.code;
  $('doneMeta').textContent='باسم '+done.name+' • صالح حتى '+fmtDate(done.expiresAt);
  makeQR($('doneQR'),done.code,210);
  $('copyCode').onclick=function(){navigator.clipboard&&navigator.clipboard.writeText(done.code);this.textContent='✅ تم النسخ';};
});
function renderMine(){
  var mine=JSON.parse(localStorage.getItem('stoper_my_coupons')||'[]');
  $('myState').style.display=mine.length?'none':'block';
  $('myCoupons').innerHTML=mine.map(function(c,i){
    var exp=c.expiresAt&&Date.now()>c.expiresAt;
    return '<div class="coupon"><b>'+esc(c.offerTitle)+'</b><div class="muted">'+esc(c.discountLabel)+'</div>'
      +'<div class="qr" id="myqr-'+i+'"></div><div class="code" style="font-size:24px">'+esc(c.code)+'</div>'
      +'<div class="muted" style="margin-top:10px">'+(exp?'⏰ منتهي':'صالح حتى '+fmtDate(c.expiresAt))+'</div></div>';
  }).join('');
  mine.forEach(function(c,i){makeQR($('myqr-'+i),c.code,150);});
}
renderMine();
$('shareBtn').addEventListener('click',async function(){
  var data={title:document.title,text:'شوف عروض وكوبونات '+(shopSettings.name||''),url:location.href.split('?')[0]};
  if(navigator.share){try{await navigator.share(data);}catch(e){}}
  else if(navigator.clipboard){await navigator.clipboard.writeText(data.url);this.textContent='✅ تم نسخ الرابط';}
});

// ===== v4 polish: scroll reveal + confetti success moment =====
(function(){
  var io=('IntersectionObserver' in window)?new IntersectionObserver(function(es){es.forEach(function(en){if(en.isIntersecting){en.target.classList.add('in');io.unobserve(en.target);}});},{threshold:.12}):null;
  function watch(){
    document.querySelectorAll('.reveal:not(.in)').forEach(function(el){ if(io) io.observe(el); else el.classList.add('in'); });
  }
  watch();
  new MutationObserver(watch).observe(document.body,{childList:true,subtree:true});
  var done=$('claimDone'), fired=false;
  if(done){
    new MutationObserver(function(){
      if(done.style.display==='block' && !fired){
        fired=true;
        var box=$('confetti'); if(!box) return;
        var colors=['#ffb020','#ff5a3c','#ff2e7e','#6d28d9','#12b76a'];
        box.innerHTML='';
        for(var i=0;i<36;i++){
          var p=document.createElement('i');
          p.style.left=(Math.random()*100)+'%';
          p.style.background=colors[i%colors.length];
          p.style.animationDelay=(Math.random()*0.35)+'s';
          p.style.transform='rotate('+(Math.random()*360)+'deg)';
          box.appendChild(p);
        }
        setTimeout(function(){box.innerHTML='';fired=false;},2600);
      }
    }).observe(done,{attributes:true,attributeFilter:['style']});
  }
})();
