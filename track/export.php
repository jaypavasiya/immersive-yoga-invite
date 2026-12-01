<?php
// Raw data as CSV for Google Sheets: =IMPORTDATA("https://immersive.gloryyoga.org/track/export.php?key=…")
require __DIR__ . '/lib.php';
if (!iy_key_ok()) { http_response_code(403); exit('Forbidden'); }
header('Content-Type: text/csv; charset=utf-8'); header('Cache-Control: no-store');
$out = fopen('php://output', 'w'); fputcsv($out, IY_COLS);
foreach (iy_read() as $r) fputcsv($out, array_values($r));
