/* Basic Attribution 0.3.2. Current page only; no storage or identifiers. */
(function (w) {
  'use strict';
  const keys = ['utm_source','utm_medium','utm_campaign','utm_content','utm_term'];
  const known = ['google','bing','seznam','duckduckgo'];
  const clean = value => Array.from((value || '').replace(/[\u0000-\u001f\u007f]/g, '').trim()).slice(0,255).join('');
  function parse(value) {
    try {
      const url = new URL(value);
      return ['http:', 'https:'].includes(url.protocol) ? url : null;
    } catch (_) { return null; }
  }
  function capture({policy, decision, landing, referrer, internalDomains = []} = {}) {
    if (policy?.enabled !== true || policy.basisConfirmed !== true
        || typeof policy.basisReference !== 'string' || !policy.basisReference.trim()
        || !['allowed','undecided'].includes(decision)) return undefined;
    const page = parse(landing);
    if (!page) return undefined;
    const marketing = {};
    for (const key of keys) {
      const value = clean(page.searchParams.get(key));
      if (value) marketing[key] = value;
    }
    const source = parse(referrer)?.hostname.toLowerCase();
    if (source && ![page.hostname, ...internalDomains].includes(source) && !marketing.utm_source && !marketing.utm_medium
        && !Object.keys(marketing).length) {
      const origin = known.find(engine => new RegExp('^(?:[^.]+\\.)*' + engine + '\\.(?:com|cz|ua|co\\.uk|com\\.ua)$').test(source));
      marketing.utm_source = origin || source;
      marketing.utm_medium = origin ? 'organic' : 'referral';
    }
    return Object.keys(marketing).length ? {mode:'basic', marketing} : undefined;
  }
  w.SupaTrackingBasic = Object.freeze({capture});
})(window);
