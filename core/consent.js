/* SupaTracking 0.3.1 — shared consent policy and Google Consent Mode V2. */
(function (w) {
  'use strict';
  function selection(policy, saved, auto = false) {
    const match = typeof saved === 'string' && /^v1_[01][01]$/.test(saved);
    const allowed = policy.banner === true && match;
    return {
      analytics: policy.analytics === true && (auto === true || (allowed && saved[3] === '1')),
      ads: auto !== true && policy.ads === true && allowed && saved[4] === '1',
    };
  }

  function google(choice) {
    return {
      analytics_storage: choice.analytics ? 'granted' : 'denied',
      ad_storage: choice.ads ? 'granted' : 'denied',
      ad_user_data: choice.ads ? 'granted' : 'denied',
      ad_personalization: choice.ads ? 'granted' : 'denied',
    };
  }

  w.SupaTrackingConsent = Object.freeze({selection, google});
})(window);
