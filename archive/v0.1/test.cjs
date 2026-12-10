const vm=require('node:vm');const assert=require('node:assert/strict');const fs=require('node:fs');const crypto=require('node:crypto');
const code=fs.readFileSync(__dirname+'/supatracking.js','utf8');
let time=Date.UTC(2026,11,10,9);const store=new Map(), ses=new Map();
const storage=m=>({getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)});
function open(path,ref='',nav='navigate',hostname='koloda.ua'){
 const url=new URL('https://'+hostname+path), events={};const w={location:url,crypto:crypto.webcrypto,performance:{getEntriesByType:()=>[{type:nav}]},localStorage:storage(store),sessionStorage:storage(ses),addEventListener:(n,f)=>events[n]=f};
 const d={referrer:ref,cookie:'_fbp=fb.1.123; _fbc=fb.1.456',documentElement:{lang:'uk'}};
 class FakeDate extends Date {static now(){return time}}
 vm.runInNewContext(code,{window:w,document:d,URL,URLSearchParams,Date:FakeDate,Uint8Array});return w.SupaTracking;
}
function grant(w,ads=true){w.setConsent({analytics:true,ads});return w.snapshot()}
let w=open('/?utm_source=google&utm_medium=cpc&gclid=TEST');assert.equal(store.size,0);assert.equal(w.snapshot().visitor_id,undefined);
let a=grant(w);assert.equal(a.first.channel,'google_ads');assert.equal(a.first.click_ids.gclid,'TEST');assert.equal(a.visits,1);assert.equal(a.pageviews,1);const id=a.visitor_id;
let b=grant(open('/ru/','https://koloda.ua/'));assert.equal(b.visits,1);assert.equal(b.pageviews,2);assert.equal(b.visitor_id,id);
let c=grant(open('/?utm_source=google&utm_medium=cpc&gclid=TEST','https://www.google.com/','reload'));assert.equal(c.visits,1);
time+=86400000;let d=grant(open('/'));assert.equal(d.current.channel,'direct');assert.equal(d.last_non_direct.channel,'google_ads');assert.equal(d.first.channel,'google_ads');assert.equal(d.visits,2);
let e=grant(open('/?fbclid=TEST2','https://l.instagram.com/'));assert.equal(e.current.channel,'meta_unknown');assert.equal(e.visits,3);
let f=grant(open('/?utm_source=ig&utm_medium=paid_social&utm_campaign=sale','https://l.instagram.com/'));assert.equal(f.current.channel,'meta_ads');assert.equal(f.current.source,'instagram');assert.equal(f.first.channel,'google_ads');
let g=grant(open('/','https://www.google.com.ua/search?q=abc'));assert.equal(g.current.channel,'organic_search');assert.equal(g.current.source,'google');assert.equal(g.current.referrer,'www.google.com.ua');
let h=open('/');grant(h,false);let k=h.snapshot();assert.equal(k.fbp,null);assert.ok(k.history.every(v=>Object.keys(v.click_ids).length===0));h.setConsent({analytics:false,ads:false});assert.equal(store.size,0);assert.equal(h.snapshot().visitor_id,undefined);
let j=grant(open('/?gclid=TEST'),false);assert.equal(j.current.channel,'google_ads');assert.equal(j.current.click_ids.gclid,undefined);assert.equal(j.fbc,null);
time+=91*86400000;let n=grant(open('/','https://chatgpt.com/'));assert.notEqual(n.visitor_id,j.visitor_id);assert.equal(n.current.channel,'ai');assert.equal(n.visits,1);
assert.throws(()=>open('/').startTest(),/test domains/);
store.clear();let t=open('/?utm_source=google&utm_medium=cpc','','navigate','test.koloda.ua');t.startTest();assert.equal(t.snapshot().test_mode,true);let t2=open('/ru/','https://test.koloda.ua/','navigate','test.koloda.ua');assert.equal(t2.snapshot().test_mode,true);t2.stopTest();assert.equal(store.size,0);assert.equal(ses.size,0);
console.log('PASS: consent, Google click, UA/RU, reload, direct return, Meta unknown, Meta paid, organic, ads denial, revoke, expiry, AI, test isolation.');
