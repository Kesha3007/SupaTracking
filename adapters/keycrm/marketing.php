<?php
/** SupaTracking → KeyCRM v0.1.0. No network calls. */
function supatracking_marketing($input): array {
    if (!is_array($input)) return [];
    $out = [];
    foreach (['utm_source','utm_medium','utm_campaign','utm_content','utm_term'] as $key) {
        $v = $input[$key] ?? null;
        if (!is_string($v) || strlen($v) > 4096 || !preg_match('//u', $v)) continue;
        $v = trim(preg_replace('/[\x00-\x1F\x7F]/u', '', $v));
        if ($v === '') continue;
        // Conservative maximum, preserve UTF-8 boundaries.
        if (preg_match('/^.{1,255}/us', $v, $m)) $out[$key] = $m[0];
    }
    return $out;
}
function supatracking_keycrm_order(array $payload, $marketing): array {
    $m = supatracking_marketing($marketing);
    if ($m) $payload['marketing'] = array_replace(
        is_array($payload['marketing'] ?? null) ? $payload['marketing'] : [], $m);
    return $payload;
}
function supatracking_keycrm_card(array $payload, $marketing): array {
    return array_replace($payload, supatracking_marketing($marketing));
}
