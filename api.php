<?php
// API SiPerpus SDN 001 Loa Janan Ilir — dipanggil oleh index.html (fetch api.php?a=...)
require __DIR__ . '/lib.php';
session_name('SIPERPUSSESS');
session_start();
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

function out($d, $code = 200) { http_response_code($code); echo json_encode($d, JSON_UNESCAPED_UNICODE); exit; }
function fail($m, $code = 400) { out(['error' => $m], $code); }

try { $pdo = db_connect(true); }
catch (Throwable $e) { fail('Tidak bisa terhubung ke database. Jalankan setup.php terlebih dahulu. (' . $e->getMessage() . ')', 500); }

$a  = $_GET['a'] ?? '';
$in = json_decode(file_get_contents('php://input'), true) ?: [];
$me = $_SESSION['u'] ?? null;

function need($roles = null) {
    global $me;
    if (!$me) fail('Sesi berakhir. Silakan masuk lagi.', 401);
    if ($roles && !in_array($me['role'], $roles, true)) fail('Akses ditolak untuk peran ini.', 403);
}
function getset($k, $def = null) { global $pdo; $s = $pdo->prepare('SELECT nilai FROM pengaturan WHERE kunci=?'); $s->execute([$k]); $v = $s->fetchColumn(); return $v === false ? $def : $v; }
function putset($k, $v) { global $pdo; $pdo->prepare('REPLACE INTO pengaturan(kunci,nilai) VALUES(?,?)')->execute([$k, $v]); }
function rev() { return getset('rev', '0'); }
function bump() { $r = (string)(intval(rev()) + 1); putset('rev', $r); return $r; }
function users_list() { global $pdo; return array_map(function ($u) { $u['id'] = (int)$u['id']; return $u; }, $pdo->query("SELECT id,nama,username,role FROM users WHERE role<>'anggota' ORDER BY id")->fetchAll()); }

// Pemetaan nama kolom di aplikasi (kiri) ke kolom tabel (kanan)
$MAP = [
  'books'        => ['t' => 'buku',       'pk' => 'kode',         'f' => ['kode'=>'kode','judul'=>'judul','pengarang'=>'penulis','penerbit'=>'penerbit','seri'=>'seri','tgl_perolehan'=>'tgl_perolehan','harga'=>'harga','sumber'=>'sumber']],
  'copies'       => ['t' => 'eksemplar',  'pk' => 'kode_barcode', 'f' => ['id'=>'kode_barcode','kode'=>'buku_kode','status'=>'status']],
  'members'      => ['t' => 'anggota',    'pk' => 'kode',         'f' => ['kode'=>'kode','nisn'=>'nisn_nip','nama'=>'nama','kelas'=>'kelas','tipe'=>'tipe','jabatan'=>'jabatan','hp'=>'no_hp']],
  'loans'        => ['t' => 'peminjaman', 'pk' => 'no_trx',       'f' => ['no'=>'no_trx','tgl_pinjam'=>'tgl_pinjam','nisn'=>'nisn','nama'=>'nama_peminjam','anggota'=>'anggota_kode','kelas'=>'kelas','kode_buku'=>'buku_kode','eksemplar'=>'eksemplar_kode','eksemplar_sementara'=>'eksemplar_sementara','batas'=>'tgl_tenggat','tgl_kembali'=>'tgl_kembali','status'=>'status','perpanjang'=>'perpanjang','denda'=>'denda','risiko'=>'risiko','petugas'=>'petugas','petugas_kembali'=>'petugas_kembali']],
  'reservations' => ['t' => 'reservasi',  'pk' => 'id',           'f' => ['id'=>'id','anggota'=>'anggota_kode','kode_buku'=>'buku_kode','tgl_reservasi'=>'tgl_reservasi','tgl_diberitahu'=>'tgl_diberitahu','batas_ambil'=>'batas_pengambilan','status'=>'status','eksemplar'=>'eksemplar_kode','catatan'=>'catatan','tgl_selesai'=>'tgl_selesai']],
];

