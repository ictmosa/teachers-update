// v=12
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
const box=document.createElement("div");box.dir="rtl";
box.style.cssText="position:fixed;top:0;left:0;right:0;bottom:64px;z-index:99999;background:#fff;color:#1d2733;overflow:auto;padding:16px;display:none";
box.innerHTML='<style>#tt table{border-collapse:collapse;width:100%}#tt td,#tt th{border:1px solid #ccd5dc;padding:6px;text-align:right}#tt button,#tt input{padding:7px;margin:3px}</style><div id="tt"><button id="ttx">إغلاق</button><h2>متابعة المعلمين</h2><label>من <input type="date" id="ttf"></label><label>إلى <input type="date" id="ttt"></label><button id="ttr">مزامنة</button><button id="ttc">مشاركة التقرير</button><p id="ttm" role="status"></p><div id="tto"></div></div>';
const nav=document.createElement("div");nav.dir="rtl";
nav.style.cssText="position:fixed;bottom:0;left:0;right:0;height:64px;z-index:100000;background:#fff;border-top:1px solid #e1def0;display:flex";
nav.innerHTML=[["home","🏠","الرئيسية"],["site","🎓","مودل"],["settings","⚙️","الإعدادات"]].map(([t,i,l])=>'<button data-tab="'+t+'" style="flex:1;border:0;background:none;color:#221f3a;font-size:13px"><span style="display:block;font-size:20px">'+i+"</span>"+l+"</button>").join("");
document.body.style.paddingBottom="72px";
const home=document.createElement("div");home.dir="rtl";
home.style.cssText="position:fixed;top:0;left:0;right:0;bottom:64px;z-index:99999;background:#f6f5fb;color:#221f3a;overflow:auto;display:none";
document.body.append(home,box,nav);
const groups=[
 ["التحضير والنشر","#b4531a",[["📤","التحضير دون اتصال","prep"],["💬","الرسائل","/message/index.php"],["🌐","الموقع الكامل","site"]]],
 ["المتابعة","#0f7b55",[["👩‍🏫","نشاط المعلمين","report"],["🗓️","ملخص الأسبوع","week"],["📚","مقرراتي","courses"]]],
 ["الحسابات","#3b3486",[["🔑","كلمة المرور","passwords"],["🔔","الإشعارات","/message/output/popup/notifications.php"]]]];
function header(title,back){return'<div style="background:#3b3486;color:#fff;padding:18px 16px;display:flex;justify-content:space-between;align-items:center"><b style="font-size:21px">'+title+"</b>"+(back?'<button data-go="home" style="padding:8px 14px;border:0;border-radius:8px">رجوع</button>':"")+"</div>"}
function showHome(){
 box.style.display="none";mark("home");
 home.innerHTML=header("متابعة المعلمين")+'<div style="padding:4px 14px 30px">'+"<div style='margin-top:14px'>"+updateCard()+accountCard()+"</div>"+groups.map(([t,color,items])=>'<h3 style="color:'+color+';margin:18px 0 8px">'+t+'</h3><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">'+items.map(([icon,label,go])=>'<button data-go="'+go+'" style="background:#fff;color:#221f3a;border:1px solid #e1def0;border-radius:16px;padding:14px 4px;font-size:14px;min-height:96px"><span style="font-size:28px;display:block;margin-bottom:6px">'+icon+"</span>"+label+"</button>").join("")+"</div>").join("")+"</div>";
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
 if(!force){const saved=fullName();if(saved)return saved}
 let name="";
 try{const token=await getToken();if(token){const q=new URLSearchParams({wstoken:token,wsfunction:"core_webservice_get_site_info",moodlewsrestformat:"json"});name=(await(await fetch(root+"/webservice/rest/server.php",{method:"POST",body:q})).json()).fullname||""}}catch{}
 if(!name)try{const r=await get(root+"/user/profile.php"),d=new DOMParser().parseFromString(r.text,"text/html"),h=d.querySelector(".page-header-headings h1,#page-header h1"),t=(d.title||"").split("|")[0];name=(h&&h.textContent.trim())||(t.includes(":")?t.split(":")[0].trim():"")}catch{}
 if(name){myName=name;if(app.setName)app.setName(name)}
 return name}
