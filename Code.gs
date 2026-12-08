/**
 * أمين العمارة - الخادم الخلفي (Google Apps Script)
 *
 * الإعداد في Script Properties (إعدادات المشروع -> خصائص البرنامج النصي):
 * - ADMIN_TOKEN (مطلوب): كلمة سر قوية للمسؤولين (8 أحرف على الأقل).
 * - VIEW_TOKEN  (اختياري): كلمة سر للقراءة فقط (للمراجعة دون صلاحية تعديل).
 * - DRIVE_FOLDER_NAME (اختياري): اسم المجلد في Google Drive (الافتراضي: "حسابات العمارة - المشاركة").
 *
 * إشعارات العهدة التلقائية عبر Green-API (اختياري):
 * - GREEN_API_URL     (اختياري، الافتراضي: https://api.green-api.com أو رابط الـ Instance الخاص بك مثل https://7103.api.greenapi.com)
 * - GREEN_ID_INSTANCE : رقم الـ Instance من لوحة Green-API
 * - GREEN_API_TOKEN   : رمز apiTokenInstance من لوحة Green-API
 * - GREEN_GROUP_ID    : معرّف جروب واتساب (ينتهي بـ @g.us مثل 120363043968066561@g.us)
 */

const DEFAULT_FOLDER = 'حسابات العمارة - المشاركة';
const KEEP_BACKUPS = 30;
const STATE_FILE = 'building_state.json';
const PUBLIC_FILE = 'residents_public.json';
const HELPER_DAILY_LIMIT = 40;

