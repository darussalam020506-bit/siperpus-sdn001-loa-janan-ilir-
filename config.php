<?php
// Pengaturan koneksi database. Nilai bawaan cocok untuk XAMPP (user root tanpa sandi).
define('DB_HOST', getenv('SIPERPUS_DB_HOST') ?: 'localhost');
define('DB_PORT', getenv('SIPERPUS_DB_PORT') ?: '3306');
define('DB_NAME', getenv('SIPERPUS_DB_NAME') ?: 'siperpus_sdn001');
define('DB_USER', getenv('SIPERPUS_DB_USER') ?: 'root');
define('DB_PASS', getenv('SIPERPUS_DB_PASS') !== false ? getenv('SIPERPUS_DB_PASS') : '');
