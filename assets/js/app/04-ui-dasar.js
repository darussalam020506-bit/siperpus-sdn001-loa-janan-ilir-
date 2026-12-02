/**
 * SiPerpus SDN 001 Loa Janan Ilir
 * 04-ui-dasar.js
 * Komponen tampilan dasar (toast, modal, barcode, chip), routing halaman, login, dan kerangka aplikasi.
 */
'use strict';

/* ================= UI helpers ================= */
function toast(msg, bad) {
  const t = document.createElement('div');
  t.className = 'toast' + (bad ? ' bad' : '');
  t.textContent = msg;
  const T = $('#toasts');
  T.appendChild(t);
  while (T.children.length > 3) T.firstChild.remove();
  setTimeout(() => t.remove(), bad ? 5200 : 3400);
}
let modalClose = null;
function modal(title, body, foot = '', wide = false, onClose) {
  $('#modal-root').innerHTML =
    `<div class="overlay" data-act="modal-bg"><div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${h(title)}"><div class="modal-h"><h2>${h(title)}</h2><button class="btn ghost sm" data-act="modal-close" aria-label="Tutup">Tutup ✕</button></div><div class="modal-b">${body}</div>${foot ? `<div class="modal-f">${foot}</div>` : ''}</div></div>`;
  modalClose = onClose || null;
  drawBarcodes($('#modal-root'));
  const f = $('#modal-root input:not([type=hidden]),#modal-root select');
  if (f) setTimeout(() => f.focus(), 30);
}
function closeModal() {
  if (modalClose) {
    try {
      modalClose();
    } catch (e) {}
  }
  modalClose = null;
  $('#modal-root').innerHTML = '';
}
function confirmBox(title, text, okLabel, fn, danger = true) {
  modal(
    title,
    `<p>${text}</p>`,
    `<button class="btn" data-act="modal-close">Batal</button><button class="btn ${danger ? 'danger' : 'primary'}" id="cf-ok">${h(okLabel)}</button>`,
  );
  $('#cf-ok').onclick = () => {
    closeModal();
    fn();
  };
}
function drawBarcodes(root = document) {
  if (!window.JsBarcode) return;
  $$('svg[data-bc]', root).forEach((el) => {
    try {
      JsBarcode(el, el.dataset.bc, {
        format: 'CODE128',
        displayValue: el.dataset.txt !== '0',
        height: +(el.dataset.h || 46),
        margin: 0,
        fontSize: 12,
        font: 'JetBrains Mono, monospace',
        textMargin: 2,
        background: 'transparent',
        lineColor: el.dataset.color || '#111',
        width: +(el.dataset.w || 1.6),
      });
    } catch (e) {}
  });
}
const bc = (v, o = {}) =>
  `<svg data-bc="${h(v)}" ${o.h ? `data-h="${o.h}"` : ''} ${o.w ? `data-w="${o.w}"` : ''} ${o.color ? `data-color="${o.color}"` : ''} role="img" aria-label="Barcode ${h(v)}"></svg>`;
