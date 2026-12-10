/* SupaTracking checkout adapter 0.4.0. No network calls. */
(function (w) {
  'use strict';
  function capture() {
    try {
      const s = w.SupaTracking?.snapshot();
      if (!s?.consent?.analytics || s.test_mode || !s.visitor_id) return undefined;
      const {schema_version, sdk_version, project_id, site_id, consent, visitor_id,
        session_id, first, last, last_non_direct, current, visits, pageviews, history, fbp, fbc, ga_client_id, ga_session_id, events, visit_history} = s;
      const doc = {schema_version, sdk_version, project_id, site_id, consent, visitor_id,
        session_id, first, last, last_non_direct, current, visits, pageviews,
        history: history.slice(-20), events: (events || []).slice(-20), visit_history:(visit_history || []).slice(-20), fbp, fbc, ga_client_id, ga_session_id};
      const bytes = () => new TextEncoder().encode(JSON.stringify(doc)).length;
      while (doc.history.length && bytes() > 10000) doc.history.shift();
      while (doc.visit_history.length && bytes() > 10000) doc.visit_history.shift();
      while (doc.events.length && bytes() > 10000) doc.events.shift();
      if (bytes() <= 10000) return doc;
      // Keep the selected and current touches required by checkout. Keep all
      // five original standard UTM fields on the selected touch.
      const selected = doc.last_non_direct || doc.current;
      const essential = (touch, includeUtm) => {
        if (!touch) return null;
        const {touch_id, session_id, at, channel, source, medium, confidence} = touch;
        const utm = {};
        if (includeUtm) for (const key of ['utm_source','utm_medium','utm_campaign','utm_content','utm_term']) {
          if (typeof touch.utm?.[key] === 'string') utm[key] = Array.from(touch.utm[key]).slice(0,255).join('');
        }
        return {touch_id, session_id, at, channel, source, medium, confidence, utm};
      };
      const fallback = {...doc, first:null, last:null, history:[], events:[], visit_history:[], fbp:undefined, fbc:undefined,
        last_non_direct:essential(doc.last_non_direct,true),
        current:essential(doc.current,selected === doc.current)};
      return new TextEncoder().encode(JSON.stringify(fallback)).length <= 10000 ? fallback : undefined;
    } catch (_) {
      return undefined;
    }
  }
  w.SupaTrackingCheckout = Object.freeze({capture});
})(window);
