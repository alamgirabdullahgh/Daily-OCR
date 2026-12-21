/* PDF to OCR: পাতা বদল, ফেরার তীর, ফাইল সেভ ও অ্যাপ আপডেট। ডেইলি রুকিয়ার অব্যবহৃত কোড বাদ (লাগলে গিট-ইতিহাসে আছে)। */
(()=>{"use strict";
const $=i=>document.getElementById(i);
const lsGet=(k,d)=>{try{const v=localStorage.getItem(k);return v==null?d:v}catch(e){return d}};
const lsSet=(k,v)=>{try{localStorage.setItem(k,v)}catch(e){}};
// ---------- অ্যাপের ভেতরে ফাইল সেভ (ওয়েবভিউ blob ডাউনলোড করে না, তাই নেটিভ DRDl দিয়ে Downloads ফোল্ডারে) ----------
async function saveBlob(blob,name){
 if(!window.DRDl){const a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=name;document.body.appendChild(a);a.click();a.remove();return}
 try{const id=String(Date.now()),S=3*512*1024;DRDl.begin(id,name,blob.type||"audio/mpeg");
  for(let o=0;o<blob.size;o+=S){const u8=new Uint8Array(await blob.slice(o,o+S).arrayBuffer());let b="";for(let i=0;i<u8.length;i+=8192)b+=String.fromCharCode.apply(null,u8.subarray(i,i+8192));DRDl.chunk(id,btoa(b))}
  DRDl.end(id)}catch(e){try{DRDl.fail(String(e))}catch(x){}}}
window.__drSaveBlob=saveBlob;
window.__drSave=(b,u)=>saveBlob(b,window.__lastFN||"quran-audio.mp3");
// ফেরার তীর (←): যে পাতা খোলা, সেই পাতার কার্ডের ভেতরে উপরের বাম কোনায় বসে (পাতা বদলালে নতুন কার্ডে সরে যায়; কার্ডের ভেতরের লেখা নতুন করে আঁকলেও আবার বসে যায়)
{let ob=null,cur=null;
 const place=(key,tries)=>{const bk=document.getElementById("drBackRow");if(!bk)return;const lh=location.hash||"#home";
  if(ob){ob.disconnect();ob=null}
  const tgt=key==="home"?null:document.querySelector(".dr-main > .rs-box:not([hidden])");
  if(!tgt){const hd=document.querySelector("header");if(hd&&bk.parentNode!==hd.parentNode)hd.insertAdjacentElement("afterend",bk);cur=null;if(key!=="home"&&(tries||0)<4)setTimeout(()=>{if((location.hash||"#home")===lh)place(key,(tries||0)+1)},[0,120,350,800][tries||0]+60);return}
  cur=tgt;const put=()=>{if(bk.parentNode!==tgt||tgt.firstElementChild!==bk){if(ob)ob.disconnect();tgt.insertBefore(bk,tgt.firstChild);if(ob)ob.observe(tgt,{childList:true})}};
  ob=new MutationObserver(put);put();ob.observe(tgt,{childList:true})};
 window.__drPlaceBack=place}
function drShell(){
const navs=[...document.querySelectorAll(".dr-nav,.dr-bn,.dr-sbtn")].filter(x=>x.id!=="drMenu");
const route=()=>{const p=(location.hash||"#home").slice(1).split("/");
document.querySelectorAll("audio").forEach(a=>{try{a.pause()}catch(e){}});
const nt=$("drNote"),po=$("drPdfOcr"),tt=$("drTts");nt.hidden=po.hidden=tt.hidden=true;
if(p[0]!=="note"&&window.DRNOTE)DRNOTE.leave();
const key=p[0]==="note"||p[0]==="tts"?p[0]:"pdfocr";
if(key==="note"){nt.hidden=false;window.DRNOTE&&DRNOTE.show(p[1])}
else if(key==="tts"){tt.hidden=false;window.DRTTS&&DRTTS.show()}
else{po.hidden=false;window.DRPDFOCR&&DRPDFOCR.show()}
window.scrollTo(0,0);
{const bk=$("drBackRow");if(bk)bk.hidden=false;window.__drPlaceBack&&window.__drPlaceBack(key);window.__drNav=(window.__drNav||0)+1}
document.body.classList.remove("is-home")};
 window.__drSubs=[];
 window.__drPushSub=fn=>{try{history.pushState({drSub:1},"");window.__drSubs.push(fn)}catch(e){}};
 try{if(history.state&&history.state.drSub)history.replaceState(null,"")}catch(e){}
 addEventListener("popstate",e=>{
  /* ইতিহাসে পুরনো (মৃত) উপ-ধাপে নামলে সেটা ডিঙিয়ে আরেক ধাপ পেছনে */
  if(!window.__drSubs.length){if(e.state&&e.state.drSub){try{history.back()}catch(x){}}return}
  const fn=window.__drSubs.pop();let r;try{r=fn&&fn()}catch(err){console.error(err)}
  if(r===false){try{history.back()}catch(x){}}});
 {const bk=$("drBack");if(bk)bk.onclick=()=>{if(window.__drSubs.length)history.back();else if((window.__drNav||0)>1)history.back();else location.hash="#home"}}
 // ফোনের নিজের ব্যাক বাটন (নেটিভ MainActivity থেকে ডাকা): true = অ্যাপ নিজে ধাপে ধাপে ফিরেছে, false = হোমে আছি, অ্যাপ বন্ধ হোক
 window.__drBackKey=()=>{
  if(window.__drSubs.length){history.back();return true}
  const h=location.hash||"#home";
  if(h==="#home"||h==="#"||h==="")return false;
  if((window.__drNav||0)>1)history.back();else location.hash="#home";
  return true};
 navs.forEach(a=>a.addEventListener("click",e=>{e.preventDefault();const h=a.getAttribute("href");if(location.hash===h)route();else location.hash=h}));
 addEventListener("hashchange",()=>{window.__drSubs.length=0;route()});
route()}
drShell();
// ---------- অ্যাপের নিজের আপডেট (শুধু ইনস্টল করা APK-তে; ওয়েবে ব্রাউজার নিজেই নতুন করে) ----------
function drUpdater(){
 const shr=$("drMenu"),fl=$("drUfl"),btn=$("drUbtn"),ph=$("drUph"),pt=$("drUpt");
 const C=window.Capacitor,P=C&&C.Plugins&&C.Plugins.AppUpdater,native=!!(C&&C.isNativePlatform&&C.isNativePlatform()&&P);
 const NAME="PDF to OCR",WEB=location.href.split("#")[0];
 shr.onclick=async()=>{
  if(native){try{await P.share();return}catch(e){}}
  try{if(navigator.share){await navigator.share({title:NAME,url:WEB});return}}catch(e){return}
  try{await navigator.clipboard.writeText(WEB);{const ic=shr.innerHTML;shr.textContent="✓";setTimeout(()=>shr.innerHTML=ic,1800)}}catch(e){}};
 if(!native)return; // ওয়েবে ব্রাউজার নিজেই নতুন করে; আপডেট বোতাম শুধু ইনস্টল করা অ্যাপে
 let cur=null,nw=null,busy=false,pend=false,can=true,t0=0;
 // আপডেট বোতাম: আকার একই থাকে। চাপলে "Update" ঝাপসা প্লেসহোল্ডার হয়ে যায়, বোতামের ভেতরেই পার্সেন্টেজ/Installing… দেখায় ও বোতামটাই প্রগ্রেস বার
 const label=()=>{ph.textContent=can?"Update":"Allow update"};
 const show=()=>{const has=!!(nw&&cur&&nw.versionCode>cur.versionCode);fl.hidden=!(has||busy);if(!busy)label()};
 const setP=(p,t)=>{btn.style.setProperty("--p",p+"%");pt.textContent=t==null?p+"%":t};
 const idle=()=>{busy=false;btn.disabled=false;btn.classList.remove("busy");btn.style.removeProperty("--p");pt.textContent="";show()};
 const toast=t=>{ph.textContent=t;setTimeout(()=>{if(!busy)label()},3500)};
 const check=async()=>{if(busy)return;
  try{cur=await P.info();can=!!cur.canInstall;nw=await P.check();lsSet("drChk",String(Date.now()))}catch(e){}
  show();
  if(nw&&cur&&nw.versionCode>cur.versionCode&&can&&!busy&&lsGet("drAutoV","")!==nw.tag){lsSet("drAutoV",nw.tag);go(true)}};
 const go=async auto=>{if(busy||!nw)return;
  let i;try{i=await P.info()}catch(e){return}
  can=!!i.canInstall;
  if(!can){if(auto)return;pend=true;try{await P.openSettings()}catch(e){}return}
  busy=true;btn.disabled=true;btn.classList.add("busy");fl.hidden=false;t0=Date.now();setP(0);
  let h=null;try{h=await P.addListener("progress",e=>setP(e.pct))}catch(e){}
  try{await P.install({url:nw.url});setP(100,"Installing…");setTimeout(idle,60000)}
  catch(e){idle();toast("ব্যর্থ — আবার চাপুন")}
  if(h&&h.remove)try{h.remove()}catch(e){}};
 btn.onclick=()=>go(false);
 document.addEventListener("visibilitychange",async()=>{if(document.hidden)return;
  if(pend){try{const i=await P.info();if(i.canInstall){pend=false;can=true;go(false);return}}catch(e){}}
  if(Date.now()-(+lsGet("drChk","0")||0)>5*1000)check()});
 setInterval(()=>{if(!document.hidden)check()},5*1000);
 P.info().then(i=>{cur=i}).catch(()=>{});
 setTimeout(check,4000)}
drUpdater();
})();
/* ভাসমান "অডিও বন্ধ করুন": যে অডিও চলছে অথচ পর্দায় প্লেয়ার দেখা যাচ্ছে না (লুকানো/সরানো), তার জন্য */
(function(){try{const A=new Set(),op=HTMLMediaElement.prototype.play;HTMLMediaElement.prototype.play=function(){A.add(this);return op.apply(this,arguments)};
const pill=document.createElement("button");pill.type="button";pill.textContent="🔇 অডিও চলছে (প্লেয়ার লুকানো) — বন্ধ করুন";
pill.style.cssText="position:fixed;left:50%;transform:translateX(-50%);bottom:76px;z-index:99999;padding:10px 16px;border-radius:24px;border:0;background:#b3261e;color:#fff;font:700 14px/1.4 inherit;box-shadow:0 2px 10px rgba(0,0,0,.35);display:none;max-width:92vw";
const hiddenPlaying=a=>{if(a.paused||a.ended)return false;if(!a.isConnected)return true;const r=a.getBoundingClientRect();return !a.offsetParent||r.width<2||r.height<2};
pill.onclick=()=>{A.forEach(a=>{try{a.pause()}catch(e){}});pill.style.display="none"};
const tick=()=>{let h=false;A.forEach(a=>{if(a.paused&&!a.isConnected)A.delete(a);else if(hiddenPlaying(a))h=true});pill.style.display=h?"block":"none"};
const add=()=>{document.body.appendChild(pill);setInterval(tick,800)};document.body?add():document.addEventListener("DOMContentLoaded",add)}catch(e){console.error(e)}})();
