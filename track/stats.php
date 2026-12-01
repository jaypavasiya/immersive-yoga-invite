<?php
// Live dashboard: https://immersive.gloryyoga.org/track/stats.php?key=…  (refreshes every 30 s)
require __DIR__ . '/lib.php';
if (!iy_key_ok()) { http_response_code(403); exit('Forbidden'); }
header('Cache-Control: no-store');
$rows = iy_read();
$tz = new DateTimeZone('Asia/Kolkata');
$today = (new DateTime('now', $tz))->format('Y-m-d');
$Z = ['shambho' => ['Shambho', '#ef8a80'], 'shankara' => ['Shankara', '#9ad99a'], 'sadashiv' => ['Sadashiv', '#5cc06f'], 'samba' => ['Samba', '#7aa7ff']];
$h = function ($s) { return htmlspecialchars((string)$s, ENT_QUOTES); };
$pct = function ($a, $b) { return $b ? round(100 * $a / $b) . '%' : '–'; };

// ---- one profile per visitor ----
$V = [];                                   // visitor => profile
$ev = [];                                  // event => [visitor => 1]
$zoneEv = [];                              // zone|event => [visitor => 1]
$zoneToday = [];                           // zone => continue taps today
$hours = array_fill(0, 24, 0);
foreach ($rows as $r) {
  $v = $r['visitor']; $e = $r['event'];
  if (!isset($V[$v])) $V[$v] = ['src' => '', 'camp' => '', 'ad' => '', 'city' => '', 'state' => '', 'country' => '', 'device' => '', 'secs' => 0, 'n' => 1, 'first' => $r['time_ist'], 'cont' => false, 'entered' => false];
  $p = &$V[$v];
  if ($p['src'] === '' && $r['source'] !== '') $p['src'] = $r['source'];
  if ($p['camp'] === '' && $r['campaign'] !== '') $p['camp'] = $r['campaign'];
  if ($p['ad'] === '' && $r['ad'] !== '') $p['ad'] = $r['ad'];
  if ($p['city'] === '' && $r['city'] !== '') { $p['city'] = $r['city']; $p['state'] = $r['state']; }
  if ($p['country'] === '' && $r['country'] !== '') $p['country'] = $r['country'];
  if ($r['device'] !== '') $p['device'] = $r['device'];
  $p['n'] = max($p['n'], (int)$r['visit_no']);
  if ($e === 'leave') $p['secs'] = max($p['secs'], (int)$r['detail']);
  if ($e === 'continue') $p['cont'] = true;
  if ($e === 'enter') $p['entered'] = true;
  unset($p);
  $key = $e === 'section' ? 'section:' . $r['detail'] : $e;
  $ev[$key][$v] = 1;
  if ($r['zone'] !== '' && isset($Z[$r['zone']])) {
    $zoneEv[$r['zone'] . '|' . $e][$v] = 1;
    if ($e === 'continue' && substr($r['time_ist'], 0, 10) === $today) $zoneToday[$r['zone']] = ($zoneToday[$r['zone']] ?? 0) + 1;
  }
  if ($e === 'visit') $hours[(int)substr($r['time_ist'], 11, 2)]++;
}
$P = function ($key) use ($ev) { return count($ev[$key] ?? []); };
$ZP = function ($z, $e) use ($zoneEv) { return count($zoneEv[$z . '|' . $e] ?? []); };
$people = count($V);
$todayPeople = count(array_filter($V, function ($p) use ($today) { return substr($p['first'], 0, 10) === $today; }));
$visited = max($P('visit'), 1);
$cont = $P('continue');

// closed the popup without ever continuing that zone
$dropped = [];
foreach ($Z as $id => $_) {
  $dropped[$id] = count(array_diff_key($zoneEv[$id . '|book_close'] ?? [], $zoneEv[$id . '|continue'] ?? []));
}

