/**
 * SiPerpus SDN 001 Loa Janan Ilir
 * 02-state.js
 * Data aplikasi, simpan/muat lokal, sinkron ke server PHP+MySQL, dan mesin reservasi.
 */
'use strict';

/* ================= state ================= */
const KEY = 'siperpus-sdn001-v5',
  SKEY = 'siperpus-sdn001-session-v5';
let S,
  IX,
  SESSION = null,
  MODEL = null;
function defaultSettings() {
  return {
    lama: { standar: 7, singkat: 3, panjang: 14 },
    geserLibur: true,
    maks: 2,
    blokir: true,
    masaAmbil: 3,
    denda: 0,
    perpanjangMaks: 1,
    resvTersedia: true,
    modeTanggal: 'demo',
    tanggal: '2026-09-28',
    konfirmasi: {},
  };
}
function fresh() {
  const d = JSON.parse(JSON.stringify(SEED));
  return Object.assign(d, {
    users: [
      { id: 1, nama: 'Administrator', username: 'admin', role: 'admin', hash: sha256('admin123') },
      {
        id: 2,
        nama: 'Petugas Perpustakaan',
        username: 'petugas',
        role: 'petugas',
        hash: sha256('petugas123'),
      },
    ],
    memberHash: {},
    defaultMemberHash: sha256('siswa123'),
    settings: defaultSettings(),
    ver: 1,
  });
}
function load() {
  const raw = store.get(KEY);
  if (raw) {
    try {
      S = JSON.parse(raw);
    } catch (e) {
      S = null;
    }
  }
  if (!S || !S.books) S = fresh();
  S.settings = Object.assign(defaultSettings(), S.settings || {});
  if (!S.hasil_sm && SEED.hasil_sm) S.hasil_sm = SEED.hasil_sm;
  reindex();
}
function save() {
  if (SERVER) {
    reindex();
    MODEL = null;
    syncServer();
    return;
  }
  store.set(KEY, JSON.stringify(S));
  reindex();
  MODEL = null;
}

/* ================= sinkron server (PHP + MySQL) ================= */
let SERVER = false,
  SNAP = null,
  SYNCQ = Promise.resolve(),
  REV = null,
  SERVERINFO = null,
  SERVER_ERR = null;
const TBL = { books: 'kode', copies: 'id', members: 'kode', loans: 'no', reservations: 'id' };
async function api(action, body) {
  const opt = body
    ? {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        credentials: 'same-origin',
      }
    : { credentials: 'same-origin' };
  let r;
  try {
    r = await fetch('api.php?a=' + action, opt);
  } catch (e) {
    throw { message: 'Server tidak dapat dihubungi' };
  }
  let j;
  try {
    j = await r.json();
  } catch (e) {
    throw { message: 'Respons server tidak valid (HTTP ' + r.status + ')' };
  }
  if (!r.ok || j.error) throw { message: j.error || 'HTTP ' + r.status, status: r.status };
  return j;
}
async function detectServer() {
  if (inFrame || !/^https?:$/.test(location.protocol)) return false;
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 4000);
    const r = await fetch('api.php?a=status', { signal: c.signal, credentials: 'same-origin' });
    clearTimeout(t);
    let j = null;
    try {
      j = await r.json();
    } catch (_) {
      return false;
    }
    if (j && j.ok) {
      SERVERINFO = j;
      return true;
    }
    if (j && j.error) SERVER_ERR = j.error;
    return false;
  } catch (e) {
    return false;
  }
}
function snapshot() {
  SNAP = {};
  for (const t in TBL) {
    const k = TBL[t];
    SNAP[t] = new Map(S[t].map((r) => [String(r[k]), JSON.stringify(r)]));
  }
  SNAP.settings = JSON.stringify(S.settings);
}
function computeDiff() {
  const ch = {};
  let any = false;
  for (const t in TBL) {
    const k = TBL[t],
      up = [],
      ins = [],
      seen = new Set();
    for (const r of S[t]) {
      const id = String(r[k]);
      seen.add(id);
      const j = JSON.stringify(r),
        old = SNAP[t].get(id);
      if (old === undefined) ins.push(r);
      else if (old !== j) up.push(r);
    }
    const del = [...SNAP[t].keys()].filter((id) => !seen.has(id));
    if (up.length || ins.length || del.length) {
      ch[t] = { insert: ins, upsert: up, delete: del };
      any = true;
    }
  }
  const st = JSON.stringify(S.settings);
  if (st !== SNAP.settings) {
    ch.settings = S.settings;
    any = true;
  }
  return any ? ch : null;
}
function setSync(state, text) {
  const el = $('#sync');
  if (!el) return;
  el.className = 'sync ' + state;
  el.textContent = text;
}
function syncServer() {
  const ch = computeDiff();
  if (!ch) return;
  snapshot();
  setSync('busy', 'Menyimpan…');
  SYNCQ = SYNCQ.then(() => api('save', { changes: ch }))
    .then((j) => {
      if (j.rev) REV = j.rev;
      setSync('ok', 'Tersimpan di server');
    })
    .catch(async (e) => {
      setSync('err', 'Gagal menyimpan');
      const msg =
        e.status === 409
          ? 'Data ini baru saja diubah dari komputer lain, jadi simpanan dibatalkan. Data terbaru sudah dimuat; silakan ulangi transaksinya.'
          : 'Gagal menyimpan ke server: ' + e.message + ' Data dimuat ulang dari server.';
      PJ = { member: null, cart: [], msg: e.status === 409 ? ['bad', msg] : null, slip: null };
      KB.loan = null;
      toast(msg, true);
      try {
        await serverLoad();
        refresh();
      } catch (_) {}
    });
}
async function serverLoad() {
  const j = await api('load');
  S = j.data;
  S.users = S.users || [];
  S.memberHash = {};
  S.settings = Object.assign(defaultSettings(), S.settings || {});
  if (!S.settings.konfirmasi || Array.isArray(S.settings.konfirmasi)) S.settings.konfirmasi = {};
  REV = j.rev;
  reindex();
  MODEL = null;
  snapshot();
}
setInterval(async () => {
  if (!SERVER || !SESSION || document.hidden) return;
  if ($('#modal-root').innerHTML || PJ.cart.length || KB.loan) return;
  try {
    const j = await api('rev');
    if (j.rev && j.rev !== REV) {
      await SYNCQ;
      await serverLoad();
      renderShell();
      setSync('ok', 'Data diperbarui dari server');
    }
  } catch (e) {
    setSync('err', 'Server terputus');
  }
}, 15000);
function reindex() {
  IX = { book: {}, copy: {}, mem: {}, memN: {}, copiesOf: {}, activeByCopy: {}, activeByMem: {} };
  S.books.forEach((b) => {
    IX.book[b.kode] = b;
    IX.copiesOf[b.kode] = [];
  });
  S.copies.forEach((c) => {
    IX.copy[c.id] = c;
    (IX.copiesOf[c.kode] = IX.copiesOf[c.kode] || []).push(c);
  });
  S.members.forEach((m) => {
    IX.mem[m.kode] = m;
    if (m.nisn) IX.memN[m.nisn] = m;
  });
  S.loans.forEach((l) => {
    if (!l.tgl_kembali) {
      IX.activeByCopy[l.eksemplar] = l;
      (IX.activeByMem[l.anggota] = IX.activeByMem[l.anggota] || []).push(l);
    }
  });
}
const today = () => (S.settings.modeTanggal === 'otomatis' ? realToday() : S.settings.tanggal);
const lamaFor = () => S.settings.lama.standar || 7;
const isLate = (l) => l.status && l.status.startsWith('Terlambat');
const lateDays = (l) =>
  l.tgl_kembali ? Math.max(0, diff(l.tgl_kembali, l.batas)) : Math.max(0, diff(today(), l.batas));
