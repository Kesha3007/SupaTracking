/* SupaTracking → KeyCRM v0.1.0. Include/import once, then call getMarketing()
 * at existing form submission. No requests, no new storage, no credentials. */
(function (root) {
  'use strict';
  function getMarketing() {
    try {
      const s = root.SupaTracking?.snapshot();
      if (!s?.consent?.analytics || s.test_mode) return {};
      const t = s.last_non_direct || s.current;
      if (!t) return {};
      const u = t.utm || {};
      const fields = {
        utm_source: u.utm_source || t.source,
        utm_medium: u.utm_medium || t.medium,
        utm_campaign: u.utm_campaign,
        utm_content: u.utm_content,
        utm_term: u.utm_term
      };
      const result = {};
      for (const [k, v] of Object.entries(fields)) {
        if (typeof v !== 'string') continue;
        const clean = v.replace(/[\u0000-\u001f\u007f]/g, '').trim();
        if (clean) result[k] = Array.from(clean).slice(0, 255).join('');
      }
      return result;
    } catch (_) { return {}; }
  }
  root.SupaTrackingKeyCRM = Object.freeze({getMarketing});
})(typeof window !== 'undefined' ? window : globalThis);
