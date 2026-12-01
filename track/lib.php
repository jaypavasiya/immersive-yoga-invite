<?php
// Shared helpers for the anonymous tracker.
// Where the data lives: OUTSIDE the website folder, so re-deploying the site never wipes it.
function iy_data_file() {
  $outer = dirname(__DIR__, 3) . '/immersive-data';           // .../domains/gloryyoga.org/immersive-data
  if (!is_dir($outer)) @mkdir($outer, 0750, true);
  if (is_dir($outer) && is_writable($outer)) return $outer . '/events.csv';
  $inner = __DIR__ . '/_data';                                 // fallback inside the site, locked by .htaccess
  if (!is_dir($inner)) @mkdir($inner, 0750, true);
  return $inner . '/events.csv';
}

// One row per action. Old files (first version, 6 columns) are upgraded in place on the next write.
const IY_COLS = ['time_ist', 'event', 'zone', 'detail', 'visitor', 'visit_no', 'source', 'medium', 'campaign', 'ad',
                 'city', 'state', 'country', 'device'];
const IY_OLD_COLS = ['time_ist', 'event', 'zone', 'visitor', 'source', 'device'];

function iy_row($r) {                                          // any known row shape -> full associative row
  $n = count($r);
  if ($n === count(IY_COLS)) return array_combine(IY_COLS, $r);
  if ($n === count(IY_OLD_COLS)) return array_merge(array_fill_keys(IY_COLS, ''), array_combine(IY_OLD_COLS, $r));
  return null;
}

function iy_read() {
  $f = iy_data_file(); $rows = [];
  if (!is_file($f) || ($h = fopen($f, 'r')) === false) return $rows;
  flock($h, LOCK_SH); fgetcsv($h);
  while (($r = fgetcsv($h)) !== false) { if (($x = iy_row($r)) !== null) $rows[] = $x; }
  flock($h, LOCK_UN); fclose($h);
  return $rows;
}

function iy_append(array $row) {
  $f = iy_data_file();
  if (($h = fopen($f, 'c+')) === false) return false;
  flock($h, LOCK_EX);
  $head = fgetcsv($h);
  if ($head === false || $head === [null]) {                   // empty file: write the header
    ftruncate($h, 0); rewind($h); fputcsv($h, IY_COLS);
  } elseif (count($head) !== count(IY_COLS)) {                 // old layout: rewrite every row in the new layout
    $all = [];
    while (($r = fgetcsv($h)) !== false) { if (($x = iy_row($r)) !== null) $all[] = $x; }
    ftruncate($h, 0); rewind($h); fputcsv($h, IY_COLS);
    foreach ($all as $x) fputcsv($h, array_values($x));
  }
  fseek($h, 0, SEEK_END);
  fputcsv($h, $row);
  fflush($h); flock($h, LOCK_UN); fclose($h);
  return true;
}

function iy_key_ok() { require __DIR__ . '/config.php'; return isset($_GET['key']) && hash_equals(IY_KEY, (string)$_GET['key']); }

// ---- city lookup (IP Geolocation by DB-IP, https://db-ip.com, CC BY 4.0) ----
// City and state for India and the UAE, country elsewhere. The IP address itself is never stored.
function iy_client_ip() {
  foreach (['HTTP_CF_CONNECTING_IP', 'HTTP_X_REAL_IP', 'HTTP_X_FORWARDED_FOR', 'REMOTE_ADDR'] as $k) {
    if (empty($_SERVER[$k])) continue;
    $ip = trim(explode(',', $_SERVER[$k])[0]);
    if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) return $ip;
  }
  return '';
}
function iy_geo($ip) {
  $none = ['', '', ''];
  if ($ip === '' || ($bin = @inet_pton($ip)) === false) return $none;
  $dir = __DIR__ . '/_geo/';
  if (strlen($bin) === 4) { $file = $dir . 'geo4.bin'; $size = 10; $key = unpack('N', $bin)[1]; $fmt = 'Na/Nb/nl'; }
  else { $file = $dir . 'geo6.bin'; $size = 18; $key = substr($bin, 0, 8); $fmt = null; }
  if (!is_file($file) || ($h = fopen($file, 'rb')) === false) return $none;
  $lo = 0; $hi = intdiv(filesize($file), $size) - 1; $hit = -1;
  while ($lo <= $hi) {
    $mid = ($lo + $hi) >> 1; fseek($h, $mid * $size); $rec = fread($h, $size);
    if ($fmt) { $u = unpack($fmt, $rec); $a = $u['a']; $b = $u['b']; $cmpA = $key <=> $a; $cmpB = $key <=> $b; }
    else { $a = substr($rec, 0, 8); $b = substr($rec, 8, 8); $cmpA = strcmp($key, $a); $cmpB = strcmp($key, $b); }
    if ($cmpA < 0) $hi = $mid - 1;
    elseif ($cmpB > 0) $lo = $mid + 1;
    else { $hit = unpack('n', substr($rec, $size - 2, 2))[1]; break; }
  }
  fclose($h);
  if ($hit < 0) return $none;
  $labels = @file($dir . 'geo-labels.txt', FILE_IGNORE_NEW_LINES);
  if (!$labels || !isset($labels[$hit])) return $none;
  return array_pad(explode('|', $labels[$hit]), 3, '');
}