function select_table($key) {
    global $pdo, $MAP;
    $m = $MAP[$key]; $cols = [];
    foreach ($m['f'] as $js => $col) $cols[] = "t.`$col` AS `$js`";
    $sql = 'SELECT ' . implode(',', $cols);
    if ($key === 'books') $sql .= ', k.nama_kategori AS kategori FROM buku t LEFT JOIN kategori k ON k.id=t.kategori_id ORDER BY t.kode';
    else $sql .= " FROM `{$m['t']}` t ORDER BY t.`{$m['pk']}`";
    $rows = $pdo->query($sql)->fetchAll();
    foreach ($rows as &$r) {
        foreach ($r as $k => $v) if ($v === null && !in_array($k, ['eksemplar','tgl_kembali','batas_ambil','tgl_diberitahu','risiko'], true)) unset($r[$k]);
        if ($key === 'members') { $r['kelas'] = (int)($r['kelas'] ?? 0); $r['nisn'] = $r['nisn'] ?? ''; }
        if ($key === 'books' && isset($r['harga'])) $r['harga'] = (int)$r['harga'];
        if ($key === 'loans') {
            $r['kelas'] = (int)$r['kelas'];
            foreach (['perpanjang', 'denda'] as $n) { $r[$n] = (int)($r[$n] ?? 0); if (!$r[$n]) unset($r[$n]); }
            if (!empty($r['eksemplar_sementara'])) $r['eksemplar_sementara'] = true; else unset($r['eksemplar_sementara']);
            if ($r['risiko'] !== null) $r['risiko'] = (float)$r['risiko']; else unset($r['risiko']);
        }
    }
    return $rows;
}

function kategori_id($nama) {
    global $pdo;
    $nama = trim($nama ?: 'Penunjang Pendidikan');
    $s = $pdo->prepare('SELECT id FROM kategori WHERE nama_kategori=?'); $s->execute([$nama]);
    $id = $s->fetchColumn();
    if ($id) return (int)$id;
    $pdo->prepare('INSERT INTO kategori(nama_kategori) VALUES(?)')->execute([$nama]);
    return (int)$pdo->lastInsertId();
}

function upsert($key, $row, $insertOnly = false) {
    global $pdo, $MAP;
    $m = $MAP[$key]; $cols = []; $vals = [];
    foreach ($m['f'] as $js => $col) {
        $v = array_key_exists($js, $row) ? $row[$js] : null;
        if (is_bool($v)) $v = $v ? 1 : 0;
        if ($v === '' && in_array($col, ['nisn_nip','no_hp','jabatan','tgl_perolehan','eksemplar_kode','tgl_kembali','tgl_diberitahu','batas_pengambilan','tgl_selesai'], true)) $v = null;
        if ($v === null && in_array($col, ['perpanjang','denda','eksemplar_sementara'], true)) $v = 0;
        if ($col === 'kelas' && !$v) $v = ($key === 'members') ? null : 0;
        $cols[] = $col; $vals[] = $v;
    }
    if ($key === 'books') { $cols[] = 'kategori_id'; $vals[] = kategori_id($row['kategori'] ?? ''); }
    if ($key === 'members') {
        $s = $pdo->prepare('SELECT user_id FROM anggota WHERE kode=?'); $s->execute([$row['kode']]);
        $uid = $s->fetchColumn();
        if ($uid && $insertOnly) throw new PDOException('Kode anggota ' . $row['kode'] . ' sudah dipakai', 23000);
        if (!$uid) {
            $hash = getset('hash_anggota_awal');
            $pdo->prepare("INSERT INTO users(nama,username,password_hash,role) VALUES(?,NULL,?,'anggota')")->execute([$row['nama'], $hash]);
            $uid = $pdo->lastInsertId();
        } else {
            $pdo->prepare('UPDATE users SET nama=? WHERE id=?')->execute([$row['nama'], $uid]);
        }
        $cols[] = 'user_id'; $vals[] = (int)$uid;
    }
    $ph = implode(',', array_fill(0, count($cols), '?'));
    $upd = implode(',', array_map(function ($c) { return "`$c`=VALUES(`$c`)"; }, $cols));
    $sql = "INSERT INTO `{$m['t']}` (`" . implode('`,`', $cols) . "`) VALUES ($ph)" . ($insertOnly ? '' : " ON DUPLICATE KEY UPDATE $upd");
    $pdo->prepare($sql)->execute($vals);
}

