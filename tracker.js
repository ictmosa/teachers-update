// v=22
// ==UserScript==
// @name         متابعة المعلمين
// @version      1.0
// @description  يجلب سجلات المساقات من Moodle ويلخّص ما أضافه كل معلم
// @match        https://*/my/*
// @include      https://*/*/my/*
// @grant        none
// ==/UserScript==
(function(){
"use strict";
const cfg=window.TT_OFFLINE?{wwwroot:((window.TTApp&&window.TTApp.site&&window.TTApp.site())||"").replace(/\/+$/,""),sesskey:""}:window.M&&window.M.cfg;if(!cfg||(!cfg.sesskey&&!window.TT_OFFLINE)||window.__tt)return;if(document.body.classList.contains("notloggedin")||document.body.id==="page-login-index")return;window.__tt=1;
const root=cfg.wwwroot;
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>"&#"+c.charCodeAt(0)+";");
const types={assign:"واجب",quiz:"اختبار",forum:"منتدى",resource:"ملف",url:"رابط",page:"صفحة",folder:"مجلد",lesson:"درس",hvp:"H5P",h5pactivity:"H5P",scorm:"SCORM",label:"نص",book:"كتاب"};
const typeName=t=>types[t]||t;
async function get(url,opt){const c=new AbortController(),t=setTimeout(()=>c.abort(),60000);try{const r=await fetch(url,Object.assign({signal:c.signal},opt));const text=await r.text();return{ok:r.ok,text}}catch(e){throw Error("المنصة ما ردّت. افحص الإنترنت وجرّب مرة تانية.")}finally{clearTimeout(t)}}
async function ajax(methodname,args){
 const r=await get(root+"/lib/ajax/service.php?sesskey="+encodeURIComponent(cfg.sesskey),{method:"POST",body:JSON.stringify([{index:0,methodname,args}])});
 let j;try{j=JSON.parse(r.text)}catch{throw Error("رد غير مفهوم من المنصة. سجّل دخولك من جديد.")}if(!Array.isArray(j)||j[0].error)throw Error((j[0]&&j[0].exception&&j[0].exception.message)||j.error||"خطأ من المنصة");return j[0].data}
function parseCSV(t){const out=[];let row=[],f="",q=false;t=t.replace(/^\uFEFF/,"");
 for(let i=0;i<t.length;i++){const c=t[i];
  if(q){if(c==='"'){if(t[i+1]==='"'){f+='"';i++}else q=false}else f+=c}
  else if(c==='"')q=true;else if(c===","){row.push(f);f=""}
  else if(c==="\n"){row.push(f.replace(/\r$/,""));out.push(row);row=[];f=""}else f+=c}
 if(f||row.length){row.push(f);out.push(row)}return out}
function day(t){const m=String(t).match(/(\d{1,2})\/(\d{1,2})\/(\d{2,4})/);let d;
 if(m)return (m[3].length===2?"20"+m[3]:m[3])+"-"+m[2].padStart(2,"0")+"-"+m[1].padStart(2,"0");
 d=new Date(String(t).split(",")[0]);return isNaN(d)?"":d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0")}
async function courseLog(id){
 const q=new URLSearchParams({id,chooselog:1,logreader:"logstore_standard",modaction:"c",download:"csv",lang:"en"});
 const r=await get(root+"/report/log/index.php?"+q),text=r.text;
 const data=parseCSV(text),head=data[0]||[];
 if(!r.ok||!head.some(h=>/^description$/i.test(h)))throw Error("ما قدرت أنزّل السجل (غالبًا ما إلك صلاحية عرض السجلات)");
 const col=(rx,d)=>{const i=head.findIndex(h=>rx.test(h));return i<0?d:i};
 const iT=col(/^time$/i,0),iN=col(/^user full name$/i,1),iC=col(/^event context$/i,3),out=[];
 for(const row of data.slice(1)){const m=row.join("\u0001").match(/created the '(\w+)' activity with course module id '(\d+)'/);
  if(m)out.push({who:row[iN],name:String(row[iC]).replace(/^[^:]+:\s*/,""),type:m[1],time:row[iT],day:day(row[iT])})}
 return out}
let rows=[],teachers=new Set(),failed=[];
const look=document.createElement("style");look.textContent=".ttui{direction:rtl;text-align:right}.ttui p,.ttui h2,.ttui h3,.ttui label,.ttui summary,.ttui input,.ttui textarea,.ttui select{text-align:right}.ttui [dir=ltr]{text-align:left}";document.head.append(look);
const box=document.createElement("div");box.dir="rtl";box.className="ttui";
box.style.cssText="position:fixed;top:0;left:0;right:0;bottom:64px;z-index:99999;background:#fff;color:#1d2733;overflow:auto;padding:16px;display:none";
box.innerHTML='<style>#tt table{border-collapse:collapse;width:100%}#tt td,#tt th{border:1px solid #ccd5dc;padding:6px;text-align:right}#tt button,#tt input{padding:7px;margin:3px}</style><div id="tt"><button id="ttx">إغلاق</button><h2>متابعة المعلمين</h2><label>من <input type="date" id="ttf"></label><label>إلى <input type="date" id="ttt"></label><button id="ttr">مزامنة</button><button id="ttc">مشاركة التقرير</button><p id="ttm" role="status"></p><div id="tto"></div></div>';
const nav=document.createElement("div");nav.dir="rtl";
nav.style.cssText="position:fixed;bottom:0;left:0;right:0;height:64px;z-index:100000;background:#fff;border-top:1px solid #e1def0;display:flex";
nav.innerHTML=[["home","🏠","الرئيسية"],["site","🎓","مودل"],["settings","⚙️","الإعدادات"]].map(([t,i,l])=>'<button data-tab="'+t+'" style="flex:1;border:0;background:none;color:#221f3a;font-size:13px"><span style="display:block;font-size:20px">'+i+"</span>"+l+"</button>").join("");
document.body.style.paddingBottom="72px";
const home=document.createElement("div");home.dir="rtl";home.className="ttui";
home.style.cssText="position:fixed;top:0;left:0;right:0;bottom:64px;z-index:99999;background:#f6f5fb;color:#221f3a;overflow:auto;display:none";
document.body.append(home,box,nav);
const groups=[
 ["التحضير والنشر","#b4531a",[["📤","التحضير دون اتصال","prep"],["💬","الرسائل","/message/index.php"],["🌐","الموقع الكامل","site"]]],
 ["التقارير","#0f7b55",[["🗓️","ملخص الأسبوع","week"],["📊","الدخول إلى مودل","access"],["👩‍🏫","نشاط المعلمين والطلاب","activity"],["✔️","الامتحانات الشهرية","soon"],["📋","لوحة المدير","soon"],["👁️","الدخول إلى رابط","soon"]]],
 ["الحسابات","#3b3486",[["📚","مقرراتي","courses"],["🔑","كلمة المرور","passwords"],["🔔","الإشعارات","/message/output/popup/notifications.php"]]]];
function header(title,back){return'<div style="background:#3b3486;color:#fff;padding:18px 16px;display:flex;justify-content:space-between;align-items:center"><b style="font-size:21px">'+title+"</b>"+(back?'<button data-go="home" style="padding:8px 14px;border:0;border-radius:8px">رجوع</button>':"")+"</div>"}
function showHome(){
 box.style.display="none";mark("home");
 home.innerHTML=header("متابعة المعلمين")+'<div style="padding:4px 14px 30px">'+"<div style='margin-top:14px'>"+updateCard()+netCard()+accountCard()+"</div>"+groups.map(([t,color,items])=>'<h3 style="color:'+color+';margin:18px 0 8px">'+t+'</h3><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">'+items.map(([icon,label,go])=>'<button data-go="'+go+'" style="background:#fff;color:#221f3a;border:1px solid #e1def0;border-radius:16px;padding:14px 4px;font-size:14px;min-height:96px"><span style="font-size:28px;display:block;margin-bottom:6px">'+icon+"</span>"+label+"</button>").join("")+"</div>").join("")+"</div>";
 home.style.display="block"}
async function showList(title,fetchItems){
 home.innerHTML=header(title,true)+'<div style="padding:14px" id="ttl">جارٍ التحميل…</div>';const el=home.querySelector("#ttl");
 try{const items=await fetchItems();if(el.isConnected)el.innerHTML=items.map(([name,sub,url])=>'<button data-url="'+esc(url)+'" style="display:block;width:100%;text-align:right;background:#fff;color:#221f3a;border:1px solid #e1def0;border-radius:12px;padding:12px;margin-bottom:8px;font-size:15px">'+esc(name)+'<br><small style="color:#6a6787">'+esc(sub)+"</small></button>").join("")||"ما في إشي لعرضه."}
 catch(e){el.textContent=e.message}}
const myCourses=async()=>{const c=read(mine("cache"),null);if(!c)throw Error("اعمل «مزامنة» من الصفحة الرئيسية أولًا.");return c.courses.map(x=>[x.name,x.category||"",x.url||""])};
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
function showReport(week){
 $("ttf").value=week?iso(new Date(Date.now()-6*864e5)):"";$("ttt").value=week?iso(new Date()):"";
 home.style.display="none";box.style.display="block";load()}
const app=window.TTApp||{};
const mark=t=>nav.querySelectorAll("button").forEach(b=>{b.style.background=b.dataset.tab===t?"#ecebfb":"none"});
let myName="";
async function fetchName(force){
 if(window.TT_OFFLINE)return fullName();
 if(!force){const saved=fullName();if(saved)return saved}
 let name="";
 try{const token=await getToken();if(token){const q=new URLSearchParams({wstoken:token,wsfunction:"core_webservice_get_site_info",moodlewsrestformat:"json"});name=(await(await fetch(root+"/webservice/rest/server.php",{method:"POST",body:q})).json()).fullname||""}}catch{}
 if(!name)try{const r=await get(root+"/user/profile.php"),d=new DOMParser().parseFromString(r.text,"text/html"),h=d.querySelector(".page-header-headings h1,#page-header h1"),t=(d.title||"").split("|")[0];name=(h&&h.textContent.trim())||(t.includes(":")?t.split(":")[0].trim():"")}catch{}
 if(name){myName=name;if(app.setName)app.setName(name)}
 return name}
const card=(title,body)=>'<div style="background:#fff;border:1px solid #e1def0;border-radius:14px;padding:14px;margin-bottom:12px"><b>'+title+"</b>"+body+"</div>";
const action=(label,go,user)=>'<button data-go="'+go+'"'+(user===undefined?"":' data-user="'+esc(user)+'"')+' style="padding:9px 14px;margin:8px 0 0 8px;border:0;border-radius:10px;background:#3b3486;color:#fff">'+label+"</button>";
const NEWS=[[26,["محاولة أدق للدخول التلقائي","اسم المستخدم المحفوظ بيظهر بنافذة تعديل كلمة المرور"]],
[25,["قسم التقارير: الدخول إلى مودل، آخر دخول للمعلمين، المتابعة الأسبوعية","تصدير Excel وPDF ومشاركة"]],
[23,["إصلاح الدخول التلقائي للمنصة","خيارات الأنواع بتنقرأ مرة وحدة، وحفظ الأقسام صار أسرع"]],
[22,["استيراد من مقرر، ونقل وحذف النشاطات والموارد"]],
[21,["رفع ملف ومجلد ومحتوى تفاعلي وH5P وسكورم ورزمة IMS","إنشاء كتاب ودرس وقاعدة بيانات وقاموس وإفادة وورشة عمل"]],
[20,["البرنامج بيفتح على الرئيسية مباشرة","الدخول للمنصة بالخلفية، وتبديل المعلمين بدون كتابة","خروج من المنصة لما تسكّر البرنامج","تعديل كلمة المرور المحفوظة لكل معلم"]],
[19,["كل الشاشات ثابتة على اليمين"]],
[18,["أسئلة الاختبار بخمسة أنواع، مع صور وإفادات"]],
[17,["صندوق كتابة بأدوات التنسيق، وإدراج صورة وملف"]],
[16,["قائمة «أضف نشاطًا أو موردًا»، وخيارات كل نوع، ومنشور في منتدى"]]];
const versionCard=()=>{let n=0;try{n=app.build?app.build():0}catch{}
 return card("التحديث",'<p style="margin:6px 0;font-size:18px">رقم التحديث: <b>'+(n||NEWS[0][0])+'</b></p><p id="ttup" role="status" style="margin:6px 0"></p>'+(app.checkUpdate?action("فحص التحديث","update"):"")+'<p style="font-weight:bold;margin:12px 0 4px">شو الجديد</p>'+NEWS.filter(([v])=>!n||v<=n).map(([v,list],i)=>(i?'<details><summary style="color:#6a6787">تحديث '+v+"</summary>":"")+'<ul style="margin:4px 0;padding-right:20px;padding-left:0">'+list.map(x=>"<li>"+x+"</li>").join("")+"</ul>"+(i?"</details>":"")).join(""))};
/* ---------- حالة الدخول للمنصة ---------- */
const netInfo=()=>{if(!app.netState)return{s:"offline"};try{return JSON.parse(app.netState())}catch{return{}}};
function netBody(){
 const n=netInfo();
 if(n.s==="fail")return'<b style="color:#a3303a">ما زبط الدخول للمنصة</b><p style="margin:6px 0">'+esc(n.m||"")+"</p>"+action("تعديل كلمة المرور","editpw",meAcc().u)+action("إعادة المحاولة","retry")+action("صفحة الدخول","openlogin")+(n.r?'<details style="margin-top:10px"><summary>تقرير المشكلة (صوّره وابعته)</summary><pre style="white-space:pre-wrap;font:13px monospace;direction:rtl">'+esc(n.r)+"</pre></details>":"");
 if(n.s==="none")return"<b>مش داخل بأي حساب</b><br>"+action("تسجيل الدخول","openlogin");
 if(n.s==="offline")return"<b>لا يوجد اتصال بالمنصة</b><p style=\"margin:6px 0\">بتقدر تحضّر وتشوف المحفوظ.</p>"+action("إعادة المحاولة","retry");
 return"⏳ جارٍ الدخول للمنصة…"}
const netCard=()=>window.TT_OFFLINE?'<div id="ttnet" style="background:#fff;border:1px solid #e1def0;border-radius:14px;padding:12px;margin-bottom:12px">'+netBody()+"</div>":"";
function flash(t){const e=document.createElement("div");e.className="ttui";e.setAttribute("role","status");e.textContent=t;e.style.cssText="position:fixed;bottom:76px;left:14px;right:14px;z-index:100003;background:#221f3a;color:#fff;border-radius:12px;padding:12px;text-align:center";document.body.append(e);setTimeout(()=>e.remove(),2600)}
const notYet=()=>flash(netInfo().s==="signing"?"لحظة، جارٍ الدخول للمنصة…":"هذا بيلزمه دخول على المنصة.");
window.__ttNet=()=>{const e=$h("#ttnet");if(e)e.innerHTML=netBody()};
// keeps the open screen (and a typed draft) while the app moves to the platform page
window.__ttLeave=()=>{if(home.style.display!=="none")write("resume",$h("#kind")?{screen:"prep",draft:draftFromForm()}:$h("#ttup")?{screen:"settings"}:null)};
function showSettings(){
 mark("settings");box.style.display="none";
 let list=[];try{list=app.accountList?JSON.parse(app.accountList()):[]}catch{}
 const me=list.find(a=>a.active);
 const others=list.filter(a=>!a.active).map(a=>'<div style="border-top:1px solid #eee;margin-top:10px;padding-top:6px">'+esc(a.n||a.u)+"<br>"+action("دخول","switch",a.u)+(app.editPassword?action("تعديل كلمة المرور","editpw",a.u):"")+action("حذف","remove",a.u)+"</div>").join("");
 home.innerHTML=header("الإعدادات")+'<div style="padding:14px">'
 +card("المعلم الحالي",'<p id="ttname">'+esc((me&&me.n)||myName||(me&&me.u)||"…")+"</p>"+(me&&app.editPassword?action("تعديل كلمة المرور","editpw",me.u):""))
 +(app.accountList?card("التبديل بين المعلمين",others+"<div>"+action("+ إضافة معلم","switch","")+action("نسيان كل الحسابات","forget")+"</div>"):card("التبديل بين المعلمين","<p>ثبّت آخر نسخة من التطبيق لتفعيل هاي الميزة.</p>"))
 +card("رابط المنصة المحفوظ",'<p dir="ltr" style="word-break:break-all">'+esc((app.site&&app.site())||root)+"</p>"+action("تغيير الرابط","change"))
 +card("خيارات الأنواع",'<p style="margin:6px 0">بتنقرأ مرة وحدة وبتضل محفوظة. حدّثها بس إذا المنصة غيّرت إشي.</p><p id="ttforms" role="status" style="margin:6px 0"></p>'+action("تحديث خيارات الأنواع","forms"))
 +versionCard()
 +updateCard()+"</div>";
 home.style.display="block";
 fetchName().then(n=>{const el=home.querySelector("#ttname");if(n&&el)el.textContent=n})}
window.__ttUpdate=m=>{const el=home.querySelector("#ttup");if(el)el.textContent=m};
nav.onclick=e=>{const b=e.target.closest("button");if(!b)return;const t=b.dataset.tab;
 if(window.TT_OFFLINE&&t!=="home"&&t!=="settings")return notYet();
 if(t==="home")showHome();else if(t==="settings")showSettings();else{home.style.display="none";box.style.display="none";mark("site")}};
home.onclick=e=>{const b=e.target.closest("button");if(!b)return;const g=b.dataset.go,u=b.dataset.url;
 if(!g&&!u)return;
 if(g==="editpw")return app.editPassword(b.dataset.user);if(g==="openlogin")return app.openLogin();
 if(window.TT_OFFLINE&&(u||g==="sync"||g==="forms"||g==="site"||g==="supportopen"||g==="publish"||(g&&g.startsWith("/"))))return notYet();
 if(syncing&&(u||g==="supportopen"||(g&&g.startsWith("/")))){ask("المزامنة شغالة، وإذا فتحت صفحة تانية بتوقف. تكمل؟").then(ok=>{if(ok){syncing=false;home.onclick(e)}});return}
 if(u){if(u.startsWith(root+"/"))location.href=u;return}
 if(g==="home")showHome();else if(g==="report")showReport(false);else if(g==="week")showReport(true);
 else if(g==="courses")showList("مقرراتي",myCourses);else if(featureClick(g,b.dataset.user)){}
 else if(g==="site"){home.style.display="none";mark("site")}else if(g==="change")window.TTApp.changeSite();else if(g==="forget")ask("حذف كل الحسابات المحفوظة من الجوال؟").then(ok=>{if(ok){app.forgetLogin();showSettings()}});else if(g==="switch")app.switchAccount(b.dataset.user);else if(g==="remove")ask("حذف هذا الحساب من الجوال؟").then(ok=>{if(ok){app.removeAccount(b.dataset.user);showSettings()}});else if(g==="apk"){window.__ttApk("جارٍ التنزيل…");app.installUpdate()}else if(g==="update"){if(app.checkApk)app.checkApk();home.querySelector("#ttup").textContent="جارٍ الفحص…";app.checkUpdate()}else location.href=root+g};
const $=id=>box.querySelector("#"+id);
const filtered=()=>rows.filter(r=>(!$("ttf").value||r.day>=$("ttf").value)&&(!$("ttt").value||(r.day&&r.day<=$("ttt").value)));
function render(){
 const list=filtered(),by={};for(const r of list)(by[r.who]=by[r.who]||[]).push(r);
 const sorted=Object.entries(by).sort((a,b)=>b[1].length-a[1].length),kinds=[...new Set(list.map(r=>r.type))];
 let h=failed.length?"<p><b>مساقات ما دخلت بالتقرير:</b><br>"+failed.map(esc).join("<br>")+"</p>":"";
 h+=sorted.length?"<table><tr><th>المعلم</th>"+kinds.map(k=>"<th>"+esc(typeName(k))+"</th>").join("")+"<th>المجموع</th></tr>"+sorted.map(([n,l])=>"<tr><td>"+esc(n)+"</td>"+kinds.map(k=>"<td>"+l.filter(r=>r.type===k).length+"</td>").join("")+"<td><b>"+l.length+"</b></td></tr>").join("")+"</table>"+sorted.map(([n,l])=>"<details><summary>"+esc(n)+"</summary><table>"+l.map(r=>"<tr><td>"+esc(r.course)+"</td><td>"+esc(r.name)+"</td><td>"+esc(typeName(r.type))+'</td><td dir="ltr">'+esc(r.time)+"</td></tr>").join("")+"</table></details>").join(""):"<p>ما في إضافات بهاي الفترة.</p>";
 const none=[...teachers].filter(n=>!by[n]);
 if(none.length)h+="<h3>ما ظهرت لهم إضافات</h3><p>"+none.map(esc).join("<br>")+"</p>";
 $("tto").innerHTML=h}
function load(){
 const r=read(mine("report"),null);
 rows=r?r.rows:[];teachers=new Set(r?r.teachers:[]);failed=r?r.failed:[];
 $("ttm").textContent=r?"آخر مزامنة: "+when(r.at):"ما في تقرير محفوظ. اضغط «مزامنة».";
 if(r)render();else $("tto").innerHTML=""}
/* ---------- تخزين على الجوال، لكل حساب لحاله ---------- */
let accounts=[];
const refreshAccounts=()=>{try{if(app.accountList)accounts=JSON.parse(app.accountList())}catch{}return accounts};
refreshAccounts();
const meAcc=()=>refreshAccounts().find(a=>a.active)||{u:"default",n:""};
const read=(k,d)=>{try{const v=app.loadData?app.loadData(k):localStorage.getItem(k);return v?JSON.parse(v):d}catch{return d}};
const write=(k,v)=>{try{if(app.saveData)app.saveData(k,JSON.stringify(v));else localStorage.setItem(k,JSON.stringify(v))}catch{}};
const mine=k=>{const u=meAcc().u,key=k+":"+u;
 // data saved before the account was known belongs to the only account
 if(u!=="default"&&accounts.length===1&&read(key,null)===null){const old=read(k+":default",null);if(old!==null){write(key,old);write(k+":default",null)}}
 return key};
const $h=s=>home.querySelector(s);
const panel=(title,body)=>{box.style.display="none";home.innerHTML=header(title,true)+'<div style="padding:14px">'+body+"</div>";home.style.display="block";home.scrollTop=0};
const field='style="width:100%;box-sizing:border-box;padding:11px;margin:4px 0 10px;border:1px solid #cfcbe4;border-radius:10px;font:inherit;background:#fff;color:#221f3a"';
const doc=t=>new DOMParser().parseFromString(t,"text/html");
async function page(path){const r=await fetch(root+path);const text=await r.text();if(/\/login\/index\.php/.test(r.url))throw Error("انتهت الجلسة. أعد تسجيل الدخول.");if(!r.ok)throw Error("المنصة رفضت فتح الصفحة (صلاحيات أو رابط غير موجود).");return{d:doc(text),url:r.url,html:text}}

/* ---------- بطاقة الحساب والمزامنة ---------- */
const ago=t=>{const m=Math.floor((Date.now()-t)/60000);return m<1?"الآن":m<60?"منذ "+m+" دقيقة":m<1440?"منذ "+Math.floor(m/60)+" ساعة":"منذ "+Math.floor(m/1440)+" يوم"};
const when=t=>new Date(t).toLocaleString("ar-EG",{weekday:"long",day:"numeric",month:"numeric",hour:"numeric",minute:"2-digit"})+" ("+ago(t)+")";
let syncing=false,syncMsg="";
const fullName=()=>{const c=read(mine("cache"),null),m=meAcc();return(c&&c.name)||m.n||myName||""};
function syncLine(){const c=read(mine("cache"),null);return syncing?syncMsg:syncMsg||(c?"🕒 آخر مزامنة: "+when(c.at):"لم تتم المزامنة بعد.")}
function updateCard(){let v=0;try{v=app.newApk?app.newApk():0}catch{}
 return v?card("⬇️ في تحديث للتطبيق",'<p id="ttapk" style="margin:6px 0">نسخة جديدة جاهزة.</p>'+action("تحديث الآن","apk")):""}
window.__ttApk=m=>{const e=home.querySelector("#ttapk");if(e){e.textContent=m}else if(home.style.display!=="none"&&home.querySelector("#ttfull"))showHome()};
function accountCard(){
 const c=read(mine("cache"),null),m=meAcc();
 return card('<span id="ttfull" style="font-size:19px">'+esc(fullName()||m.u)+"</span>",'<p style="color:#6a6787;margin:6px 0">'+esc((c&&c.site)||document.title.split("|").pop().trim()||"منصة Moodle")+'</p><p id="ttsync" role="status" style="margin:6px 0">'+esc(syncLine())+(c?" · "+c.courses.length+" مقرر":"")+"</p>"+action("🔄 مزامنة","sync")+action("👥 تبديل الحساب","settings"))}
function say(t){syncMsg=t;const e=$h("#ttsync");if(e)e.textContent=t;const r=$("ttm");if(r&&box.style.display!=="none")r.textContent=t}
const keepAwake=on=>{try{if(app.keepAwake)app.keepAwake(on)}catch{}};
async function sync(){
 if(syncing)return;syncing=true;keepAwake(true);
 const keyC=mine("cache"),keyP=mine("people"),keyR=mine("report"),old=read(keyC,null),oldR=read(keyR,null);
 try{say("جارٍ جلب المقررات… خلي التطبيق مفتوح.");
  const list=(await ajax("core_course_get_enrolled_courses_by_timeline_classification",{classification:"all",limit:0,offset:0,sort:"fullname"})).courses;
  const out=[],logs=[],names=new Set(),bad=[];let n=0,readLogs=0;
  for(const c of list){say("المقررات والنشاط: "+(++n)+" من "+list.length);
   const before=old&&old.courses.find(x=>x.id===c.id);let sections=before?before.sections:[];
   let forums=before&&before.forums||[];
   try{const st=JSON.parse(await ajax("core_courseformat_get_state",{courseid:c.id}));sections=st.section.map(x=>({n:+(x.number??x.section),t:x.title}));forums=stateForums(st)}catch{}
   out.push({id:c.id,name:c.fullname,category:c.coursecategory||"",url:c.viewurl,sections,forums});
   try{const found=await courseLog(c.id);found.forEach(r=>{r.course=c.fullname;logs.push(r)});readLogs++;
    try{const d=await ajax("core_course_get_courses_by_field",{field:"id",value:String(c.id)});(d.courses[0].contacts||[]).forEach(p=>names.add(p.fullname))}catch{}
   }catch(e){bad.push(c.fullname+": "+e.message)}}
  say("قراءة اسم المعلم…");
  const name=await fetchName(true);
  write(keyC,{at:Date.now(),courses:out,name:name||(old&&old.name)||"",site:document.title.split("|").pop().trim()});
  // a failed part keeps what the previous sync saved
  if(readLogs||!oldR)write(keyR,{at:Date.now(),rows:logs,teachers:[...names],failed:bad});
  const people=await buildIndex(out,say,keyP);
  syncing=false;say("");
  if(!people||!people.list.length)say("تمت المزامنة، بس ما قدرت أقرأ الأسماء. القائمة القديمة محفوظة.");
 }catch(e){syncing=false;say("تعذّرت المزامنة، والبيانات القديمة محفوظة. "+e.message)}
 keepAwake(false);
 if(home.style.display!=="none"&&$h("#ttfull"))showHome();
 if(box.style.display!=="none"){const m=syncMsg;load();if(m)$("ttm").textContent=m}}

/* ---------- كلمة المرور: بحث بكل المقررات ---------- */
let people=[],pwCourse="",pwRole="student",pwQuery="";
const norm=t=>String(t||"").replace(/[\u064B-\u0652\u0640\u200E\u200F]/g,"").replace(/[أإآ]/g,"ا").replace(/ة/g,"ه").replace(/ى/g,"ي").replace(/[٠-٩]/g,d=>"٠١٢٣٤٥٦٧٨٩".indexOf(d)).replace(/\s+/g," ").trim().toLowerCase();
function getToken(){return new Promise(done=>{
 if(!app.requestToken)return done("");const t=setTimeout(()=>done(""),30000);
 window.__ttToken=v=>{clearTimeout(t);done(v||"")};app.requestToken()})}
async function webService(token,courseid){
 const q=new URLSearchParams({wstoken:token,wsfunction:"core_enrol_get_enrolled_users",moodlewsrestformat:"json",courseid,"options[0][name]":"userfields","options[0][value]":"id,fullname,username,idnumber,roles,customfields"});
 const r=await fetch(root+"/webservice/rest/server.php",{method:"POST",body:q}),j=await r.json();
 if(!Array.isArray(j))throw Error(j.message||"خطأ من المنصة");
 return j.map(u=>{const roles=(u.roles||[]).map(x=>x.shortname).join(" "),nid=(u.customfields||[]).filter(f=>/national|هوية|الهوية/i.test((f.name||"")+" "+(f.shortname||""))).map(f=>f.value);
  return{id:String(u.id),name:u.fullname,u:u.username||"",ids:[u.username,u.idnumber,...nid].filter(Boolean).join(" "),role:/student/i.test(roles)?"student":/teacher/i.test(roles)?"teacher":""}})}
async function webPage(courseid){
 const{d}=await page("/user/index.php?id="+courseid+"&perpage=5000"),out=[];
 d.querySelectorAll("table tbody tr").forEach(tr=>{const a=tr.querySelector('a[href*="/user/view.php"]');if(!a)return;
  const id=new URL(a.getAttribute("href"),root).searchParams.get("id"),x=a.cloneNode(true),text=tr.textContent;x.querySelectorAll(".userinitials,img").forEach(e=>e.remove());
  if(id)out.push({id,name:x.textContent.trim(),ids:(text.match(/\d{6,}/g)||[]).join(" "),role:/طالب|student/i.test(text)?"student":/معلم|مدرس|teacher/i.test(text)?"teacher":""})});
 return out}
let indexing=false;
async function buildIndex(courses,say,key){
 if(indexing)return null;indexing=true;const all=new Map();let n=0,failed=0;
 try{const token=await getToken();
  for(const c of courses){say("قراءة الأسماء: "+(++n)+" من "+courses.length);
   try{let list;try{list=token?await webService(token,c.id):await webPage(c.id)}catch{list=await webPage(c.id)}
    for(const p of list){if(!p.role)continue;const k=p.id+p.role;if(!all.has(k))all.set(k,Object.assign(p,{course:c.id,courseName:c.name,courses:[]}));const cs=all.get(k).courses;if(!cs.includes(c.name))cs.push(c.name)}
   }catch{failed++}}
  const data={at:Date.now(),list:[...all.values()],failed,full:!!token};
  if(data.list.length)write(key,data);return data}
 finally{indexing=false}}
function pwTabs(){return'<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:10px">'+[["student","الطلاب"],["teacher","المعلمون"],["support","معلم الدعم"]].map(([r,l])=>'<button data-go="pwrole" data-user="'+r+'" style="padding:12px 4px;border:1px solid #cfcbe4;border-radius:12px;font-size:15px;'+(r===pwRole?"background:#3b3486;color:#fff":"background:#fff;color:#221f3a")+'">'+l+"</button>").join("")+"</div>"}
function showSupport(){
 panel("تغيير كلمة المرور",pwTabs()+card("معلم الدعم",'<p style="color:#6a6787">صفحة «دعم كلمات المرور» بالمنصة، لمعلّمي دعم مودل. بتفتح بحسابك، وبتظهر حسب صلاحيتك.</p>'+action("فتح صفحة الدعم","supportopen")))}
function showPasswords(){
 if(pwRole==="support")return showSupport();
 const c=read(mine("cache"),null);
 if(!c)return panel("تغيير كلمة المرور","<p>اعمل «مزامنة» من الصفحة الرئيسية أولًا.</p>");
 const data=read(mine("people"),null);people=data?data.list:[];
 panel("تغيير كلمة المرور",'<p style="color:#6a6787">اختر طالبًا أو معلّمًا، ثم غيّر كلمة المرور داخل التطبيق. البحث يشمل كل مقرراتك.</p>'+pwTabs()+'<input id="pwq" placeholder="'+(pwRole==="teacher"?"ابحث باسم المعلم":"الاسم أو رقم الهوية")+'" value="'+esc(pwQuery)+'" '+field+'><p id="pwi" role="status" style="font-size:13px;color:#6a6787"></p><div id="pwl" style="margin-top:10px"></div>');
 $h("#pwq").oninput=e=>{pwQuery=e.target.value;drawPeople()};
 indexNote(data);drawPeople()}
function indexNote(data){const e=$h("#pwi");if(e&&!data)e.textContent="ما في أسماء محفوظة. اعمل «مزامنة» من الصفحة الرئيسية.";if(e&&data)e.textContent=data.list.length+" اسم · "+new Date(data.at).toLocaleDateString("ar-EG")+(data.failed?" · "+data.failed+" مقرر لم يُقرأ":"")+(data.full?"":" · البحث برقم الهوية قد لا يعمل")}
function drawPeople(){
 const el=$h("#pwl");if(!el)return;const q=norm(pwQuery);
 $h("#pwq").setAttribute("aria-label",pwRole==="teacher"?"ابحث باسم المعلم":"ابحث بالاسم أو برقم الهوية");
 const teacher=pwRole==="teacher";
 if(!teacher&&q.length<2){el.innerHTML="<p>اكتب حرفين على الأقل من الاسم، أو أرقامًا من الهوية.</p>";return}
 const words=q.split(" "),digits=/^\d+$/.test(q);
 let list=people.filter(p=>p.role===pwRole&&(!q||(digits?p.ids.includes(q):words.every(w=>norm(p.name).includes(w)))));
 if(teacher)list.sort((a,b)=>a.name.localeCompare(b.name,"ar"));
 const old=teacher&&list.some(p=>!p.courses)?'<p style="color:#a3303a">اعمل «مزامنة» مرة وحدة عشان يظهر اسم المستخدم وكل المقررات.</p>':"";
 const info=p=>teacher?[p.u?"اسم المستخدم: "+p.u:"",(p.courses||[p.courseName]).join("، ")].filter(Boolean).join(" • "):p.courseName;
 el.innerHTML=old+(teacher&&list.length?'<p style="font-size:13px;color:#6a6787">عدد المعلمين: '+list.length+"</p>":"")+((teacher?list:list.slice(0,60)).map(p=>'<button data-go="pwpick" data-user="'+p.id+'" style="display:block;width:100%;text-align:right;background:#fff;color:#221f3a;border:1px solid #e1def0;border-radius:12px;padding:12px;margin-bottom:8px">'+esc(p.name)+'<br><small style="color:#6a6787">'+esc(info(p))+"</small></button>").join("")||"<p>لا توجد نتائج.</p>")}
const popup=document.createElement("div");popup.dir="rtl";popup.className="ttui";
popup.style.cssText="position:fixed;inset:0;z-index:100001;background:rgba(20,18,50,.55);display:none;overflow:auto;padding:24px 14px;box-sizing:border-box";
document.body.append(popup);
const sheet=html=>{popup.innerHTML='<div style="background:#fff;color:#221f3a;border-radius:20px;padding:18px;max-width:460px;margin:auto">'+html+"</div>";popup.style.display="block"};
const closePopup=()=>{popup.style.display="none";popup.innerHTML=""};
const btn=(label,id,plain)=>'<button id="'+id+'" style="display:block;width:100%;padding:13px;margin-top:8px;border-radius:12px;font-size:15px;'+(plain?"background:#f1f0fa;color:#221f3a;border:1px solid #cfcbe4":"background:#3b3486;color:#fff;border:0")+'">'+label+"</button>";
// own confirmation window: works even where the system one is not shown
function ask(text){return new Promise(done=>{
 const box2=document.createElement("div");box2.dir="rtl";box2.className="ttui";box2.style.cssText="position:fixed;inset:0;z-index:100002;background:rgba(20,18,50,.65);display:flex;align-items:center;justify-content:center;padding:20px";
 box2.innerHTML='<div style="background:#fff;color:#221f3a;border-radius:18px;padding:18px;width:100%;max-width:380px"><p style="white-space:pre-line;margin:0 0 8px">'+esc(text)+"</p>"+btn("نعم، متأكد","ttyes")+btn("إلغاء","ttno",true)+"</div>";
 document.body.append(box2);
 box2.querySelector("#ttyes").onclick=()=>{box2.remove();done(true)};box2.querySelector("#ttno").onclick=()=>{box2.remove();done(false)}})}
const rules=[["٧ خانات على الأقل",p=>p.length>=7],["حرف إنجليزي كبير",p=>/[A-Z]/.test(p)],["حرف إنجليزي صغير",p=>/[a-z]/.test(p)],["رقم",p=>/\d/.test(p)],["رمز مثل @ أو # أو !",p=>/[^A-Za-z0-9]/.test(p)]];
const passBox=(id,label)=>'<label for="'+id+'" style="display:block;margin-top:10px;font-weight:bold">'+label+'</label><div style="display:flex;gap:6px;align-items:center"><input id="'+id+'" type="password" dir="ltr" autocomplete="new-password" '+field+'><button type="button" data-eye="'+id+'" aria-label="إظهار كلمة المرور" style="padding:11px 14px;margin-bottom:6px;border:1px solid #cfcbe4;border-radius:10px;background:#f1f0fa">👁</button></div>';
function showPerson(uid){
 const p=people.find(x=>x.id===uid&&x.role===pwRole);if(!p)return;pwCourse=p.course;
 sheet('<h3 style="margin:0">تغيير كلمة المرور</h3><p style="margin:8px 0 0">المستخدم: <b>'+esc(p.name)+'</b></p><small style="color:#6a6787">'+esc(p.role==="teacher"&&p.courses?p.courses.join("، "):p.courseName)+"</small>"+(p.role==="student"?btn("↺ إرجاع إلى الكلمة الافتراضية","ttdef",true):"")+passBox("pw1","كلمة المرور الجديدة")+passBox("pw2","تأكيد كلمة المرور")+'<div id="ttrules"></div><p id="pwm" role="status" style="font-weight:bold;white-space:pre-line"></p>'+btn("✓ تغيير كلمة المرور داخل التطبيق","ttgo")+btn("فتح الصفحة في موقع مودل","ttsite",true)+btn("إلغاء","ttclose",true));
 const q=id=>popup.querySelector("#"+id);
 const paint=()=>{q("ttrules").innerHTML=rules.map(([label,ok])=>{const good=ok(q("pw1").value);return'<span style="display:inline-block;margin:3px;padding:5px 10px;border-radius:14px;font-size:13px;'+(good?"background:#e3f5ea;color:#0f7b55":"background:#fdeceb;color:#a3303a")+'">'+(good?"✓ ":"● ")+label+"</span>"}).join("")};
 paint();q("pw1").oninput=paint;
 popup.querySelectorAll("[data-eye]").forEach(b=>b.onclick=()=>{const i=q(b.dataset.eye);i.type=i.type==="password"?"text":"password"});
 q("ttclose").onclick=closePopup;
 q("ttsite").onclick=()=>{if(window.TT_OFFLINE)return notYet();location.href=root+"/local/studentpassword/change.php?courseid="+pwCourse+"&userid="+uid};
 q("ttgo").onclick=()=>pwAction(p,false);if(q("ttdef"))q("ttdef").onclick=()=>pwAction(p,true)}
const strong=p=>p.length>=7&&/[A-Z]/.test(p)&&/[a-z]/.test(p)&&/\d/.test(p)&&/[^A-Za-z0-9]/.test(p);
async function changePassword(uid,pass){
 const path="/local/studentpassword/change.php?courseid="+pwCourse+"&userid="+uid,{d,url}=await page(path);
 const form=[...d.querySelectorAll("form")].find(f=>f.querySelectorAll('input[type=password]').length===2);
 if(!form)throw Error("ما لقيت نموذج تغيير كلمة المرور. ممكن ما إلك صلاحية على هذا الحساب.");
 const data=new URLSearchParams(new FormData(form));form.querySelectorAll("input[type=password]").forEach(i=>data.set(i.name,pass));
 const btn=form.querySelector("input[type=submit]:not([name=cancel]),button[type=submit]:not([name=cancel])");if(btn&&btn.name)data.set(btn.name,btn.value);
 const r=await fetch(new URL(form.getAttribute("action")||url,url),{method:"POST",body:data}),out=doc(await r.text());
 const err=[...out.querySelectorAll(".invalid-feedback,.form-control-feedback,.alert-danger,.errorbox")].map(e=>e.textContent.trim()).filter(Boolean)[0];
 if(!r.ok||err)throw Error(err||"المنصة رفضت التغيير.");
 if(out.querySelector(".alert-success")||r.url!==new URL(url).href)return "تم تغيير كلمة المرور.";
 return "أُرسل الطلب، بس المنصة ما أكدت النجاح. تأكد قبل ما تبلغ الطالب."}
async function defaultPassword(uid){
 const{d}=await page("/user/view.php?id="+uid+"&course="+pwCourse);
 const dt=[...d.querySelectorAll("dt")].find(e=>/date of birth|تاريخ الميلاد/i.test(e.textContent)),m=dt&&dt.nextElementSibling&&dt.nextElementSibling.textContent.match(/(19|20)\d{2}/);
 if(!m)throw Error("ما لقيت تاريخ الميلاد بملف الطالب. ما غيّرت إشي.");
 return "St@"+m[0]}
let pwBusy=false;
async function pwAction(p,useDefault){
 if(window.TT_OFFLINE)return notYet();
 if(pwBusy)return;pwBusy=true;
 const out=popup.querySelector("#pwm"),tell=(t,kind)=>{out.textContent=t;out.style.color=kind==="ok"?"#0f7b55":kind==="bad"?"#a3303a":"#221f3a";if(kind)out.scrollIntoView({block:"nearest"})};
 try{let pass;
  if(useDefault){tell("جارٍ قراءة سنة الميلاد…");pass=await defaultPassword(p.id)}
  else{pass=popup.querySelector("#pw1").value;if(pass!==popup.querySelector("#pw2").value)throw Error("الكلمتان غير متطابقتين.");if(!strong(pass))throw Error("الكلمة ما بتحقق الشروط.")}
  if(!await ask("تغيير كلمة مرور: "+p.name+(useDefault?"\nالكلمة الجديدة: "+pass:"")+"\nمتأكد؟"))tell("أُلغيت العملية، ما تغيّر إشي.");
  else{tell("جارٍ التغيير…");const m=await changePassword(p.id,pass);if(m.startsWith("تم")&&p.u&&app.updatePassword)app.updatePassword(p.u,pass);tell((m.startsWith("تم")?"✅ ":"⚠️ ")+m+(useDefault?"\nالكلمة: "+pass:""),m.startsWith("تم")?"ok":"bad")}
 }catch(e){tell("❌ فشل: "+e.message,"bad")}
 pwBusy=false}

/* ---------- التحضير دون اتصال ---------- */
const kinds={forum:"💬 منتدى",forumpost:"🗨️ منشور في منتدى",assign:"📝 واجب",url:"🔗 رابط إلكتروني",quiz:"✅ اختبار",page:"📄 صفحة",label:"🔤 منطقة نص ووسائط",chat:"💭 محادثة",wiki:"🕸️ ويكي",choice:"🔀 اختيار",resource:"📎 ملف",folder:"📁 مجلد",book:"📖 كتاب",lesson:"🧩 درس",data:"🗃️ قاعدة بيانات",glossary:"🔠 قاموس المصطلحات",feedback:"📣 إفادة",workshop:"👥 ورشة عمل",h5pactivity:"▶️ محتوى تفاعلي",hvp:"🎞️ H5P",scorm:"📦 حزمة سكورم",imscp:"🧱 رزمة محتوى IMS"};
/* الأنواع اللي بتحتاج ملف: اسم خانة الملف بنموذج المنصة، والامتداد المطلوب */
const fileKinds={resource:{field:"files"},folder:{field:"files",many:true},h5pactivity:{field:"packagefile",ext:".h5p"},hvp:{field:"h5pfile",ext:".h5p"},scorm:{field:"packagefile",ext:".zip"},imscp:{field:"package",ext:".zip"}};
/* أنواع محتواها الداخلي بينضاف من الموقع */
const shells={book:"الفصول",lesson:"الصفحات",data:"الحقول",glossary:"المصطلحات",feedback:"الأسئلة",workshop:"إعدادات التقييم"};
const MAXFILE=8*1024*1024;
let picked=[];
const sizeText=n=>n<1024*1024?Math.max(1,Math.round(n/1024))+" ك.ب":(n/1048576).toFixed(1)+" م.ب";
function drawFiles(){
 const k=$h("#kind").value,info=fileKinds[k],el=$h("#flist");if(!el||!info)return;
 el.innerHTML=picked.map((f,i)=>'<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;border:1px solid #e1def0;border-radius:10px;padding:8px;margin:6px 0"><span style="word-break:break-all">📄 '+esc(f.name)+' <small style="color:#6a6787">'+sizeText(f.size)+'</small></span><button type="button" data-rm="'+i+'" style="border:0;border-radius:8px;padding:7px 10px;background:#f4e3e5;color:#a3303a">حذف</button></div>').join("");
 el.querySelectorAll("[data-rm]").forEach(b=>b.onclick=e=>{e.stopPropagation();picked.splice(+b.dataset.rm,1);drawFiles()})}
function addFile(file){
 const info=fileKinds[$h("#kind").value],say=t=>$h("#fmsg").textContent=t;if(!file||!info)return;say("");$h("#pm").textContent="";
 if(info.ext&&!file.name.toLowerCase().endsWith(info.ext))return say("هذا النوع بيلزمه ملف بينتهي بـ "+info.ext);
 const others=info.many?picked.filter(f=>f.name!==file.name):[];
 if(others.reduce((n,f)=>n+f.size,0)+file.size>MAXFILE)return say("الملفات أكبر من "+sizeText(MAXFILE)+". صغّرها أو ارفعها من الموقع.");
 const reader=new FileReader();reader.onload=()=>{picked=[...others,{name:file.name,size:file.size,data:reader.result}];drawFiles()};
 reader.onerror=()=>say("ما قدرت أقرأ الملف.");reader.readAsDataURL(file)}
const catalog=[["a","forum"],["a","forumpost"],["a","assign"],["a","quiz","✅ اختبار"],["a","choice"],["a","chat"],["a","wiki"],["r","url"],["r","page"],["r","label"],["r","resource","📎 ملف"],["r","folder","📁 مجلد"],["r","book","📖 كتاب"],["a","lesson","🧩 درس"],["a","data","🗃️ قاعدة بيانات"],["a","glossary","🔠 قاموس المصطلحات"],["a","feedback","📣 إفادة"],["a","workshop","👥 ورشة عمل"],["a","h5pactivity","▶️ محتوى تفاعلي"],["a","hvp","🎞️ H5P"],["a","scorm","📦 حزمة سكورم"],["r","imscp","🧱 رزمة محتوى IMS"],["m","plan","🗓️ خطة الأسبوع"],["m","import","📥 استيراد من مقرر"],["m","move","↔️ نقل نشاط أو مورد"],["m","del","🗑️ حذف نشاط أو مورد"]];
const formKinds=Object.keys(kinds).filter(k=>k!=="forumpost");
/* ---------- خيارات كل نوع كما تعرضها المنصة ---------- */
const plain=e=>{if(!e)return"";const c=e.cloneNode(true);c.querySelectorAll("a,input,select,textarea,.form-label-addon,.text-danger,.helptooltip,noscript").forEach(x=>x.remove());return c.textContent.replace(/\s+/g," ").trim()};
function parseForm(d){
 const form=d.querySelector('form[action*="modedit.php"]');if(!form)return null;
 const all=[...form.querySelectorAll("input,select,textarea")].filter(e=>e.name&&!/^(hidden|submit|button|file|reset|password)$/.test(e.getAttribute("type")||""));
 const dates=new Set(all.map(e=>(e.name.match(/^(.*)\[day\]$/)||[])[1]).filter(Boolean)),done=new Set(),sections=[];
 const put=(el,field)=>{const fs=el.closest("fieldset.collapsible")||el.closest('fieldset[id$="hdr"],fieldset#id_general');
  if(fs&&/competenc/i.test(fs.id))return;
  const title=(fs&&(plain(fs.querySelector("h3,h4"))||plain(fs.querySelector("legend"))))||"خيارات أخرى";
  let s=sections.find(x=>x.title===title);if(!s)sections.push(s={title,fields:[]});s.fields.push(field)};
 for(const el of all){const n=el.name;
  if(/^(name|showdescription|visible|externalurl|availabilityconditionsjson|gradecat|groupingid|firstpagetitle)$|^(introeditor|page|activityeditor|option|limit|optionid)(\[|$)|^(competenc|feedback|_|mform_)|^(h5paction|h5plibrary|h5pparams|h5peditor|h5pfile|scormtype|packageurl|packagefile|package|files)$|\[(text|format|itemid)\]$/.test(n))continue;
  const g=el.closest("[data-groupname]")||el.closest(".fitem"),col=g&&g.querySelector(".col-form-label"),own=el.id&&form.querySelector('label[for="'+el.id+'"]');
  const base=(n.match(/^(.*)\[(day|month|year|hour|minute|enabled)\]$/)||[])[1];
  if(base&&dates.has(base)){if(done.has(base))continue;done.add(base);
   put(el,{t:"date",n:base,label:plain(col)||plain(g&&g.querySelector("legend"))||base,time:all.some(x=>x.name===base+"[hour]"),opt:all.some(x=>x.name===base+"[enabled]")});continue}
  if(/^tags(\[\])?$/.test(n)){put(el,{t:"tags",n:"tags",label:plain(col)||"الوسوم"});continue}
  const suffix=/\[number\]$/.test(n)?" (العدد)":/\[timeunit\]$/.test(n)?" (الوحدة)":/\[enabled\]$/.test(n)?" (تفعيل)":"";
  const label=(plain(col)||plain(own)||n)+suffix,type=el.getAttribute("type");
  if(el.tagName==="SELECT"){if(el.multiple||!el.options.length)continue;
   put(el,{t:"sel",n,label,o:[...el.options].map(o=>[o.value,o.textContent.trim()]),v:(el.querySelector("option[selected]")||el.options[0]).value})}
  else if(type==="checkbox"){const a=plain(col),b=plain(own);
   put(el,{t:"chk",n,label:[a,b].filter((x,i,l)=>x&&l.indexOf(x)===i).join(" — ")+suffix||n,val:el.getAttribute("value")||"1",v:el.hasAttribute("checked"),adv:[...form.querySelectorAll('input[type="hidden"]')].some(h=>h.name===n)})}
  else if(type==="radio"){if(done.has(n))continue;done.add(n);const rs=all.filter(x=>x.name===n);
   put(el,{t:"sel",n,label:plain(col)||n,o:rs.map(x=>[x.value,plain(x.id&&form.querySelector('label[for="'+x.id+'"]'))||x.value]),v:(rs.find(x=>x.hasAttribute("checked"))||rs[0]).value})}
  else put(el,{t:"txt",n,label,v:el.tagName==="TEXTAREA"?el.textContent:el.getAttribute("value")||""})}
 return sections}
const savedForms=()=>read(mine("forms"),{});
async function fetchForm(kind){
 const c=read(mine("cache"),null);let last="ما قدرت أقرأ خيارات النوع.";
 for(const course of (c?c.courses:[]).slice(0,3)){try{
  const{d}=await page("/course/modedit.php?add="+kind+"&type=&course="+course.id+"&section=1&return=0&sr=0"),f=parseForm(d);
  if(f){const all=savedForms();all[kind]=f;write(mine("forms"),all);return f}}catch(e){last=e.message}}
 throw Error(last)}
let filling=false;
// reads, in the background, only the types that were never read
async function fillForms(){
 if(filling||window.TT_OFFLINE)return;filling=true;
 try{for(const k of formKinds){if(k in savedForms())continue;
  try{await fetchForm(k)}catch{const all=savedForms();all[k]=false;write(mine("forms"),all)}}}
 catch{}filling=false}
async function saveForms(say){let n=0,failed=0;for(const k of formKinds){say("حفظ خيارات الأنواع: "+(++n)+" من "+formKinds.length);try{await fetchForm(k)}catch{failed++}}return failed}
function optionHtml(sections,opts){
 const box4='style="width:100%;box-sizing:border-box;padding:9px;margin:4px 0 10px;border:1px solid #cfcbe4;border-radius:10px;font:inherit;background:#fff;color:#221f3a"';
 const attr=f=>' data-n="'+esc(f.n)+'" data-t="'+f.t+'"';
 return sections.map(sec=>'<details style="border-top:1px solid #e1def0;padding:10px 0"><summary style="font-weight:bold;font-size:16px">'+esc(sec.title)+'</summary><div style="padding-top:8px">'+sec.fields.map(f=>{
  const set=Object.prototype.hasOwnProperty.call(opts,f.n),x=opts[f.n];
  if(f.t==="sel")return"<label>"+esc(f.label)+"<select"+attr(f)+' data-def="'+esc(f.v)+'" '+box4+">"+f.o.map(([v,l])=>'<option value="'+esc(v)+'"'+(v===(set?x:f.v)?" selected":"")+">"+esc(l)+"</option>").join("")+"</select></label>";
  if(f.t==="chk")return'<label style="display:block;margin-bottom:10px"><input type="checkbox"'+attr(f)+' data-def="'+(f.v?1:0)+'" data-adv="'+(f.adv?1:0)+'" value="'+esc(f.val)+'"'+((set?x===f.val:f.v)?" checked":"")+"> "+esc(f.label)+"</label>";
  if(f.t==="date"){const mode=!set?"":x.off?"off":"set";return"<div>"+esc(f.label)+"<div"+attr(f)+'><select class="dm" aria-label="'+esc(f.label)+'" '+box4+'><option value="">الافتراضي من المنصة</option><option value="set"'+(mode==="set"?" selected":"")+">تحديد تاريخ</option>"+(f.opt?'<option value="off"'+(mode==="off"?" selected":"")+">بدون (معطّل)</option>":"")+'</select><input class="dv" type="'+(f.time?"datetime-local":"date")+'" aria-label="'+esc(f.label)+'" value="'+esc(mode==="set"?x.d:"")+'" '+box4+"></div></div>"}
  return"<label>"+esc(f.label)+"<input"+attr(f)+' data-def="'+esc(f.v||"")+'" value="'+esc(set?x:f.v||"")+'"'+(f.t==="tags"?' placeholder="افصل بينها بفاصلة"':"")+" "+box4+"></label>"}).join("")+"</div></details>").join("")}
function readOpts(){
 const out={};home.querySelectorAll("#opts [data-t]").forEach(e=>{const n=e.dataset.n,t=e.dataset.t;
  if(t==="date"){const m=e.querySelector(".dm").value,v=e.querySelector(".dv").value;if(m==="off")out[n]={off:1};else if(v&&m!=="")out[n]={d:v};else if(v)out[n]={d:v}}
  else if(t==="chk"){if(e.checked!==(e.dataset.def==="1"))out[n]=e.checked?e.value:e.dataset.adv==="1"?"0":null}
  else if(e.value!==(e.dataset.def||""))out[n]=e.value});
 return out}
function applyOpts(data,opts){
 for(const[n,v]of Object.entries(opts||{})){
  if(n==="tags"){data.delete("tags[]");String(v||"").split(/[,،]/).map(x=>x.trim()).filter(Boolean).forEach(x=>data.append("tags[]",x))}
  else if(v===null)data.delete(n);
  else if(typeof v==="object"){if(v.off){data.delete(n+"[enabled]");continue}
   const m=v.d.match(/(\d+)-(\d+)-(\d+)(?:T(\d+):(\d+))?/);if(!m)continue;
   [["day",m[3]],["month",m[2]],["year",m[1]],["hour",m[4]],["minute",m[5]]].forEach(([k,x])=>{if(x!==undefined)data.set(n+"["+k+"]",String(+x))});data.set(n+"[enabled]","1")}
  else data.set(n,v)}}
/* ---------- المنتديات المحفوظة ---------- */
const textOf=h=>doc(String(h||"")).body.textContent.trim();
const stateForums=st=>(st.cm||[]).filter(x=>x.module==="forum"||x.plugin==="mod_forum"||/\/mod\/forum\//.test(x.url||"")).map(x=>({id:String(x.id),name:textOf(x.name)}));
const pickedCourses=()=>{const c=read(mine("cache"),null),ids=[...home.querySelectorAll("#cl input:checked")].map(i=>+i.value);return c?c.courses.filter(x=>ids.includes(x.id)):[]};
function fillForums(){
 const sel=$h("#fsel");if(!sel)return;const picked=pickedCourses(),cur=sel.value||sel.dataset.want||"",map=new Map();
 picked.forEach(c=>(c.forums||[]).forEach(f=>{const k=norm(f.name),e=map.get(k)||{name:f.name,n:0};e.n++;map.set(k,e)}));
 sel.innerHTML='<option value="">— اختر —</option><option value="+">➕ منتدى جديد</option>'+[...map.values()].map(e=>'<option value="'+esc(e.name)+'">'+esc(e.name)+" ("+e.n+" من "+picked.length+")</option>").join("");
 sel.value=[...sel.options].some(o=>o.value===cur)?cur:"";
 $h("#fnote").textContent=!picked.length?"اختر المقررات أولًا، عشان تظهر منتدياتها.":!map.size?"ما في منتديات محفوظة لهذه المقررات. اضغط «حفظ أقسام المقررات» أو اختر «منتدى جديد».":"";
 $h("#fnewbox").style.display=sel.value==="+"?"block":"none"}
/* ---------- صندوق الكتابة ---------- */
const svg=(p,color)=>'<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="'+(color||"currentColor")+'" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+p+"</svg>";
const letter=(t,css)=>'<span style="font-size:19px;font-family:serif;'+css+'">'+t+"</span>";
const dotIcon=c=>'<span style="display:inline-block;width:18px;height:18px;border-radius:50%;background:'+c+'"></span>';
const tools=[["undo","تراجع",svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>')],["redo","إعادة",svg('<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h3"/>')],
["bold","عريض",letter("B","font-weight:bold")],["italic","مائل",letter("I","font-style:italic")],["underline","تحته خط",letter("U","text-decoration:underline")],
["red","خط أحمر",dotIcon("#c0392b")],["blue","خط أزرق",dotIcon("#1f5fbf")],["green","خط أخضر",dotIcon("#1e8449")],
["insertUnorderedList","قائمة نقطية",svg('<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>')],["insertOrderedList","قائمة مرقمة",svg('<path d="M10 6h10M10 12h10M10 18h10M4 5l1.5-1v5M4 15h2.5L4 20h2.5"/>')],
["justifyRight","محاذاة لليمين",svg('<path d="M3 6h18M9 12h12M6 18h15"/>')],["justifyCenter","توسيط",svg('<path d="M3 6h18M7 12h10M5 18h14"/>')],["justifyLeft","محاذاة لليسار",svg('<path d="M3 6h18M3 12h12M3 18h15"/>')],
["rtl","اتجاه من اليمين",letter("¶←","font-size:15px")],["ltr","اتجاه من اليسار",letter("→¶","font-size:15px")],
["image","إدراج صورة",svg('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.500" cy="9.500" r="1.500"/><path d="m21 16-5-5L5 20"/>')],["file","إدراج ملف",svg('<path d="M21 11.500 12.500 20a5.500 5.500 0 0 1-8-8L13 3.500a3.700 3.700 0 0 1 5.200 5.200l-8.500 8.500a1.800 1.800 0 0 1-2.600-2.600L15 7"/>')],
["video","إدراج فيديو",svg('<rect x="2" y="6" width="14" height="12" rx="2"/><path d="m16 10 6-4v12l-6-4"/>')],["link","إدراج رابط",svg('<path d="M10 13a5 5 0 0 0 7.500.500l3-3a5 5 0 0 0-7-7l-1.700 1.700"/><path d="M14 11a5 5 0 0 0-7.500-.500l-3 3a5 5 0 0 0 7 7l1.700-1.700"/>')],
["removeFormat","مسح التنسيق",svg('<path d="M5 6V4h14v2M12 4 9 20M6 20h6M15 15l6 6M21 15l-6 6"/>')],["html","كود HTML",svg('<path d="m16 18 6-6-6-6M8 6l-6 6 6 6"/>')]];
const editorHtml=(id,label,hint)=>'<div id="'+id+'wrap" style="margin:8px 0"><div id="'+id+'label" style="font-weight:bold;margin-bottom:4px">'+label+'</div><div class="edbox" style="border:1px solid #cfcbe4;border-radius:12px;overflow:hidden;background:#fff;display:flex;flex-direction:column"><div class="edbar" style="display:flex;flex-wrap:wrap;gap:2px;padding:6px;background:#f4f3fb;border-bottom:1px solid #e1def0">'+tools.map(([c,t,i])=>'<button type="button" data-cmd="'+c+'" title="'+t+'" aria-label="'+t+'" style="width:36px;height:36px;padding:0;border:0;border-radius:8px;background:transparent;color:#221f3a;display:flex;align-items:center;justify-content:center">'+i+"</button>").join("")+'</div><div id="'+id+'" contenteditable="true" dir="auto" data-hint="'+hint+'" aria-label="'+label+'" style="min-height:140px;padding:10px;overflow:auto;flex:1;color:#221f3a"></div><textarea class="edsrc" dir="ltr" aria-label="كود HTML" style="display:none;min-height:140px;border:0;padding:10px;font:13px monospace;flex:1"></textarea></div><button type="button" class="edfull" style="display:block;width:100%;margin-top:6px;padding:11px;border:1px solid #cfcbe4;border-radius:10px;background:#fff;color:#221f3a;font:inherit;font-weight:bold">✍️ فتح في المحرر الكامل</button><p class="edmsg" role="status" style="margin:4px 0;color:#a3303a"></p></div>';
const clean=h=>{const t=doc(h||"");t.querySelectorAll("script,style,iframe,object,embed,form").forEach(e=>e.remove());t.querySelectorAll("*").forEach(e=>[...e.attributes].forEach(a=>{if(/^on/i.test(a.name)||/^\s*javascript:/i.test(a.value))e.removeAttribute(a.name)}));return t.body.innerHTML};
const edValue=id=>{const w=$h("#"+id+"wrap");if(!w)return"";const src=w.querySelector(".edsrc"),ed=w.querySelector("#"+id);if(src.style.display!=="none")return clean(src.value);return ed.textContent.trim()||ed.querySelector("img,a,video")?ed.innerHTML:""};
const askText=(title,value)=>new Promise(done=>{sheet('<p style="margin:0 0 6px;font-weight:bold">'+esc(title)+'</p><input id="at" dir="ltr" value="'+esc(value||"")+'" '+field+">"+btn("إدراج","aok")+btn("إلغاء","ano",true));popup.querySelector("#aok").onclick=()=>{const v=popup.querySelector("#at").value.trim();closePopup();done(v)};popup.querySelector("#ano").onclick=()=>{closePopup();done("")}});
const asData=blob=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(Error("ما قدرت أقرأ الملف."));r.readAsDataURL(blob)});
function shrink(data){return new Promise((ok,no)=>{const i=new Image();i.onload=()=>{const k=Math.min(1,1280/Math.max(i.width,i.height)),c=document.createElement("canvas");c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);const x=c.getContext("2d");x.fillStyle="#fff";x.fillRect(0,0,c.width,c.height);x.drawImage(i,0,0,c.width,c.height);ok(c.toDataURL("image/jpeg",.8))};i.onerror=()=>no(Error("هذا الملف مش صورة مقروءة."));i.src=data})}
const attachSize=()=>[...home.querySelectorAll("[contenteditable] img[src^='data:'],[contenteditable] a[href^='data:']")].reduce((n,e)=>n+(e.getAttribute("src")||e.getAttribute("href")).length*.75,0);
function setupEditor(id,initial){
 const w=$h("#"+id+"wrap"),ed=w.querySelector("#"+id),src=w.querySelector(".edsrc"),box=w.querySelector(".edbox"),full=w.querySelector(".edfull"),msg=w.querySelector(".edmsg");
 ed.innerHTML=clean(initial);let range=null;const navShown=nav.style.display;
 const remember=()=>{const s=getSelection();if(s.rangeCount&&ed.contains(s.anchorNode))range=s.getRangeAt(0).cloneRange()};
 ["keyup","mouseup","touchend","input","blur"].forEach(e=>ed.addEventListener(e,remember));
 const restore=()=>{ed.focus();const s=getSelection();s.removeAllRanges();if(!range){range=document.createRange();range.selectNodeContents(ed);range.collapse(false)}s.addRange(range)};
 const insert=html=>{restore();document.execCommand("insertHTML",false,html);remember()};
 const pick=(accept,then)=>{if(app.requestToken&&!app.canPick){msg.textContent="لازم تحدّث التطبيق أولًا، عشان تقدر تختار من الجوال.";return}
  const i=document.createElement("input");i.type="file";if(accept)i.accept=accept;i.style.display="none";w.append(i);
  i.onchange=async()=>{const f=i.files[0];i.remove();if(!f)return;msg.textContent="";try{await then(f)}catch(e){msg.textContent=e.message}};i.click()};
 const room=n=>{if(attachSize()+n>6e6)throw Error("المرفقات كبيرة. الحد تقريبًا 5 ميجا لكل نشاط.")};
 const block=()=>{let n=getSelection().anchorNode;while(n&&n!==ed){if(n.nodeType===1&&/^(P|DIV|LI|H\d|UL|OL|BLOCKQUOTE)$/.test(n.tagName))return n;n=n.parentNode}return null};
 const run=async c=>{
  if(c==="html"){const on=src.style.display==="none";if(on){src.value=ed.innerHTML;src.style.display="block";ed.style.display="none"}else{ed.innerHTML=clean(src.value);src.style.display="none";ed.style.display="block"}return}
  if(src.style.display!=="none")return;
  if(c==="image")return pick("image/*",async f=>{const d=await shrink(await asData(f));room(d.length*.75);insert('<img src="'+d+'" alt="" style="max-width:100%;height:auto">')});
  if(c==="file")return pick("",async f=>{if(f.size>5e6)throw Error("الملف أكبر من 5 ميجا.");room(f.size);insert('<a href="'+await asData(f)+'" data-file="'+esc(f.name)+'">📎 '+esc(f.name)+"</a>&nbsp;")});
  if(c==="link"||c==="video"){remember();const u=await askText(c==="video"?"رابط الفيديو (مثل يوتيوب)":"الرابط","https://");if(!/^https?:\/\/./i.test(u))return;
   const text=range&&!range.collapsed?range.toString():c==="video"?"🎬 فيديو":u;insert('<a href="'+esc(u)+'">'+esc(text)+"</a>&nbsp;");return}
  restore();const colors={red:"#c0392b",blue:"#1f5fbf",green:"#1e8449"};
  if(colors[c])document.execCommand("foreColor",false,colors[c]);
  else if(c==="rtl"||c==="ltr"){let b=block();if(!b){document.execCommand("formatBlock",false,"div");b=block()}if(b){b.setAttribute("dir",c);b.style.textAlign=""}}
  else document.execCommand(c,false,null);
  remember()};
 w.querySelectorAll("[data-cmd]").forEach(b=>{b.onmousedown=e=>e.preventDefault();b.onclick=e=>{e.stopPropagation();run(b.dataset.cmd)}});
 full.onclick=e=>{e.stopPropagation();const on=box.style.position!=="fixed";
  box.style.cssText+=on?";position:fixed;inset:0;z-index:100000;border-radius:0;padding-bottom:64px":";position:static;z-index:auto;border-radius:12px;padding-bottom:0";
  if(!window.TT_OFFLINE)nav.style.display=on?"none":navShown;
  let done=box.querySelector(".eddone");
  if(on){done=document.createElement("button");done.type="button";done.className="eddone";done.textContent="✓ تم";done.style.cssText="position:absolute;bottom:10px;left:10px;right:10px;padding:13px;border:0;border-radius:12px;background:#3b3486;color:#fff;font:inherit";done.onclick=x=>{x.stopPropagation();full.onclick(x)};box.append(done)}else if(done)done.remove()}}
/* ---------- رفع الصور والملفات وقت النشر ---------- */
function dataBlob(u){const m=u.match(/^data:([^;,]*)[^,]*,(.*)$/s),bin=atob(m[2]),a=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)a[i]=bin.charCodeAt(i);return new Blob([a],{type:m[1]||"application/octet-stream"})}
async function uploadDraft(blob,name,itemid,formPage,token){
 if(token){const f=new FormData();f.append("token",token);f.append("itemid",itemid);f.append("filepath","/");f.append("file_1",blob,name);
  const j=await(await fetch(root+"/webservice/upload.php",{method:"POST",body:f})).json().catch(()=>null);
  const x=Array.isArray(j)&&j[0];if(x&&x.contextid&&x.filename)return root+"/draftfile.php/"+x.contextid+"/user/draft/"+x.itemid+"/"+encodeURIComponent(x.filename)}
 const repo=(formPage.match(/\{[^{}]*"type"\s*:\s*"upload"[^{}]*\}/)||[""])[0].match(/"id"\s*:\s*"?(\d+)/),ctx=formPage.match(/"contextid"\s*:\s*(\d+)/);
 if(repo){const f=new FormData();[["repo_id",repo[1]],["itemid",itemid],["sesskey",cfg.sesskey],["env","editor"],["savepath","/"],["title",name],["ctx_id",ctx?ctx[1]:""]].forEach(([k,v])=>f.append(k,v));f.append("repo_upload_file",blob,name);
  const j=await(await fetch(root+"/repository/repository_ajax.php?action=upload",{method:"POST",body:f})).json().catch(()=>null);
  if(j&&j.url)return j.url;if(j&&j.error)throw Error("المنصة رفضت المرفق: "+j.error)}
 throw Error("ما قدرت أرفع المرفق على المنصة.")}
async function attach(html,itemid,formPage){
 const t=doc(html||""),els=[...t.querySelectorAll("img[src^='data:'],a[href^='data:']")];if(!els.length)return html;
 if(!itemid)throw Error("المنصة ما أعطت مكان لرفع المرفقات.");
 const token=await getToken(),used=new Set();let n=0;
 for(const e of els){const at=e.tagName==="IMG"?"src":"href",blob=dataBlob(e.getAttribute(at));
  let name=(e.dataset.file||"image-"+Date.now()+"-"+(++n)+".jpg").replace(/[\\/:*?"<>|]/g,"_");while(used.has(name))name="1-"+name;used.add(name);
  e.setAttribute(at,await uploadDraft(blob,name,itemid,formPage,token));e.removeAttribute("data-file")}
 return t.body.innerHTML}
/* ---------- أسئلة الاختبار ---------- */
const qTypes={single:"اختيار من متعدد (إجابة واحدة)",multi:"اختيار من متعدد (أكثر من إجابة صحيحة)",tf:"صح أو خطأ",short:"إجابة قصيرة",essay:"مقالي (يصححه المعلم)"};
let quizQ=[];
const newAnswer=()=>({t:"",img:"",ok:false});
const newQuestion=()=>({type:"single",text:"",img:"",mark:"1",tf:"1",fb:"",right:"",wrong:"",answers:[Object.assign(newAnswer(),{ok:true}),newAnswer(),newAnswer(),newAnswer()]});
const markOf=q=>+norm(q.mark).replace(/[٫,]/g,".")||0;
const quizTotal=()=>Math.round(quizQ.reduce((n,q)=>n+markOf(q),0)*100)/100;
function readQuiz(){
 home.querySelectorAll("#qlist [data-q]").forEach(card=>{const q=quizQ[+card.dataset.q];if(!q)return;const v=c=>{const e=card.querySelector(c);return e?e.value:undefined};
  [["text",".qtext"],["mark",".qmark"],["fb",".qfb"],["right",".qright"],["wrong",".qwrong"],["tf",".qtf"]].forEach(([k,c])=>{const x=v(c);if(x!==undefined)q[k]=x});
  card.querySelectorAll("[data-a]").forEach(row=>{const a=q.answers[+row.dataset.a];if(!a)return;a.t=row.querySelector(".atext").value;const ok=row.querySelector(".aok");if(ok)a.ok=ok.checked})})}
function pickImage(box,done){
 if(app.requestToken&&!app.canPick){box.textContent="لازم تحدّث التطبيق أولًا.";return}
 const i=document.createElement("input");i.type="file";i.accept="image/*";i.style.display="none";home.append(i);
 i.onchange=async()=>{const f=i.files[0];i.remove();if(!f)return;try{const d=await shrink(await asData(f));readQuiz();
  if(quizQ.reduce((n,q)=>n+q.img.length+q.answers.reduce((m,a)=>m+a.img.length,0),0)+d.length>8e6)throw Error("الصور كتير. قلّل منها بهذا الاختبار.");done(d)}catch(e){box.textContent=e.message}};i.click()}
function drawQuiz(){
 const list=$h("#qlist");if(!list)return;
 const inp='style="width:100%;box-sizing:border-box;padding:10px;border:1px solid #cfcbe4;border-radius:10px;font:inherit;background:#fff;color:#221f3a"';
 const soft='type="button" style="padding:9px 14px;border:1px solid #cfcbe4;border-radius:10px;background:#f1f0fa;color:#221f3a;font:inherit"';
 const thumb=(src,attr)=>src?'<div style="margin:6px 0"><img src="'+esc(src)+'" alt="صورة مرفقة" style="max-width:140px;max-height:110px;border-radius:8px;vertical-align:middle"> <button '+attr+" "+soft+">إزالة الصورة</button></div>":"";
 list.innerHTML=quizQ.map((q,n)=>{const choice=q.type==="single"||q.type==="multi";
  return'<div data-q="'+n+'" style="border:1px solid #cfcbe4;border-radius:14px;padding:12px;margin:10px 0;background:#f8f7fd"><div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:17px">السؤال '+(n+1)+'</b><button data-qa="del" '+soft+'>حذف</button></div><div style="margin-top:8px">النوع</div><select class="qtype" aria-label="نوع السؤال" '+inp+">"+Object.entries(qTypes).map(([k,v])=>'<option value="'+k+'"'+(k===q.type?" selected":"")+">"+v+"</option>").join("")+'</select><div style="margin-top:8px">نص السؤال</div><textarea class="qtext" rows="3" placeholder="اكتب السؤال" aria-label="نص السؤال" '+inp+">"+esc(q.text)+"</textarea>"+(q.img?thumb(q.img,'data-qa="noimg"'):'<button data-qa="img" '+soft+">🖼️ إرفاق صورة للسؤال</button>")
  +(choice?'<div style="margin-top:10px;font-weight:bold">البدائل — علّم الإجابة الصحيحة</div>':q.type==="short"?'<div style="margin-top:10px;font-weight:bold">الإجابات المقبولة</div>':"")
  +(choice||q.type==="short"?q.answers.map((a,k)=>'<div data-a="'+k+'" style="margin-top:6px"><div style="display:flex;gap:6px;align-items:center">'+(choice?'<input class="aok" type="'+(q.type==="single"?"radio":"checkbox")+'" name="ok'+n+'" aria-label="الإجابة '+(k+1)+' صحيحة" style="width:22px;height:22px"'+(a.ok?" checked":"")+">":"")+'<input class="atext" placeholder="'+(choice?"البديل ":"الإجابة ")+(k+1)+'" value="'+esc(a.t)+'" '+inp+">"+(choice?'<button data-qa="aimg" aria-label="صورة للبديل" '+soft+">🖼️</button>":"")+'<button data-qa="adel" aria-label="حذف البديل" '+soft+">×</button></div>"+thumb(a.img,'data-qa="noaimg"')+"</div>").join("")+'<button data-qa="add" '+soft+' >+ '+(choice?"بديل":"إجابة")+"</button>":"")
  +(q.type==="tf"?'<div style="margin-top:10px">الإجابة الصحيحة</div><select class="qtf" aria-label="الإجابة الصحيحة" '+inp+'><option value="1"'+(q.tf==="1"?" selected":"")+'>صح</option><option value="0"'+(q.tf==="0"?" selected":"")+">خطأ</option></select>":"")
  +'<details style="margin-top:10px;border:1px dashed #cfcbe4;border-radius:10px;padding:8px"><summary>💬 إفادات للطالب (اختياري)</summary><input class="qfb" placeholder="إفادة عامة" value="'+esc(q.fb)+'" '+inp+">"+(choice||q.type==="tf"?'<input class="qright" placeholder="عند الإجابة الصحيحة" value="'+esc(q.right)+'" '+inp+'><input class="qwrong" placeholder="عند الإجابة الخاطئة" value="'+esc(q.wrong)+'" '+inp+">":"")+'</details><div style="margin-top:8px">العلامة</div><input class="qmark" inputmode="decimal" aria-label="العلامة" value="'+esc(q.mark)+'" style="width:110px;padding:10px;border:1px solid #cfcbe4;border-radius:10px;font:inherit;background:#fff;color:#221f3a"><p class="qmsg" role="status" style="color:#a3303a;margin:4px 0"></p></div>'}).join("");
 const count=()=>$h("#qsum").textContent=quizQ.length?quizQ.length+" سؤال · مجموع العلامات "+quizTotal():"";count();
 list.querySelectorAll("[data-q]").forEach(card=>{const q=quizQ[+card.dataset.q];
  card.querySelector(".qtype").onchange=e=>{readQuiz();q.type=e.target.value;if(q.type==="single"){let seen=false;q.answers.forEach(a=>{a.ok=a.ok&&!seen;seen=seen||a.ok})}if(!q.answers.length)q.answers=[newAnswer()];drawQuiz()};
  card.querySelector(".qmark").oninput=()=>{readQuiz();count()};
  card.querySelectorAll("[data-qa]").forEach(b=>b.onclick=ev=>{ev.stopPropagation();readQuiz();const act=b.dataset.qa,row=b.closest("[data-a]"),a=row&&q.answers[+row.dataset.a],msg=card.querySelector(".qmsg");
   if(act==="del")return ask("حذف السؤال؟").then(ok=>{if(ok){quizQ.splice(+card.dataset.q,1);drawQuiz()}});
   if(act==="img")return pickImage(msg,d=>{q.img=d;drawQuiz()});
   if(act==="aimg")return pickImage(msg,d=>{a.img=d;drawQuiz()});
   if(act==="noimg")q.img="";else if(act==="noaimg")a.img="";else if(act==="add")q.answers.push(newAnswer());else if(act==="adel")q.answers.splice(+row.dataset.a,1);
   drawQuiz()})})}
const filled=q=>q.answers.filter(a=>a.t.trim()||(q.type!=="short"&&a.img));
function quizProblem(){
 for(let i=0;i<quizQ.length;i++){const q=quizQ[i],at="السؤال "+(i+1)+": ",f=filled(q);
  if(!q.text.trim()&&!q.img)return at+"اكتب نص السؤال.";
  if(!(markOf(q)>0))return at+"اكتب العلامة.";
  if((q.type==="single"||q.type==="multi")&&f.length<2)return at+"اكتب بديلين على الأقل.";
  if(q.type==="single"&&f.filter(a=>a.ok).length!==1)return at+"علّم إجابة صحيحة وحدة.";
  if(q.type==="multi"&&!f.some(a=>a.ok))return at+"علّم الإجابات الصحيحة.";
  if(q.type==="short"&&!f.length)return at+"اكتب إجابة مقبولة."}
 return""}
/* ---------- إضافة الأسئلة على المنصة ---------- */
const textHtml=t=>esc(t.trim()).replace(/\n/g,"<br>");
const imgTag=d=>d?'<p><img src="'+d+'" alt="" style="max-width:100%;height:auto"></p>':"";
const qtypeName={single:"multichoice",multi:"multichoice",tf:"truefalse",short:"shortanswer",essay:"essay"};
const slotCount=d=>d.querySelectorAll('li.slot, li[id^="slot-"]').length;
async function quizPage(cm){const v=await page("/mod/quiz/edit.php?cmid="+cm);return v}
function findCategory(d,html){
 const input=d.querySelector('input[name="category"],select[name="category"] option[selected]');if(input&&/^\d+(,\d+)?$/.test(input.value))return input.value;
 const m=html.match(/[?&;]category=(\d+)(?:%2C|,)(\d+)/i)||html.match(/"category"\D{0,12}(\d+),(\d+)/);return m?m[1]+","+m[2]:""}
async function questionCategory(cm,editPage){
 let c=findCategory(editPage.d,editPage.html);
 if(!c){const bank=await page("/question/edit.php?cmid="+cm);c=findCategory(bank.d,bank.html);if(!c){const o=bank.d.querySelector('select[name="category"] option[value*=","]');c=o?o.value:""}}
 if(!c)throw Error("ما لقيت بنك أسئلة الاختبار. أضف الأسئلة من الموقع.");return c}
// picks the grade fraction offered by the platform that is closest to the wanted one
function fraction(form,i,want){const o=[...form.querySelectorAll('select[name="fraction['+i+']"] option')];if(!o.length)return String(want);return o.reduce((b,x)=>Math.abs(+x.value-want)<Math.abs(+b.value-want)?x:b).value}
async function addQuestion(cm,category,q,number,sending){
 const back="/mod/quiz/edit.php?cmid="+cm+"&addonpage=0",before=await quizPage(cm);
 const{d,url,html}=await page("/question/bank/editquestion/question.php?qtype="+qtypeName[q.type]+"&cmid="+cm+"&category="+encodeURIComponent(category)+"&addonpage=0&appendqnumstring=addquestion&returnurl="+encodeURIComponent(back+"&sesskey="+cfg.sesskey));
 const form=[...d.querySelectorAll("form")].find(f=>f.querySelector('[name="questiontext[text]"]'));
 if(!form)throw Error("ما قدرت أفتح نموذج السؤال (الصلاحيات أو إصدار المنصة).");
 const data=new URLSearchParams(new FormData(form));
 const put=(k,v,itemKey)=>{data.set(k+"[text]",v);data.set(k+"[format]","1")};
 const withFiles=async(k,v)=>{let item=data.get(k+"[itemid]");if(!item&&v.includes("data:")){item=String(1e8+Math.floor(Math.random()*8e8));data.set(k+"[itemid]",item)}put(k,await attach(v,item,html))};
 data.set("name",(q.text.trim()||"سؤال "+number).replace(/\s+/g," ").slice(0,60));data.set("defaultmark",String(markOf(q)));
 await withFiles("questiontext",textHtml(q.text)+imgTag(q.img));put("generalfeedback",textHtml(q.fb));
 const list=filled(q);
 if(q.type==="single"||q.type==="multi"){
  const n=Math.max(list.length,+data.get("noanswers")||5),right=list.filter(a=>a.ok).length,wrong=list.length-right;
  data.set("single",q.type==="single"?"1":"0");data.set("shuffleanswers","1");data.set("noanswers",String(n));
  for(let i=0;i<n;i++){const a=list[i];await withFiles("answer["+i+"]",a?textHtml(a.t)+imgTag(a.img):"");put("feedback["+i+"]","");
   data.set("fraction["+i+"]",fraction(form,i,!a?0:q.type==="single"?(a.ok?1:0):a.ok?1/right:wrong?-1/wrong:0))}
  put("correctfeedback",textHtml(q.right));put("partiallycorrectfeedback","");put("incorrectfeedback",textHtml(q.wrong))}
 if(q.type==="tf"){data.set("correctanswer",q.tf);put("feedbacktrue",textHtml(q.tf==="1"?q.right:q.wrong));put("feedbackfalse",textHtml(q.tf==="0"?q.right:q.wrong))}
 if(q.type==="short"){const n=Math.max(list.length,+data.get("noanswers")||3);data.set("noanswers",String(n));data.set("usecase","0");
  for(let i=0;i<n;i++){data.set("answer["+i+"]",list[i]?list[i].t.trim():"");data.set("fraction["+i+"]",fraction(form,i,list[i]?1:0));put("feedback["+i+"]","")}}
 data.delete("cancel");data.delete("updatebutton");const go=form.querySelector('[name="submitbutton"]');data.set("submitbutton",go&&go.value||"1");
 sending();
 const r=await fetch(new URL(form.getAttribute("action")||url,url),{method:"POST",body:data}),out=doc(await r.text());let after=await quizPage(cm);
 const id=new URL(r.url,root).searchParams.get("addquestion");
 // the question was saved but the platform did not add it to the quiz itself
 if(id&&slotCount(after.d)<=slotCount(before.d)){try{await page(back+"&addquestion="+id+"&sesskey="+encodeURIComponent(cfg.sesskey))}catch{}after=await quizPage(cm)}
 const was=slotCount(before.d),now=slotCount(after.d),e=errorsIn(out);
 if(now>was||(!was&&!now&&!e&&r.ok&&/\/mod\/quiz\/edit\.php/.test(r.url)))return;
 throw Error(e||"ما ظهر السؤال بالاختبار.")}
async function setQuizGrade(cm,total){
 try{const v=await quizPage(cm),i=v.d.querySelector('input[name="maxgrade"]'),form=i&&i.closest("form");if(!form)return false;
  const data=new URLSearchParams(new FormData(form));data.set("maxgrade",String(total));if(!data.has("savechanges"))data.set("savechanges","1");data.delete("repaginate");
  const r=await fetch(new URL(form.getAttribute("action")||v.url,v.url),{method:"POST",body:data});return r.ok}catch{return false}}
/* ---------- حقول كل نوع ---------- */
function renderKind(d){
 const k=$h("#kind").value,post=k==="forumpost",show=(q,on)=>{const e=$h(q);if(e)e.style.display=on?"":"none"};
 $h("#kindlabel").textContent=kinds[k];
 $h("#nm").placeholder=post?"عنوان المنشور":"الاسم، مثل: ورقة عمل الأسبوع الثالث";
 $h("#edwrap").querySelector("#ed").dataset.hint="";show("#ed2wrap",k==="page");
 $h("#edlabel").textContent=post?"نص المنشور":k==="page"?"محتوى الصفحة":k==="label"?"النص":k==="choice"?"السؤال أو الوصف":"الوصف";
 show("#link",k==="url");show("#fbox",post);show("#chbox",k==="choice");show("#qzbox",k==="quiz");show("#wkbox",k==="wiki");
 show("#filebox",!!fileKinds[k]);
 if(fileKinds[k]){$h("#fmsg").textContent="";if(!fileKinds[k].many)picked=picked.slice(0,1);const ext=fileKinds[k].ext;if(ext)picked=picked.filter(f=>f.name.toLowerCase().endsWith(ext));$h("#fpicklabel").textContent=fileKinds[k].many?"➕ إضافة ملف للمجلد":"➕ اختيار الملف";$h("#fhint").textContent=(ext?"الملف لازم ينتهي بـ "+ext+" — ":"")+"الحد "+sizeText(MAXFILE);drawFiles()}
 show("#shellnote",!!shells[k]);if(shells[k])$h("#shellnote").textContent="ℹ️ بينعمل النشاط باسمه ووصفه وخياراته، و"+shells[k]+" بتضيفها بعدين من الموقع.";
 show("#showbox",!post&&k!=="label");show("#visbox",!post);
 $h("#seclabel").textContent=post?"القسم (بيلزم بس لما ننشئ المنتدى)":"الأسبوع (القسم)";
 fillForums();drawOpts(d.opts||{})}
function drawOpts(opts){
 const k=$h("#kind").value,el=$h("#opts");if(!el)return;
 const form=k==="forumpost"?($h("#fsel").value==="+"?"forum":""):k;
 if(!form){el.innerHTML="";el.dataset.k="";return}
 const have=savedForms()[form];el.dataset.k=form;
 const draw=f=>{el.innerHTML='<div style="font-weight:bold;margin:10px 0 4px">خيارات '+esc(kinds[form])+" (اختياري)</div>"+optionHtml(f,opts)};
 if(have)return draw(have);
 if(window.TT_OFFLINE){el.innerHTML="<p>خيارات هذا النوع مش محفوظة. اضغط «حفظ أقسام المقررات» وإنت متصل.</p>";return}
 el.innerHTML="<p>جارٍ قراءة الخيارات من المنصة…</p>";
 fetchForm(form).then(f=>{if(el.isConnected&&el.dataset.k===form)draw(f)}).catch(e=>{if(el.isConnected&&el.dataset.k===form)el.innerHTML="<p>"+esc(e.message)+" رح يُنشر بالإعدادات الافتراضية.</p>"})}
function chooser(){
 let tab="",q="";
 sheet('<h3 style="margin:0 0 8px">أضف نشاطًا أو موردًا</h3><input id="kq" placeholder="بحث" '+field+'><div id="ktabs" style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;margin-bottom:8px"></div><div id="kgrid" style="display:grid;grid-template-columns:1fr 1fr;gap:8px;max-height:52vh;overflow:auto"></div>'+btn("إلغاء","kno",true));
 const g=popup.querySelector("#kgrid"),t=popup.querySelector("#ktabs"),label=c=>kinds[c[1]]||c[2];
 const draw=()=>{t.innerHTML=[["","الكل"],["a","النشاطات"],["r","الموارد"],["m","تعديلات"]].map(([v,l])=>'<button data-tab="'+v+'" style="padding:9px 2px;border:1px solid #cfcbe4;border-radius:10px;font-size:13px;'+(v===tab?"background:#3b3486;color:#fff":"background:#fff;color:#221f3a")+'">'+l+"</button>").join("");
  g.innerHTML=catalog.filter(c=>(!tab||c[0]===tab)&&norm(label(c)).includes(norm(q))).sort((a,b)=>!!(kinds[b[1]]||courseTools[b[1]])-!!(kinds[a[1]]||courseTools[a[1]])).map(c=>'<button data-k="'+c[1]+'"'+(kinds[c[1]]||courseTools[c[1]]?"":" disabled")+' style="padding:14px 6px;border:1px solid #e1def0;border-radius:12px;background:'+(kinds[c[1]]||courseTools[c[1]]?"#fff;color:#221f3a":"#f4f3f8;color:#9a97b3")+';font:inherit">'+esc(label(c))+(kinds[c[1]]||courseTools[c[1]]?"":"<br><small>قريبًا</small>")+"</button>").join("");
  t.querySelectorAll("button").forEach(b=>b.onclick=()=>{tab=b.dataset.tab;draw()});
  g.querySelectorAll("button:not([disabled])").forEach(b=>b.onclick=()=>{const k=b.dataset.k;closePopup();if(courseTools[k])return showTool(k);$h("#kind").value=k;renderKind({})})};
 popup.querySelector("#kq").oninput=e=>{q=e.target.value;draw()};popup.querySelector("#kno").onclick=closePopup;draw()}
function askMissing(forum,names){return new Promise(done=>{
 sheet('<p style="margin:0;white-space:pre-line">المنتدى «'+esc(forum)+"» مش موجود في:\n"+esc(names.join("\n"))+"</p>"+btn("➕ أنشئه فيها","mc")+btn("أتخطاها","ms",true)+btn("إلغاء","mx",true));
 [["mc","create"],["ms","skip"],["mx",""]].forEach(([id,v])=>popup.querySelector("#"+id).onclick=()=>{closePopup();done(v)})})}
const outbox=()=>read(mine("outbox"),[]),saveOutbox=v=>write(mine("outbox"),v);
let publishing=false;
function showPrep(draft){
 const c=read(mine("cache"),null),m=meAcc(),d=draft||{kind:"forum",name:"",html:"",courses:[],section:""};
 if(!c)return panel("التحضير دون اتصال","<p>لازم «مزامنة» مرة وحدة وإنت متصل، عشان تنحفظ المقررات وأقسامها على الجوال.</p>"+(window.TT_OFFLINE?action("إعادة الاتصال","retry"):""));
 const items=outbox(),waiting=items.filter(i=>i.targets.some(t=>t.state==="wait")).length;
 const maxW=Math.max(0,...c.courses.flatMap(x=>x.sections.map(s=>s.n)));
 const weeks=Array.from({length:maxW+1},(_,n)=>{const s=c.courses.flatMap(x=>x.sections).find(s=>s.n===n);return'<option value="'+n+'"'+(d.section!==""&&+d.section===n?" selected":"")+">"+esc(s?s.t:"القسم "+n)+"</option>"}).join("");
 const stateText={wait:"🟠 بانتظار النشر",done:"🟢 نُشر",check:"🔴 تأكد يدويًا"};
 const templates=read("templates",[]),others=accounts.filter(a=>!a.active);
 const box3=(inner,extra)=>'<div style="background:#fff;border:1px solid #e1def0;border-radius:16px;padding:14px;margin-bottom:12px;'+(extra||"")+'">'+inner+"</div>";
 const dot=col=>'<span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:'+col+';margin-left:5px"></span>';
 const small=(label,go)=>'<button data-go="'+go+'" style="padding:8px 12px;border:1px solid #cfcbe4;border-radius:10px;background:#f1f0fa;color:#221f3a;font:inherit">'+label+"</button>";
 panel("التحضير دون اتصال",
  '<p style="color:#6a6787;margin:0 0 12px">جهّز تعديلاتك والموقع متوقف أو مضغوط، وانشرها لما يرجع.</p>'
  +box3('<b>تُنشر التعديلات بحساب: '+esc(fullName()||m.n||m.u)+'</b><br><small style="color:#6a6787">'+esc(c.site||"منصة Moodle")+"</small>"+(window.TT_OFFLINE?"<p>لا يوجد اتصال الآن. جهّز واحفظ، وانشر لما يرجع.</p>"+action("إعادة الاتصال","retry"):""))
  +box3('<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap"><span style="font-size:13px">'+dot("#e8a33d")+"بانتظار النشر ("+waiting+") · "+dot("#1c8a64")+"نُشر</span><span>"+small("ℹ️","obinfo")+(window.TT_OFFLINE?"":" "+action("⬆ نشر الآن","publish"))+"</span></div>"+(window.TT_OFFLINE?"":'<label style="display:block;margin-top:8px;font-size:14px"><input type="checkbox" id="auto"'+(read("auto",false)?" checked":"")+"> انشر تلقائيًا لما أفتح التطبيق</label>")+'<p id="obm" role="status" style="margin:6px 0 0;font-weight:bold"></p>')
  +box3('<b style="color:#8a5200">⚠️ يجب عليك حفظ أقسام المقررات قبل البدء بأي نشاط</b><p style="margin:6px 0;color:#8a5200">ليظهر كل ما أُضيف مؤخرًا. آخر حفظ: <span id="wlast">'+esc(ago(c.secAt||c.at))+'</span>.</p>'+(window.TT_OFFLINE?"":action("🔄 حفظ أقسام المقررات الآن","wsave"))+'<p id="wm" role="status" style="margin:6px 0 0"></p>',"background:#fff3e2;border-color:#f3dcb8")
  +box3('<div style="display:flex;justify-content:space-between;align-items:center"><b style="font-size:18px">تجهيز تعديل جديد</b>'+(templates.length?small("النماذج","tpltoggle"):"")+"</div>"
   +'<div id="tpls" style="display:none;margin-top:8px">'+templates.map((t,x)=>'<div style="border-top:1px solid #eee;padding-top:4px">'+esc(t.name)+" "+action("استخدام","tpluse",String(x))+action("حذف","tpldel",String(x))+"</div>").join("")+"</div>"
   +'<div style="margin-top:12px;font-weight:bold">النوع</div><input type="hidden" id="kind" value="'+esc(d.kind)+'"><div style="display:flex;justify-content:space-between;align-items:center;border:1px solid #cfcbe4;border-radius:12px;padding:12px;margin:4px 0 12px"><span id="kindlabel" style="font-size:17px">'+kinds[d.kind]+"</span>"+small("تغيير","kindpick")+"</div>"
   +'<div style="font-weight:bold">المقرر (يمكن اختيار أكثر من شعبة)</div><input id="cq" placeholder="ابحث بالمادة أو الصف" '+field+'><div style="margin-bottom:8px">'+action('<span id="csn">تحديد الظاهرة ('+c.courses.length+')</span>',"call")+action("إلغاء التحديد","cnone")+'</div><div id="cl" style="max-height:220px;overflow:auto;border:1px solid #e1def0;border-radius:10px;padding:8px;margin-bottom:10px">'+c.courses.map(x=>'<label style="display:block;margin-bottom:8px"><input type="checkbox" value="'+x.id+'"'+(d.courses.includes(x.id)?" checked":"")+"> "+esc(x.name)+"</label>").join("")+'</div><label><span id="seclabel">الأسبوع (القسم)</span><select id="sec" '+field+'><option value="">— اختر —</option>'+weeks+'</select></label><div id="fbox">المنتدى<select id="fsel" data-want="'+esc(d.forum||"")+'" '+field+'></select><p id="fnote" style="font-size:13px;color:#6a6787;margin:0 0 8px"></p><div id="fnewbox"><input id="fname" placeholder="اسم المنتدى الجديد" value="'+esc(d.forumName||"")+'" '+field+'></div></div><input id="nm" placeholder="الاسم" value="'+esc(d.name)+'" '+field+'><input id="link" type="url" dir="ltr" placeholder="https://… (لنوع الرابط)" value="'+esc(d.link||"")+'" '+field+'>'+editorHtml("ed","الوصف","")+editorHtml("ed2","الوصف","")+'<div id="qzbox" style="border-top:1px solid #e1def0;padding-top:10px;margin-top:10px"><b style="font-size:17px">أسئلة الاختبار</b> <small id="qsum" style="color:#6a6787"></small><p style="color:#6a6787;margin:6px 0">اكتب الأسئلة هنا وبتنضاف وقت النشر، أو اتركها وأضفها لاحقًا من الموقع.</p><div id="qlist"></div>'+action("+ إضافة سؤال","qadd")+'<p id="qmsg" role="status" style="color:#a3303a"></p></div><div id="filebox" style="margin:10px 0"><label style="display:block;border:2px dashed #cfcbe4;border-radius:12px;padding:14px;text-align:center"><span id="fpicklabel"></span><input type="file" id="ffile" style="display:none"></label><small id="fhint" style="color:#6a6787"></small><div id="flist"></div><p id="fmsg" role="status" style="color:#a3303a;margin:4px 0"></p></div><p id="shellnote" style="background:#f1f0fa;border-radius:10px;padding:10px"></p><div id="chbox">خيارات الطلاب (كل سطر خيار)<textarea id="choices" rows="4" '+field+'>'+esc(d.choices||"")+'</textarea></div><div id="wkbox"><input id="wfirst" placeholder="عنوان الصفحة الأولى (إذا تركته: اسم الويكي)" value="'+esc(d.first||"")+'" '+field+'></div><label id="showbox" style="display:block"><input type="checkbox" id="showd"'+(d.showdesc?" checked":"")+'> اعرض الوصف في صفحة المقرر</label><div id="visbox"><label style="display:block"><input type="checkbox" id="hid"'+(d.hidden?" checked":"")+'> مخفي عن الطلاب حتى أُظهره</label><label style="display:block;margin-top:8px">متاح من تاريخ (اختياري)<input type="date" id="fromd" value="'+esc(d.from||"")+'" '+field+'></label><label style="display:block">متاح حتى تاريخ (اختياري)<input type="date" id="untild" value="'+esc(d.until||"")+'" '+field+'></label></div><div id="opts" style="margin-bottom:8px"></div>'+action("✓ حفظ في صندوق النشر","obsave")+action("💾 حفظ نموذجًا","tplsave")+(others.length?'<div style="margin-top:8px">نسخ إلى: '+others.map(a=>action(esc(a.n||a.u),"copyto",a.u)).join("")+"</div>":"")+'<p id="pm" role="status" style="font-weight:bold"></p>')
  +box3('<b>المنشورات</b>'+(items.length?items.map((i,x)=>'<div style="border-top:1px solid #eee;margin-top:8px;padding-top:6px">'+esc(kinds[i.kind])+" — "+esc(i.name)+(i.kind==="forumpost"?" (منتدى: "+esc(i.forumName)+")":"")+i.targets.map(t=>"<br><small>"+stateText[t.state]+" · "+esc(t.name)+(t.error?" — "+esc(t.error):t.note?" — "+esc(t.note):"")+(t.qn&&t.state!=="done"?" (انضاف "+t.qn+" سؤال)":"")+"</small>").join("")+"<br>"+action("حذف","obdel",String(x))+"</div>").join(""):'<p style="color:#6a6787">ما في إشي بالقائمة.</p>')));
 setupEditor("ed",d.html);setupEditor("ed2",d.desc);
 quizQ=JSON.parse(JSON.stringify(d.questions||[]));drawQuiz();
 picked=[...(d.files||[])];$h("#ffile").onchange=e=>{addFile(e.target.files[0]);e.target.value=""};
 $h("#cq").oninput=e=>{home.querySelectorAll("#cl label").forEach(l=>{l.style.display=norm(l.textContent).includes(norm(e.target.value))?"block":"none"});$h("#csn").textContent="تحديد الظاهرة ("+visibleCourses().length+")"};
 const auto=$h("#auto");if(auto)auto.onchange=()=>write("auto",auto.checked);
 $h("#cl").onchange=fillForums;$h("#fsel").onchange=()=>{$h("#fnewbox").style.display=$h("#fsel").value==="+"?"block":"none";drawOpts({})};
 renderKind(d)}
const visibleCourses=()=>[...home.querySelectorAll("#cl label")].filter(l=>l.style.display!=="none").map(l=>l.querySelector("input"));
let savingSections=false;
async function saveSections(say){
 const key=mine("cache"),old=read(key,null);if(!old)throw Error("اعمل «مزامنة» مرة وحدة أولًا.");
 const list=(await ajax("core_course_get_enrolled_courses_by_timeline_classification",{classification:"all",limit:0,offset:0,sort:"fullname"})).courses;
 if(!list.length)throw Error("المنصة ما رجّعت مقررات. المحفوظ ما تغيّر.");
 const out=[];let n=0,failed=0;
 for(const c of list){say("حفظ الأقسام: "+(++n)+" من "+list.length);
  const before=old.courses.find(x=>x.id===c.id);let sections=before?before.sections:[];
  let forums=before&&before.forums||[];
  try{const st=JSON.parse(await ajax("core_courseformat_get_state",{courseid:c.id}));sections=st.section.map(x=>({n:+(x.number??x.section),t:x.title}));forums=stateForums(st)}catch{failed++}
  out.push({id:c.id,name:c.fullname,category:c.coursecategory||"",url:c.viewurl,sections,forums})}
 if(failed===list.length)throw Error("ما قدرت أقرأ الأقسام. المحفوظ ما تغيّر.");
 write(key,Object.assign(read(key,old),{courses:out,secAt:failed?(old.secAt||old.at):Date.now()}));fillForms();return failed}
function prepAlert(){
 const c=read(mine("cache"),null);if(!c)return;
 sheet('<h3 style="margin:0 0 8px">⚠️ تنبيه قبل البدء</h3><p style="margin:0">أقسام المقررات بتتغيّر من الإدارة أسبوعيًا. احفظها قبل ما تحضّر.</p><p id="slast" style="font-weight:bold">آخر حفظ: '+esc(when(c.secAt||c.at))+'</p><p id="sm" role="status">'+(window.TT_OFFLINE?"لا يوجد اتصال الآن، فبتكمل على آخر حفظ.":"")+"</p>"+(window.TT_OFFLINE?"":btn("💾 حفظ أقسام المقررات الآن","ssave"))+btn("متابعة","sgo",true));
 popup.querySelector("#sgo").onclick=closePopup;
 const b=popup.querySelector("#ssave");if(b)b.onclick=()=>runSections(()=>popup.querySelector("#sm"))}
async function runSections(target){
 const say=t=>{const e=target();if(e)e.textContent=t};
 if(savingSections)return;if(syncing)return say("في مزامنة شغالة، استنى تخلص.");
 savingSections=true;keepAwake(true);
 try{const failed=await saveSections(say),d=$h("#kind")&&draftFromForm();if(d)showPrep(d);
  say(failed?"⚠️ انحفظت، بس "+failed+" مقرر ما انقرأت أقسامه.":"✅ انحفظت أقسام المقررات.");
  const last=popup.querySelector("#slast");if(last)last.textContent="آخر حفظ: "+when(read(mine("cache"),{}).secAt)
 }catch(e){say("❌ "+e.message)}
 savingSections=false;keepAwake(false)}
function draftFromForm(){const fs=$h("#fsel").value;return{files:fileKinds[$h("#kind").value]?picked.slice():[],kind:$h("#kind").value,name:$h("#nm").value.trim(),link:$h("#link").value.trim(),html:edValue("ed"),desc:edValue("ed2"),courses:[...home.querySelectorAll("#cl input:checked")].map(i=>+i.value),section:$h("#sec").value,showdesc:$h("#showd").checked,hidden:$h("#hid").checked,from:$h("#fromd").value,until:$h("#untild").value,forum:fs,forumName:$h("#fname").value.trim(),choices:$h("#choices").value,first:$h("#wfirst").value.trim(),opts:readOpts(),questions:$h("#kind").value==="quiz"?(readQuiz(),quizQ):undefined}}
async function saveDraft(){
 const d=draftFromForm(),say=t=>$h("#pm").textContent=t,c=read(mine("cache"),null),post=d.kind==="forumpost";
 if(!d.courses.length||!d.name)return say(post?"اختر المقررات واكتب عنوان المنشور.":"اختر المقرر والأسبوع واكتب الاسم.");
 if(!post&&d.section==="")return say("اختر الأسبوع.");
 if(d.kind==="url"&&!/^https?:\/\//i.test(d.link))return say("اكتب رابطًا يبدأ بـ https://");
 if(d.kind==="choice"&&d.choices.split("\n").filter(x=>x.trim()).length<2)return say("اكتب خيارين على الأقل، كل واحد بسطر.");
 if(d.kind==="quiz"){const bad=quizProblem();if(bad)return say(bad)}
 if(fileKinds[d.kind]){if(!d.files.length)return say("اختر الملف أولًا.");
  const kept=outbox().reduce((n,i)=>n+(i.files||[]).reduce((m,f)=>m+f.size,0),0);
  if(kept+d.files.reduce((n,f)=>n+f.size,0)>3*MAXFILE)return say("صندوق النشر مليان ملفات. انشر المحفوظ أو احذف منه أولًا.")}
 let targets=d.courses.map(id=>({id,name:c.courses.find(x=>x.id===id).name,state:"wait"}));
 if(post){
  if(!d.html)return say("اكتب نص المنشور.");
  const fresh=d.forum==="+",forum=fresh?d.forumName:d.forum;if(!forum)return say("اختر المنتدى، أو اكتب اسم المنتدى الجديد.");
  d.forumName=forum;const missing=[];
  targets.forEach(t=>{const f=(c.courses.find(x=>x.id===t.id).forums||[]).find(f=>norm(f.name)===norm(forum));if(f)t.cm=f.id;else missing.push(t)});
  if(missing.length&&!fresh){const answer=await askMissing(forum,missing.map(t=>t.name));if(!answer)return;if(answer==="skip")targets=targets.filter(t=>t.cm)}
  if(!targets.length)return say("ما ضل ولا مقرر للنشر.");
  if(targets.some(t=>!t.cm)&&d.section==="")return say("اختر القسم اللي رح ننشئ فيه المنتدى.")}
 d.targets=targets;
 saveOutbox([...outbox(),d]);showPrep();$h("#obm").textContent="تم الحفظ في صندوق النشر."}
async function createModule(item,courseid){
 const{d,url,html}=await page("/course/modedit.php?add="+item.kind+"&type=&course="+courseid+"&section="+item.section+"&return=0&sr=0");
 const form=d.querySelector('form[action*="modedit.php"]');if(!form)throw Error("ما قدرت أفتح نموذج الإضافة (صلاحيات).");
 const data=new URLSearchParams(new FormData(form));
 applyOpts(data,item.opts);
 const body=(k,v)=>{data.set(k+"[text]",v);data.set(k+"[format]","1")};
 data.set("name",item.name);
 const up=(h,k)=>attach(h,data.get(k+"[itemid]"),html);
 if(item.kind==="page"){body("introeditor",await up(item.desc||"","introeditor"));body("page",await up(item.html,"page"))}else body("introeditor",await up(item.html,"introeditor"));
 if(item.kind==="wiki")data.set("firstpagetitle",item.first||item.name);
 if(item.kind==="choice"){const o=String(item.choices||"").split("\n").map(x=>x.trim()).filter(Boolean),n=Math.max(o.length,+data.get("option_repeats")||5);
  for(let i=0;i<n;i++){data.set("option["+i+"]",o[i]||"");if(!data.has("limit["+i+"]"))data.set("limit["+i+"]","0");if(!data.has("optionid["+i+"]"))data.set("optionid["+i+"]","0")}data.set("option_repeats",String(n))}
 if(item.showdesc)data.set("showdescription","1");data.set("visible",item.hidden?"0":"1");
 if(item.kind==="url")data.set("externalurl",item.link);
 const info=fileKinds[item.kind];
 if(info){const itemid=data.get(info.field);if(!itemid)throw Error("المنصة ما أعطت مكان لرفع الملف.");
  if(!(item.files||[]).length)throw Error("ما في ملف محفوظ لهذا المنشور.");
  if(item.kind==="hvp")data.set("h5paction","upload");if(item.kind==="scorm")data.set("scormtype","local");
  const token=await getToken();for(const f of item.files)await uploadDraft(dataBlob(f.data),f.name,itemid,html,token)}
 const day=(v,end)=>Math.floor(new Date(v+(end?"T23:59:59":"T00:00:00")).getTime()/1000),when2=[];
 if(item.from)when2.push({type:"date",d:">=",t:day(item.from)});if(item.until)when2.push({type:"date",d:"<",t:day(item.until,true)});
 if(when2.length)data.set("availabilityconditionsjson",JSON.stringify({op:"&",c:when2,showc:when2.map(()=>true)}));
 data.set("submitbutton2","1");
 return{url:new URL(form.getAttribute("action"),url),data}}
async function courseItems(courseid){
 try{const st=JSON.parse(await ajax("core_courseformat_get_state",{courseid}));return(st.cm||[]).map(x=>({id:String(x.id),name:norm(doc(String(x.name||"")).body.textContent)}))}catch{return null}}
const errorsIn=d=>[...d.querySelectorAll(".invalid-feedback,.form-control-feedback,.errorbox,.alert-danger")].map(e=>e.textContent.trim()).filter(Boolean)[0];
// sends the new activity and finds it in the course; "sending" is called just before the request leaves
async function addActivity(item,courseid,sending){
 const req=await createModule(item,courseid),before=await courseItems(courseid);sending();
 const r=await fetch(req.url,{method:"POST",body:req.data}),html=await r.text(),after=await courseItems(courseid),known=new Set((before||[]).map(x=>x.id));
 const e=errorsIn(doc(html)),made=before&&after&&after.find(x=>!known.has(x.id)&&(item.kind==="label"||x.name===norm(item.name)));
 // without a readable course list, a return to the course page is the sign of success
 if(made||(!(before&&after)&&r.ok&&!e&&/\/course\/(view|section)\.php/.test(r.url)))return made?made.id:"";
 throw Error(e||"ما ظهر النشاط بالمقرر. افحص المقرر قبل ما تعيد.")}
const discussions=d=>[...d.querySelectorAll('a[href*="discuss.php?d="]')].map(a=>({id:new URL(a.getAttribute("href"),root).searchParams.get("d"),t:norm(a.textContent)}));
async function addPost(cm,item,sending){
 const view="/mod/forum/view.php?id="+cm,before=(await page(view)).d;
 const a=before.querySelector('a[href*="/mod/forum/post.php?forum="]'),hid=before.querySelector('input[name="forum"]');
 const forum=a?new URL(a.getAttribute("href"),root).searchParams.get("forum"):hid&&hid.value;
 if(!forum)throw Error("ما قدرت أضيف موضوع بهذا المنتدى (الصلاحيات أو نوع المنتدى).");
 const{d,url,html}=await page("/mod/forum/post.php?forum="+forum),form=[...d.querySelectorAll("form")].find(f=>f.querySelector('[name="subject"]'));
 if(!form)throw Error("ما لقيت نموذج إضافة الموضوع.");
 const data=new URLSearchParams(new FormData(form));data.set("subject",item.name);data.set("message[text]",await attach(item.html,data.get("message[itemid]"),html));data.set("message[format]","1");
 const go=form.querySelector('[name="submitbutton"]');data.set("submitbutton",go&&go.value||"1");data.delete("cancel");
 sending();
 const r=await fetch(new URL(form.getAttribute("action")||url,url),{method:"POST",body:data}),out=doc(await r.text());
 const after=(await page(view)).d,old=new Set(discussions(before).map(x=>x.id)),title=norm(item.name);
 if(discussions(after).some(x=>!old.has(x.id)&&x.t.includes(title))||(!norm(before.body.textContent).includes(title)&&norm(after.body.textContent).includes(title)))return;
 throw Error(errorsIn(out)||"ما ظهر المنشور بالمنتدى. افحص المنتدى قبل ما تعيد.")}
async function publish(){
 if(publishing||window.TT_OFFLINE)return;publishing=true;const key=mine("outbox"),cacheKey=mine("cache"),say=t=>{const e=$h("#obm");if(e)e.textContent=t};
 const items=read(key,[]);let ok=0,bad=0;
 for(const item of items)for(const t of item.targets){
  if(t.state!=="wait")continue;say("جارٍ نشر «"+item.name+"» في "+t.name);let sent=false;
  const sending=()=>{sent=true;t.state="check";t.error="انقطع أثناء النشر";write(key,items)};
  try{
   if(item.kind==="forumpost"){
    if(!t.cm){const now=await courseItems(t.id),c=read(cacheKey,null),known=((c&&c.courses.find(x=>x.id===t.id)||{}).forums||[]).find(f=>norm(f.name)===norm(item.forumName));
     // never create the forum twice
     if(known&&now&&now.some(x=>x.id===known.id))t.cm=known.id;
     else{const made=await addActivity({kind:"forum",name:item.forumName,html:"",section:item.section,opts:item.opts},t.id,sending);
      if(!made)throw Error("انعمل المنتدى بس ما قدرت أحدده. افحص المقرر.");
      t.cm=made;sent=false;t.state="wait";delete t.error;
      const course=c&&c.courses.find(x=>x.id===t.id);if(course){course.forums=[...(course.forums||[]),{id:made,name:item.forumName}];write(cacheKey,c)}}
     write(key,items)}
    await addPost(t.cm,item,sending)}
   else if(item.kind==="quiz"&&item.questions&&item.questions.length){
    if(t.cm){const now=await courseItems(t.id);if(now&&!now.some(x=>x.id===t.cm))throw Error("الاختبار اللي انعمل قبل مش موجود بالمقرر. احذف هذا المنشور وجهّزه من جديد.")}
    else{t.cm=await addActivity(item,t.id,sending);if(!t.cm)throw Error("انعمل الاختبار بس ما قدرت أحدده. أضف الأسئلة من الموقع.");t.qn=0;sent=false;t.state="wait";delete t.error;write(key,items)}
    const category=await questionCategory(t.cm,await quizPage(t.cm));
    for(let i=t.qn||0;i<item.questions.length;i++){say("«"+item.name+"»: سؤال "+(i+1)+" من "+item.questions.length);
     await addQuestion(t.cm,category,item.questions[i],i+1,sending);t.qn=i+1;sent=false;t.state="wait";delete t.error;write(key,items)}
    const total=Math.round(item.questions.reduce((n,q)=>n+markOf(q),0)*100)/100;
    if(!await setQuizGrade(t.cm,total))t.note="اضبط درجة الاختبار من الموقع: "+total}
   else await addActivity(item,t.id,sending);
   t.state="done";delete t.error;ok++
  }catch(e){t.error=e.message;if(!sent)t.state="wait";bad++}
  write(key,items)}
 for(const item of items)if(item.targets.every(t=>t.state==="done")){item.html="";item.desc="";item.files=[];if(item.questions)item.questions=[]}
 write(key,items);publishing=false;
 if($h("#obm")){showPrep(draftFromForm());say("انتهى: نُشر "+ok+(bad?"، وتعذّر "+bad:"")+".")}}
/* ---------- استيراد ونقل وحذف (بيلزمها اتصال) ---------- */
const courseTools={import:"📥 استيراد من مقرر",move:"↔️ نقل نشاط أو مورد",del:"🗑️ حذف نشاط أو مورد"};
let toolBusy=false;
async function courseState(id){
 const st=JSON.parse(await ajax("core_courseformat_get_state",{courseid:+id}));
 const sections=(st.section||[]).map(x=>({id:String(x.id),n:+(x.number??x.section),t:textOf(x.title),list:(x.cmlist||[]).map(String)}));
 const cms=(st.cm||[]).map(x=>{const i=String(x.id),s=sections.find(s=>s.list.includes(i))||sections.find(s=>s.id===String(x.sectionid));return{id:i,name:textOf(x.name),module:x.module||x.plugin||"",section:s?s.id:String(x.sectionid||"")}});
 return{sections,cms}}
const sameCm=(a,b)=>norm(a.name)===norm(b.name)&&(!a.module||!b.module||a.module===b.module);
// drives the platform's own "import" wizard with only the chosen activities ticked
async function runImport(from,to,state,ids){
 let res=await page("/backup/import.php?id="+to+"&importid="+from+"&target=1"),chosen=false;
 for(let step=0;step<7;step++){
  const form=[...res.d.querySelectorAll("form")].find(f=>f.querySelector('input[name="stage"]'));
  if(!form){if(!chosen)throw Error("ما قدرت أفتح صفحة الاستيراد (الصلاحيات).");return errorsIn(res.d)||""}
  const data=new URLSearchParams(new FormData(form)),names=[...form.querySelectorAll("input,select")].map(e=>e.name);
  const put=(n,v)=>{const e=form.querySelector('input[type="checkbox"][name="'+n+'"]');if(e&&!e.disabled)data.set(n,v)};
  ["blocks","filters","calendarevents","groups","competencies","badges","contentbankcontent"].forEach(k=>put("setting_root_"+k,"0"));put("setting_root_activities","1");
  const activities=names.filter(n=>/^setting_activity_.+_included$/.test(n));
  if(activities.length){
   const found=ids.filter(id=>activities.some(n=>n.endsWith("_"+id+"_included")));
   if(found.length!==ids.length)throw Error("ما لقيت كل النشاطات بقائمة الاستيراد، فما استوردت إشي.");
   const sections=new Set(state.cms.filter(c=>ids.includes(c.id)).map(c=>c.section));
   for(const n of names){let m=n.match(/^setting_section_section_(\d+)_included$/);if(m){data.set(n,sections.has(m[1])?"1":"0");continue}
    m=n.match(/^setting_activity_.+?_(\d+)_included$/);if(m)data.set(n,ids.includes(m[1])?"1":"0")}
   chosen=true}
  // never let the wizard go on to import a whole course
  if(!chosen&&+data.get("stage")>=4)throw Error("ما قدرت أحدد النشاطات، فما استوردت إشي.");
  const go=form.querySelector('[name="submitbutton"]');data.set("submitbutton",go&&go.value||"1");["cancel","previous","oneclickbackup"].forEach(k=>data.delete(k));
  const url=new URL(form.getAttribute("action")||res.url,res.url),r=await fetch(url,{method:"POST",body:data});
  if(!r.ok)throw Error("المنصة رفضت الاستيراد.");
  res={d:doc(await r.text()),url:r.url}}
 throw Error("صفحة الاستيراد ما خلصت. افحص المقرر قبل ما تعيد.")}
// imports and says which of the chosen activities really appeared in the target
async function importInto(from,to,state,ids){
 const before=new Set((await courseState(to)).cms.map(c=>c.id));let problem="";
 try{problem=await runImport(from,to,state,ids)}catch(e){problem=e.message}
 const fresh=(await courseState(to)).cms.filter(c=>!before.has(c.id)),made={};
 for(const id of ids){const src=state.cms.find(c=>c.id===id),i=fresh.findIndex(c=>sameCm(src,c));if(i>=0)made[id]=fresh.splice(i,1)[0]}
 return{made,problem}}
async function moveCm(courseid,cmid,sectionid){
 await ajax("core_courseformat_update_course",{action:"cm_move",courseid:+courseid,ids:[+cmid],targetsectionid:+sectionid});
 if(!(await courseState(courseid)).cms.some(c=>c.id===String(cmid)&&c.section===String(sectionid)))throw Error("ما انتقل للقسم المطلوب")}
async function deleteCm(courseid,cmid){
 await page("/course/mod.php?sesskey="+encodeURIComponent(cfg.sesskey)+"&delete="+cmid+"&confirm=1");
 if((await courseState(courseid)).cms.some(c=>c.id===String(cmid)))throw Error("لسا ظاهر بالمقرر")}
async function showTool(kind,note,keep){
 if(window.TT_OFFLINE)return notYet();
 const c=read(mine("cache"),null);
 if(!c)return panel(courseTools[kind],"<p>لازم «مزامنة» مرة وحدة أولًا.</p>");
 const opts=skip=>'<option value="">— اختر المقرر —</option>'+c.courses.filter(x=>String(x.id)!==skip).map(x=>'<option value="'+x.id+'">'+esc(x.name)+"</option>").join("");
 const card=inner=>'<div style="background:#fff;border:1px solid #e1def0;border-radius:16px;padding:14px;margin-bottom:12px">'+inner+"</div>";
 panel(courseTools[kind],
  (note?card('<div role="status" style="white-space:pre-line;font-weight:bold">'+esc(note)+"</div>"):"")
  +card("<b>"+(kind==="import"?"من أي مقرر؟":"المقرر")+'</b><select id="tsrc" '+field+">"+opts()+'</select><div id="tlist"></div>')
  +(kind==="import"?card('<b>على أي مقرر؟ (بتقدر تختار أكثر من واحد)</b><div id="ttargets" style="max-height:220px;overflow:auto;margin-top:8px"></div>'):"")
  +(kind==="move"?card('<b>لوين؟</b><select id="tdst" '+field+">"+opts()+'</select><select id="tsec" '+field+'><option value="">— القسم —</option></select>'):"")
  +'<button id="tgo" style="width:100%;padding:14px;border:0;border-radius:12px;font-size:16px;color:#fff;background:'+(kind==="del"?"#a3303a":"#3b3486")+'">'+(kind==="import"?"📥 استيراد المحدد":kind==="move"?"↔️ نقل المحدد":"🗑️ حذف المحدد")+'</button><p id="tm" role="status" style="font-weight:bold;white-space:pre-line"></p>');
 let state=null;
 const src=$h("#tsrc"),list=$h("#tlist"),say=t=>{const e=$h("#tm");if(e)e.textContent=t};
 const chosen=()=>[...home.querySelectorAll("#tlist input[data-cm]:checked")].map(i=>i.dataset.cm);
 const label=x=>esc(x.name);
 const load=async()=>{const id=src.value;state=null;list.innerHTML="";
  if(kind==="import")$h("#ttargets").innerHTML=c.courses.filter(x=>String(x.id)!==id).map(x=>'<label style="display:block;margin-bottom:8px"><input type="checkbox" value="'+x.id+'"> '+esc(x.name)+"</label>").join("");
  if(!id)return;list.innerHTML="<p>جارٍ قراءة المقرر…</p>";
  try{const st=await courseState(id);if(!src.isConnected||src.value!==id)return;state=st;
   const body=st.sections.map(s=>{const items=st.cms.filter(x=>x.section===s.id);return items.length?'<div style="margin-top:8px;font-weight:bold;color:#3b3486">'+esc(s.t)+"</div>"+items.map(x=>'<label style="display:block;margin:8px 0"><input type="checkbox" data-cm="'+x.id+'"> '+label(x)+"</label>").join(""):""}).join("");
   list.innerHTML=body?'<label style="display:block;border-bottom:1px solid #e1def0;padding-bottom:8px"><input type="checkbox" id="tall"> تحديد الكل</label><div style="max-height:300px;overflow:auto">'+body+"</div>":"<p>المقرر فاضي.</p>";
   const all=$h("#tall");if(all)all.onchange=()=>list.querySelectorAll("input[data-cm]").forEach(i=>i.checked=all.checked)
  }catch(e){list.innerHTML="<p>"+esc(e.message)+"</p>"}};
 src.onchange=load;
 if(kind==="import")$h("#ttargets").innerHTML="<p>اختر المقرر المصدر أولًا.</p>";
 if(keep){src.value=keep;load()}
 if(kind==="move")$h("#tdst").onchange=async()=>{const id=$h("#tdst").value,sec=$h("#tsec");sec.innerHTML='<option value="">— القسم —</option>';if(!id)return;
  try{const st=await courseState(id);if($h("#tdst").value===id)sec.innerHTML+=st.sections.map(s=>'<option value="'+s.id+'">'+esc(s.t)+"</option>").join("")}catch(e){say(e.message)}};
 $h("#tgo").onclick=async e=>{e.stopPropagation();
  if(toolBusy||publishing||syncing)return say("في عملية شغالة، استنى تخلص.");
  const from=src.value,ids=chosen();if(!state||!from)return say("اختر المقرر.");if(!ids.length)return say("حدد نشاط أو مورد واحد على الأقل.");
  const items=state.cms.filter(x=>ids.includes(x.id)),names=items.map(x=>"• "+x.name).join("\n"),courseName=id=>(c.courses.find(x=>String(x.id)===String(id))||{}).name||id;
  const targets=kind==="import"?[...home.querySelectorAll("#ttargets input:checked")].map(i=>i.value):[];
  const to=kind==="move"?$h("#tdst").value:"",section=kind==="move"?$h("#tsec").value:"";
  if(kind==="import"&&!targets.length)return say("اختر المقرر اللي بدك تستورد عليه.");
  if(kind==="move"&&(!to||!section))return say("اختر المقرر والقسم اللي بدك تنقل عليه.");
  const question=kind==="del"?"حذف من «"+courseName(from)+"»:\n"+names+"\n\n⚠️ بينحذف معها ما قدّمه الطلاب ودرجاتهم. متأكد؟"
   :kind==="import"?"استيراد:\n"+names+"\n\nمن «"+courseName(from)+"» إلى:\n"+targets.map(courseName).join("\n")+"\n\nمشاركات الطلاب ودرجاتهم ما بتنتقل."
   :"نقل:\n"+names+"\n\nإلى «"+courseName(to)+"»."+(to===from?"":"\n\n⚠️ منشورات الطلاب وتسليماتهم ودرجاتهم ما بتنتقل، وبتنحذف مع الأصل.");
  if(!await ask(question))return;
  toolBusy=true;keepAwake(true);const lines=[];
  try{
   if(kind==="del")for(const x of items){say("جارٍ حذف «"+x.name+"»…");try{await deleteCm(from,x.id);lines.push("✅ انحذف: "+x.name)}catch(err){lines.push("🔴 تأكد يدويًا: "+x.name+" — "+err.message)}}
   else if(kind==="import")for(const t of targets){say("جارٍ الاستيراد إلى «"+courseName(t)+"»… خليك على هاي الشاشة.");
    try{const r=await importInto(from,t,state,ids),n=Object.keys(r.made).length;
     lines.push((n===ids.length?"✅ ":"🔴 ")+courseName(t)+": ظهر "+n+" من "+ids.length+(n===ids.length?"":" — افحص المقرر قبل ما تعيد. "+r.problem))}
    catch(err){lines.push("🔴 "+courseName(t)+": "+err.message)}}
   else for(const x of items){say("جارٍ نقل «"+x.name+"»… خليك على هاي الشاشة.");
    try{if(to===from)await moveCm(to,x.id,section);
     else{const r=await importInto(from,to,state,[x.id]),copy=r.made[x.id];
      if(!copy)throw Error("النسخة ما ظهرت، فالأصل ما انحذف. "+r.problem);
      try{await moveCm(to,copy.id,section)}catch(err){throw Error("انعملت نسخة بس "+err.message+"، فالأصل ما انحذف.")}
      try{await deleteCm(from,x.id)}catch(err){throw Error("انتقلت النسخة، بس الأصل ما انحذف: "+err.message)}}
     lines.push("✅ انتقل: "+x.name)}catch(err){lines.push("🔴 "+x.name+": "+err.message)}}
  }finally{toolBusy=false;keepAwake(false)}
  if(src.isConnected)showTool(kind,lines.join("\n"),from)}}
async function refreshForms(){
 const say=t=>{const e=$h("#ttforms");if(e)e.textContent=t};
 if(!read(mine("cache"),null))return say("لازم «مزامنة» مرة وحدة أولًا.");
 if(filling)return say("القراءة شغالة، استنى شوي.");filling=true;keepAwake(true);
 try{const failed=await saveForms(say);say(failed?"انحفظت، ما عدا "+failed+" نوع.":"✅ انحفظت خيارات الأنواع.")}catch(e){say("❌ "+e.message)}
 filling=false;keepAwake(false)}
/* ---------- التقارير ---------- */
let reportBusy=false,reportNote="",rf={period:"all",q:"",chip:"",type:"last",week:"",subject:"",group:"",open:""};
const arNum=n=>Number(n).toLocaleString("ar-EG");
const dayStr=ms=>new Date(ms).toLocaleString("ar-EG",{year:"numeric",month:"numeric",day:"numeric",hour:"numeric",minute:"2-digit"});
const schoolStart=()=>read(mine("yearstart"),"2026-09-01");
// "اللغة العربية-السابع الأساسي-الشعبة 1 [SC-…]" ← المادة والصف والشعبة
function courseParts(name){
 const p=String(name).replace(/\[[^\]]*\]/g,"").split(/\s*[-–]\s*/).map(x=>x.trim()).filter(Boolean);
 if(p.length<2)return{subject:String(name),group:String(name)};
 const sec=p.slice(2).join(" ").replace(/الشعبة|شعبة/g,"").trim();
 return{subject:p[0],group:(p[1].replace(/الأساسي|الاساسي/g,"").trim()+" "+sec).trim()}}
const tile=(n,label,color)=>'<div style="background:#fff;border:1px solid #e1def0;border-radius:12px;padding:10px 2px;text-align:center"><b style="font-size:20px;color:'+(color||"#221f3a")+'">'+n+'</b><div style="font-size:12px;color:#6a6787">'+label+"</div></div>";
const tiles=list=>'<div style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-bottom:10px">'+list.join("")+"</div>";
const chip=(label,attr,on)=>'<button type="button" '+attr+' style="padding:9px 13px;margin:0 0 6px 6px;border-radius:20px;border:1px solid #cfcbe4;font:inherit;font-size:14px;'+(on?"background:#3b3486;color:#fff":"background:#fff;color:#221f3a")+'">'+label+"</button>";
const bar=pct=>'<div style="height:9px;border-radius:6px;background:#c24436;overflow:hidden;margin:6px 0"><div style="height:9px;width:'+pct+'%;background:#1c8a64"></div></div>';
const rcard=inner=>'<div style="background:#fff;border:1px solid #e1def0;border-radius:14px;padding:12px;margin-bottom:8px">'+inner+"</div>";
const pctOf=(a,b)=>b?Math.round(a*100/b):0;
const exportBar=()=>'<div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px;position:sticky;bottom:0;background:#f6f5fb;padding:8px 0">'+[["xlsx","⬇️ Excel"],["pdf","⬇️ PDF"],["share","🔗 مشاركة"]].map(([f,l])=>'<button type="button" data-ex="'+f+'" style="padding:13px 2px;border:0;border-radius:12px;background:#3b3486;color:#fff;font:inherit">'+l+"</button>").join("")+"</div>";
function exportData(data,format){
 if(!app.exportReport)return flash("حدّث التطبيق عشان يشتغل التصدير.");
 data.name+=" - "+iso(new Date());app.exportReport(JSON.stringify(data),format)}
const rsay=t=>{const e=$h("#rm");if(e)e.textContent=t};
/* جلب آخر دخول للطلاب والمعلمين */
async function enrolled(token,id){
 const q=new URLSearchParams({wstoken:token,wsfunction:"core_enrol_get_enrolled_users",moodlewsrestformat:"json",courseid:id,"options[0][name]":"userfields","options[0][value]":"id,fullname,roles,lastaccess,lastcourseaccess"});
 const j=await(await fetch(root+"/webservice/rest/server.php",{method:"POST",body:q})).json();
 if(!Array.isArray(j))throw Error(j.message||"خطأ من المنصة");return j}
async function syncAccess(){
 if(window.TT_OFFLINE)return notYet();if(reportBusy||syncing||publishing)return rsay("في عملية شغالة، استنى تخلص.");
 const c=read(mine("cache"),null),key=mine("access");if(!c)return rsay("اعمل «مزامنة» من الصفحة الرئيسية أولًا.");
 reportBusy=true;keepAwake(true);
 try{const token=await getToken();if(!token)throw Error("ما قدرت أدخل خدمة البيانات بالمنصة. افحص كلمة المرور المحفوظة.");
  const courses=[],teachers={},failedC=[];let n=0,seen=false;
  for(const course of c.courses){rsay("قراءة الدخول: "+(++n)+" من "+c.courses.length+" — خلي التطبيق مفتوح.");
   try{const users=await enrolled(token,course.id),students=[];
    for(const u of users){const roles=(u.roles||[]).map(r=>r.shortname).join(" ");if(u.lastcourseaccess||u.lastaccess)seen=true;
     if(/student/i.test(roles))students.push([String(u.id),u.fullname,(u.lastcourseaccess||0)*1000]);
     else if(/teacher/i.test(roles)){const t=teachers[u.id]||(teachers[u.id]={name:u.fullname,last:0,courses:[]});t.last=Math.max(t.last,(u.lastaccess||u.lastcourseaccess||0)*1000);t.courses.push([course.name,(u.lastcourseaccess||0)*1000])}}
    courses.push({id:course.id,name:course.name,students})}catch{failedC.push(course.name)}}
  if(!courses.length)throw Error("ما قدرت أقرأ أي مقرر.");
  if(!seen)throw Error("المنصة ما بتعطي تاريخ آخر دخول لهذا الحساب.");
  write(key,{at:Date.now(),courses,teachers:Object.values(teachers),failed:failedC});reportNote=""
 }catch(e){reportNote="❌ "+e.message}
 reportBusy=false;keepAwake(false);if($h("#rsync"))$h("#rsync").dataset.kind==="access"?showAccess():showActivity()}
const reportHead=(data,kind)=>'<button type="button" id="rsync" data-kind="'+kind+'" style="width:100%;padding:13px;border:0;border-radius:12px;background:#0f7b55;color:#fff;font:inherit;margin-bottom:8px">🔄 مزامنة</button><p id="rm" role="status" style="margin:4px 0 10px;color:#6a6787">'+esc(reportNote||(data?"🕒 آخر مزامنة: "+dayStr(data.at)+(data.failed&&data.failed.length?" · "+data.failed.length+" مقرر ما انقرأ":""):"ما في تقرير محفوظ. اضغط «مزامنة»."))+"</p>";
const keepFocus=(id,fn)=>{const e=$h(id);if(e)e.oninput=()=>{const pos=e.selectionStart;rf.q=e.value;fn();const n=$h(id);n.focus();n.setSelectionRange(pos,pos)}};
/* الدخول إلى مودل */
function accessModel(data){
 const now=Date.now(),since=rf.period==="year"?new Date(schoolStart()+"T00:00:00").getTime():rf.period==="30"?now-30*864e5:1;
 const all={},groups={};
 for(const c of data.courses){const{subject,group}=courseParts(c.name),g=groups[group]||(groups[group]={name:group,students:{},subjects:{},courses:[]});g.courses.push(c.name);
  const s=g.subjects[subject]||(g.subjects[subject]={n:0,in:0});
  for(const[id,name,at]of c.students){for(const map of[all,g.students]){const x=map[id]||(map[id]={name,last:0,group});x.last=Math.max(x.last,at)}s.n++;if(at>=since)s.in++}}
 const list=Object.values(all),entered=list.filter(x=>x.last>=since).length;
 return{since,total:list.length,entered,risk:list.filter(x=>x.last<now-14*864e5),groups:Object.values(groups).map(g=>{const st=Object.values(g.students);return Object.assign(g,{list:st,in:st.filter(x=>x.last>=since).length})}).sort((a,b)=>a.name.localeCompare(b.name,"ar",{numeric:true}))}}
function showAccess(){
 const data=read(mine("access"),null),head=reportHead(data,"access");
 if(!data){panel("الدخول إلى مودل",head);return wireReport()}
 const m=accessModel(data),q=norm(rf.q);
 const shown=m.groups.filter(g=>!q||norm(g.name+" "+g.courses.join(" ")).includes(q)||g.list.some(x=>norm(x.name).includes(q)));
 const names=list=>list.map(x=>esc(x.name)+' <small style="color:#6a6787">'+(x.last?"آخر دخول "+dayStr(x.last):"ما دخل أبدًا")+"</small>").join("<br>");
 panel("الدخول إلى مودل",head
  +tiles([tile(arNum(m.total),"الطلاب"),tile(arNum(m.entered),"دخلوا","#1c8a64"),tile(arNum(m.total-m.entered),"لم يدخلوا","#c24436"),tile(arNum(pctOf(m.entered,m.total))+"٪","النسبة","#1d63b8")])+bar(pctOf(m.entered,m.total))
  +'<button type="button" data-open="risk" style="width:100%;padding:12px;border:1px solid #efb9b3;border-radius:12px;background:#fdeae8;color:#a3261b;font:inherit;margin-bottom:8px">⚠️ طلاب في خطر ('+arNum(m.risk.length)+") — ما دخلوا ولا مقرر من أسبوعين</button>"
  +(rf.open==="risk"?rcard(names(m.risk.slice().sort((a,b)=>a.group.localeCompare(b.group,"ar",{numeric:true}))).replace(/^$/,"ما في.")):"")
  +[["all","أي وقت"],["year","من بداية العام"],["30","آخر ٣٠ يومًا"]].map(([v,l])=>chip(l,'data-period="'+v+'"',rf.period===v)).join("")
  +(rf.period==="year"?'<label>بداية العام الدراسي<input type="date" id="ryear" value="'+esc(schoolStart())+'" '+field+"></label>":"")
  +'<input id="rq" placeholder="بحث بالاسم أو الشعبة أو المقرر" value="'+esc(rf.q)+'" '+field+">"
  +shown.map(g=>{const out=g.list.filter(x=>x.last<m.since||(q&&norm(x.name).includes(q))),open=rf.open===g.name;
    return rcard('<button type="button" data-open="'+esc(g.name)+'" style="display:flex;justify-content:space-between;width:100%;border:0;background:none;padding:0;font:inherit;color:inherit"><b>'+esc(g.name)+'</b><b style="color:#0f7b55">'+arNum(pctOf(g.in,g.list.length))+"٪ "+(open?"▲":"▼")+"</b></button>"+bar(pctOf(g.in,g.list.length))
     +'<small style="color:#6a6787">دخلوا '+arNum(g.in)+" من "+arNum(g.list.length)+" • لم يدخلوا "+arNum(g.list.length-g.in)+'</small><div style="margin-top:6px">'+Object.entries(g.subjects).map(([s,v])=>'<span style="display:inline-block;background:#f1f0fa;border-radius:10px;padding:3px 9px;margin:0 0 5px 5px;font-size:13px">'+esc(s)+" "+arNum(pctOf(v.in,v.n))+"٪</span>").join("")+"</div>"
     +(open?'<div style="border-top:1px solid #eee;padding-top:6px">'+(names(out)||"الكل دخلوا.")+"</div>":""))}).join("")
  +exportBar());
 wireReport(showAccess,()=>({name:"تقرير الدخول إلى مودل",title:"تقرير الدخول إلى مودل",subtitle:"الطلاب "+m.total+" • دخلوا "+m.entered+" • لم يدخلوا "+(m.total-m.entered),columns:["الشعبة","الطالب","آخر دخول","دخل"],
  rows:shown.flatMap(g=>g.list.map(x=>[g.name,x.name,x.last?dayStr(x.last):"ما دخل",x.last>=m.since?"نعم":"لا"])),
  cards:shown.map(g=>({head:g.name+" — "+pctOf(g.in,g.list.length)+"٪",lines:["دخلوا "+g.in+" من "+g.list.length,Object.entries(g.subjects).map(([s,v])=>s+" "+pctOf(v.in,v.n)+"٪").join(" • ")],other:g.list.filter(x=>x.last<m.since).length?"لم يدخلوا: "+g.list.filter(x=>x.last<m.since).map(x=>x.name).join("، "):""}))}));
 keepFocus("#rq",showAccess);const y=$h("#ryear");if(y)y.onchange=()=>{write(mine("yearstart"),y.value);showAccess()}}
function wireReport(redraw,data){
 const s=$h("#rsync");if(s)s.onclick=e=>{e.stopPropagation();reportNote="";syncAccess()};
 home.querySelectorAll("[data-period]").forEach(b=>b.onclick=e=>{e.stopPropagation();rf.period=b.dataset.period;redraw()});
 home.querySelectorAll("[data-chip]").forEach(b=>b.onclick=e=>{e.stopPropagation();rf.chip=b.dataset.chip;redraw()});
 home.querySelectorAll("[data-open]").forEach(b=>b.onclick=e=>{e.stopPropagation();rf.open=rf.open===b.dataset.open?"":b.dataset.open;const y=home.scrollTop;redraw();home.scrollTop=y});
 home.querySelectorAll("[data-ex]").forEach(b=>b.onclick=e=>{e.stopPropagation();exportData(data(),b.dataset.ex)})}
/* نشاط المعلمين: آخر دخول والمتابعة الأسبوعية */
const typePick=()=>'<label style="font-weight:bold">التقرير<select id="rtype" '+field+'><option value="last"'+(rf.type==="last"?" selected":"")+'>آخر دخول</option><option value="week"'+(rf.type==="week"?" selected":"")+">المتابعة الأسبوعية</option><option disabled>التغذية الراجعة (قريبًا)</option><option disabled>سجل الأحداث (قريبًا)</option></select></label>";
const wireType=()=>{const t=$h("#rtype");if(t)t.onchange=()=>{rf.type=t.value;rf.chip="";rf.q="";rf.open="";reportNote="";showActivity()}};
const daysAgo=ms=>{const a=new Date();a.setHours(0,0,0,0);const b=new Date(ms);b.setHours(0,0,0,0);return Math.round((a-b)/864e5)};
function showActivity(){
 if(rf.type==="week")return showWeekly();
 const data=read(mine("access"),null),head=typePick()+reportHead(data,"activity");
 if(!data){panel("نشاط المعلمين",head);wireReport();return wireType()}
 const kindOf=t=>!t.last?"old":daysAgo(t.last)<=0?"today":daysAgo(t.last)<=7?"week":"old",badge=t=>!t.last?"ما دخل":daysAgo(t.last)<=0?"اليوم":daysAgo(t.last)===1?"أمس":"منذ "+arNum(daysAgo(t.last))+" يوم";
 const count=k=>data.teachers.filter(t=>kindOf(t)===k).length,q=norm(rf.q);
 const list=data.teachers.filter(t=>(!rf.chip||kindOf(t)===rf.chip)&&(!q||norm(t.name+" "+t.courses.map(c=>c[0]).join(" ")).includes(q))).sort((a,b)=>b.last-a.last);
 panel("نشاط المعلمين",head
  +tiles([tile(arNum(data.teachers.length),"المعلمون"),tile(arNum(count("today")),"دخلوا اليوم","#1c8a64"),tile(arNum(count("week")),"١–٧ أيام"),tile(arNum(count("old")),"أكثر من أسبوع","#c24436")])
  +'<input id="rq" placeholder="بحث باسم المعلم أو المقرر" value="'+esc(rf.q)+'" '+field+">"
  +[["","الكل"],["today","اليوم"],["week","١–٧ أيام"],["old","أكثر من أسبوع"]].map(([v,l])=>chip(l,'data-chip="'+v+'"',rf.chip===v)).join("")
  +list.map(t=>{const open=rf.open===t.name,col=kindOf(t)==="old"?"#a3261b":"#0f7b55";return rcard('<button type="button" data-open="'+esc(t.name)+'" style="display:flex;justify-content:space-between;width:100%;border:0;background:none;padding:0;font:inherit;color:inherit"><b>'+esc(t.name)+'</b><b style="color:'+col+'">'+badge(t)+" "+(open?"▲":"▼")+'</b></button><small style="color:#6a6787">'+arNum(t.courses.length)+" مقررات • آخر دخول "+(t.last?dayStr(t.last):"—")+"</small>"
    +(open?'<div style="border-top:1px solid #eee;margin-top:6px;padding-top:6px">'+t.courses.map(c=>esc(c[0])+'<br><small style="color:#6a6787">'+(c[1]?"دخل المقرر "+dayStr(c[1]):"ما دخل المقرر")+"</small>").join("<br>")+"</div>":""))}).join("")
  +exportBar());
 wireReport(showActivity,()=>({name:"نشاط المعلمين - آخر دخول",title:"نشاط المعلمين — آخر دخول",subtitle:"المعلمون "+list.length,columns:["المعلم","عدد المقررات","آخر دخول","منذ"],rows:list.map(t=>[t.name,t.courses.length,t.last?dayStr(t.last):"",badge(t)]),cards:list.map(t=>({head:t.name,lines:[t.courses.length+" مقررات • آخر دخول "+(t.last?dayStr(t.last):"—")+" ("+badge(t)+")"],other:""}))}));
 wireType();keepFocus("#rq",showActivity)}
/* المتابعة الأسبوعية */
const weekList=c=>{const m={};for(const x of c.courses)for(const s of x.sections)if(s.n>0&&!m[s.n])m[s.n]=s.t;return Object.entries(m).map(([n,t])=>[+n,t]).sort((a,b)=>a[0]-b[0])};
async function courseEvents(id){
 const q=new URLSearchParams({id,chooselog:1,logreader:"logstore_standard",download:"csv",lang:"en"});
 const r=await get(root+"/report/log/index.php?"+q),data=parseCSV(r.text),head=data[0]||[];
 const iD=head.findIndex(h=>/^description$/i.test(h)),iN=head.findIndex(h=>/^user full name$/i.test(h));
 if(!r.ok||iD<0)throw Error("ما إلك صلاحية عرض السجلات");
 return data.slice(1).map(row=>{const d=String(row[iD]||"");return{d,who:row[iN],user:(d.match(/user with id '(\d+)'/)||[])[1],cm:(d.match(/course module id '(\d+)'/)||[])[1]}}).filter(x=>x.cm)}
async function wsCall(token,fn,params){
 const q=new URLSearchParams(Object.assign({wstoken:token,wsfunction:fn,moodlewsrestformat:"json"},params));
 const j=await(await fetch(root+"/webservice/rest/server.php",{method:"POST",body:q})).json();
 if(!j||j.exception)throw Error((j&&j.message)||"خطأ من المنصة");return j}
// submissions waiting and graded for the assignments of one week
async function grading(token,courseid,cms){
 const all=await wsCall(token,"mod_assign_get_assignments",{"courseids[0]":courseid});
 const ids=(all.courses||[]).flatMap(c=>c.assignments||[]).filter(a=>cms.includes(String(a.cmid))).map(a=>a.id);
 if(!ids.length)return{sent:0,done:0};
 const params={};ids.forEach((id,i)=>params["assignmentids["+i+"]"]=id);
 const subs=await wsCall(token,"mod_assign_get_submissions",params),marks=await wsCall(token,"mod_assign_get_grades",params);
 let sent=0,done=0;
 for(const a of subs.assignments||[]){const graded=new Set((((marks.assignments||[]).find(x=>x.assignmentid===a.assignmentid)||{}).grades||[]).filter(g=>+g.grade>=0&&g.grade!=="").map(g=>g.userid));
  for(const s of a.submissions||[])if(s.status==="submitted"){sent++;if(graded.has(s.userid))done++}}
 return{sent,done}}
function weekRow(course,cms,events,students,mark){
 const ids=cms.map(x=>x.id),of=m=>cms.filter(x=>x.module===m),row={name:course.name,total:cms.length,forum:of("forum").length,assign:of("assign").length,quiz:of("quiz").length,
  other:cms.filter(x=>!["forum","assign","quiz","label"].includes(x.module)).map(x=>x.name),posts:null,acts:null,who:[],sent:mark?mark.sent:null,done:mark?mark.done:null};
 if(events){const who={},seen=new Set();row.posts=0;row.acts=0;
  const add=(e,k)=>{const w=who[e.who]||(who[e.who]={"أنشأ":0,"موضوع":0,"رد":0,"صحّح":0});w[k]++};
  for(const e of events){if(!ids.includes(e.cm))continue;const student=students.has(e.user);let m;
   if(student){if(/has created the (discussion|post)|has submitted the (submission|attempt)/.test(e.d))row.acts++;continue}
   if(/created the '\w+' activity/.test(e.d))add(e,"أنشأ");
   else if(/has created the discussion/.test(e.d)){row.posts++;add(e,"موضوع")}
   else if(/has created the post/.test(e.d))add(e,"رد");
   else if(m=e.d.match(/has graded the submission (?:with id )?'?(\d+)/)){if(!seen.has(m[1])){seen.add(m[1]);add(e,"صحّح")}}}
  row.who=Object.entries(who).map(([n,w])=>[n,Object.entries(w).filter(x=>x[1]).map(x=>x[0]+" "+x[1]).join("، ")])}
 return row}
const hasWork=r=>r.assign+r.quiz>0;
const gradeOk=r=>hasWork(r)&&r.sent!==null&&r.done>=r.sent;
const score=r=>(r.forum?1:0)+(r.posts?1:0)+(hasWork(r)?1:0)+(gradeOk(r)?1:0);
async function readWeek(){
 if(window.TT_OFFLINE)return notYet();if(reportBusy||syncing||publishing)return rsay("في عملية شغالة، استنى تخلص.");
 const c=read(mine("cache"),null),key=mine("weekly"),week=+rf.week;
 const chosen=c.courses.filter(x=>{const p=courseParts(x.name);return(!rf.subject||p.subject===rf.subject)&&(!rf.group||p.group===rf.group)});
 reportBusy=true;keepAwake(true);
 try{const token=await getToken(),rows=[],failedC=[];let n=0,noLog=0,noGrade=0;
  for(const course of chosen){rsay("قراءة الأسبوع: "+(++n)+" من "+chosen.length+" — خلي التطبيق مفتوح.");
   try{const st=await courseState(course.id),sec=st.sections.find(s=>s.n===week),cms=sec?st.cms.filter(x=>x.section===sec.id):[];
    let events=null,mark=null,students=new Set();
    if(cms.length){try{events=await courseEvents(course.id)}catch{noLog++}
     if(token){try{students=new Set((await enrolled(token,course.id)).filter(u=>(u.roles||[]).some(r=>/student/i.test(r.shortname))).map(u=>String(u.id)))}catch{}
      try{mark=await grading(token,course.id,cms.filter(x=>x.module==="assign").map(x=>x.id))}catch{noGrade++}}else noGrade++;
     if(events&&!students.size)events=null}
    else{events=[];mark={sent:0,done:0}}
    rows.push(weekRow(course,cms,events,students,mark))}catch{failedC.push(course.name)}}
  if(!rows.length)throw Error("ما قدرت أقرأ أي مقرر.");
  const all=read(key,{});all[week]={at:Date.now(),rows,failed:failedC,noLog,noGrade};write(key,all);reportNote=""
 }catch(e){reportNote="❌ "+e.message}
 reportBusy=false;keepAwake(false);if($h("#rweek"))showWeekly()}
function showWeekly(){
 const c=read(mine("cache"),null);
 if(!c){panel("نشاط المعلمين",typePick()+"<p>اعمل «مزامنة» من الصفحة الرئيسية أولًا.</p>");return wireType()}
 const weeks=weekList(c);if(!weeks.some(w=>w[0]===+rf.week))rf.week=read(mine("lastweek"),weeks[0]&&weeks[0][0]);
 const title=(weeks.find(w=>w[0]===+rf.week)||[0,""])[1],parts=c.courses.map(x=>courseParts(x.name));
 const uniq=k=>[...new Set(parts.map(p=>p[k]))].sort((a,b)=>a.localeCompare(b,"ar",{numeric:true}));
 const sel=(id,label,first,list,cur)=>'<label style="font-weight:bold">'+label+'<select id="'+id+'" '+field+">"+(first?'<option value="">'+first+"</option>":"")+list.map(([v,l])=>'<option value="'+esc(v)+'"'+(String(v)===String(cur)?" selected":"")+">"+esc(l)+"</option>").join("")+"</select></label>";
 const data=read(mine("weekly"),{})[rf.week];
 const rows=data?data.rows.filter(r=>{const p=courseParts(r.name);return(!rf.subject||p.subject===rf.subject)&&(!rf.group||p.group===rf.group)}):[];
 const tests={"":()=>true,forum:r=>!r.forum,work:r=>!hasWork(r),grade:r=>r.sent!==null&&r.done<r.sent},shown=rows.filter(tests[rf.chip]||tests[""]);
 const sent=rows.reduce((n,r)=>n+(r.sent||0),0),done=rows.reduce((n,r)=>n+(r.done||0),0),yes=v=>v===null?"؟":v?"✓":"✗";
 const line=r=>"منتدى "+yes(!!r.forum)+" • منشور "+yes(r.posts===null?null:r.posts>0)+(r.posts?" ("+r.posts+")":"")+" • اختبار "+(r.quiz?"✓":"✗")+" • واجب "+(r.assign?"✓"+(r.assign>1?" ×"+r.assign:""):"✗")+(r.sent===null?" • التصحيح ؟":r.sent?" • التصحيح "+r.done+" من "+r.sent:"");
 panel("نشاط المعلمين",typePick()
  +sel("rweek","الأسبوع","",weeks,rf.week)+'<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">'+sel("rsubject","المادة","كل المواد",uniq("subject").map(x=>[x,x]),rf.subject)+sel("rgroup","الصف والشعبة","كل الصفوف",uniq("group").map(x=>[x,x]),rf.group)+"</div>"
  +'<button type="button" id="rread" style="width:100%;padding:13px;border:0;border-radius:12px;background:#0f7b55;color:#fff;font:inherit">📊 '+(data?"إعادة قراءة الأسبوع":"قراءة الأسبوع")+'</button><p id="rm" role="status" style="color:#6a6787">'+esc(reportNote||(data?"🕒 آخر تقرير: "+dayStr(data.at)+(data.noLog?" · سجلات "+data.noLog+" مقرر ما انقرأت":"")+(data.noGrade?" · تصحيح "+data.noGrade+" مقرر ما انقرأ":"")+(data.failed.length?" · "+data.failed.length+" مقرر ما انقرأ":""):"ما في تقرير محفوظ لهذا الأسبوع."))+"</p>"
  +(data?tiles([tile(arNum(rows.length),"مقررًا"),tile(arNum(rows.filter(r=>r.forum).length),"فيها منتدى","#1c8a64"),tile(arNum(rows.filter(hasWork).length),"فيها واجب أو اختبار"),tile(sent?arNum(pctOf(done,sent))+"٪":"—","التصحيح","#1d63b8")])
   +[["","الكل"],["forum","ينقصه منتدى"],["work","ينقصه واجب"],["grade","تصحيح ناقص"]].map(([v,l])=>chip(l+" "+arNum(rows.filter(tests[v]).length),'data-chip="'+v+'"',rf.chip===v)).join("")
   +shown.map(r=>{const open=rf.open===r.name,n=score(r),col=n===4?"#0f7b55":n>=2?"#9a6b00":"#a3261b";return rcard('<button type="button" data-open="'+esc(r.name)+'" style="display:flex;justify-content:space-between;gap:8px;width:100%;border:0;background:none;padding:0;font:inherit;color:inherit;text-align:right"><b>'+esc(r.name)+'</b><b style="color:'+col+';white-space:nowrap">'+arNum(n)+"/"+arNum(4)+" "+(open?"▲":"▼")+'</b></button><small style="color:#6a6787">'+esc(line(r))+"</small>"
     +(open?'<div style="border-top:1px solid #eee;margin-top:6px;padding-top:6px">عدد النشاطات: '+arNum(r.total)+"<br>تفاعلات الطلاب: "+(r.acts===null?"؟":arNum(r.acts))+"<br>من قام بها: "+(r.who.map(w=>"<b>"+esc(w[0])+"</b>: "+esc(w[1])).join("<br>")||"—")+(r.other.length?'<br><span style="color:#9a6b00">أخرى: '+esc(r.other.join("، "))+"</span>":"")+"</div>":""))}).join("")
   +exportBar():""));
 $h("#rweek").onchange=e=>{rf.week=+e.target.value;write(mine("lastweek"),rf.week);reportNote="";showWeekly()};
 $h("#rsubject").onchange=e=>{rf.subject=e.target.value;showWeekly()};$h("#rgroup").onchange=e=>{rf.group=e.target.value;showWeekly()};
 $h("#rread").onclick=e=>{e.stopPropagation();reportNote="";write(mine("lastweek"),+rf.week);readWeek()};
 wireType();
 wireReport(showWeekly,()=>({name:"تقرير أسبوعي - "+title,title:"التقرير الأسبوعي للمقررات",subtitle:title+" • "+(rf.subject||"كل المواد")+" • "+(rf.group||"كل الصفوف"),
  columns:["المقرر","العلامة من 4","منتدى","عدد المنشورات","اختبار","واجبات","التسليمات","المصحّح","النشاطات","تفاعلات الطلاب","من قام بها","أخرى"],
  rows:shown.map(r=>[r.name,score(r),r.forum?"نعم":"لا",r.posts===null?"؟":r.posts,r.quiz?"نعم":"لا",r.assign,r.sent===null?"؟":r.sent,r.done===null?"؟":r.done,r.total,r.acts===null?"؟":r.acts,r.who.map(w=>w[0]+": "+w[1]).join(" | "),r.other.join("، ")]),
  cards:shown.map(r=>({head:r.name+"  ("+score(r)+"/4)",lines:[line(r)+" • النشاطات "+r.total+(r.acts===null?"":" • تفاعلات الطلاب "+r.acts)].concat(r.who.map(w=>w[0]+": "+w[1])),other:r.other.length?"أخرى: "+r.other.join("، "):""}))}))}
function featureClick(g,u){
 if(g==="access"){rf.q="";rf.open="";reportNote="";showAccess()}else if(g==="activity"){rf.q="";rf.open="";rf.chip="";reportNote="";showActivity()}else if(g==="soon")flash("قريبًا، بعد ما نتفق على تفاصيلها.");else if(g==="forms")refreshForms();else if(g==="sync")sync();else if(g==="settings")showSettings();
 else if(g==="passwords")showPasswords();else if(g==="pwrole"){pwRole=u;showPasswords()}else if(g==="supportopen"){location.href=root+"/enrol/emis/password_support.php"}else if(g==="pwpick")showPerson(u);
 else if(g==="pwback")showPasswords();else if(g==="pwindex")sync()
 
 else if(g==="prep"){showPrep();prepAlert()}else if(g==="call"){visibleCourses().forEach(i=>i.checked=true);fillForums()}else if(g==="cnone"){home.querySelectorAll("#cl input").forEach(i=>i.checked=false);fillForums()}else if(g==="obsave")saveDraft();else if(g==="qadd"){readQuiz();quizQ.push(newQuestion());drawQuiz()}else if(g==="wsave")runSections(()=>$h("#wm"));
 else if(g==="tpltoggle"){const e=$h("#tpls");e.style.display=e.style.display==="none"?"block":"none"}
 else if(g==="obinfo"){sheet('<p style="margin:0">🟠 <b>بانتظار النشر:</b> محفوظ على الجوال.<br>🟢 <b>نُشر:</b> تأكد البرنامج إنه انضاف للمقرر.<br>🔴 <b>تأكد يدويًا:</b> افحص المقرر قبل ما تعيد، عشان ما يتكرر.</p>'+btn("تمام","sok",true));popup.querySelector("#sok").onclick=closePopup}
 else if(g==="kindpick")chooser();else if(g==="publish")publish();
 else if(g==="obdel")ask("حذف من صندوق النشر؟").then(ok=>{if(ok){const v=outbox();v.splice(+u,1);saveOutbox(v);showPrep()}});
 else if(g==="tplsave"){const d=draftFromForm();if(!d.name)return $h("#pm").textContent="اكتب الاسم أولًا.";d.courses=[];d.files=[];write("templates",[...read("templates",[]),d]);$h("#pm").textContent="انحفظ النموذج."}
 else if(g==="tpluse")showPrep(read("templates",[])[+u]);
 else if(g==="tpldel"){const v=read("templates",[]);v.splice(+u,1);write("templates",v);showPrep()}
 else if(g==="copyto"){const d=draftFromForm();if(!d.name)return $h("#pm").textContent="اكتب الاسم أولًا.";const k="outbox:"+u,c=read("cache:"+u,null);if(!c)return $h("#pm").textContent="هذا المعلم ما عمل مزامنة بعد.";d.courses=[];const list=read("templates",[]);write("templates",[...list,d]);$h("#pm").textContent="انحفظ كنموذج: بدّل للحساب التاني، واضغط «استخدام» واختر مقرراته."}
 else if(g==="retry"){if(app.retrySignIn)app.retrySignIn();else location.href=root+"/"}
 else return false;return true}
const resume=read("resume",null);if(resume)write("resume",null);
$("ttx").textContent="رجوع";$("ttx").onclick=()=>{box.style.display="none";showHome()};
const restore=()=>{if(resume&&resume.screen==="prep")showPrep(resume.draft);else if(resume&&resume.screen==="settings")showSettings();else showHome()};
if(window.TT_OFFLINE)showHome();else{
mark("site");fetchName().then(n=>{const el=$h("#ttfull");if(n&&el)el.textContent=n});
if(app.startHome&&app.startHome())restore();else if(/\/my\/?(index\.php)?$/.test(location.pathname)||location.href.replace(/\/(index\.php)?$/,"")===root)showHome();
if(app.ready)app.ready();
if(read("auto",false))publish()}
$("ttr").onclick=()=>sync();$("ttf").onchange=$("ttt").onchange=render;
$("ttc").onclick=()=>{const cell=v=>{v=String(v??"");if(/^[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
 window.TTApp.share([["المعلم","المساق","النشاط","النوع","التاريخ"],...filtered().map(r=>[r.who,r.course,r.name,typeName(r.type),r.time])].map(r=>r.map(cell).join(",")).join("\r\n"))};
})();
