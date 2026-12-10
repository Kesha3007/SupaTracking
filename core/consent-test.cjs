const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const window = {};
vm.runInNewContext(fs.readFileSync(__dirname + '/consent.js', 'utf8'), {window});
const {selection, google} = window.SupaTrackingConsent;
const profile = {banner:true,analytics:true,ads:true};
const plain = x => JSON.parse(JSON.stringify(x));
assert.deepEqual(plain(selection(profile, undefined)), {analytics:false,ads:false});
assert.deepEqual(plain(selection(profile, 'v1_01')), {analytics:false,ads:true});
assert.deepEqual(plain(selection(profile, 'v1_10')), {analytics:true,ads:false});
assert.deepEqual(plain(selection({...profile,banner:false}, 'v1_11')), {analytics:false,ads:false});
assert.deepEqual(plain(selection(profile, 'v1_11', true)), {analytics:true,ads:false});
assert.deepEqual(plain(google(selection(profile, 'v1_01'))), {
  analytics_storage:'denied',ad_storage:'granted',ad_user_data:'granted',ad_personalization:'granted',
});
console.log('6 consent policy and Consent Mode V2 checks OK');