const PAGE = [
  "<!DOCTYPE html><html lang='ar' dir='rtl'><head><meta charset='UTF-8'><meta name='viewport' content='width=device-width, initial-scale=1'>",
  "<style>*{box-sizing:border-box}body{margin:0;background:#eef2f1;color:#0f172a;font:16px/1.6 system-ui,-apple-system,'Segoe UI',Tahoma,Arial,sans-serif}",
  ".w{max-width:480px;margin:0 auto;padding:12px 14px 28px}",
  ".h{background:linear-gradient(135deg,#115e59,#0f766e);color:#fff;border-radius:16px;padding:16px 18px;box-shadow:0 4px 14px rgba(17,94,89,.18)}",
  ".h h1{margin:0;font-size:1.12rem;font-weight:800}.h p{margin:4px 0 0;opacity:.9;font-size:.86rem}",
  ".hero{border-radius:16px;padding:18px 16px;margin:14px 0 12px;text-align:center}",
  ".hero.due{background:#fef2f2;border:2px solid #f87171;box-shadow:0 4px 14px rgba(220,38,38,.1)}",
  ".hero.due .lbl{font-size:.9rem;font-weight:700;color:#991b1b}",
  ".hero.due .amt{font-size:2.35rem;font-weight:900;color:#dc2626;line-height:1.2;margin:6px 0 4px}",
  ".hero.due .sub{display:inline-block;background:#fee2e2;color:#991b1b;padding:3px 12px;border-radius:99px;font-size:.8rem;font-weight:700;margin-top:4px}",
  ".hero.ok{background:#ecfdf5;border:2px solid #6ee7b7}",
  ".hero.ok .lbl{font-size:1.1rem;font-weight:800;color:#065f46}.hero.ok .sub{font-size:.84rem;color:#047857;margin-top:4px}",
  ".strip{display:flex;gap:10px;margin-bottom:14px}",
  ".strip .box{flex:1;background:#fff;border:1px solid #d8e2df;border-radius:12px;padding:10px 14px;display:flex;justify-content:space-between;align-items:center}",
  ".strip .box small{color:#526071;font-size:.84rem;font-weight:600}.strip .box b{font-size:1.05rem;color:#0f172a}",
  ".l{background:#fff;border:1px solid #d8e2df;border-radius:14px;overflow:hidden;margin-top:12px}",
  ".l h2{font-size:.95rem;margin:0;padding:11px 14px;background:#f8faf9;border-bottom:1px solid #e2eae7;display:flex;justify-content:space-between;align-items:center}",
  ".l h2 .cnt{font-size:.78rem;color:#b91c1c;background:#fee2e2;padding:2px 9px;border-radius:99px;font-weight:700}",
  ".r{display:flex;align-items:center;gap:10px;padding:11px 14px;border-bottom:1px solid #eef2f1;border-right:4px solid transparent}.r:last-child{border-bottom:0}",
  ".r .info{flex:1;min-width:0}.r .m{font-weight:700;font-size:.94rem;display:block}.r .a{font-size:.8rem;color:#526071}",
  ".bd{padding:3px 10px;border-radius:99px;font-size:.75rem;font-weight:800;white-space:nowrap}",
  ".r.row-bad{background:#fef2f2;border-right-color:#dc2626}.r.row-bad .m{color:#991b1b}.r.row-bad .a{color:#b91c1c;font-weight:700}.bd.bad{background:#dc2626;color:#fff}",
  ".r.row-part{background:#fff7ed;border-right-color:#ea580c}.r.row-part .m{color:#9a3412}.r.row-part .a{color:#c2410c;font-weight:700}.bd.part{background:#ea580c;color:#fff}",
  ".r.row-ok{border-right-color:#10b981}.bd.ok{background:#e6f5ec;color:#15803d}.bd.adv{background:#e6f3fb;color:#0369a1}.bd.fut{background:#eef1f5;color:#526071}",
  ".bar{height:8px;background:#e6ebf1;border-radius:9px;overflow:hidden;margin:8px 14px}.bar i{display:block;height:100%;background:#0f766e}",
  ".a2{padding:0 14px 12px;font-size:.8rem;color:#526071}.f{text-align:center;color:#64748b;font-size:.78rem;margin:16px 0 0}",
  ".n{direction:ltr;unicode-bidi:isolate;display:inline-block}</style>",
  "<title>كشف حساب العمارة</title></head><body><div class='w' id='w'></div>",
  "<script type='application/json' id='d'>__DATA__<\/script>",
  "<script>",
  "var D=JSON.parse(document.getElementById('d').textContent);",
  "function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e}",
  "function n(x){return Number(x).toLocaleString('en-US',{maximumFractionDigits:2})}",
  "var w=document.getElementById('w');",
  "var h=el('div','h');h.appendChild(el('h1','',D.b));",
  "h.appendChild(el('p','','شقة '+D.no+(D.name?' - '+D.name:'')+' | حتى '+D.cur));w.appendChild(h);",
  "var lateCount=(D.rows||[]).filter(function(r){return r.s==='bad'||r.s==='part'}).length;",
  "var hero=el('div','hero '+(D.due>0?'due':'ok'));",
  "if(D.due>0){",
  "hero.appendChild(el('div','lbl','المبلغ المتأخر المطلوب سداده'));",
  "var amt=el('div','amt');amt.appendChild(el('span','n',n(D.due)));amt.appendChild(document.createTextNode(' ج'));hero.appendChild(amt);",
  "if(lateCount>0)hero.appendChild(el('div','sub',lateCount===1?'عن شهر واحد متأخر':lateCount===2?'عن شهرين متأخرين':'عن '+lateCount+' شهور متأخرة'));",
  "}else{",
  "hero.appendChild(el('div','lbl','✓ حسابك خالص'));",
  "hero.appendChild(el('div','sub','لا توجد أي متأخرات حتى '+D.cur));",
  "}",
  "w.appendChild(hero);",
  "var strip=el('div','strip');",
  "var b1=el('div','box');b1.appendChild(el('small','','الاشتراك الشهري'));b1.appendChild(el('b','n',n(D.rate)+' ج'));strip.appendChild(b1);",
  "if(D.adv>0){var b2=el('div','box');b2.appendChild(el('small','','مدفوع مقدماً'));b2.appendChild(el('b','n',n(D.adv)+' ج'));strip.appendChild(b2)}",
  "w.appendChild(strip);",
  "var L=el('div','l');",
  "var lh=el('h2','');lh.appendChild(el('span','','تفصيل الأشهر'));",
  "if(lateCount>0)lh.appendChild(el('span','cnt',lateCount+' متأخر'));L.appendChild(lh);",
  "var T={ok:'مسدد',part:'جزئي',bad:'متأخر',adv:'مقدماً',fut:'قادم'};",
  "(D.rows||[]).forEach(function(r){",
  "var row=el('div','r row-'+r.s);",
  "var info=el('div','info');info.appendChild(el('span','m',r.m));",
  "var rem=Math.max(0,Math.round((r.e-r.p)*100)/100);",
  "var sub=r.s==='bad'?('مطلوب سداده: '+n(rem)+' ج'):r.s==='part'?('دُفع '+n(r.p)+' ج — المتبقي '+n(rem)+' ج'):('المدفوع '+n(r.p)+' ج');",
  "info.appendChild(el('span','a',sub));row.appendChild(info);",
  "row.appendChild(el('span','bd '+r.s,T[r.s]||''));L.appendChild(row)});",
  "w.appendChild(L);",
  "if(D.more)w.appendChild(el('div','a2','يعرض الكشف آخر 12 شهراً فقط. المبلغ المتأخر أعلاه يشمل كل الفترة.'));",
  "(D.pj||[]).forEach(function(p){var c=el('div','l');c.appendChild(el('h2','','مشروع: '+p.n));",
  "function prow(a,b,k){var r=el('div','r');var inf=el('div','info');inf.appendChild(el('span','m',a));r.appendChild(inf);r.appendChild(el('span','bd '+(k||'fut'),b));c.appendChild(r)}",
  "prow('حصتك',n(p.share)+' ج');prow('دفعت',n(p.paid)+' ج',p.paid>0?'ok':'fut');prow('المتبقي عليك',p.rem>0?n(p.rem)+' ج':'مسدد',p.rem>0?'bad':'ok');",
  "var pc=p.tgt>0?Math.min(100,Math.round(p.col/p.tgt*100)):0;var bar=el('div','bar');var i=el('i');i.style.width=pc+'%';bar.appendChild(i);c.appendChild(bar);",
  "c.appendChild(el('div','a2','تم تجميع '+n(p.col)+' ج من '+n(p.tgt)+' ج ('+pc+'%) | المصروف '+n(p.sp)+' ج'));w.insertBefore(c,L)});",
  "w.appendChild(el('div','f','آخر تحديث: '+new Date(D.ts).toLocaleString('ar-EG')+' | لأي استفسار تواصل مع إدارة العمارة'));",
  "<\/script></body></html>"
].join('\n');

