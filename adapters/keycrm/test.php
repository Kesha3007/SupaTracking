<?php
require __DIR__.'/marketing.php';
function eq($actual,$expected) {if($actual!==$expected) throw new Exception(var_export([$actual,$expected],true));}
$m=['utm_source'=>'google','utm_medium'=>'organic','utm_campaign'=>'winter','gclid'=>'not forwarded','utm_term'=>[]];
$expected=['utm_source'=>'google','utm_medium'=>'organic','utm_campaign'=>'winter'];
eq(supatracking_marketing($m),$expected);
eq(supatracking_keycrm_order(['source_id'=>13],$m),['source_id'=>13,'marketing'=>$expected]);
eq(supatracking_keycrm_card(['source_id'=>13],$m),array_merge(['source_id'=>13],$expected));
eq(supatracking_keycrm_order(['source_id'=>13],null),['source_id'=>13]);
eq(supatracking_keycrm_card(['source_id'=>13],['utm_source'=>[]]),['source_id'=>13]);
eq(supatracking_marketing(['utm_term'=>str_repeat('д',300)]),['utm_term'=>str_repeat('д',255)]);
eq(supatracking_marketing(['utm_source'=>"\xFF"]),[]);
echo "7 PHP adapter scenarios OK\n";
