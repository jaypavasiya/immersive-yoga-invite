<?php
// Receives one tiny anonymous event from the landing page and appends it to the CSV.
// No names, numbers, emails or IP addresses are stored. City comes from the IP and the IP is then dropped.
//   visit       opened the page (once per visit)            detail: referring site
//   enter       tapped through the logo screen               detail: seconds it took
//   section     scrolled to a part of the page               detail: glimpse | date | zones | journey | host | closing
//   zone_view   picked a zone                                zone
//   book_open   opened the booking popup                     zone
//   book_close  closed the popup without continuing          zone
//   continue    tapped "Continue · I'm coming" (SortMyScene) zone
//   whatsapp    tapped the WhatsApp help button
//   video_sound turned on the glimpse film's sound
//   music_off   switched the mantra off
//   maps        tapped "Open in Maps"
//   pass_open   tapped "Already booked? Open your pass"
//   leave       left or switched away from the page          detail: seconds spent on the page
require __DIR__ . '/lib.php';
header('Cache-Control: no-store'); header('Content-Type: text/plain');
$in = $_POST + $_GET;
if (isset($in['check'])) {                                     // setup check (records nothing)
  require __DIR__ . '/config.php';
  if (!hash_equals(IY_KEY, (string)$in['check'])) { http_response_code(403); exit('Forbidden'); }
  $f = iy_data_file(); $d = dirname($f);
  echo (is_dir($d) && is_writable($d) ? 'storage ok: ' : 'storage NOT writable: ') . (strpos($d, '/public_html/') === false ? 'outside website folder (safe from redeploys)' : 'inside website folder'), "\n";
  $ip = iy_client_ip();
  echo 'your location: ', implode(' / ', array_filter(iy_geo($ip))) ?: 'unknown', ' (ip ', $ip === '' ? 'not found' : 'found', ")\n";
  exit;
}
$events = ['visit', 'enter', 'section', 'zone_view', 'book_open', 'book_close', 'continue', 'whatsapp',
           'video_sound', 'music_off', 'maps', 'pass_open', 'leave'];
$zones  = ['shambho', 'shankara', 'sadashiv', 'samba', ''];
$ev = (string)($in['e'] ?? ''); $zone = strtolower((string)($in['z'] ?? ''));
if (!in_array($ev, $events, true) || !in_array($zone, $zones, true)) { http_response_code(400); exit('bad'); }
$ua = (string)($_SERVER['HTTP_USER_AGENT'] ?? '');
if ($ua === '' || preg_match('/bot|crawl|spider|slurp|facebookexternalhit|preview|headless|lighthouse/i', $ua)) { exit('ok'); }

$clean = function ($k, $len = 40) use ($in) {                  // short, safe text only
  return substr(preg_replace('/[^a-z0-9._\-]/', '', strtolower(str_replace(' ', '-', (string)($in[$k] ?? '')))), 0, $len);
};
$visitor  = substr(preg_replace('/[^a-z0-9]/', '', strtolower((string)($in['v'] ?? ''))), 0, 16) ?: 'unknown';
$visitNo  = max(1, min(999, (int)($in['n'] ?? 1)));
$detail   = $clean('d', 60);
if ($ev === 'enter' || $ev === 'leave') $detail = (string)max(0, min(86400, (int)($in['d'] ?? 0)));
$source   = $clean('s') ?: 'direct';
$medium   = $clean('m');
$campaign = $clean('c', 60);
$ad       = $clean('a', 60);
[$city, $state, $country] = iy_geo(iy_client_ip());
$city = trim(preg_replace('/\s*\(.*\)\s*$/', '', $city));     // "Navi Mumbai (Ghansoli)" -> "Navi Mumbai"
$device = preg_match('/Instagram/i', $ua) ? 'instagram-app' : (preg_match('/FBAN|FBAV/i', $ua) ? 'facebook-app'
        : (preg_match('/iPhone|iPad|iPod/i', $ua) ? 'iphone' : (preg_match('/Android/i', $ua) ? 'android' : 'desktop')));
$time = (new DateTime('now', new DateTimeZone('Asia/Kolkata')))->format('Y-m-d H:i:s');
if (!iy_append([$time, $ev, $zone, $detail, $visitor, $visitNo, $source, $medium, $campaign, $ad, $city, $state, $country, $device])) {
  http_response_code(500); exit('store');
}
echo 'ok';