const HPAGE = [
  "<!DOCTYPE html><html lang='ar' dir='rtl'><head><meta charset='UTF-8'><meta name='viewport' content='width=device-width, initial-scale=1'>",
  "<style>*{box-sizing:border-box}body{margin:0;background:#f3f5f8;color:#14213d;font:16px/1.6 system-ui,Tahoma,Arial,sans-serif}",
  ".w{max-width:520px;margin:0 auto;padding:14px}.h{background:#115e59;color:#fff;border-radius:14px;padding:16px}.h h1{margin:0;font-size:1.1rem}.h p{margin:4px 0 0;opacity:.85;font-size:.85rem}",
  ".k{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px;margin:12px 0}.c{background:#fff;border:1px solid #dde3ea;border-radius:12px;padding:10px;text-align:center}.c small{display:block;color:#5b6678;font-size:.75rem}.c b{font-size:1.05rem}",
  ".pos{color:#1b7f5c}.neg{color:#b42318}.card{background:#fff;border:1px solid #dde3ea;border-radius:14px;padding:14px;margin-top:12px}.card h2{margin:0 0 8px;font-size:1rem}",
  "label{display:block;font-size:.85rem;color:#5b6678;margin:10px 0 4px}input,select{width:100%;min-height:46px;border:1px solid #c8d0da;border-radius:10px;padding:8px 10px;font:inherit;background:#fff}",
  "button{width:100%;min-height:50px;margin-top:14px;border:0;border-radius:12px;background:#0f766e;color:#fff;font:inherit;font-weight:800}button:disabled{opacity:.6}",
  ".m{margin-top:10px;padding:10px;border-radius:10px;font-size:.9rem;display:none}.ok{background:#e6f4ee;color:#1b7f5c;display:block}.er{background:#fdecea;color:#b42318;display:block}",
  ".r{display:flex;gap:8px;padding:9px 0;border-bottom:1px solid #eef1f5}.r:last-child{border:0}.r .t{flex:1}.r .t small{display:block;color:#5b6678;font-size:.76rem}.r b{color:#b42318}",
  ".bar{height:8px;background:#e6ebf1;border-radius:9px;overflow:hidden}.bar i{display:block;height:100%;background:#1b7f5c}</style>",
  "<title>مصروفات العهدة</title></head><body><div class='w' id='w'></div>",
  "<script type='application/json' id='d'>__DATA__<\/script>",
  "<script>",
  "var D=JSON.parse(document.getElementById('d').textContent),U=window.__WEB_URL||'',w=document.getElementById('w'),pend=null;",
  "function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x!==undefined)e.textContent=x;return e}",
  "function n(x){return Number(x).toLocaleString('en-US',{maximumFractionDigits:2})}",
  "function en(s){return String(s).replace(/[\\u0660-\\u0669]/g,function(d){return '٠١٢٣٤٥٦٧٨٩'.indexOf(d)}).replace(/٫/g,'.').replace(/,/g,'')}",
  "function rid(){var a=new Uint8Array(12);crypto.getRandomValues(a);return btoa(String.fromCharCode.apply(null,a)).replace(/\\+/g,'-').replace(/\\//g,'_').replace(/=+$/,'')}",
  "function td(){var d=new Date();return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2)}",
  "function send(o){if(window.google&&google.script&&google.script.run){return new Promise(function(ok,no){google.script.run.withSuccessHandler(ok).withFailureHandler(function(e){no(new Error(e&&e.message||'فشل'))}).api(JSON.stringify(o))})}return fetch(U,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(o)}).then(function(r){return r.json()})}",
  "var msg=null,vals={a:'',n:'',c:'',d:td()};",
  "function draw(){w.innerHTML='';",
  "var h=el('div','h');h.appendChild(el('h1','',D.b));h.appendChild(el('p','','عهدة '+D.name));w.appendChild(h);",
  "var k=el('div','k');[['المتبقي',D.bal,D.bal<0?'neg':'pos'],['المستلم',D.given,''],['المصروف',D.spent,'']].forEach(function(x){var c=el('div','c');c.appendChild(el('small','',x[0]));c.appendChild(el('b',x[2],n(x[1])+' ج'));k.appendChild(c)});w.appendChild(k);",
  "var pc=D.given>0?Math.min(100,Math.round(D.spent/D.given*100)):0;var bar=el('div','bar');var bi=el('i');bi.style.width=pc+'%';bar.appendChild(bi);w.appendChild(bar);",
  "var f=el('div','card');f.appendChild(el('h2','','تسجيل مصروف جديد'));",
  "var l1=el('label','','المبلغ (جنيه)');var a=el('input');a.setAttribute('inputmode','decimal');a.value=vals.a;f.appendChild(l1);f.appendChild(a);",
  "var l2=el('label','','البيان');var nt=el('input');nt.setAttribute('maxlength','120');nt.setAttribute('placeholder','مثال: نظافة السلم');nt.value=vals.n;f.appendChild(l2);f.appendChild(nt);",
  "var l3=el('label','','النوع');var ct=el('select');D.cats.forEach(function(c){var o=el('option','',c);o.value=c;if(c===vals.c)o.selected=true;ct.appendChild(o)});f.appendChild(l3);f.appendChild(ct);",
  "var l4=el('label','','التاريخ');var dt=el('input');dt.type='date';dt.max=td();dt.value=vals.d;f.appendChild(l4);f.appendChild(dt);",
  "var b=el('button','','تسجيل المصروف');b.type='button';f.appendChild(b);var m=el('div','m');if(msg){m.className='m '+msg[0];m.textContent=msg[1]}f.appendChild(m);w.appendChild(f);",
  "b.onclick=function(){var am=parseFloat(en(a.value)),tx=nt.value.trim();vals={a:a.value,n:tx,c:ct.value,d:dt.value};",
  "if(!(am>0)){m.className='m er';m.textContent='اكتب مبلغاً صحيحاً';return}if(!tx){m.className='m er';m.textContent='اكتب البيان';return}if(dt.value&&dt.value>td()){m.className='m er';m.textContent='لا يمكن اختيار تاريخ لم يأتِ بعد';return}",
  "var sig=am+'|'+tx+'|'+ct.value+'|'+dt.value;if(!pend||pend.sig!==sig)pend={id:rid(),sig:sig};b.disabled=true;b.textContent='جاري الحفظ...';",
  "send({action:'hadd',h:D.k,id:pend.id,amount:am,note:tx,cat:ct.value,date:dt.value||td()}).then(function(j){",
  "if(!j.ok)throw new Error(j.error||'تعذر الحفظ');j.d.k=D.k;D=j.d;pend=null;vals={a:'',n:'',c:'',d:td()};msg=['ok','تم تسجيل المصروف وإرساله لأمين الصندوق'];draw()",
  "}).catch(function(e){msg=null;b.disabled=false;b.textContent='تسجيل المصروف';m.className='m er';m.textContent='لم يتم الحفظ: '+(e&&e.message?e.message:'تحقق من الاتصال')+'. أعد المحاولة، ولن يتكرر المصروف.'})};",
  "var L=el('div','card');L.appendChild(el('h2','','آخر المصروفات'));",
  "if(!D.items.length)L.appendChild(el('div','','لا توجد مصروفات بعد'));",
  "D.items.forEach(function(it){var r=el('div','r');var t=el('div','t',it.n);t.appendChild(el('small','',it.d+' | '+it.c));r.appendChild(t);r.appendChild(el('b','','-'+n(it.a)));L.appendChild(r)});w.appendChild(L);",
  "if(typeof D.bBal==='number'){var tb=el('button','',showBal?'إخفاء أرصدة العمارة والمصعد':'عرض رصيد العمارة والمصعد');tb.type='button';tb.style.cssText='background:#fff;color:#115e59;border:1.5px solid #0f766e;margin-top:12px';tb.onclick=function(){showBal=!showBal;draw()};w.appendChild(tb);",
  "if(showBal){var bc=el('div','card');bc.appendChild(el('h2','','أرصدة العمارة (للاطلاع فقط)'));var bk=el('div','k');[['رصيد العمارة',D.bBal,D.bBal<0?'neg':'pos'],['رصيد المصعد',D.lBal||0,(D.lBal||0)<0?'neg':'pos'],['الإجمالي',D.tBal!=null?D.tBal:(D.bBal+(D.lBal||0)),'']].forEach(function(x){var c=el('div','c');c.appendChild(el('small','',x[0]));c.appendChild(el('b',x[2],n(x[1])+' ج'));bk.appendChild(c)});bc.appendChild(bk);w.appendChild(bc)}}}",
  "var showBal=false;draw();",
  "<\/script></body></html>"
].join('\n');