const card=(title,body)=>'<div style="background:#fff;border:1px solid #e1def0;border-radius:14px;padding:14px;margin-bottom:12px"><b>'+title+"</b>"+body+"</div>";
const action=(label,go,user)=>'<button data-go="'+go+'"'+(user===undefined?"":' data-user="'+esc(user)+'"')+' style="padding:9px 14px;margin:8px 0 0 8px;border:0;border-radius:10px;background:#3b3486;color:#fff">'+label+"</button>";
function showSettings(){
 mark("settings");box.style.display="none";
 let list=[];try{list=app.accountList?JSON.parse(app.accountList()):[]}catch{}
 const me=list.find(a=>a.active);
 const others=list.filter(a=>!a.active).map(a=>'<div style="border-top:1px solid #eee;margin-top:10px;padding-top:6px">'+esc(a.n||a.u)+"<br>"+action("دخول","switch",a.u)+action("حذف","remove",a.u)+"</div>").join("");
 home.innerHTML=header("الإعدادات")+'<div style="padding:14px">'
 +card("المعلم الحالي",'<p id="ttname">'+esc((me&&me.n)||myName||(me&&me.u)||"…")+"</p>")
 +(app.accountList?card("التبديل بين المعلمين",others+"<div>"+action("+ إضافة معلم","switch","")+action("نسيان كل الحسابات","forget")+"</div>"):card("التبديل بين المعلمين","<p>ثبّت آخر نسخة من التطبيق لتفعيل هاي الميزة.</p>"))
 +card("رابط المنصة المحفوظ",'<p dir="ltr" style="word-break:break-all">'+esc((app.site&&app.site())||root)+"</p>"+action("تغيير الرابط","change"))
 +card("التحديث",'<p id="ttup" role="status">نسخة الشاشات: 12</p>'+(app.checkUpdate?action("فحص التحديث","update"):""))
 +updateCard()+"</div>";
 home.style.display="block";
 fetchName().then(n=>{const el=home.querySelector("#ttname");if(n&&el)el.textContent=n})}
window.__ttUpdate=m=>{const el=home.querySelector("#ttup");if(el)el.textContent=m};
nav.onclick=e=>{const b=e.target.closest("button");if(!b)return;const t=b.dataset.tab;
 if(t==="home")showHome();else if(t==="settings")showSettings();else{home.style.display="none";box.style.display="none";mark("site")}};