// group helper: field => [visitors, continued]
$group = function ($field, $fallback = 'unknown') use ($V) {
  $g = [];
  foreach ($V as $p) { $k = $p[$field] !== '' ? $p[$field] : $fallback; $g[$k][0] = ($g[$k][0] ?? 0) + 1; $g[$k][1] = ($g[$k][1] ?? 0) + ($p['cont'] ? 1 : 0); }
  uasort($g, function ($a, $b) { return $b[0] <=> $a[0] ?: $b[1] <=> $a[1]; });
  return $g;
};
$bySrc = $group('src', 'direct');
$byCamp = array_filter($group('camp', ''), function ($k) { return $k !== ''; }, ARRAY_FILTER_USE_KEY);
$byAd = array_filter($group('ad', ''), function ($k) { return $k !== ''; }, ARRAY_FILTER_USE_KEY);
$byDev = $group('device');
$byCity = []; $byState = []; $abroad = [];
foreach ($V as $p) {
  if ($p['country'] === 'IN' || $p['country'] === 'AE') {
    $c = ($p['city'] ?: 'unknown') . ($p['country'] === 'AE' ? ' (UAE)' : '');
    $byCity[$c][0] = ($byCity[$c][0] ?? 0) + 1; $byCity[$c][1] = ($byCity[$c][1] ?? 0) + ($p['cont'] ? 1 : 0);
    $s = $p['state'] ?: 'unknown';
    $byState[$s][0] = ($byState[$s][0] ?? 0) + 1; $byState[$s][1] = ($byState[$s][1] ?? 0) + ($p['cont'] ? 1 : 0);
  } elseif ($p['country'] !== '') { $abroad[$p['country']] = ($abroad[$p['country']] ?? 0) + 1; }
}
$sortG = function (&$g) { uasort($g, function ($a, $b) { return $b[0] <=> $a[0] ?: $b[1] <=> $a[1]; }); };
$sortG($byCity); $sortG($byState); arsort($abroad);

// engagement
$secs = array_values(array_filter(array_column($V, 'secs')));
sort($secs);
$median = $secs ? $secs[intdiv(count($secs), 2)] : 0;
$fmt = function ($s) { return $s >= 60 ? floor($s / 60) . 'm ' . ($s % 60) . 's' : $s . 's'; };
$stayed60 = count(array_filter($secs, function ($s) { return $s >= 60; }));
$returning = count(array_filter($V, function ($p) { return $p['n'] >= 2; }));
$maxHour = max($hours) ?: 1;

$table = function ($title, $g, $limit = 12, $col = 'Name') use ($h, $pct) {
  if (!$g) return '';
  $o = '<div class="card"><h3>' . $h($title) . '</h3><table><tr><th>' . $h($col) . '</th><th>People</th><th>To tickets</th><th>Rate</th></tr>';
  foreach (array_slice($g, 0, $limit, true) as $k => [$a, $b]) $o .= '<tr><td>' . $h($k) . '</td><td>' . $a . '</td><td>' . $b . '</td><td>' . $pct($b, $a) . '</td></tr>';
  return $o . '</table></div>';
};
$names = ['visit' => 'Opened the page', 'enter' => 'Entered (logo tap)', 'section' => 'Scrolled to', 'zone_view' => 'Looked at zone', 'book_open' => 'Opened booking',
  'book_close' => 'Closed booking', 'continue' => 'Continued to tickets', 'whatsapp' => 'WhatsApp help', 'video_sound' => 'Film sound on', 'music_off' => 'Music off',
  'maps' => 'Opened Maps', 'pass_open' => 'Opened pass', 'leave' => 'Left after'];
$funnel = [['Opened the page', $P('visit')], ['Tapped the logo to enter', $P('enter')], ['Scrolled to the zones', $P('section:zones')],
  ['Picked a zone', $P('zone_view')], ['Opened the booking popup', $P('book_open')], ['Continued to SortMyScene', $cont]];