const PAGE_BAD = "<!DOCTYPE html><html lang='ar' dir='rtl'><head><meta charset='UTF-8'><title>الرابط غير صالح</title></head>" +
  "<body style='font-family:system-ui,Tahoma,Arial;background:#f3f5f8;color:#14213d;text-align:center;padding:40px 16px'>" +
  "<h2>الرابط غير صالح أو تم إيقافه</h2><p>اطلب من إدارة العمارة رابطاً جديداً.</p></body></html>";

/* ---------- Properties & Auth ---------- */
function props_() { return PropertiesService.getScriptProperties(); }

function getAuthRole_(token) {
  const t = String(token || '').trim();
  if (!t) return null;
  const p = props_();
  const adminToken = (p.getProperty('ADMIN_TOKEN') || '').trim();
  if (!adminToken) throw new Error('لم يتم ضبط ADMIN_TOKEN في خصائص البرنامج النصي (Script Properties)');
  if (t === adminToken) return 'admin';
  const viewToken = (p.getProperty('VIEW_TOKEN') || '').trim();
  if (viewToken && t === viewToken) return 'view';
  return null;
}

/* ---------- Green-API WhatsApp Notifications ---------- */
function greenCfg_() {
  const p = props_();
  const apiUrl = (p.getProperty('GREEN_API_URL') || 'https://api.green-api.com').trim().replace(/\/+$/, '');
  const idInstance = (p.getProperty('GREEN_ID_INSTANCE') || '').trim();
  const apiToken = (p.getProperty('GREEN_API_TOKEN') || '').trim();
  const groupId = (p.getProperty('GREEN_GROUP_ID') || '').trim();
  if (!idInstance || !apiToken || !groupId) return null;
  return { apiUrl: apiUrl, idInstance: idInstance, apiToken: apiToken, groupId: groupId };
}

