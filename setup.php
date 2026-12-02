<?php
// Pemasangan database SiPerpus. Buka http://localhost/siperpus/setup.php sekali saja.
require __DIR__ . '/lib.php';
header('Content-Type: text/html; charset=utf-8');
$msg = ''; $ok = false;
try {
    $root = db_connect(false);
    $root->exec('CREATE DATABASE IF NOT EXISTS `' . DB_NAME . '` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci');
    $pdo = db_connect(true);
    $exists = (int)$pdo->query("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema = DATABASE() AND table_name = 'peminjaman'")->fetchColumn();
    if ($exists && !isset($_GET['ulang'])) {
        $n = $pdo->query('SELECT COUNT(*) FROM peminjaman')->fetchColumn();
        $msg = "Database <b>" . DB_NAME . "</b> sudah terpasang ($n transaksi). Data tidak diubah.";
        $ok = true;
    } else {
        run_seed($pdo);
        $c = [];
        foreach (['buku', 'eksemplar', 'anggota', 'peminjaman'] as $t) $c[$t] = $pdo->query("SELECT COUNT(*) FROM $t")->fetchColumn();
        $msg = "Database <b>" . DB_NAME . "</b> berhasil dipasang: {$c['buku']} judul, {$c['eksemplar']} eksemplar, {$c['anggota']} anggota, {$c['peminjaman']} transaksi.";
        $ok = true;
    }
} catch (Throwable $e) {
    $msg = 'Gagal: ' . htmlspecialchars($e->getMessage()) . '<br>Pastikan Apache dan MySQL di XAMPP Control Panel sudah <b>Start</b>, lalu periksa config.php.';
}
?><!doctype html><html lang="id"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Pemasangan SiPerpus</title>
<body style="font-family:system-ui,sans-serif;max-width:640px;margin:48px auto;padding:0 16px;line-height:1.6;color:#14211D">
<h1 style="font-size:22px">Pemasangan SiPerpus SDN 001 Loa Janan Ilir</h1>
<p style="padding:12px 14px;border-radius:8px;background:<?= $ok ? '#DDF1E4' : '#FBE1D6' ?>"><?= $msg ?></p>
<?php if ($ok): ?><p><a href="index.html" style="display:inline-block;background:#1D6A5B;color:#fff;padding:9px 16px;border-radius:8px;text-decoration:none;font-weight:600">Buka aplikasi</a></p>
<p style="font-size:13px;color:#596A64">Ingin mengulang dari data awal sekolah? <a href="setup.php?ulang=1" onclick="return confirm('Semua transaksi baru akan dihapus. Lanjutkan?')">Pasang ulang database</a>.</p><?php endif; ?>
</body></html>
