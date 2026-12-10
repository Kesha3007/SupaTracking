const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const utm = Object.fromEntries(['source','medium','campaign','content','term'].map(key=>['utm_'+key,(key+'в').repeat(500)]));
const selected = {touch_id:'paid',session_id:'session',at:Date.now(),channel:'google_ads',source:'google',medium:'cpc',utm,
  click_ids:{gclid:'x'.repeat(500)},landing:'/somewhere'};
const current = {touch_id:'direct',session_id:'session',at:Date.now(),channel:'direct',source:'direct',medium:'none',utm:{}};
const state = {schema_version:1,sdk_version:'0.3.3',project_id:'p',site_id:'s',consent:{analytics:true,ads:true},
  visitor_id:'visitor',session_id:'session',first:selected,last:current,last_non_direct:selected,current,history:[selected,current]};
const window = {SupaTracking:{snapshot:()=>state}};
vm.runInNewContext(fs.readFileSync(__dirname+'/checkout.js','utf8'), {window,TextEncoder});
const result = window.SupaTrackingCheckout.capture();
assert.ok(result);
assert.equal(result.current.touch_id,'direct');
assert.equal(result.last_non_direct.touch_id,'paid');
assert.deepEqual(Object.keys(result.last_non_direct.utm),Object.keys(utm));
assert.ok(Buffer.byteLength(JSON.stringify(result)) <= 10000);
const slim = window.SupaTrackingCheckout.compact({...result, history:[selected], events:[{type:'form_submit'}]});
assert.equal(slim.history.length,0);
assert.equal(slim.events.length,0);
assert.deepEqual(Object.keys(slim.last_non_direct.utm),Object.keys(utm));
assert.equal(window.SupaTrackingCheckout.compact(undefined),undefined);
state.consent.analytics=false;
assert.equal(window.SupaTrackingCheckout.capture(),undefined);
console.log('Checkout keeps selected standard UTM on oversized snapshots');
