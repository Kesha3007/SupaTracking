const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const window = {};
for (const key of ['document','localStorage','sessionStorage','crypto']) {
  Object.defineProperty(window, key, {get() { throw Error('Attempted ' + key); }});
}
vm.runInNewContext(fs.readFileSync(__dirname + '/basic-attribution.js','utf8'), {window,URL});
const capture = window.SupaTrackingBasic.capture;
const policy = {enabled:true,basisConfirmed:true,basisReference:'Synthetic approval'};
const input = {policy,decision:'undecided',landing:'https://site.cz/?utm_source=QA&utm_campaign=z&gclid=excluded'};
assert.equal(capture(input).marketing.utm_source,'QA');
assert.deepEqual(Object.keys(capture(input)).sort(),['channel','landing','marketing','mode','original_utm','source']);
assert.equal(capture(input).marketing.gclid,undefined);
for (const decision of ['refused','unknown',undefined]) assert.equal(capture({...input,decision}),undefined);
for (const alt of [{...policy,enabled:false},{...policy,basisConfirmed:false},{...policy,basisReference:''}]) {
  assert.equal(capture({...input,policy:alt}),undefined);
}
assert.equal(capture({...input,landing:'https://site.cz',referrer:'https://search.seznam.cz/?q=x'}).marketing.utm_medium,'organic');
assert.equal(capture({...input,landing:'https://site.cz',referrer:'https://site.cz/previous'}).channel,'direct');
assert.equal(capture({...input,landing:'https://site.ua',referrer:'https://www.google.com.ua/search'}).marketing.utm_source,'google');
console.log('12 Basic Attribution browser checks OK');
