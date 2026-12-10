const vm=require('node:vm');const assert=require('node:assert/strict');const fs=require('node:fs');const crypto=require('node:crypto');
const code=fs.readFileSync(__dirname+'/supatracking.js','utf8');
let time=Date.UTC(2026,11,10,9);const store=new Map(), ses=new Map(), jars=new Map();
const cookieName="__Host-supa_tracking_koloda.koloda-main";
const jar=host=>{if(!jars.has(host))jars.set(host,new Map([["_fbp","fb.1.123"],["_fbc","fb.1.456"]]));return jars.get(host);};
const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
function open(path,ref='',nav='navigate',hostname='koloda.ua'){
 const url=new URL('https://'+hostname+path), events={};const w={location:url,crypto:crypto.webcrypto,performance:{getEntriesByType:()=>[{type:nav}]},localStorage:storage(store),sessionStorage:storage(ses),addEventListener:(n,f)=>events[n]=f};
 const d={referrer:ref,documentElement:{lang:'uk'}};const cookies=jar(hostname);
 Object.defineProperty(d,'cookie',{get(){return [...cookies].map(([k,v])=>k+'='+v).join('; ');},set(v){const [pair,...attrs]=v.split(';');const i=pair.indexOf('=');const k=pair.slice(0,i),val=pair.slice(i+1);if(attrs.some(a=>a.trim()==='Max-Age=0'))cookies.delete(k);else {assert.ok(pair.length<4096);assert.ok(attrs.some(a=>a.trim()==='Max-Age=15552000'));assert.ok(attrs.some(a=>a.trim()==='Secure'));cookies.set(k,val);}}});
 class FakeDate extends Date {static now(){return time}}
 vm.runInNewContext(code,{window:w,document:d,URL,URLSearchParams,Date:FakeDate,Uint8Array});return w.SupaTracking;
}
function grant(w,ads=true){w.setConsent({analytics:true,ads});return w.snapshot()}
let w=open('/?utm_source=google&utm_medium=cpc&gclid=TEST');assert.equal(store.size,0);assert.equal(jar("koloda.ua").has(cookieName),false);assert.equal(w.snapshot().visitor_id,undefined);
let a=grant(w);assert.equal(a.first.channel,'google_ads');assert.equal(a.first.click_ids.gclid,'TEST');assert.equal(a.visits,1);assert.ok(w.status().storage.cookie);assert.ok(w.status().storage.local_storage);assert.equal(w.status().retention_days,180);assert.equal(a.pageviews,1);const id=a.visitor_id;
let b=grant(open('/ru/','https://koloda.ua/'));assert.equal(b.visits,1);assert.equal(b.pageviews,2);assert.equal(b.visitor_id,id);
let c=grant(open('/?utm_source=google&utm_medium=cpc&gclid=TEST','https://www.google.com/','reload'));assert.equal(c.visits,1);
const updated=grant(open('/?utm_source=google&utm_campaign=second&gclid=NEW','https://koloda.ua/'));
assert.equal(updated.visits,1);assert.equal(updated.current.session_id,c.current.session_id);
assert.equal(updated.history.length,c.history.length+1);assert.equal(updated.last_non_direct.utm.utm_campaign,'second');
const reload=grant(open('/?utm_source=google&utm_campaign=third&gclid=DIFF','https://koloda.ua/','reload'));
assert.equal(reload.current.touch_id,updated.current.touch_id);
const click=grant(open('/?utm_source=google&utm_campaign=second&gclid=ANOTHER','https://koloda.ua/'));
assert.equal(click.current.click_ids.gclid,'ANOTHER');assert.equal(click.current.session_id,updated.current.session_id);
const unpermitted=grant(open('/?gclid=UNPERMITTED','https://koloda.ua/'),false);
assert.equal(unpermitted.current.touch_id,click.current.touch_id);
const limited=open('/?utm_source=ig&utm_medium=paid_social&fbclid=DENIED');
assert.equal(limited.limitedAttribution().channel,'meta_ads');assert.equal(limited.status().started,false);
time+=86400000;let d=grant(open('/'));assert.equal(d.current.channel,'direct');assert.equal(d.last_non_direct.channel,'google_ads');assert.equal(d.first.channel,'google_ads');assert.equal(d.visits,2);
let e=grant(open('/?fbclid=TEST2','https://l.instagram.com/'));assert.equal(e.current.channel,'meta_unknown');assert.equal(e.visits,2);
let f=grant(open('/?utm_source=ig&utm_medium=paid_social&utm_campaign=sale','https://l.instagram.com/'));assert.equal(f.current.channel,'meta_ads');assert.equal(f.current.source,'instagram');assert.equal(f.first.channel,'google_ads');
let g=grant(open('/','https://www.google.com.ua/search?q=abc'));assert.equal(g.current.channel,'organic_search');assert.equal(g.current.source,'google');assert.equal(g.current.referrer,'www.google.com.ua');
let h=open('/');grant(h,false);let k=h.snapshot();assert.equal(k.fbp,null);assert.ok(k.history.every(v=>Object.keys(v.click_ids).length===0));h.setConsent({analytics:false,ads:false});assert.equal(store.size,0);assert.equal(h.snapshot().visitor_id,undefined);assert.equal(jar("koloda.ua").has(cookieName),false);
let j=grant(open('/?gclid=TEST'),false);assert.equal(j.current.channel,'direct');assert.equal(j.current.click_ids.gclid,undefined);assert.equal(j.fbc,null);
time+=181*86400000;let n=grant(open('/','https://chatgpt.com/'));assert.notEqual(n.visitor_id,j.visitor_id);assert.equal(n.current.channel,'ai');assert.equal(n.visits,1);
assert.throws(()=>open('/').startTest(),/test domains/);
// Recovery with local storage absent, and partial consent (analytics only).
let pre=n;store.clear();let r=grant(open('/ru/','https://koloda.ua/'),false);assert.equal(r.visitor_id,pre.visitor_id);assert.equal(r.first.channel,'ai');assert.equal(r.fbp,null);assert.ok(jar("koloda.ua").has(cookieName));
let denied=open('/?utm_source=ig&utm_medium=paid_social&fbclid=TEST');assert.equal(denied.currentUrlUtm().utm_source,'ig');assert.equal(denied.snapshot().visitor_id,undefined);denied.setConsent({analytics:false,ads:false});assert.equal(jar("koloda.ua").has(cookieName),false);
let q=grant(open('/?utm_source=google&utm_medium=cpc&gclid=TEST&'+new URLSearchParams({utm_campaign:'x'.repeat(500),utm_content:'y'.repeat(500),utm_term:'z'.repeat(500)})),true);assert.equal(q.current.utm.utm_content.length,500);assert.ok(jar("koloda.ua").has(cookieName));assert.ok(jar("koloda.ua").get(cookieName).length<=3600);assert.equal(JSON.parse(decodeURIComponent(jar("koloda.ua").get(cookieName))).cookie_partial,true);
let noAds=open('/');grant(noAds,false);assert.ok(JSON.parse(decodeURIComponent(jar("koloda.ua").get(cookieName))).history.every(v=>Object.keys(v.click_ids).length===0));noAds.setConsent({analytics:false,ads:false});
store.clear();let t=open('/?utm_source=google&utm_medium=cpc','','navigate','test.koloda.ua');t.startTest();assert.equal(t.snapshot().test_mode,true);let t2=open('/ru/','https://test.koloda.ua/','navigate','test.koloda.ua');assert.equal(t2.snapshot().test_mode,true);t2.stopTest();assert.equal(store.size,0);assert.equal(ses.size,0);
store.clear(); jar('koloda.ua').clear();
const cz=open('/','https://search.seznam.cz/?q=wood');
assert.equal(grant(cz).current.source,'seznam');
assert.equal(cz.recordEvent('phone_click','/contacts/'),true);
assert.equal(cz.recordEvent('unrecognized'),false);
assert.equal(cz.snapshot().events.at(-1).type,'phone_click');
assert.equal(cz.snapshot().visit_history.length,1);
let maps=grant(open('/','https://www.google.com/maps/place/x'));
assert.equal(maps.current.channel,'google_maps');
assert.equal(maps.visit_history.length,1);
cz.setConsent({analytics:false,ads:false});
assert.equal(cz.recordEvent('phone_click'),false);
console.log('PASS: consent, Google click, UA/RU, reload, direct return, Meta unknown, Meta paid, organic, ads denial, revoke, 180-day expiry, AI, test isolation, cookie backup, recovery, partial consent, bounded size and revocation.');
