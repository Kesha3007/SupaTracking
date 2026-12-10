const assert = require('node:assert/strict');
require('./marketing.js');
const g = globalThis.SupaTrackingKeyCRM.getMarketing;
assert.deepEqual(g(), {});
function set(s){globalThis.SupaTracking={snapshot:()=>s};}
set({consent:{analytics:false},current:{source:'google'}});assert.deepEqual(g(),{});
set({consent:{analytics:true},test_mode:true,current:{source:'google'}});assert.deepEqual(g(),{});
set({consent:{analytics:true},current:{source:'direct',medium:'none'},last_non_direct:{source:'google',medium:'organic',utm:{}}});assert.deepEqual(g(),{utm_source:'google',utm_medium:'organic'});
set({consent:{analytics:true},current:{source:'instagram',medium:'paid_social',utm:{utm_source:'ig',utm_medium:'paid_social',utm_campaign:'winter',utm_content:'ad',utm_term:'audience'}}});assert.deepEqual(g(),{utm_source:'ig',utm_medium:'paid_social',utm_campaign:'winter',utm_content:'ad',utm_term:'audience'});
set({consent:{analytics:true},current:{source:'meta',medium:'unknown',utm:{}}});assert.deepEqual(g(),{utm_source:'meta',utm_medium:'unknown'});
set({consent:{analytics:true},current:{source:'direct',medium:'none'}});assert.deepEqual(g(),{utm_source:'direct',utm_medium:'none'});
set({consent:{analytics:true},current:{source:'google',medium:'organic',utm:{utm_campaign:'x'.repeat(500),utm_content:42}}});assert.equal(g().utm_campaign.length,255);assert.equal(g().utm_content,undefined);
set({consent:{analytics:true},current:{source:'google',medium:'organic',utm:{utm_campaign:'з'.repeat(500)}}});assert.equal(Array.from(g().utm_campaign).length,255);
globalThis.SupaTracking={snapshot:()=>{throw Error('blocked')}};assert.deepEqual(g(),{});
console.log('10 browser adapter scenarios OK');