function sendGreenWA_(message, throwOnError) {
  const cfg = greenCfg_();
  if (!cfg) {
    if (throwOnError) throw new Error('إعدادات Green-API غير مكتملة في Script Properties (GREEN_ID_INSTANCE / GREEN_API_TOKEN / GREEN_GROUP_ID)');
    return { ok: false, skipped: true };
  }
  const url = cfg.apiUrl + '/waInstance' + encodeURIComponent(cfg.idInstance) + '/sendMessage/' + encodeURIComponent(cfg.apiToken);
  try {
    const res = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({ chatId: cfg.groupId, message: String(message || '') }),
      muteHttpExceptions: true
    });
    const code = res.getResponseCode();
    const text = res.getContentText();
    if (code >= 200 && code < 300) return { ok: true, response: text };
    console.error('Green-API failed HTTP ' + code + ': ' + text.slice(0, 200));
    if (throwOnError) throw new Error('Green-API HTTP ' + code + ': ' + text.slice(0, 180));
    return { ok: false, error: 'HTTP ' + code };
  } catch (err) {
    console.error('Green-API exception: ' + String(err));
    if (throwOnError) throw err;
    return { ok: false, error: String(err) };
  }
}

function fmtNum_(x) {
  const n = Math.round((Number(x) || 0) * 100) / 100;
  return n.toLocaleString('en-US', { maximumFractionDigits: 2 });
}

function calcCustodyBal_(state, holder) {
  const target = holder || 'المساعد';
  const txMap = {};
  if (state && state.base && Array.isArray(state.base.txns)) {
    state.base.txns.forEach(function (t) { if (t && t.id) txMap[t.id] = t; });
  }
  ((state && state.ops) || []).forEach(function (entry) {
    const op = entry && entry.op;
    if (!op) return;
    if (op.t === 'replace_all' && op.db && Array.isArray(op.db.txns)) {
      Object.keys(txMap).forEach(function (k) { delete txMap[k]; });
      op.db.txns.forEach(function (t) { if (t && t.id) txMap[t.id] = t; });
    } else if ((op.t === 'txn_add' || op.t === 'txn_set') && op.txn && op.txn.id) {
      txMap[op.txn.id] = op.txn;
    } else if (op.t === 'txn_del' && op.id) {
      delete txMap[op.id];
    }
  });
  let given = 0, spent = 0;
  Object.keys(txMap).forEach(function (id) {
    const t = txMap[id];
    if (!t || (t.kind !== 'cust_in' && t.kind !== 'cust_out')) return;
    if ((t.holder || 'المساعد') !== target) return;
    if (t.kind === 'cust_in') given += Number(t.amount) || 0;
    else spent += Number(t.amount) || 0;
  });
  return { given: Math.round(given * 100) / 100, spent: Math.round(spent * 100) / 100, bal: Math.round((given - spent) * 100) / 100 };
}

function formatCustodyNotification_(txn, actor, balObj) {
  const holder = txn.holder || 'المساعد';
  const isGive = txn.kind === 'cust_in';
  const lines = [
    isGive ? '💵 *تسليم عهدة جديدة*' : '🧾 *مصروف جديد من العهدة*',
    '• المساعد: ' + holder,
    '• المبلغ: *' + fmtNum_(txn.amount) + ' ج*'
  ];
  if (!isGive && txn.note) lines.push('• البيان: ' + txn.note);
  if (!isGive && txn.cat) lines.push('• التصنيف: ' + txn.cat);
  if (isGive && txn.note) lines.push('• ملاحظة: ' + txn.note);
  if (txn.date) lines.push('• التاريخ: ' + txn.date);
  if (actor) lines.push('• بواسطة: ' + actor);
  if (balObj && typeof balObj.bal === 'number') {
    lines.push('• الرصيد المتبقي في العهدة: *' + fmtNum_(balObj.bal) + ' ج*');
  }
  return lines.join('\n');
}

