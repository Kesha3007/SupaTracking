<?php
require __DIR__ . '/marketing.php';
require __DIR__ . '/attribution.php';

function same($expected, $actual): void {
    if ($expected !== $actual) throw new RuntimeException(json_encode([$expected, $actual]));
}
$now = (int)floor(microtime(true) * 1000);
$paid = ['touch_id'=>'paid','at'=>$now,'channel'=>'google_ads','source'=>'google','medium'=>'cpc',
    'click_ids'=>['gclid'=>'test','other'=>'omit'], 'utm'=>['utm_source'=>'Google','utm_campaign'=>'campaign']];
$direct = ['touch_id'=>'direct','at'=>$now,'channel'=>'direct','source'=>'direct','medium'=>'none',
    'utm'=>['utm_content'=>'must-not-mix']];
$data = ['schema_version'=>1,'project_id'=>'site','site_id'=>'a','visitor_id'=>'visitor',
    'consent'=>['analytics'=>true,'ads'=>true],'last_non_direct'=>$paid,'current'=>$direct,'history'=>[$paid,$direct]];
$valid = supatracking_attribution($data, 'site', 'a', true);
same(['gclid'=>'test'], $valid['last_non_direct']['click_ids']);
same(['utm_source'=>'Google','utm_medium'=>'cpc','utm_campaign'=>'campaign'], supatracking_order_marketing($valid));
$withoutAds = supatracking_attribution($data, 'site', 'a', false);
same(false, $withoutAds['consent']['ads']);
same(false, isset($withoutAds['last_non_direct']['click_ids']));
same(null, supatracking_attribution($data, 'other', 'a', true));
same(null, supatracking_attribution(array_replace($data, ['test_mode'=>true]), 'site', 'a', true));
same(null, supatracking_attribution(array_replace($data, ['consent'=>['analytics'=>false]]), 'site', 'a', true));
same([], supatracking_order_marketing(array_replace($valid, ['last_non_direct'=>null])));
echo "8 checkout attribution checks OK\n";