home.onclick=e=>{const b=e.target.closest("button");if(!b)return;const g=b.dataset.go,u=b.dataset.url;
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
const panel=(title,body)=>{box.style.display="none";home.innerHTML=header(title,!window.TT_OFFLINE)+'<div style="padding:14px">'+body+"</div>";home.style.display="block";home.scrollTop=0};
const field='style="width:100%;box-sizing:border-box;padding:11px;margin:4px 0 10px;border:1px solid #cfcbe4;border-radius:10px;font:inherit;background:#fff;color:#221f3a"';
const doc=t=>new DOMParser().parseFromString(t,"text/html");
async function page(path){const r=await fetch(root+path);const text=await r.text();if(/\/login\/index\.php/.test(r.url))throw Error("انتهت الجلسة. أعد تسجيل الدخول.");if(!r.ok)throw Error("المنصة رفضت فتح الصفحة (صلاحيات أو رابط غير موجود).");return{d:doc(text),url:r.url}}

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
   try{const st=JSON.parse(await ajax("core_courseformat_get_state",{courseid:c.id}));sections=st.section.map(x=>({n:+(x.number??x.section),t:x.title}))}catch{}
   out.push({id:c.id,name:c.fullname,category:c.coursecategory||"",url:c.viewurl,sections});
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
const popup=document.createElement("div");popup.dir="rtl";
popup.style.cssText="position:fixed;inset:0;z-index:100001;background:rgba(20,18,50,.55);display:none;overflow:auto;padding:24px 14px;box-sizing:border-box";
document.body.append(popup);
const sheet=html=>{popup.innerHTML='<div style="background:#fff;color:#221f3a;border-radius:20px;padding:18px;max-width:460px;margin:auto">'+html+"</div>";popup.style.display="block"};
const closePopup=()=>{popup.style.display="none";popup.innerHTML=""};
const btn=(label,id,plain)=>'<button id="'+id+'" style="display:block;width:100%;padding:13px;margin-top:8px;border-radius:12px;font-size:15px;'+(plain?"background:#f1f0fa;color:#221f3a;border:1px solid #cfcbe4":"background:#3b3486;color:#fff;border:0")+'">'+label+"</button>";
// own confirmation window: works even where the system one is not shown
function ask(text){return new Promise(done=>{
 const box2=document.createElement("div");box2.dir="rtl";box2.style.cssText="position:fixed;inset:0;z-index:100002;background:rgba(20,18,50,.65);display:flex;align-items:center;justify-content:center;padding:20px";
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
 q("ttsite").onclick=()=>{location.href=root+"/local/studentpassword/change.php?courseid="+pwCourse+"&userid="+uid};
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
 if(pwBusy)return;pwBusy=true;
 const out=popup.querySelector("#pwm"),tell=(t,kind)=>{out.textContent=t;out.style.color=kind==="ok"?"#0f7b55":kind==="bad"?"#a3303a":"#221f3a";if(kind)out.scrollIntoView({block:"nearest"})};
 try{let pass;
  if(useDefault){tell("جارٍ قراءة سنة الميلاد…");pass=await defaultPassword(p.id)}
  else{pass=popup.querySelector("#pw1").value;if(pass!==popup.querySelector("#pw2").value)throw Error("الكلمتان غير متطابقتين.");if(!strong(pass))throw Error("الكلمة ما بتحقق الشروط.")}
  if(!await ask("تغيير كلمة مرور: "+p.name+(useDefault?"\nالكلمة الجديدة: "+pass:"")+"\nمتأكد؟"))tell("أُلغيت العملية، ما تغيّر إشي.");
  else{tell("جارٍ التغيير…");const m=await changePassword(p.id,pass);tell((m.startsWith("تم")?"✅ ":"⚠️ ")+m+(useDefault?"\nالكلمة: "+pass:""),m.startsWith("تم")?"ok":"bad")}
 }catch(e){tell("❌ فشل: "+e.message,"bad")}
 pwBusy=false}

/* ---------- التحضير دون اتصال ---------- */
const kinds={forum:"💬 منتدى",assign:"📝 واجب",url:"🔗 رابط"};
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
   +'<div style="font-weight:bold">المقرر (يمكن اختيار أكثر من شعبة)</div><input id="cq" placeholder="ابحث بالمادة أو الصف" '+field+'><div style="margin-bottom:8px">'+action('<span id="csn">تحديد الظاهرة ('+c.courses.length+')</span>',"call")+action("إلغاء التحديد","cnone")+'</div><div id="cl" style="max-height:220px;overflow:auto;border:1px solid #e1def0;border-radius:10px;padding:8px;margin-bottom:10px">'+c.courses.map(x=>'<label style="display:block;margin-bottom:8px"><input type="checkbox" value="'+x.id+'"'+(d.courses.includes(x.id)?" checked":"")+"> "+esc(x.name)+"</label>").join("")+'</div><label>الأسبوع (القسم)<select id="sec" '+field+'><option value="">— اختر —</option>'+weeks+'</select></label><input id="nm" placeholder="الاسم، مثل: ورقة عمل الأسبوع الثالث" value="'+esc(d.name)+'" '+field+'><input id="link" type="url" dir="ltr" placeholder="https://… (لنوع الرابط)" value="'+esc(d.link||"")+'" '+field+'><div>'+action("<b>B</b>","fmt","bold")+action("<i>I</i>","fmt","italic")+action("<u>U</u>","fmt","underline")+action("• قائمة","fmt","insertUnorderedList")+action("🔗","fmt","createLink")+'</div><div id="ed" contenteditable="true" aria-label="الوصف" style="min-height:120px;border:1px solid #cfcbe4;border-radius:10px;padding:10px;margin:8px 0"></div><label style="display:block"><input type="checkbox" id="showd"'+(d.showdesc?" checked":"")+'> اعرض الوصف في صفحة المقرر</label><label style="display:block"><input type="checkbox" id="hid"'+(d.hidden?" checked":"")+'> مخفي عن الطلاب حتى أُظهره</label><label style="display:block;margin-top:8px">متاح من تاريخ (اختياري)<input type="date" id="fromd" value="'+esc(d.from||"")+'" '+field+'></label>'+action("✓ حفظ في صندوق النشر","obsave")+action("⭳ حفظ نموذجًا","tplsave")+(others.length?'<div style="margin-top:8px">نسخ إلى: '+others.map(a=>action(esc(a.n||a.u),"copyto",a.u)).join("")+"</div>":"")+'<p id="pm" role="status" style="font-weight:bold"></p>')
  +box3('<b>المنشورات</b>'+(items.length?items.map((i,x)=>'<div style="border-top:1px solid #eee;margin-top:8px;padding-top:6px">'+esc(kinds[i.kind])+" — "+esc(i.name)+i.targets.map(t=>"<br><small>"+stateText[t.state]+" · "+esc(t.name)+(t.error?" — "+esc(t.error):"")+"</small>").join("")+"<br>"+action("حذف","obdel",String(x))+"</div>").join(""):'<p style="color:#6a6787">ما في إشي بالقائمة.</p>')));
 const tmp=doc(d.html||"");tmp.querySelectorAll("script,style,iframe,object").forEach(e=>e.remove());tmp.querySelectorAll("*").forEach(e=>[...e.attributes].forEach(a=>{if(/^on/i.test(a.name))e.removeAttribute(a.name)}));$h("#ed").innerHTML=tmp.body.innerHTML;
 $h("#cq").oninput=e=>{home.querySelectorAll("#cl label").forEach(l=>{l.style.display=norm(l.textContent).includes(norm(e.target.value))?"block":"none"});$h("#csn").textContent="تحديد الظاهرة ("+visibleCourses().length+")"};
 const auto=$h("#auto");if(auto)auto.onchange=()=>write("auto",auto.checked)}
