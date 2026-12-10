/* SupaTracking checkout adapter 0.3.0. No network calls. */
(function (w) {
  'use strict';
  function capture() {
    try {
      const s = w.SupaTracking?.snapshot();
      if (!s?.consent?.analytics || s.test_mode || !s.visitor_id) return undefined;
      const {schema_version, sdk_version, project_id, site_id, consent, visitor_id,
        session_id, first, last, last_non_direct, current, visits, pageviews, history, fbp, fbc} = s;
      const doc = {schema_version, sdk_version, project_id, site_id, consent, visitor_id,
        session_id, first, last, last_non_direct, current, visits, pageviews,
        history: history.slice(-20), fbp, fbc};
      const bytes = () => new TextEncoder().encode(JSON.stringify(doc)).length;
      while (doc.history.length && bytes() > 10000) doc.history.shift();
      return bytes() <= 10000 ? doc : undefined;
    } catch (_) {
      return undefined;
    }
  }
  w.SupaTrackingCheckout = Object.freeze({capture});
})(window);