/* ---------- Drive Storage (Cached IDs) ---------- */
function folder_() {
  const p = props_();
  const cachedId = p.getProperty('CACHE_FOLDER_ID');
  if (cachedId) {
    try {
      const f = DriveApp.getFolderById(cachedId);
      if (!f.isTrashed()) return f;
    } catch (e) {}
  }
  const name = (p.getProperty('DRIVE_FOLDER_NAME') || DEFAULT_FOLDER).trim();
  const it = DriveApp.getFoldersByName(name);
  const f = it.hasNext() ? it.next() : DriveApp.createFolder(name);
  p.setProperty('CACHE_FOLDER_ID', f.getId());
  return f;
}

function sub_(name) {
  const parent = folder_();
  const it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : parent.createFolder(name);
}

function file_(name, initial) {
  const p = props_();
  const cacheKey = 'CACHE_FILE_' + name;
  const cachedId = p.getProperty(cacheKey);
  if (cachedId) {
    try {
      const fl = DriveApp.getFileById(cachedId);
      if (!fl.isTrashed()) return fl;
    } catch (e) {}
  }
  const f = folder_();
  const it = f.getFilesByName(name);
  const fl = it.hasNext() ? it.next() : f.createFile(name, JSON.stringify(initial), MimeType.PLAIN_TEXT);
  p.setProperty(cacheKey, fl.getId());
  return fl;
}

function load_() {
  return JSON.parse(file_(STATE_FILE, { base: null, baseSeq: 0, seq: 0, ops: [], seen: [] }).getBlob().getDataAsString('UTF-8'));
}
function save_(s) {
  file_(STATE_FILE, {}).setContent(JSON.stringify(s));
}
function pub_() {
  return JSON.parse(file_(PUBLIC_FILE, { pages: {}, helpers: {} }).getBlob().getDataAsString('UTF-8'));
}
function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/* ---------- Web App Entrypoints ---------- */
function injectWebUrl_(html) {
  const inj = '<script>window.__WEB_URL=' + JSON.stringify(ScriptApp.getService().getUrl()).replace(/</g, '\\u003c') + ';<\/script>';
  return html.replace('<head>', function () { return '<head>' + inj; });
}

