<?php
require_once __DIR__ . '/marketing.php';

/** Site policy and decision come from the server, never the checkout payload. */
function supatracking_basic_marketing($input, array $policy, string $decision): array {
    if (($policy['enabled'] ?? null) !== true || ($policy['basisConfirmed'] ?? null) !== true
        || !is_string($policy['basisReference'] ?? null) || trim($policy['basisReference']) === ''
        || !in_array($decision, ['allowed','undecided'], true)
        || !is_array($input) || ($input['mode'] ?? '') !== 'basic') return [];
    return supatracking_marketing($input['marketing'] ?? null);
}
