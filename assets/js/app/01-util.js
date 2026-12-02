/**
 * SiPerpus SDN 001 Loa Janan Ilir
 * 01-util.js
 * Fungsi bantu umum: tanggal, format, hash SHA-256, penyimpanan browser.
 */
'use strict';

/* ================= util ================= */
function sha256(s) {
  s = unescape(encodeURIComponent(s));
  function rr(v, a) {
    return (v >>> a) | (v << (32 - a));
  }
  var mp = Math.pow,
    mw = mp(2, 32),
    res = '',
    words = [],
    bl = s.length * 8,
    hash = [],
    k = [],
    pc = 0,
    ic = {},
    i,
    j;
  for (var c = 2; pc < 64; c++) {
    if (!ic[c]) {
      for (i = 0; i < 313; i += c) ic[i] = c;
      hash[pc] = (mp(c, 0.5) * mw) | 0;
      k[pc++] = (mp(c, 1 / 3) * mw) | 0;
    }
  }
  hash = hash.slice(0, 8);
  s += '\x80';
  while ((s.length % 64) - 56) s += '\x00';
  for (i = 0; i < s.length; i++) {
    j = s.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (bl / mw) | 0;
  words[words.length] = bl;
  for (j = 0; j < words.length; ) {
    var w = words.slice(j, (j += 16)),
      oh = hash;
    hash = hash.slice(0, 8);
    for (i = 0; i < 64; i++) {
      var w15 = w[i - 15],
        w2 = w[i - 2],
        a = hash[0],
        e = hash[4];
      var t1 =
        hash[7] +
        (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) |
              0);
      var t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash = [(t1 + t2) | 0].concat(hash);
      hash[4] = (hash[4] + t1) | 0;
    }
    for (i = 0; i < 8; i++) hash[i] = (hash[i] + oh[i]) | 0;
  }
  for (i = 0; i < 8; i++) {
    for (j = 3; j + 1; j--) {
      var b = (hash[i] >> (j * 8)) & 255;
      res += (b < 16 ? 0 : '') + b.toString(16);
    }
  }
  return res;
}
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const h = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const pad = (n, l) => String(n).padStart(l, '0');
const toD = (s) => {
  const [a, b, c] = s.split('-').map(Number);
  return Date.UTC(a, b - 1, c);
};
const fromD = (t) => new Date(t).toISOString().slice(0, 10);
const addDays = (s, n) => fromD(toD(s) + n * 864e5);
const diff = (a, b) => Math.round((toD(a) - toD(b)) / 864e5);
const fmt = (s) => (s ? s.slice(8, 10) + '/' + s.slice(5, 7) + '/' + s.slice(0, 4) : '–');
const BLN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const BLS = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const fmtLong = (s) => {
  const d = new Date(toD(s));
  return `${HARI[d.getUTCDay()]}, ${d.getUTCDate()} ${BLN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};
const realToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1, 2)}-${pad(d.getDate(), 2)}`;
};
const rupiah = (n) => 'Rp' + Number(n || 0).toLocaleString('id-ID');
const idLbl = (m) => (m.tipe === 'Siswa' ? 'NISN' : 'NIP');
const kelasLbl = (m) => (m.kelas ? 'Kelas ' + m.kelas : m.jabatan || m.tipe);
const initials = (n) =>
  n
    .split(' ')
    .slice(0, 2)
    .map((x) => x[0])
    .join('')
    .toUpperCase();
const SERI_CLS = (s) =>
  /SIMASTER/i.test(s)
    ? 'p'
    : /Gaya Hidup/i.test(s)
      ? 'u'
      : /Kearifan/i.test(s)
        ? 'r'
        : /SPM/i.test(s)
          ? 's'
          : 'a';
const seriList = () => [...new Set(S.books.map((b) => b.seri || 'Lainnya'))];
const nextSchoolDay = (s) => {
  if (!S.settings.geserLibur) return s;
  const d = new Date(toD(s)).getUTCDay();
  return d === 6 ? addDays(s, 2) : d === 0 ? addDays(s, 1) : s;
};
const dueFrom = (start, lama) => nextSchoolDay(addDays(start, lama));
const store = {
  get(k) {
    try {
      return localStorage.getItem(k);
    } catch (e) {
      return null;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem(k, v);
    } catch (e) {}
  },
  del(k) {
    try {
      localStorage.removeItem(k);
    } catch (e) {}
  },
};
const inFrame = (() => {
  try {
    return window.self !== window.top;
  } catch (e) {
    return true;
  }
})();