function statusChip(st) {
  if (!st) return '';
  if (st === 'Kembali' || st === 'Tersedia' || st === 'Selesai')
    return `<span class="chip good">${h(st)}</span>`;
  if (st.startsWith('Terlambat') || st === 'Hilang' || st === 'Kedaluwarsa')
    return `<span class="chip bad">${h(st)}</span>`;
  if (st === 'Dipinjam') return `<span class="chip info">${h(st)}</span>`;
  if (st === 'Ditahan' || st === 'Siap Diambil') return `<span class="chip warn">${h(st)}</span>`;
  if (st === 'Menunggu') return `<span class="chip pri">${h(st)}</span>`;
  return `<span class="chip">${h(st)}</span>`;
}
function dueChip(l) {
  const d = diff(l.batas, today());
  if (d < 0) return `<span class="chip bad">Terlambat ${-d} hari</span>`;
  if (d === 0) return `<span class="chip warn">Jatuh tempo hari ini</span>`;
  if (d === 1) return `<span class="chip warn">Besok</span>`;
  return `<span class="chip info">Sisa ${d} hari</span>`;
}
async function saveFile(name, text) {
  try {
    if (window.claude && claude.use) {
      const dl = await claude.use('downloads');
      if (dl) {
        await dl.save({ filename: name, data: new Blob(['﻿' + text], { type: 'text/csv' }) });
        toast('Berkas disimpan: ' + name);
        return;
      }
    }
  } catch (e) {
    if (e && e.code === 'declined') return;
  }
  try {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['﻿' + text], { type: 'text/csv' }));
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    toast('Berkas diunduh: ' + name);
  } catch (e) {
    toast('Unduhan tidak tersedia di tampilan ini.', true);
  }
}
const csv = (rows) =>
  rows
    .map((r) =>
      r
        .map((v) => {
          v = String(v ?? '');
          return /[",;\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
        })
        .join(','),
    )
    .join('\n');

/* ================= routing ================= */
const NAV = {
  admin: [
    ['Utama', [['dashboard', 'Dasbor']]],
    [
      'Sirkulasi',
      [
        ['pinjam', 'Peminjaman'],
        ['kembali', 'Pengembalian'],
        ['reservasi', 'Reservasi'],
      ],
    ],
    [
      'Koleksi & Anggota',
      [
        ['buku', 'Data Buku'],
        ['anggota', 'Data Anggota'],
        ['barcode', 'Cetak Barcode'],
      ],
    ],
    ['Evaluasi', [['laporan', 'Laporan']]],
    [
      'Administrasi',
      [
        ['pengguna', 'Pengguna'],
        ['aturan', 'Aturan & Data'],
      ],
    ],
  ],
  petugas: [
    ['Utama', [['dashboard', 'Dasbor']]],
    [
      'Sirkulasi',
      [
        ['pinjam', 'Peminjaman'],
        ['kembali', 'Pengembalian'],
        ['reservasi', 'Reservasi'],
      ],
    ],
    [
      'Koleksi & Anggota',
      [
        ['buku', 'Data Buku'],
        ['anggota', 'Data Anggota'],
        ['barcode', 'Cetak Barcode'],
      ],
    ],
    ['Evaluasi', [['laporan', 'Laporan']]],
  ],
  anggota: [
    [
      'Perpustakaan',
      [
        ['katalog', 'Katalog Buku'],
        ['pinjaman-saya', 'Pinjaman Saya'],
        ['reservasi-saya', 'Reservasi Saya'],
        ['kartu', 'Kartu Anggota'],
      ],
    ],
  ],
};
const TITLES = {
  dashboard: 'Dasbor Sirkulasi',
  pinjam: 'Peminjaman Buku',
  kembali: 'Pengembalian Buku',
  reservasi: 'Reservasi Buku',
  buku: 'Data Buku & Eksemplar',
  anggota: 'Data Anggota',
  barcode: 'Cetak Barcode',
  laporan: 'Laporan Sirkulasi',
  pengguna: 'Manajemen Pengguna',
  aturan: 'Aturan Sirkulasi & Data',
  katalog: 'Katalog Buku',
  'pinjaman-saya': 'Pinjaman Saya',
  'reservasi-saya': 'Reservasi Saya',
  kartu: 'Kartu Anggota',
};
const allowed = (r) => NAV[r].flatMap((g) => g[1].map((x) => x[0]));
function route(target) {
  if (!SESSION) {
    showLogin();
    return;
  }
  let v = typeof target === 'string' ? target : (location.hash || '').slice(1);
  const ok = allowed(SESSION.role);
  if (!v) {
    v = ok[0];
  } else if (!ok.includes(v)) {
    if (TITLES[v])
      toast(
        'Halaman itu hanya untuk ' + (['pengguna', 'aturan'].includes(v) ? 'admin' : 'petugas') + '.',
        true,
      );
    v = ok[0];
    try {
      history.replaceState(null, '', '#' + v);
    } catch (e) {}
  }
  CUR = v;
  renderShell();
}
let CUR = 'dashboard';
function go(v) {
  try {
    if (location.hash !== '#' + v) history.pushState(null, '', '#' + v);
  } catch (e) {}
  route(v);
  try {
    window.scrollTo(0, 0);
  } catch (e) {}
}

/* ================= login ================= */
function showLogin() {
  $('#app').hidden = true;
  const L = $('#login');
  L.hidden = false;
  let demoM, demoNama, stamp;
  if (SERVER) {
    demoM = SERVERINFO?.demo_anggota || 'AG-000001';
    demoNama = SERVERINFO?.demo_nama || '';
    const c = SERVERINFO?.counts || {};
    stamp = `TERHUBUNG KE SERVER (MySQL)<br>${c.books || 0} judul · ${c.copies || 0} eksemplar · ${c.members || 0} anggota<br>${c.loans || 0} transaksi sirkulasi`;
  } else {
    const resvMember = S.reservations.find((r) => r.status === 'Menunggu' || r.status === 'Siap Diambil');
    const actL = S.loans
      .slice()
      .reverse()
      .find((l) => !l.tgl_kembali);
    demoM = resvMember ? resvMember.anggota : actL ? actL.anggota : S.members[0].kode;
    demoNama = IX.mem[demoM]?.nama || '';
    stamp = `PROTOTIPE UNTUK VALIDASI MITRA<br>${S.books.length} judul · ${S.copies.length} eksemplar · ${S.members.length} anggota<br>${S.loans.length} transaksi sirkulasi sejak 05/01/2026<br>Buku induk: Belanja Modal BOSNAS Buku 2025`;
  }
  L.innerHTML = `<div class="login-card">
   <div class="login-side">
     <div class="row"><div class="brand" style="padding:0"><div class="logo" style="background:var(--primary-ink);color:var(--primary)">SDN</div><div><b>Perpustakaan</b><span style="color:inherit;opacity:.8">SDN 001 Loa Janan Ilir</span></div></div></div>
     <h1>Sistem Sirkulasi Perpustakaan</h1>
     <p>Peminjaman dan pengembalian buku dengan pemindaian barcode, reservasi buku, laporan sirkulasi, dan penanda risiko keterlambatan.</p>
     <div class="stamp">${stamp}</div>
   </div>
   <form class="login-form" id="login-form" novalidate>
     <div><h2 style="font-size:20px">Masuk</h2><p class="muted small">Petugas memakai username. Anggota memakai kode anggota (AG-…) atau NISN.</p></div>
     <label class="f" for="lg-u">Username / kode anggota<input class="input" id="lg-u" autocomplete="username" required></label>
     <label class="f" for="lg-p">Kata sandi<input class="input" id="lg-p" type="password" autocomplete="current-password" required></label>
     ${SERVER_ERR ? `<div class="msg bad">Server aplikasi ditemukan, tetapi database belum siap: ${h(SERVER_ERR)} Pastikan MySQL di XAMPP sudah Start dan setup.php sudah dibuka. Sementara aplikasi berjalan dalam mode lokal.</div>` : ''}
     <div class="err" id="lg-err" hidden></div>
     <button class="btn primary" type="submit">Masuk</button>
     <div class="demo-acc"><span class="eyebrow">Akun demo · klik untuk mengisi</span>
       <button type="button" data-act="fill-login" data-u="admin" data-p="admin123"><b>Admin</b><span class="mono">admin / admin123</span><span class="muted small">Semua fitur, aturan, pengguna</span></button>
       <button type="button" data-act="fill-login" data-u="petugas" data-p="petugas123"><b>Petugas</b><span class="mono">petugas / petugas123</span><span class="muted small">Sirkulasi, data buku & anggota, laporan</span></button>
       <button type="button" data-act="fill-login" data-u="${demoM}" data-p="siswa123"><b>Anggota</b><span class="mono">${demoM} / siswa123</span><span class="muted small">${h(demoNama)} · katalog & pinjaman</span></button>
     </div>
   </form></div>`;
  $('#login-form').onsubmit = (e) => {
    e.preventDefault();
    doLogin($('#lg-u').value.trim(), $('#lg-p').value);
  };
}
async function doLogin(u, p) {
  const err = $('#lg-err');
  if (SERVER) {
    try {
      const j = await api('login', { username: u, password: p });
      SESSION = j.session;
      await serverLoad();
      if (SESSION.role !== 'anggota') processReservations();
      else processReservations();
    } catch (e) {
      err.hidden = false;
      err.textContent = e.message;
      return;
    }
    go(allowed(SESSION.role)[0]);
    return;
  }
  const hp = sha256(p);
  const usr = S.users.find((x) => x.username.toLowerCase() === u.toLowerCase());
  if (usr) {
    if (usr.hash !== hp) {
      err.hidden = false;
      err.textContent = 'Kata sandi salah.';
      return;
    }
    SESSION = { role: usr.role, username: usr.username, nama: usr.nama };
  } else {
    const m = IX.mem[u.toUpperCase()] || IX.memN[u];
    if (!m) {
      err.hidden = false;
      err.textContent = 'Akun tidak ditemukan. Periksa username atau kode anggota.';
      return;
    }
    if ((S.memberHash[m.kode] || S.defaultMemberHash) !== hp) {
      err.hidden = false;
      err.textContent = 'Kata sandi salah.';
      return;
    }
    SESSION = { role: 'anggota', kode: m.kode, nama: m.nama };
  }
  store.set(SKEY, JSON.stringify(SESSION));
  go(allowed(SESSION.role)[0]);
}
function logout() {
  if (SERVER) api('logout', {}).catch(() => {});
  SESSION = null;
  store.del(SKEY);
  PJ = { member: null, cart: [], msg: null, slip: null };
  try {
    history.replaceState(null, '', location.pathname + location.search);
  } catch (e) {}
  showLogin();
}

/* ================= shell ================= */
function renderShell() {
  $('#login').hidden = true;
  const A = $('#app');
  A.hidden = false;
  const role = SESSION.role;
  const readyCount = S.reservations.filter((r) => r.status === 'Siap Diambil').length;
  const overCount = S.loans.filter((l) => !l.tgl_kembali && l.batas < today()).length;
  const myReady =
    role === 'anggota'
      ? S.reservations.filter((r) => r.anggota === SESSION.kode && r.status === 'Siap Diambil').length
      : 0;
  const badge = (v) =>
    v === 'reservasi' && readyCount
      ? readyCount
      : v === 'kembali' && overCount
        ? overCount
        : v === 'reservasi-saya' && myReady
          ? myReady
          : 0;
  const navHTML = NAV[role]
    .map(
      ([g, items]) =>
        `<div class="nav-g">${g}</div>` +
        items
          .map(
            ([v, l]) =>
              `<button type="button" data-act="nav" data-v="${v}" class="nav-link ${v === CUR ? 'on' : ''}" ${v === CUR ? 'aria-current="page"' : ''}>${l}${badge(v) ? `<span class="badge">${badge(v)}</span>` : ''}</button>`,
          )
          .join(''),
    )
    .join('');
  const roleLbl = { admin: 'Admin', petugas: 'Petugas', anggota: 'Anggota' }[role];
  A.innerHTML = `<aside class="side"><div class="brand"><div class="logo">SDN</div><div><b>SiPerpus</b><span>SDN 001 Loa Janan Ilir</span></div></div><nav class="nav">${navHTML}</nav>
     <div class="side-foot"><div class="who"><div class="avatar">${h(initials(SESSION.nama))}</div><div style="min-width:0"><b class="small" style="display:block">${h(SESSION.nama)}</b><span class="muted small">${roleLbl}${SESSION.kode ? ' · ' + SESSION.kode : ''}</span></div></div><button class="btn sm" data-act="logout">Keluar</button></div></aside>
   <div class="main">
     <header class="top"><div><div class="eyebrow">${roleLbl}</div><h1>${TITLES[CUR]}</h1></div>
       <div class="row"><span id="sync" class="sync ${SERVER ? 'ok' : 'local'}" title="${SERVER ? 'Data tersimpan di database server dan dipakai bersama semua komputer' : 'Data tersimpan di browser ini saja'}">${SERVER ? 'Terhubung ke server' : 'Mode lokal (browser ini)'}</span><span class="date-chip" title="Tanggal acuan sistem untuk tenggat, keterlambatan, dan reservasi">${S.settings.modeTanggal === 'demo' ? '<span class="demo-tag">Mode demo</span>' : ''}${role === 'admin' ? `<button type="button" data-act="nav" data-v="aturan" class="d" style="border:0;cursor:pointer">${fmt(today())}</button>` : `<span class="d">${fmt(today())}</span>`}${fmtLong(today())}</span></div></header>
     <nav class="mobile-nav">${NAV[role]
       .flatMap((g) => g[1])
       .map(
         ([v, l]) =>
           `<button type="button" data-act="nav" data-v="${v}" class="${v === CUR ? 'on' : ''}">${l}${badge(v) ? ' · ' + badge(v) : ''}</button>`,
       )
       .join('')}<button type="button" data-act="logout">Keluar</button></nav>
     <section class="content" id="view"></section>
   </div>`;
  renderView();
}
function renderView() {
  const V = {
    dashboard: vDashboard,
    pinjam: vPinjam,
    kembali: vKembali,
    reservasi: vReservasi,
    buku: vBuku,
    anggota: vAnggota,
    barcode: vBarcode,
    laporan: vLaporan,
    pengguna: vPengguna,
    aturan: vAturan,
    katalog: vKatalog,
    'pinjaman-saya': vPinjamanSaya,
    'reservasi-saya': vReservasiSaya,
    kartu: vKartu,
  }[CUR];
  const el = $('#view');
  el.innerHTML = V();
  drawBarcodes(el);
  if (AFTER[CUR]) AFTER[CUR]();
}
const AFTER = {};
function refresh() {
  renderShell();
}
