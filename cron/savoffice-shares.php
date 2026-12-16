<?php
/*
 * SavOffice moved to https://www.savoffice.eu on 2026-12-15, with its scheduled jobs: this one does nothing here any more.
 * The jobs of the other apps (cleanup.php, thinkhop-reminders.php, fucina-reminders.php) go on as before.
 */
header('Content-Type: application/json');
header('X-Robots-Tag: noindex, nofollow');
echo json_encode(['ok' => true, 'moved' => 'https://www.savoffice.eu', 'did' => 'nothing: this job runs on www.savoffice.eu now']) . "\n";