?><!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="refresh" content="30"><meta name="robots" content="noindex,nofollow"><title>Live interest · Immersive Yoga</title>
<style>
body{margin:0;background:#07070c;color:#eee;font:16px/1.45 system-ui,-apple-system,Segoe UI,Roboto,sans-serif;padding:24px;max-width:1280px}
h1{font-weight:500;margin:0 0 4px}h2{font-weight:500;margin:0 0 12px;font-size:1.35rem}h3{margin:0 0 10px;font-size:1.05rem;font-weight:600}
.sub,.lbl{color:#9a95a8}.sub{margin:0 0 22px}.lbl{font-size:.9rem}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(230px,1fr));gap:14px}
.card{border-radius:18px;padding:18px;background:linear-gradient(145deg,rgba(255,255,255,.07),rgba(255,255,255,.02));border:1px solid rgba(255,255,255,.1);overflow-x:auto}
.big{font-size:2.6rem;font-weight:700;line-height:1}
.row{display:flex;justify-content:space-between;gap:10px;border-top:1px solid rgba(255,255,255,.08);padding:6px 0;font-size:.95rem}
table{width:100%;border-collapse:collapse;font-size:.9rem}td,th{padding:6px 8px;border-bottom:1px solid rgba(255,255,255,.08);text-align:left;white-space:nowrap}th{color:#9a95a8;font-weight:500}
section{margin-top:30px}.pill{display:inline-block;padding:2px 10px;border-radius:99px;background:rgba(255,255,255,.08);margin:2px 6px 2px 0}
.bar{display:grid;grid-template-columns:minmax(150px,220px) 1fr 70px;gap:10px;align-items:center;margin:7px 0;font-size:.95rem}
.bar i{display:block;height:12px;border-radius:9px;background:linear-gradient(90deg,#d8b25c,#f5dd9b)}
.hours{display:grid;grid-template-columns:repeat(24,1fr);gap:3px;align-items:end;height:110px}
.hours div{background:#d8b25c;border-radius:4px 4px 0 0;min-height:2px}.hl{display:grid;grid-template-columns:repeat(24,1fr);gap:3px;font-size:.7rem;color:#9a95a8;text-align:center}
</style></head><body>
<h1>Live interest · Immersive Yoga Festival</h1>
<p class="sub">Updates every 30 seconds. "People" counts each phone or computer once. Last update <?= $h((new DateTime('now', $tz))->format('d M, H:i:s')) ?> IST.</p>

<div class="grid">
  <div class="card"><h3>People on the page</h3><div class="big"><?= $people ?></div><div class="lbl"><?= $todayPeople ?> new today · <?= $returning ?> came back more than once</div></div>
  <div class="card"><h3>Headed to tickets</h3><div class="big"><?= $cont ?></div><div class="lbl">tapped "Continue · I'm coming" · <?= $pct($cont, $P('visit')) ?> of visitors</div></div>
  <div class="card"><h3>Time on page</h3><div class="big"><?= $fmt($median) ?></div><div class="lbl">typical visit · <?= $stayed60 ?> people stayed over a minute</div></div>
  <div class="card"><h3>Asked for help</h3><div class="big"><?= $P('whatsapp') ?></div><div class="lbl">people tapped WhatsApp</div></div>
</div>

<section><h2>Booking funnel</h2><div class="card">
<?php foreach ($funnel as [$label, $n]): ?>
  <div class="bar"><span><?= $h($label) ?></span><i style="width:<?= max(1, round(100 * $n / $visited)) ?>%"></i><b><?= $n ?></b></div>
<?php endforeach; ?>
  <p class="lbl">Biggest drop between two steps = the place to fix first. SortMyScene shows how many actually paid.</p></div></section>

<section><h2>Zones</h2><div class="grid">
<?php foreach ($Z as $id => [$name, $col]): ?>
  <div class="card" style="border-color:<?= $col ?>55"><h3 style="color:<?= $col ?>"><?= $name ?></h3>
    <div class="big"><?= $ZP($id, 'continue') ?></div><div class="lbl">people continued to tickets</div>
    <div class="row"><span>Today (taps)</span><b><?= $zoneToday[$id] ?? 0 ?></b></div>
    <div class="row"><span>Looked at this zone</span><b><?= $ZP($id, 'zone_view') ?></b></div>
    <div class="row"><span>Opened booking popup</span><b><?= $ZP($id, 'book_open') ?></b></div>
    <div class="row"><span>Closed it without continuing</span><b><?= $dropped[$id] ?></b></div>
  </div>
<?php endforeach; ?>
</div></section>

<section><h2>Where people come from</h2><div class="grid">
<?= $table('Channel (utm_source or referring app)', $bySrc, 12, 'Channel') ?>
<?= $table('Campaign (utm_campaign)', $byCamp, 12, 'Campaign') ?>
<?= $table('Ad / post (utm_content)', $byAd, 12, 'Ad') ?>
<?= $table('Device', $byDev, 8, 'Device') ?>
</div></section>

<section><h2>Where people are</h2><div class="grid">
<?= $table('City (India and UAE)', $byCity, 15, 'City') ?>
<?= $table('State', $byState, 12, 'State') ?>
<?php if ($abroad): ?><div class="card"><h3>Other countries</h3><?php foreach (array_slice($abroad, 0, 15, true) as $k => $n) echo '<span class="pill">' . $h($k) . ': <b>' . $n . '</b></span>'; ?></div><?php endif; ?>
</div><p class="lbl">Mobile networks often report a nearby hub city, so trust the state more than the exact city.</p></section>

<section><h2>What they did on the page</h2><div class="grid">
  <div class="card"><h3>How far they scrolled</h3>
<?php foreach (['glimpse' => 'Glimpse film', 'date' => 'Date reveal', 'zones' => 'Zones', 'journey' => 'Experience flow', 'host' => 'Host', 'closing' => 'End of page'] as $k => $label): $n = $P('section:' . $k); ?>
    <div class="row"><span><?= $label ?></span><b><?= $n ?> · <?= $pct($n, $P('visit')) ?></b></div>
<?php endforeach; ?></div>
  <div class="card"><h3>Actions</h3>
    <div class="row"><span>Turned on the film's sound</span><b><?= $P('video_sound') ?></b></div>
    <div class="row"><span>Switched the music off</span><b><?= $P('music_off') ?></b></div>
    <div class="row"><span>Opened Maps</span><b><?= $P('maps') ?></b></div>
    <div class="row"><span>Opened their pass</span><b><?= $P('pass_open') ?></b></div>
    <div class="row"><span>Never tapped past the logo</span><b><?= max(0, $P('visit') - $P('enter')) ?></b></div>
  </div>
  <div class="card"><h3>When people visit (IST)</h3>
    <div class="hours"><?php foreach ($hours as $i => $n) echo '<div title="' . $i . ':00 · ' . $n . '" style="height:' . max(2, round(100 * $n / $maxHour)) . '%"></div>'; ?></div>
    <div class="hl"><?php for ($i = 0; $i < 24; $i++) echo '<span>' . ($i % 3 ? '' : $i) . '</span>'; ?></div>
    <p class="lbl">Best hours to post stories and run ads.</p></div>
</div></section>

<section><h2>Latest activity</h2><div class="card"><table><tr><th>Time (IST)</th><th>Action</th><th>Zone / detail</th><th>Channel</th><th>City</th><th>Device</th></tr>
<?php foreach (array_slice(array_reverse($rows), 0, 40) as $r):
  $d = $Z[$r['zone']][0] ?? ''; if ($r['event'] === 'leave' || $r['event'] === 'enter') $d = $fmt((int)$r['detail']); elseif ($d === '') $d = $r['detail']; ?>
<tr><td><?= $h($r['time_ist']) ?></td><td><?= $h($names[$r['event']] ?? $r['event']) ?></td><td><?= $h($d) ?></td><td><?= $h($r['source']) ?></td><td><?= $h($r['city'] ?: $r['country']) ?></td><td><?= $h($r['device']) ?></td></tr>
<?php endforeach; ?></table></div></section>
<p class="lbl" style="margin-top:28px">City data: <a style="color:#9a95a8" href="https://db-ip.com">IP Geolocation by DB-IP</a> (CC BY 4.0). No names, numbers or IP addresses are stored.</p>
</body></html>
