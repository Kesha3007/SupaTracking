<?php
/** Validate a bounded checkout snapshot and derive KeyCRM fields from one touch. */
function supatracking_text($value, int $limit): ?string {
    if (!is_string($value) || strlen($value) > 4096 || !preg_match('//u', $value)) return null;
    $value = trim(preg_replace('/[\p{Cc}\p{Cf}]/u', '', $value));
    if ($value === '' || !preg_match('/^.{1,' . $limit . '}/us', $value, $match)) return null;
    return $match[0];
}

function supatracking_map($data, array $keys, int $limit): array {
    $result = [];
    if (!is_array($data)) return $result;
    foreach ($keys as $key) {
        $value = supatracking_text($data[$key] ?? null, $limit);
        if ($value !== null) $result[$key] = $value;
    }
    return $result;
}

function supatracking_touch($touch, bool $ads, int $now, int $days): ?array {
    if (!is_array($touch)) return null;
    $at = $touch['at'] ?? null;
    if (!is_int($at) || $at < $now - $days * 86400000 || $at > $now + 300000) return null;
    $fields = supatracking_map($touch, ['touch_id','session_id','channel','source','medium','confidence','referrer','landing'], 500);
    if (!isset($fields['touch_id'], $fields['channel'])) return null;
    if (isset($fields['landing']) && !preg_match('~^/(?!/)[^?#]*$~u', $fields['landing'])) unset($fields['landing']);
    if (isset($fields['referrer']) && !preg_match('/^[a-z0-9.-]+$/iD', $fields['referrer'])) unset($fields['referrer']);
    $fields['at'] = $at;
    $fields['utm'] = supatracking_map($touch['utm'] ?? null,
        ['utm_source','utm_medium','utm_campaign','utm_content','utm_term','utm_id','utm_source_platform','utm_creative_format','utm_marketing_tactic'], 500);
    if ($ads) $fields['click_ids'] = supatracking_map($touch['click_ids'] ?? null,
        ['gclid','gbraid','wbraid','fbclid','msclkid','ttclid','dclid','ad_id','adset_id','campaign_id','placement'], 500);
    return $fields;
}

function supatracking_attribution($input, string $project, string $site, bool $adsAllowed, int $days = 180): ?array {
    if (!is_array($input) || ($input['schema_version'] ?? null) !== 1
        || ($input['project_id'] ?? '') !== $project || ($input['site_id'] ?? '') !== $site
        || ($input['test_mode'] ?? false) !== false
        || !is_array($input['consent'] ?? null) || ($input['consent']['analytics'] ?? null) !== true) return null;
    $ads = $adsAllowed && ($input['consent']['ads'] ?? null) === true;
    $result = supatracking_map($input, ['sdk_version','visitor_id','session_id'], 64);
    if (!isset($result['visitor_id'])) return null;
    $result += ['schema_version'=>1, 'project_id'=>$project, 'site_id'=>$site,
        'consent'=>['analytics'=>true, 'ads'=>$ads]];
    $now = (int)floor(microtime(true) * 1000);
    $days = max(1, min(180, $days));
    foreach (['first','last','last_non_direct','current'] as $key) {
        $result[$key] = supatracking_touch($input[$key] ?? null, $ads, $now, $days);
    }
    if (!$result['current']) return null;
    $history = is_array($input['history'] ?? null) ? array_slice($input['history'], -20) : [];
    $result['history'] = array_values(array_filter(array_map(
        fn($touch) => supatracking_touch($touch, $ads, $now, $days), $history)));
    foreach (['visits','pageviews'] as $key) {
        if (is_int($input[$key] ?? null)) $result[$key] = max(0, min(1000000, $input[$key]));
    }
    $result += supatracking_map($input, ['ga_client_id','ga_session_id'], 150);
    $result['visit_history'] = [];
    foreach (array_slice(is_array($input['visit_history'] ?? null) ? $input['visit_history'] : [], -20) as $visit) {
        if (!is_array($visit)) continue;
        $id = supatracking_text($visit['session_id'] ?? null, 64);
        $at = $visit['at'] ?? null;
        if (!$id || !is_int($at) || $at < $now - $days * 86400000 || $at > $now + 300000) continue;
        $path = supatracking_text($visit['landing'] ?? null, 200);
        $result['visit_history'][] = ['session_id'=>$id,'at'=>$at,
            'landing'=>$path && preg_match('~^/(?!/)[^?#]*$~u',$path) ? $path : ''];
    }
    $result['events'] = [];
    $types = ['view_item','add_to_cart','begin_checkout','form_submit','order_accepted','phone_click','messenger_click'];
    foreach (array_slice(is_array($input['events'] ?? null) ? $input['events'] : [], -20) as $event) {
        if (!is_array($event) || !in_array($event['type'] ?? null, $types, true)) continue;
        $at = $event['at'] ?? null;
        if (!is_int($at) || $at < $now - $days * 86400000 || $at > $now + 300000) continue;
        $path = supatracking_text($event['path'] ?? null, 200);
        $result['events'][] = ['type'=>$event['type'],'at'=>$at,
            'path'=>$path && preg_match('~^/(?!/)[^?#]*$~u', $path) ? $path : ''];
    }
    if ($ads) $result += supatracking_map($input, ['fbp','fbc'], 500);
    return $result;
}

function supatracking_order_marketing($snapshot): array {
    if (!is_array($snapshot)) return [];
    $touch = $snapshot['last_non_direct'] ?? $snapshot['current'] ?? [];
    if (in_array($touch['channel'] ?? 'direct', ['direct','unknown'], true)) return [];
    $marketing = $touch['utm'] ?? [];
    foreach (['source','medium'] as $key) {
        $value = $touch[$key] ?? '';
        if (!isset($marketing['utm_' . $key]) && !in_array($value, ['', 'unknown', 'none', 'direct'], true)) {
            $marketing['utm_' . $key] = $value;
        }
    }
    return supatracking_marketing($marketing);
}
