<?php
require __DIR__ . '/config.php';

function db_connect($withDb = true) {
    $dsn = 'mysql:host=' . DB_HOST . ';port=' . DB_PORT . ($withDb ? ';dbname=' . DB_NAME : '') . ';charset=utf8mb4';
    return new PDO($dsn, DB_USER, DB_PASS, [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
}

// Menjalankan database.sql (tanpa baris CREATE DATABASE / USE) pada koneksi yang sudah memilih database.
function run_seed(PDO $pdo) {
    $sql = file_get_contents(__DIR__ . '/database.sql');
    $parts = preg_split('/;\s*\n/', $sql);
    foreach ($parts as $stmt) {
        $s = trim(preg_replace('/^--.*$/m', '', $stmt));
        if ($s === '' || preg_match('/^(CREATE DATABASE|USE)\b/i', $s)) continue;
        $pdo->exec($s);
    }
}
