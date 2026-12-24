// v=5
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
const cfg=window.M&&window.M.cfg;if(!cfg||!cfg.sesskey||window.__tt)return;if(document.body.classList.contains("notloggedin")||document.body.id==="page-login-index")return;window.__tt=1;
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
box.innerHTML='<style>#tt table{border-collapse:collapse;width:100%}#tt td,#tt th{border:1px solid #ccd5dc;padding:6px;text-align:right}#tt button,#tt input{padding:7px;margin:3px}</style><div id="tt"><button id="ttx">إغلاق</button><h2>متابعة المعلمين</h2><label>من <input type="date" id="ttf"></label><label>إلى <input type="date" id="ttt"></label><button id="ttr">تحديث</button><button id="ttc">مشاركة التقرير</button><p id="ttm" role="status"></p><div id="tto"></div></div>';
const nav=document.createElement("div");nav.dir="rtl";
nav.style.cssText="position:fixed;bottom:0;left:0;right:0;height:64px;z-index:100000;background:#fff;border-top:1px solid #e1def0;display:flex";
nav.innerHTML=[["home","🏠","الرئيسية"],["site","🎓","مودل"],["settings","⚙️","الإعدادات"]].map(([t,i,l])=>'<button data-tab="'+t+'" style="flex:1;border:0;background:none;color:#221f3a;font-size:13px"><span style="display:block;font-size:20px">'+i+"</span>"+l+"</button>").join("");
document.body.style.paddingBottom="72px";
const home=document.createElement("div");home.dir="rtl";
home.style.cssText="position:fixed;top:0;left:0;right:0;bottom:64px;z-index:99999;background:#f6f5fb;color:#221f3a;overflow:auto;display:none";
document.body.append(home,box,nav);
const groups=[
 ["المتابعة","#0f7b55",[["👩‍🏫","نشاط المعلمين","report"],["🗓️","ملخص الأسبوع","week"],["📚","مقرراتي","courses"],["⏰","المواعيد القادمة","events"]]],
 ["التواصل","#b4531a",[["💬","الرسائل","/message/index.php"],["🔔","الإشعارات","/message/output/popup/notifications.php"],["📅","التقويم","/calendar/view.php?view=month"]]],
 ["الحساب","#3b3486",[["🌐","الموقع الكامل","site"],["🔑","كلمة المرور","/login/change_password.php"]]]];
function header(title,back){return'<div style="background:#3b3486;color:#fff;padding:18px 16px;display:flex;justify-content:space-between;align-items:center"><b style="font-size:21px">'+title+"</b>"+(back?'<button data-go="home" style="padding:8px 14px;border:0;border-radius:8px">رجوع</button>':"")+"</div>"}
function showHome(){
 box.style.display="none";mark("home");
 home.innerHTML=header("متابعة المعلمين")+'<div style="padding:4px 14px 30px">'+groups.map(([t,color,items])=>'<h3 style="color:'+color+';margin:18px 0 8px">'+t+'</h3><div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">'+items.map(([icon,label,go])=>'<button data-go="'+go+'" style="background:#fff;color:#221f3a;border:1px solid #e1def0;border-radius:16px;padding:14px 4px;font-size:14px;min-height:96px"><span style="font-size:28px;display:block;margin-bottom:6px">'+icon+"</span>"+label+"</button>").join("")+"</div>").join("")+"</div>";
 home.style.display="block"}
async function showList(title,fetchItems){
 home.innerHTML=header(title,true)+'<div style="padding:14px" id="ttl">جارٍ التحميل…</div>';const el=home.querySelector("#ttl");
 try{const items=await fetchItems();if(el.isConnected)el.innerHTML=items.map(([name,sub,url])=>'<button data-url="'+esc(url)+'" style="display:block;width:100%;text-align:right;background:#fff;color:#221f3a;border:1px solid #e1def0;border-radius:12px;padding:12px;margin-bottom:8px;font-size:15px">'+esc(name)+'<br><small style="color:#6a6787">'+esc(sub)+"</small></button>").join("")||"ما في إشي لعرضه."}
 catch(e){el.textContent=e.message}}
const myCourses=async()=>(await ajax("core_course_get_enrolled_courses_by_timeline_classification",{classification:"all",limit:0,offset:0,sort:"fullname"})).courses.map(c=>[c.fullname,c.coursecategory||"",c.viewurl]);
const events=async()=>(await ajax("core_calendar_get_action_events_by_timesort",{timesortfrom:Math.floor(Date.now()/1000),limitnum:30})).events.map(e=>[e.name,((e.course&&e.course.fullname)||"")+" · "+new Date(e.timesort*1000).toLocaleDateString("ar-EG"),e.url]);
const iso=d=>d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0");
function showReport(week){
 $("ttf").value=week?iso(new Date(Date.now()-6*864e5)):"";$("ttt").value=week?iso(new Date()):"";
 home.style.display="none";box.style.display="block";if($("ttr").disabled)return;if(!rows.length&&!teachers.size)load();else render()}
