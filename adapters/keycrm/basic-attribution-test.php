<?php
require __DIR__ . '/basic-attribution.php';
$policy = ['enabled'=>true,'basisConfirmed'=>true,'basisReference'=>'Synthetic approval'];
$data = ['mode'=>'basic','marketing'=>['utm_source'=>'qa','gclid'=>'exclude'],'visitor_id'=>'exclude'];
foreach (['refused','unknown','missing'] as $decision) {
    if (supatracking_basic_marketing($data, $policy, $decision) !== []) throw new RuntimeException('Decision');
}
if (supatracking_basic_marketing($data, [], 'undecided') !== []) throw new RuntimeException('Default');
if (supatracking_basic_marketing($data, $policy, 'undecided') !== ['utm_source'=>'qa']) throw new RuntimeException('Allowlist');
echo "5 Basic Attribution PHP checks OK\n";