const visibleCourses=()=>[...home.querySelectorAll("#cl label")].filter(l=>l.style.display!=="none").map(l=>l.querySelector("input"));
let savingSections=false;
async function saveSections(say){
 const key=mine("cache"),old=read(key,null);if(!old)throw Error("اعمل «مزامنة» مرة وحدة أولًا.");
 const list=(await ajax("core_course_get_enrolled_courses_by_timeline_classification",{classification:"all",limit:0,offset:0,sort:"fullname"})).courses;
 if(!list.length)throw Error("المنصة ما رجّعت مقررات. المحفوظ ما تغيّر.");
 const out=[];let n=0,failed=0;
 for(const c of list){say("حفظ الأقسام: "+(++n)+" من "+list.length);
  const before=old.courses.find(x=>x.id===c.id);let sections=before?before.sections:[];
  try{const st=JSON.parse(await ajax("core_courseformat_get_state",{courseid:c.id}));sections=st.section.map(x=>({n:+(x.number??x.section),t:x.title}))}catch{failed++}
  out.push({id:c.id,name:c.fullname,category:c.coursecategory||"",url:c.viewurl,sections})}
 if(failed===list.length)throw Error("ما قدرت أقرأ الأقسام. المحفوظ ما تغيّر.");
 write(key,Object.assign(read(key,old),{courses:out,secAt:failed?(old.secAt||old.at):Date.now()}));return failed}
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
function draftFromForm(){return{kind:$h("#kind").value,name:$h("#nm").value.trim(),link:$h("#link").value.trim(),html:$h("#ed").innerHTML,courses:[...home.querySelectorAll("#cl input:checked")].map(i=>+i.value),section:$h("#sec").value,showdesc:$h("#showd").checked,hidden:$h("#hid").checked,from:$h("#fromd").value}}
function saveDraft(){
 const d=draftFromForm(),say=t=>$h("#pm").textContent=t,c=read(mine("cache"),null);
 if(!d.courses.length||d.section===""||!d.name)return say("اختر المقرر والأسبوع واكتب الاسم.");
 if(d.kind==="url"&&!/^https?:\/\//i.test(d.link))return say("اكتب رابطًا يبدأ بـ https://");
 d.targets=d.courses.map(id=>({id,name:c.courses.find(x=>x.id===id).name,state:"wait"}));
 saveOutbox([...outbox(),d]);showPrep();$h("#obm").textContent="تم الحفظ في صندوق النشر."}
async function createModule(item,courseid){
 const{d,url}=await page("/course/modedit.php?add="+item.kind+"&type=&course="+courseid+"&section="+item.section+"&return=0&sr=0");
 const form=d.querySelector('form[action*="modedit.php"]');if(!form)throw Error("ما قدرت أفتح نموذج الإضافة (صلاحيات).");
 const data=new URLSearchParams(new FormData(form));
 data.set("name",item.name);data.set("introeditor[text]",item.html);data.set("introeditor[format]","1");
 if(item.showdesc)data.set("showdescription","1");data.set("visible",item.hidden?"0":"1");
 if(item.kind==="url")data.set("externalurl",item.link);
 if(item.from)data.set("availabilityconditionsjson",JSON.stringify({op:"&",c:[{type:"date",d:">=",t:Math.floor(new Date(item.from+"T00:00:00").getTime()/1000)}],showc:[true]}));
 data.set("submitbutton2","1");
 return{url:new URL(form.getAttribute("action"),url),data}}
async function courseItems(courseid){
 try{const st=JSON.parse(await ajax("core_courseformat_get_state",{courseid}));return(st.cm||[]).map(x=>({id:String(x.id),name:norm(doc(String(x.name||"")).body.textContent)}))}catch{return null}}
async function publish(){
 if(publishing||window.TT_OFFLINE)return;publishing=true;const key=mine("outbox"),say=t=>{const e=$h("#obm");if(e)e.textContent=t};
 const items=read(key,[]);let ok=0,bad=0;
 for(const item of items)for(const t of item.targets){
  if(t.state!=="wait")continue;say("جارٍ نشر «"+item.name+"» في "+t.name);let sent=false;
  try{const req=await createModule(item,t.id),before=await courseItems(t.id);
   t.state="check";t.error="انقطع أثناء النشر";write(key,items);sent=true;
   const r=await fetch(req.url,{method:"POST",body:req.data}),html=await r.text();
   const after=await courseItems(t.id),known=new Set((before||[]).map(x=>x.id));
   const added=!!(before&&after&&after.some(x=>!known.has(x.id)&&x.name===norm(item.name)));
   const e=[...doc(html).querySelectorAll(".invalid-feedback,.form-control-feedback,.errorbox,.alert-danger")].map(e=>e.textContent.trim()).filter(Boolean)[0];
   // without a readable course list, a return to the course page is the sign of success
   if(added||(!(before&&after)&&r.ok&&!e&&/\/course\/(view|section)\.php/.test(r.url))){t.state="done";delete t.error;ok++}
   else{t.error=e||"ما ظهر النشاط بالمقرر. افحص المقرر قبل ما تعيد.";bad++}
  }catch(e){if(!sent){t.error=e.message}bad++}
  write(key,items)}
 publishing=false;
 if($h("#obm")){showPrep(draftFromForm());say("انتهى: نُشر "+ok+(bad?"، وتعذّر "+bad:"")+".")}}
function featureClick(g,u){
 if(g==="sync")sync();else if(g==="settings")showSettings();
 else if(g==="passwords")showPasswords();else if(g==="pwrole"){pwRole=u;showPasswords()}else if(g==="supportopen"){location.href=root+"/enrol/emis/password_support.php"}else if(g==="pwpick")showPerson(u);
 else if(g==="pwback")showPasswords();else if(g==="pwindex")sync()
 
 else if(g==="prep"){showPrep();prepAlert()}else if(g==="call")visibleCourses().forEach(i=>i.checked=true);else if(g==="cnone")home.querySelectorAll("#cl input").forEach(i=>i.checked=false);else if(g==="obsave")saveDraft();else if(g==="wsave")runSections(()=>$h("#wm"));
 else if(g==="tpltoggle"){const e=$h("#tpls");e.style.display=e.style.display==="none"?"block":"none"}
 else if(g==="obinfo"){sheet('<p style="margin:0">🟠 <b>بانتظار النشر:</b> محفوظ على الجوال.<br>🟢 <b>نُشر:</b> تأكد البرنامج إنه انضاف للمقرر.<br>🔴 <b>تأكد يدويًا:</b> افحص المقرر قبل ما تعيد، عشان ما يتكرر.</p>'+btn("تمام","sok",true));popup.querySelector("#sok").onclick=closePopup}
 else if(g==="kindpick"){sheet('<h3 style="margin:0">النوع</h3>'+Object.entries(kinds).map(([k,v])=>btn(v,"k_"+k,true)).join("")+'<p style="font-size:13px;color:#6a6787">باقي الأنواع قريبًا.</p>'+btn("إلغاء","kno",true));Object.entries(kinds).forEach(([k,v])=>popup.querySelector("#k_"+k).onclick=()=>{$h("#kind").value=k;$h("#kindlabel").textContent=v;closePopup()});popup.querySelector("#kno").onclick=closePopup}else if(g==="publish")publish();
 else if(g==="obdel")ask("حذف من صندوق النشر؟").then(ok=>{if(ok){const v=outbox();v.splice(+u,1);saveOutbox(v);showPrep()}});
 else if(g==="tplsave"){const d=draftFromForm();if(!d.name)return $h("#pm").textContent="اكتب الاسم أولًا.";d.courses=[];write("templates",[...read("templates",[]),d]);$h("#pm").textContent="انحفظ النموذج."}
 else if(g==="tpluse")showPrep(read("templates",[])[+u]);
 else if(g==="tpldel"){const v=read("templates",[]);v.splice(+u,1);write("templates",v);showPrep()}
 else if(g==="copyto"){const d=draftFromForm();if(!d.name)return $h("#pm").textContent="اكتب الاسم أولًا.";const k="outbox:"+u,c=read("cache:"+u,null);if(!c)return $h("#pm").textContent="هذا المعلم ما عمل مزامنة بعد.";d.courses=[];const list=read("templates",[]);write("templates",[...list,d]);$h("#pm").textContent="انحفظ كنموذج: بدّل للحساب التاني، واضغط «استخدام» واختر مقرراته."}
 else if(g==="retry")location.href=root+"/";
 else return false;return true}
if(window.TT_OFFLINE){nav.style.display="none";home.style.bottom="0";showPrep();prepAlert()}else{
mark("site");fetchName().then(n=>{const el=$h("#ttfull");if(n&&el)el.textContent=n});
$("ttx").textContent="رجوع";$("ttx").onclick=()=>{box.style.display="none";showHome()};
if(/\/my\/?(index\.php)?$/.test(location.pathname)||location.href.replace(/\/(index\.php)?$/,"")===root)showHome();
if(read("auto",false))publish()}$("ttr").onclick=()=>sync();$("ttf").onchange=$("ttt").onchange=render;
$("ttc").onclick=()=>{const cell=v=>{v=String(v??"");if(/^[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
 window.TTApp.share([["المعلم","المساق","النشاط","النوع","التاريخ"],...filtered().map(r=>[r.who,r.course,r.name,typeName(r.type),r.time])].map(r=>r.map(cell).join(",")).join("\r\n"))};
})();