const app=window.TTApp||{};
const mark=t=>nav.querySelectorAll("button").forEach(b=>{b.style.background=b.dataset.tab===t?"#ecebfb":"none"});
let myName="";
async function fetchName(){
 if(myName)return myName;
 try{const r=await get(root+"/user/profile.php"),d=new DOMParser().parseFromString(r.text,"text/html"),h=d.querySelector(".page-header-headings h1,#page-header h1");myName=h?h.textContent.trim():""}catch{}
 if(myName&&app.setName)app.setName(myName);return myName}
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
 +card("التحديث",'<p id="ttup" role="status">نسخة الشاشات: 5</p>'+(app.checkUpdate?action("فحص التحديث","update"):""))
 +"</div>";
 home.style.display="block";
 fetchName().then(n=>{const el=home.querySelector("#ttname");if(n&&el)el.textContent=n})}
window.__ttUpdate=m=>{const el=home.querySelector("#ttup");if(el)el.textContent=m};
nav.onclick=e=>{const b=e.target.closest("button");if(!b)return;const t=b.dataset.tab;
 if(t==="home")showHome();else if(t==="settings")showSettings();else{home.style.display="none";box.style.display="none";mark("site")}};
home.onclick=e=>{const b=e.target.closest("button");if(!b)return;const g=b.dataset.go,u=b.dataset.url;
 if(u){if(u.startsWith(root+"/"))location.href=u;return}
 if(g==="home")showHome();else if(g==="report")showReport(false);else if(g==="week")showReport(true);
 else if(g==="courses")showList("مقرراتي",myCourses);else if(g==="events")showList("المواعيد القادمة",events);
 else if(g==="site"){home.style.display="none";mark("site")}else if(g==="change")window.TTApp.changeSite();else if(g==="forget"){if(confirm("حذف كل الحسابات المحفوظة من الجوال؟")){app.forgetLogin();showSettings()}}else if(g==="switch")app.switchAccount(b.dataset.user);else if(g==="remove"){if(confirm("حذف هذا الحساب من الجوال؟")){app.removeAccount(b.dataset.user);showSettings()}}else if(g==="update"){home.querySelector("#ttup").textContent="جارٍ الفحص…";app.checkUpdate()}else location.href=root+g};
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
async function load(){
 $("ttm").textContent="جارٍ جلب قائمة المساقات…";$("ttr").disabled=true;rows=[];teachers=new Set();failed=[];$("tto").innerHTML="";
 try{
  const courses=(await ajax("core_course_get_enrolled_courses_by_timeline_classification",{classification:"all",limit:0,offset:0,sort:"fullname"})).courses;
  let n=0;
  for(const c of courses){$("ttm").textContent="جارٍ قراءة "+(++n)+" من "+courses.length+": "+c.fullname;
   try{
    const list=await courseLog(c.id);list.forEach(r=>{r.course=c.fullname;rows.push(r)});
    try{const d=await ajax("core_course_get_courses_by_field",{field:"id",value:String(c.id)});(d.courses[0].contacts||[]).forEach(p=>teachers.add(p.fullname))}catch{}
   }catch(e){failed.push(c.fullname+": "+e.message)}}
  $("ttm").textContent="تم. قرأت "+(courses.length-failed.length)+" من "+courses.length+" مساق.";render()
 }catch(e){$("ttm").textContent=e.message}
 $("ttr").disabled=false}
mark("site");fetchName();
$("ttx").textContent="رجوع";$("ttx").onclick=()=>{box.style.display="none";showHome()};
if(/\/my\/?(index\.php)?$/.test(location.pathname)||location.href.replace(/\/(index\.php)?$/,"")===root)showHome();$("ttr").onclick=load;$("ttf").onchange=$("ttt").onchange=render;
$("ttc").onclick=()=>{const cell=v=>{v=String(v??"");if(/^[=+\-@]/.test(v))v="'"+v;return '"'+v.replace(/"/g,'""')+'"'};
 window.TTApp.share([["المعلم","المساق","النشاط","النوع","التاريخ"],...filtered().map(r=>[r.who,r.course,r.name,typeName(r.type),r.time])].map(r=>r.map(cell).join(",")).join("\r\n"))};
})();
