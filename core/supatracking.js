/* SupaTracking 0.4.0 — browser attribution core, no network requests.
 * Call setConsent({analytics: true, ads: true/false}) from a verified CMP
 * on every page, including when consent changes. Default: off.
 * LocalStorage holds full history; a bounded first-party cookie mirrors key data.
 * Analytics permission enables persistence; ads permission enables raw click IDs.
 * This does not configure consent for GTM, Meta, Clarity or Binotel.
 */
(function (w, d) {
  'use strict';
  if (w.SupaTracking) return;
  const cfg = Object.assign({project_id:'koloda',site_id:'koloda-main',
    domains:['koloda.ua','www.koloda.ua','test.koloda.ua'],
    test_domains:['test.koloda.ua','localhost'], retention_days:180,
    session_minutes:30, max_history:50}, w.SupaTrackingConfig || {});
  if (!cfg.domains.includes(w.location.hostname)) return;
  const VERSION='0.4.0', DAY=86400000, TTL=Math.min(180, Math.max(1, Number(cfg.retention_days) || 180))*DAY;
  const GAP=cfg.session_minutes*60000;
  const key='supa_tracking:v1:'+cfg.project_id+':'+cfg.site_id;
  const cookieKey='__Host-supa_tracking_'+encodeURIComponent(cfg.project_id)+'.'+encodeURIComponent(cfg.site_id);
  const COOKIE_LIMIT=3600; // includes encoded value; leave space for name/attributes

  const UTMS=['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','utm_source_platform','utm_creative_format','utm_marketing_tactic'];
  const ADS=[...new Set([...['gclid','gbraid','wbraid','fbclid','msclkid','ttclid','dclid','ad_id','adset_id','campaign_id','placement'],...(cfg.extra_click_ids || [])])];
  let consent={analytics:false,ads:false}, started=false, test=false, mem=null;
  let ga={};
  const eventTypes = ['view_item','add_to_cart','begin_checkout','form_submit','order_accepted','phone_click','messenger_click'];
  const now=()=>Date.now();
  const copy=x=>JSON.parse(JSON.stringify(x));
  const clean=(x,n=300)=>String(x||'').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,n);
  function uuid(){return w.crypto.randomUUID ? w.crypto.randomUUID() : Array.from(w.crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');}
  function host(s){try{return new URL(s).hostname.toLowerCase();}catch(_){return '';}}
  function getParams(keys){const p=new URLSearchParams(w.location.search), out={};keys.forEach(k=>{const v=clean(p.get(k),500);if(v)out[k]=v;});return out;}
  // Entry evidence is held only in memory until permission is granted.
  const refPath=(()=>{try{return new URL(d.referrer).pathname;}catch(_){return '';}})();
  const entry={utm:getParams(UTMS),ads:getParams(ADS),referrer:host(d.referrer),landing:clean(w.location.pathname,500),at:now(),refPath};
  const nav=(w.performance && w.performance.getEntriesByType && w.performance.getEntriesByType('navigation')[0] || {}).type || '';
  const domain=(h,base)=>h===base||h.endsWith('.'+base);
  const internal=h=>cfg.domains.includes(h);
  const isGoogle=h=>/^(?:[a-z0-9-]+\.)*google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/i.test(h);
  function classify(e){
    const u=e.utm, a=e.ads, r=e.referrer, s=(u.utm_source||'').toLowerCase(), m=(u.utm_medium||'').toLowerCase();
    const meta=/^(fb|ig|facebook|instagram|meta|msg|an|messenger|audience_network)$/.test(s)||domain(r,'facebook.com')||domain(r,'instagram.com')||!!a.fbclid;
    const plat=/^(ig|instagram)$/.test(s)||domain(r,'instagram.com')?'instagram':/^(fb|facebook)$/.test(s)||domain(r,'facebook.com')?'facebook':s==='msg'||s==='messenger'?'messenger':s==='an'||s==='audience_network'?'audience_network':'meta';
    const paid=/^(cpc|ppc|cpm|paid|paid_social|paidsocial|paid_search|paidsearch|display)$/.test(m);
    const ai=['chatgpt.com','chat.openai.com','gemini.google.com','perplexity.ai','copilot.microsoft.com','claude.ai','deepseek.com','grok.com'];
    const result=(channel,source,medium,confidence)=>({channel,source,medium,confidence});
    if (a.gclid||a.gbraid||a.wbraid) return result('google_ads','google',m==='display'?'display':'cpc','strong');
    if (a.msclkid) return result('microsoft_ads','bing','cpc','strong');
    if (paid && meta && (!s||/^(fb|ig|facebook|instagram|meta|msg|an|messenger|audience_network)$/.test(s))) return result('meta_ads',plat,'paid_social','tagged');
    if (paid && s==='google') return result('google_ads','google',m,'tagged');
    if (paid && /^(bing|microsoft)$/.test(s)) return result('microsoft_ads','bing',m,'tagged');
    if (paid) return result('other_paid',s||'unknown',m,'tagged');
    if (s==='google' && /^(gbp|google_business_profile|google_maps)$/.test((u.utm_campaign||'').toLowerCase())) return result('google_business_profile','google','organic','tagged');
    const ah=ai.find(h=>domain(r,h)||domain(s,h)); if(ah||/^(chatgpt|perplexity|gemini|claude|copilot)$/.test(s)) return result('ai',s||ah,'referral',s?'tagged':'inferred');
    if (/^(email|newsletter)$/.test(m)||/^(email|newsletter)$/.test(s)) return result('email',s||'email','email','tagged');
    if (/^(telegram|viber|whatsapp|sms)$/.test(s)||/^(messenger|messengers|sms)$/.test(m)||domain(r,'t.me')||domain(r,'telegram.org')||domain(r,'viber.com')||domain(r,'whatsapp.com')||domain(r,'wa.me')) return result('messenger',s||r,m||'messenger',s?'tagged':'inferred');
    if (meta && (!s||/^(fb|ig|facebook|instagram|meta|msg|an|messenger|audience_network)$/.test(s))) {
      if (/^(organic|social|organic_social)$/.test(m)) return result('organic_social',plat,'organic_social','tagged');
      if (!a.fbclid && !s) return result('social',plat,'social','inferred');
      return result('meta_unknown',plat,'unknown','inferred');
    }
    if (['linkedin.com','tiktok.com','youtube.com','reddit.com','twitter.com','x.com','pinterest.com'].some(h=>domain(r,h))) return result('social',r,'social','inferred');
    if (m==='organic') return result('organic_search',s||r||'unknown','organic','tagged');
    if (Object.keys(u).length) return result('tagged_other',s||'unknown',m||'unknown','tagged');
    if (a.ttclid) return result('tiktok_click','tiktok','unknown','inferred');
    if (/^maps\.google\./.test(r)||(isGoogle(r)&&/^\/maps(?:\/|$)/.test(e.refPath||''))) return result('google_maps','google','organic','inferred');
    if(isGoogle(r)) return result('organic_search','google','organic','inferred');
    if(domain(r,'seznam.cz')) return result('organic_search','seznam','organic','inferred');
    if(domain(r,'bing.com')) return result('organic_search','bing','organic','inferred');
    if(['duckduckgo.com','yahoo.com','ecosia.org','search.brave.com'].some(h=>domain(r,h))) return result('organic_search',r,'organic','inferred');
    if(r&&!internal(r)) return result('referral',r,'referral','inferred');
    return result('direct','direct','none','unknown');
  }
  function valid(x){return !!(x&&typeof x.visitor_id==='string'&&Array.isArray(x.history)&&Number.isFinite(x.last_activity));}
  function readCookie(){try{const part=d.cookie.split(';').map(v=>v.trim()).find(v=>v.startsWith(cookieKey+'='));if(!part)return null;const x=JSON.parse(decodeURIComponent(part.slice(cookieKey.length+1)));return valid(x)?x:null;}catch(_){return null;}}
  function read(){
    let local=null;try{local=JSON.parse(w.localStorage.getItem(key)||'null');}catch(_){}
    // The full local record wins ties. A newer backup is used if local data is stale.
    const candidates=[local,mem,readCookie()].filter(valid);
    return candidates.reduce((best,x)=>!best||x.last_activity>best.last_activity?x:best,null);
  }
  function encode(x){return encodeURIComponent(JSON.stringify(x));}
  function backup(x){
    const y=copy(x);let value=encode(y);if(value.length<=COOKIE_LIMIT)return value;
    y.cookie_partial=true;
    delete y.events;
    delete y.visit_history;
    // Keep first/last/current/last-non-direct plus counters even if history is large.
    // Never truncate click ID strings: if oversized, omit lower-priority data instead.
    while(y.history.length&&encode(y).length>COOKIE_LIMIT)y.history.shift();
    if(encode(y).length<=COOKIE_LIMIT)return encode(y);
    const touches=()=>['first','last','last_non_direct','current'].map(k=>y[k]).filter(Boolean);
    for(const v of touches()){for(const k of Object.keys(v.utm||{})){if(!['utm_source','utm_medium','utm_campaign','utm_id'].includes(k))delete v.utm[k];}}
    if(encode(y).length<=COOKIE_LIMIT)return encode(y);
    for(const v of touches()){v.click_ids={};v.landing='';v.referrer='';}
    if(encode(y).length<=COOKIE_LIMIT)return encode(y);
    for(const v of touches()){v.utm={};}
    value=encode(y);if(value.length<=COOKIE_LIMIT)return value;
    return ''; // fail closed; never write an invalid or oversized cookie
  }
  function expireCookie(){try{d.cookie=cookieKey+'=; Max-Age=0; Path=/; Secure; SameSite=Lax';}catch(_){}}
  function write(x){
    x.permissions=copy(consent);mem=x;
    try{w.localStorage.setItem(key,JSON.stringify(x));}catch(_){}
    try{const value=backup(x);if(value){d.cookie=cookieKey+'='+value+'; Max-Age='+Math.floor(TTL/1000)+'; Path=/; Secure; SameSite=Lax';}else expireCookie();}catch(_){expireCookie();}
    return x;
  }
  function clear(){mem=null;ga={};started=false;try{w.localStorage.removeItem(key);}catch(_){}expireCookie();}

  function prune(x,t){
    if(!x||!Number.isFinite(x.last_activity)||t-x.last_activity>TTL)return null;
    if(!Array.isArray(x.visit_history)){
      const sessions = new Map();
      for(const touch of x.history) {
        if(touch?.session_id && !sessions.has(touch.session_id))
          sessions.set(touch.session_id,{session_id:touch.session_id,at:touch.at,landing:touch.landing});
      }
      x.visit_history=[...sessions.values()];
    }
    x.visit_history=x.visit_history.filter(v=>v && v.at>=t-TTL).slice(-cfg.max_history);
    x.events=Array.isArray(x.events)?x.events.filter(v=>v && v.at>=t-TTL).slice(-40):[];
    x.history=x.history.filter(v=>v.at>=t-TTL).slice(-cfg.max_history);
    ['first','last','last_non_direct','current'].forEach(k=>{if(x[k]&&x[k].at<t-TTL)x[k]=null;});
    if(!x.first)x.first=x.history[0]||null;
    if(!x.last)x.last=x.history.at(-1)||null;
    if(!x.last_non_direct)x.last_non_direct=x.history.slice().reverse().find(v=>v.channel!=='direct')||null;
    return x;
  }
  function removeAds(x){if(!x)return;[x.first,x.last,x.last_non_direct,x.current,...x.history].forEach(v=>{if(v)v.click_ids={};});}
  function newTouch(t,session){return Object.assign({touch_id:uuid(),session_id:session||uuid(),at:t,utm:copy(entry.utm),click_ids:consent.ads?copy(entry.ads):{},referrer:entry.referrer,landing:entry.landing},classify({...entry,ads:consent.ads ? entry.ads : {}}));}
  function begin(){
    const t=now();let x=prune(read(),t);
    if(!x)x={visitor_id:uuid(),first:null,last:null,last_non_direct:null,current:null,history:[],visit_history:[],last_activity:t,visits:0,pageviews:0};
    if(!consent.ads)removeAds(x);
    const active = x.current && t-x.last_activity < GAP;
    const navigation = nav !== 'reload' && nav !== 'back_forward';
    const differs = (next, previous) => Object.entries(next).some(([key,value]) => previous?.[key] !== value);
    const changed = active && navigation && (differs(entry.utm,x.current.utm)
      || (consent.ads && differs(entry.ads,x.current.click_ids)));
    const explicit = Object.keys(entry.utm).length || (consent.ads && Object.keys(entry.ads).length);
    const external = navigation && !explicit && entry.referrer && !internal(entry.referrer);
    if ((!active && (!x.current || navigation)) || changed || external) {
      const v=newTouch(t,active ? x.current.session_id : null);
      x.current=v;x.last=v;if(!x.first)x.first=v;if(v.channel!=='direct')x.last_non_direct=v;
      x.history.push(v);x.history=x.history.slice(-cfg.max_history);
      if (!active) { x.visits++; addVisit(x,v); }
    }
    x.pageviews++;x.last_activity=t;write(x);started=true;
  }
  function addVisit(x,touch){
    x.visit_history.push({session_id:touch.session_id,at:touch.at,landing:touch.landing});
    x.visit_history=x.visit_history.slice(-cfg.max_history);
  }
  function activity(){if(!consent.analytics||!started)return;const t=now(),x=prune(read(),t);if(!x)return;
    // A new page opens a new inactivity session. Interaction on an already open
    // page after a timeout also starts a session, but cannot imply a fresh ad click.
    if(t-x.last_activity>=GAP){const v={touch_id:uuid(),session_id:uuid(),at:t,utm:{},click_ids:{},referrer:'',landing:clean(w.location.pathname,500),channel:'direct',source:'direct',medium:'none',confidence:'unknown'};x.current=v;x.last=v;if(!x.first)x.first=v;x.history.push(v);x.history=x.history.slice(-cfg.max_history);x.visits++;addVisit(x,v);}
    x.last_activity=t;write(x);
  }
  function setConsent(value){
    const prev=consent;consent={analytics:value&&value.analytics===true,ads:value&&value.ads===true};
    if(!consent.analytics){clear();return status();}
    if(!started)begin();
    else if(prev.ads!==consent.ads){const x=read();if(x){if(!consent.ads)removeAds(x);write(x);}}
    // An ads opt-in later does not reconstruct previously denied click IDs.
    return status();
  }
  function cookie(n){try{const m=d.cookie.split(';').map(x=>x.trim()).find(x=>x.startsWith(n+'='));return m?clean(decodeURIComponent(m.slice(n.length+1)),500):'';}catch(_){return '';}}
  function snapshot(){
    const base={schema_version:1,sdk_version:VERSION,project_id:cfg.project_id,site_id:cfg.site_id,consent:copy(consent),test_mode:test};
    if(!consent.analytics||!started)return base;
    activity();const x=prune(read(),now());if(!x)return base;
    if(!consent.ads)removeAds(x);
    return Object.assign(base,copy(x),{session_id:x.current&&x.current.session_id,first_visit_at:x.first&&new Date(x.first.at).toISOString(),last_visit_at:x.last&&new Date(x.last.at).toISOString(),ga_client_id:ga.client_id||null,ga_session_id:ga.session_id||null,lang:clean(d.documentElement&&d.documentElement.lang,20),fbp:consent.ads?cookie('_fbp'):null,fbc:consent.ads?cookie('_fbc'):null});
  }
  function recordEvent(type, path = w.location.pathname) {
    if (!consent.analytics || !started || !eventTypes.includes(type)) return false;
    activity();
    const x=prune(read(),now());
    if(!x) return false;
    const safePath=typeof path==='string' && /^\/(?!\/)[^?#]*$/.test(path) ? clean(path,200) : '';
    x.events=[...x.events,{type,at:now(),path:safePath}].slice(-40);
    write(x);
    return true;
  }
  function setGaIds(ids){if(!consent.analytics||!ids)return;ga={client_id:clean(ids.client_id,150),session_id:clean(ids.session_id,150)};}
  function status(){let hasLocal=false,hasCookie=false;if(consent.analytics){try{hasLocal=!!w.localStorage.getItem(key);}catch(_){}hasCookie=!!readCookie();}return {version:VERSION,project_id:cfg.project_id,site_id:cfg.site_id,consent:copy(consent),started,test_mode:test,retention_days:TTL/DAY,storage:{local_storage:hasLocal,cookie:hasCookie,local_key:key,cookie_name:cookieKey}};}
  // Diagnostic current URL only. No persistence or advertising identifiers.
  function currentUrlUtm(){return getParams(UTMS);}
  // Page-local classification only. No IDs, history, storage, or consent mutation.
  function limitedAttribution(){
    return classify({...entry,ads:{}});
  }

  function startTest(){if(!cfg.test_domains.includes(w.location.hostname))throw new Error('Test mode is only available on configured test domains');test=true;try{w.sessionStorage.setItem(key+':test','1');}catch(_){}return setConsent({analytics:true,ads:true});}
  function stopTest(){test=false;try{w.sessionStorage.removeItem(key+':test');}catch(_){}return setConsent({analytics:false,ads:false});}
  w.SupaTracking=Object.freeze({setConsent,snapshot,status,setGaIds,startTest,stopTest,currentUrlUtm,limitedAttribution,recordEvent});
  w.addEventListener('storage',e=>{if(e.key!==key&&e.key!==null)return;if(!e.newValue){consent={analytics:false,ads:false};mem=null;started=false;ga={};expireCookie();return;}try{const x=JSON.parse(e.newValue);if(x.permissions&&x.permissions.ads===false){consent.ads=false;removeAds(mem);}}catch(_){} });
  let lastActivity=0;
  ['pointerdown','keydown','scroll','touchstart'].forEach(e=>w.addEventListener(e,()=>{if(now()-lastActivity>15000){lastActivity=now();activity();}},{passive:true}));
  try{if(cfg.test_domains.includes(w.location.hostname)&&w.sessionStorage.getItem(key+':test')==='1')startTest();}catch(_){}
})(window,document);