function remove($key, $id) {
    global $pdo, $MAP;
    $m = $MAP[$key];
    if ($key === 'members') {
        $s = $pdo->prepare('SELECT user_id FROM anggota WHERE kode=?'); $s->execute([$id]); $uid = $s->fetchColumn();
        $pdo->prepare('DELETE FROM anggota WHERE kode=?')->execute([$id]);
        if ($uid) $pdo->prepare("DELETE FROM users WHERE id=? AND role='anggota'")->execute([$uid]);
        return;
    }
    $pdo->prepare("DELETE FROM `{$m['t']}` WHERE `{$m['pk']}`=?")->execute([$id]);
}

try {
switch ($a) {

case 'status':
    $c = [];
    foreach (['books' => 'buku', 'copies' => 'eksemplar', 'members' => 'anggota', 'loans' => 'peminjaman'] as $k => $t) $c[$k] = (int)$pdo->query("SELECT COUNT(*) FROM $t")->fetchColumn();
    $demo = $pdo->query("SELECT p.anggota_kode, a.nama FROM peminjaman p JOIN anggota a ON a.kode=p.anggota_kode WHERE p.tgl_kembali IS NULL ORDER BY p.no_trx DESC LIMIT 1")->fetch();
    out(['ok' => true, 'counts' => $c, 'demo_anggota' => $demo['anggota_kode'] ?? null, 'demo_nama' => $demo['nama'] ?? null]);

case 'me':
    out(['session' => $me]);

case 'login':
    $u = trim($in['username'] ?? ''); $p = (string)($in['password'] ?? '');
    if ($u === '' || $p === '') fail('Isi username dan kata sandi.');
    $s = $pdo->prepare("SELECT * FROM users WHERE role<>'anggota' AND LOWER(username)=LOWER(?)"); $s->execute([$u]);
    $usr = $s->fetch(); $sess = null;
    if ($usr) {
        if (!password_verify($p, $usr['password_hash'])) fail('Kata sandi salah.', 401);
        $sess = ['id' => (int)$usr['id'], 'role' => $usr['role'], 'nama' => $usr['nama'], 'username' => $usr['username']];
    } else {
        $s = $pdo->prepare('SELECT a.kode, a.nama, u.id, u.password_hash FROM anggota a JOIN users u ON u.id=a.user_id WHERE a.kode=? OR a.nisn_nip=? LIMIT 1');
        $s->execute([strtoupper($u), $u]); $m = $s->fetch();
        if (!$m) fail('Akun tidak ditemukan. Periksa username atau kode anggota.', 401);
        if (!password_verify($p, $m['password_hash'])) fail('Kata sandi salah.', 401);
        $sess = ['id' => (int)$m['id'], 'role' => 'anggota', 'nama' => $m['nama'], 'kode' => $m['kode']];
    }
    session_regenerate_id(true);
    $_SESSION['u'] = $sess;
    out(['session' => $sess]);

case 'logout':
    $_SESSION = []; session_destroy();
    out(['ok' => true]);

case 'rev':
    need();
    out(['rev' => rev()]);

case 'load':
    need();
    $data = [];
    foreach (array_keys($MAP) as $k) $data[$k] = select_table($k);
    $data['settings'] = json_decode(getset('settings', '{}')) ?: new stdClass();
    $data['catatan'] = json_decode(getset('catatan', '[]'), true) ?: [];
    // hasil resmi analisis SM (diisi analisis/simpan_database.py di folder dasbor-sm)
    $data['hasil_sm'] = json_decode(getset('hasil_sm', 'null'), true);
    $data['users'] = $me['role'] === 'admin' ? users_list() : [];
    out(['data' => $data, 'rev' => rev()]);

case 'save':
    need();
    $ch = $in['changes'] ?? [];
    if ($me['role'] === 'anggota') {
        foreach (array_keys($ch) as $k) if (!in_array($k, ['reservations', 'copies'], true)) fail('Anggota tidak boleh mengubah data ini.', 403);
        foreach (($ch['copies']['upsert'] ?? []) as $r) if (!in_array($r['status'] ?? '', ['Tersedia', 'Ditahan'], true)) fail('Anggota tidak boleh mengubah status eksemplar.', 403);
        if (!empty($ch['copies']['delete']) || !empty($ch['reservations']['delete']) || !empty($ch['copies']['insert'])) fail('Anggota tidak boleh menambah atau menghapus data ini.', 403);
        foreach (array_merge($ch['reservations']['insert'] ?? [], $ch['reservations']['upsert'] ?? []) as $r) if (($r['anggota'] ?? '') !== $me['kode'] && !in_array($r['status'] ?? '', ['Siap Diambil', 'Menunggu', 'Kedaluwarsa'], true)) fail('Anggota hanya boleh mengubah reservasinya sendiri.', 403);
    }
    if (isset($ch['settings']) && $me['role'] !== 'admin') fail('Hanya admin yang boleh mengubah aturan.', 403);
    $pdo->beginTransaction();
    foreach (['reservations', 'loans', 'members', 'copies', 'books'] as $k)
        foreach (($ch[$k]['delete'] ?? []) as $id) remove($k, $id);
    foreach (['books', 'copies', 'members', 'loans', 'reservations'] as $k) {
        foreach (($ch[$k]['upsert'] ?? []) as $row) upsert($k, $row, false);
        foreach (($ch[$k]['insert'] ?? []) as $row) upsert($k, $row, true);
    }
    if (isset($ch['settings'])) putset('settings', json_encode($ch['settings'], JSON_UNESCAPED_UNICODE | JSON_FORCE_OBJECT));
    $r = bump();
    $pdo->commit();
    out(['ok' => true, 'rev' => $r]);

case 'password':
    need();
    $p = (string)($in['password'] ?? '');
    if (strlen($p) < 6) fail('Sandi minimal 6 karakter.');
    $hash = password_hash($p, PASSWORD_DEFAULT);
    if (($in['kind'] ?? '') === 'user') {
        need(['admin']);
        $pdo->prepare("UPDATE users SET password_hash=? WHERE id=? AND role<>'anggota'")->execute([$hash, (int)$in['id']]);
    } else {
        $kode = $in['kode'] ?? '';
        if ($me['role'] === 'anggota' && $me['kode'] !== $kode) fail('Akses ditolak.', 403);
        if ($me['role'] === 'petugas') fail('Hanya admin yang boleh mengatur ulang sandi anggota.', 403);
        $pdo->prepare('UPDATE users u JOIN anggota a ON a.user_id=u.id SET u.password_hash=? WHERE a.kode=?')->execute([$hash, $kode]);
    }
    out(['ok' => true]);

case 'user_add':
    need(['admin']);
    $n = trim($in['nama'] ?? ''); $u = trim($in['username'] ?? ''); $p = (string)($in['password'] ?? '');
    if ($n === '' || $u === '' || strlen($p) < 6) fail('Lengkapi nama, username, dan sandi minimal 6 karakter.');
    $s = $pdo->prepare('SELECT COUNT(*) FROM users WHERE LOWER(username)=LOWER(?)'); $s->execute([$u]);
    if ($s->fetchColumn()) fail('Username sudah dipakai.');
    $pdo->prepare("INSERT INTO users(nama,username,password_hash,role) VALUES(?,?,?,'petugas')")->execute([$n, $u, password_hash($p, PASSWORD_DEFAULT)]);
    out(['users' => users_list()]);

case 'user_del':
    need(['admin']);
    $id = (int)($in['id'] ?? 0);
    if ($id === $me['id']) fail('Tidak bisa menghapus akun yang sedang dipakai.');
    $pdo->prepare("DELETE FROM users WHERE id=? AND role='petugas'")->execute([$id]);
    out(['users' => users_list()]);

case 'reset':
    need(['admin']);
    run_seed($pdo);
    out(['ok' => true, 'rev' => bump()]);

default:
    fail('Aksi tidak dikenal.', 404);
}
} catch (PDOException $e) {
    if ($pdo->inTransaction()) $pdo->rollBack();
    $code = $e->errorInfo[1] ?? 0;
    if ($e->getCode() === 23000 && !$code) fail('Data ditolak database: ' . $e->getMessage(), 409);
    if (in_array($code, [1062], true)) fail('Data ditolak database: kode ganda atau eksemplar sudah tercatat dipinjam. (' . $e->errorInfo[2] . ')', 409);
    if (in_array($code, [1451, 1452], true)) fail('Data ditolak database: data masih dipakai transaksi lain atau rujukannya tidak ada. (' . $e->errorInfo[2] . ')', 409);
    fail('Kesalahan database: ' . $e->getMessage(), 500);
}