const memberLateCount = (kode, before) =>
  S.loans.filter((l) => l.anggota === kode && isLate(l) && (!before || l.tgl_kembali < before)).length;
const avail = (kode) => (IX.copiesOf[kode] || []).filter((c) => c.status === 'Tersedia').length;
const queue = (kode) =>
  S.reservations
    .filter((r) => r.kode_buku === kode && r.status === 'Menunggu')
    .sort((a, b) =>
      a.tgl_reservasi < b.tgl_reservasi ? -1 : a.tgl_reservasi > b.tgl_reservasi ? 1 : a.id < b.id ? -1 : 1,
    );
const nextId = (arr, key, prefix, len) =>
  prefix +
  pad(arr.reduce((m, x) => Math.max(m, parseInt(String(x[key]).replace(/\D/g, '')) || 0), 0) + 1, len);

/* ================= reservasi engine ================= */
function allocate(copy) {
  const q = queue(copy.kode);
  if (q.length) {
    const r = q[0];
    r.status = 'Siap Diambil';
    r.eksemplar = copy.id;
    r.tgl_diberitahu = today();
    r.batas_ambil = addDays(today(), S.settings.masaAmbil);
    copy.status = 'Ditahan';
    return r;
  }
  copy.status = 'Tersedia';
  return null;
}
function processReservations() {
  let changed = false,
    guard = 0;
  let exp;
  while (
    (exp = S.reservations.find((r) => r.status === 'Siap Diambil' && r.batas_ambil < today())) &&
    guard++ < 200
  ) {
    exp.status = 'Kedaluwarsa';
    exp.catatan = 'Tidak diambil sampai ' + fmt(exp.batas_ambil);
    const c = IX.copy[exp.eksemplar];
    if (c && c.status === 'Ditahan') allocate(c);
    changed = true;
  }
  // buku yang ternyata tersedia sementara ada antrean
  S.books.forEach((b) => {
    const q = queue(b.kode);
    if (!q.length) return;
    (IX.copiesOf[b.kode] || [])
      .filter((c) => c.status === 'Tersedia')
      .forEach((c) => {
        if (queue(b.kode).length) {
          allocate(c);
          changed = true;
        }
      });
  });
  if (changed) {
    if (SERVER && SESSION && SESSION.role === 'anggota') reindex();
    else save();
  }
  return changed;
}