function app_() {
  let html = '';
  try {
    html = HtmlService.createHtmlOutputFromFile('Index').getContent();
  } catch (err) {
    html = '';
  }
  if (!html) {
    return HtmlService.createHtmlOutput(
      "<!DOCTYPE html><html lang='ar' dir='rtl'><head><meta charset='UTF-8'><title>أمين العمارة</title></head>" +
      "<body style='font-family:system-ui,Tahoma,Arial;background:#f1f5f4;color:#0f172a;text-align:center;padding:40px 16px'>" +
      "<h2>خادم أمين العمارة يعمل بنجاح</h2><p>استخدم رابط التطبيق على GitHub Pages للدخول، وروابط السكان والمساعد تعمل مباشرة من هذا الخادم.</p></body></html>"
    ).setTitle('أمين العمارة');
  }
  html = injectWebUrl_(html);
  return HtmlService.createHtmlOutput(html)
    .setTitle('أمين العمارة')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function doGet(e) {
  const hk = e && e.parameter ? e.parameter.h : null;
  if (hk) {
    const hp = /^[A-Za-z0-9_-]{12,64}$/.test(hk) ? ((pub_().helpers || {})[hk] || null) : null;
    if (!hp) {
      return HtmlService.createHtmlOutput(PAGE_BAD)
        .setTitle('الرابط غير صالح')
        .addMetaTag('viewport', 'width=device-width, initial-scale=1');
    }
    const o = JSON.parse(JSON.stringify(hp));
    o.k = hk;
    const dj = JSON.stringify(o).replace(/</g, '\\u003c');
    const body = injectWebUrl_(HPAGE).replace('__DATA__', function () { return dj; });
    return HtmlService.createHtmlOutput(body)
      .setTitle('مصروفات العهدة')
      .addMetaTag('viewport', 'width=device-width, initial-scale=1');
  }

  const r = e && e.parameter ? e.parameter.r : null;
  if (!r) return app_();

  let data = null;
  if (/^[A-Za-z0-9_-]{12,64}$/.test(r)) {
    const p = pub_();
    data = (p.pages || {})[r] || null;
  }
  const json = data ? JSON.stringify(data).replace(/</g, '\\u003c') : '';
  const body = data ? PAGE.replace('__DATA__', function () { return json; }) : PAGE_BAD;
  return HtmlService.createHtmlOutput(body)
    .setTitle('كشف حساب العمارة')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function api(s) {
  return JSON.parse(doPost({ postData: { contents: String(s) } }).getContent());
}

function doPost(e) {
  let lock = null;
  const waQueue = [];
  let responseObj = null;
  try {
    const b = JSON.parse(e.postData.contents);
    if (b.action === 'resident') {
      const rk = String(b.r || '');
      if (!/^[A-Za-z0-9_-]{12,64}$/.test(rk)) return out_({ ok: false, error: 'الرابط غير صالح' });
      const data = (pub_().pages || {})[rk] || null;
      if (!data) return out_({ ok: false, error: 'الرابط غير صالح أو تم إيقافه' });
      return out_({ ok: true, d: data });
    }
    if (b.action === 'hget') {
      const hk = String(b.h || '');
      if (!/^[A-Za-z0-9_-]{12,64}$/.test(hk)) return out_({ ok: false, error: 'الرابط غير صالح' });
      const hp = (pub_().helpers || {})[hk] || null;
      if (!hp) return out_({ ok: false, error: 'الرابط غير صالح أو تم إيقافه' });
      return out_({ ok: true, d: hp });
    }

    let role = null;
    if (b.action !== 'hadd') {
      role = getAuthRole_(b.token);
      if (!role) return out_({ ok: false, error: 'كلمة السر غير صحيحة' });
    }

    if (b.action === 'pull') {
      const s = load_();
      const since = (b.since === null || b.since === undefined) ? -1 : b.since;
      const full = since < s.baseSeq || since > s.seq;
      return out_({
        ok: true,
        role: role,
        seq: s.seq,
        baseSeq: s.baseSeq,
        full: full,
        base: full ? s.base : null,
        ops: full ? s.ops : s.ops.filter(function (o) { return o.seq > since; }),
        count: s.ops.length
      });
    }

    if (b.action !== 'hadd' && role !== 'admin') {
      return out_({ ok: false, error: 'صلاحية القراءة فقط: لا يمكن تعديل البيانات' });
    }

    if (b.action === 'testwa') {
      sendGreenWA_('✅ *اختبار إشعارات أمين العمارة*\nتم ربط إشعارات العهدة عبر Green-API بنجاح.', true);
      return out_({ ok: true });
    }

    lock = LockService.getScriptLock();
    lock.waitLock(20000);

    if (b.action === 'backup') {
      const d = b.data;
      if (!d || !Array.isArray(d.flats) || !Array.isArray(d.txns)) throw new Error('بيانات غير صالحة');
      const bf = sub_('نسخ احتياطية');
      const stamp = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd_HH-mm-ss');
      bf.createFile('building_accounts_' + stamp + '.json', JSON.stringify(d), MimeType.PLAIN_TEXT);
      const files = [];
      const fi = bf.getFiles();
      while (fi.hasNext()) files.push(fi.next());
      files.sort(function (a, c) { return c.getDateCreated() - a.getDateCreated(); });
      files.slice(KEEP_BACKUPS).forEach(function (f) { f.setTrashed(true); });
      responseObj = { ok: true, kept: Math.min(files.length, KEEP_BACKUPS) };
    } else if (b.action === 'hadd') {
      const hk = String(b.h || '');
      if (!/^[A-Za-z0-9_-]{12,64}$/.test(hk)) throw new Error('رابط غير صالح');
      const pb = pub_();
      const hp = (pb.helpers || {})[hk];
      if (!hp) throw new Error('رابط غير صالح أو تم إيقافه');
      const amount = Math.round(Number(b.amount) * 100) / 100;
      const note = String(b.note || '').trim().slice(0, 120);
      const cat = (hp.cats || []).indexOf(b.cat) >= 0 ? b.cat : 'أخرى';
      const id = String(b.id || '');
      if (!(amount > 0) || amount > 20000) throw new Error('المبلغ غير صحيح');
      if (!note) throw new Error('اكتب البيان');
      if (!/^[A-Za-z0-9_-]{8,40}$/.test(id)) throw new Error('طلب غير صالح');
      const todayStr = Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
      const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date)) ? String(b.date) : todayStr;
      if (date > todayStr) throw new Error('لا يمكن تسجيل مصروف بتاريخ لم يأتِ بعد (أكبر من تاريخ اليوم)');

      const st = load_();
      const seen = {};
      st.seen.forEach(function (x) { seen[x] = 1; });
      st.ops.forEach(function (o) { seen[o.id] = 1; });

      if (!seen[id]) {
        const dc = hp.dayCount && hp.dayCount.d === date ? hp.dayCount : { d: date, c: 0 };
        if (dc.c >= HELPER_DAILY_LIMIT) throw new Error('تم بلوغ الحد اليومي لتسجيل المصروفات');
        const newTxn = { id: id, kind: 'cust_out', holder: hp.name, amount: amount, date: date, note: note, cat: cat, by: 'المساعد', ord: Date.now() };
        st.seq++;
        st.ops.push({
          seq: st.seq,
          id: id,
          ts: Date.now(),
          by: 'المساعد: ' + hp.name,
          op: { t: 'txn_add', txn: newTxn, d: 'مصروف من المساعد ' + hp.name + ': ' + note }
        });
        st.seen.push(id);
        st.seen = st.seen.slice(-1000);
        save_(st);

        hp.spent = Math.round((hp.spent + amount) * 100) / 100;
        hp.bal = Math.round((hp.given - hp.spent) * 100) / 100;
        if (typeof hp.bBal === 'number') hp.bBal = Math.round((hp.bBal - amount) * 100) / 100;
        if (typeof hp.tBal === 'number') hp.tBal = Math.round((hp.tBal - amount) * 100) / 100;
        hp.items.unshift({ d: date, n: note, a: amount, c: cat });
        hp.items = hp.items.slice(0, 15);
        hp.dayCount = { d: date, c: dc.c + 1 };
        hp.hseq = st.seq;
        pb.helpers[hk] = hp;
        file_(PUBLIC_FILE, { pages: {}, helpers: {} }).setContent(JSON.stringify(pb));

        waQueue.push(formatCustodyNotification_(newTxn, 'المساعد (' + hp.name + ')', { bal: hp.bal }));
      }
      responseObj = { ok: true, d: hp };
    } else if (b.action === 'publish') {
      const pages = {};
      const keys = Object.keys(b.pages || {});
      if (keys.length > 200) throw new Error('عدد الصفحات كبير');
      keys.forEach(function (k) {
        if (/^[A-Za-z0-9_-]{12,64}$/.test(k)) {
          const d = b.pages[k];
          d.ts = Date.now();
          if (JSON.stringify(d).length < 60000) pages[k] = d;
        }
      });
      const old = pub_().helpers || {};
      const helpers = {};
      const hin = b.helpers || {};
      Object.keys(hin).slice(0, 20).forEach(function (k) {
        if (!/^[A-Za-z0-9_-]{12,64}$/.test(k)) return;
        const x = hin[k];
        if (!x || typeof x.name !== 'string') return;
        const cats = (Array.isArray(x.cats) ? x.cats : []).slice(0, 12).map(function (c) { return String(c).slice(0, 30); });
        if (cats.indexOf('أخرى') < 0) cats.push('أخرى');
        const nh = {
          b: String(x.b || '').slice(0, 80),
          name: String(x.name).slice(0, 60),
          given: Number(x.given) || 0,
          spent: Number(x.spent) || 0,
          bal: Number(x.bal) || 0,
          bBal: Number(x.bBal) || 0,
          lBal: Number(x.lBal) || 0,
          tBal: Number(x.tBal) || 0,
          items: (Array.isArray(x.items) ? x.items : []).slice(0, 15).map(function (it) {
            return { d: String(it.d || '').slice(0, 10), n: String(it.n || '').slice(0, 120), a: Number(it.a) || 0, c: String(it.c || '').slice(0, 30) };
          }),
          cats: cats,
          hseq: 0
        };
        const prev = old[k];
        if (prev && prev.dayCount) nh.dayCount = prev.dayCount;
        if (prev && prev.hseq && prev.hseq > (Number(b.seq) || 0)) {
          const delta = Math.round(((prev.spent || 0) - (nh.spent || 0)) * 100) / 100;
          nh.spent = prev.spent;
          nh.bal = Math.round((nh.given - prev.spent) * 100) / 100;
          nh.bBal = Math.round((nh.bBal - delta) * 100) / 100;
          nh.tBal = Math.round((nh.tBal - delta) * 100) / 100;
          nh.items = prev.items;
          nh.hseq = prev.hseq;
        }
        helpers[k] = nh;
      });
      file_(PUBLIC_FILE, { pages: {}, helpers: {} }).setContent(JSON.stringify({ pages: pages, helpers: helpers }));
      responseObj = { ok: true, count: Object.keys(pages).length };
    } else {
      const s = load_();
      if (b.action === 'push') {
        const seen = {};
        s.seen.forEach(function (id) { seen[id] = 1; });
        s.ops.forEach(function (o) { seen[o.id] = 1; });
        const addedCustody = [];
        const who = String(b.who || '').trim() || 'المسؤول';
        (b.ops || []).forEach(function (x) {
          if (!x || !x.id || seen[x.id]) return;
          s.seq++;
          s.ops.push({ seq: s.seq, id: x.id, ts: Date.now(), by: who, op: x.op });
          seen[x.id] = 1;
          s.seen.push(x.id);
          if (x.op && x.op.t === 'txn_add' && x.op.txn && (x.op.txn.kind === 'cust_in' || x.op.txn.kind === 'cust_out')) {
            addedCustody.push(x.op.txn);
          }
        });
        s.seen = s.seen.slice(-1000);
        save_(s);
        addedCustody.forEach(function (txn) {
          const balObj = calcCustodyBal_(s, txn.holder || 'المساعد');
          waQueue.push(formatCustodyNotification_(txn, who, balObj));
        });
        responseObj = { ok: true, seq: s.seq };
      } else if (b.action === 'compact') {
        if (b.db && b.upto > s.baseSeq && b.upto <= s.seq) {
          s.base = b.db;
          s.baseSeq = b.upto;
          s.ops = s.ops.filter(function (o) { return o.seq > b.upto; });
          save_(s);
        }
        responseObj = { ok: true };
      } else {
        responseObj = { ok: false, error: 'طلب غير معروف' };
      }
    }
  } catch (err) {
    return out_({ ok: false, error: String(err) });
  } finally {
    if (lock) { try { lock.releaseLock(); } catch (x) {} }
  }

  // Send queued WhatsApp notifications after releasing the script lock
  waQueue.forEach(function (msg) { sendGreenWA_(msg, false); });
  return out_(responseObj || { ok: false, error: 'طلب غير معروف' });
}
