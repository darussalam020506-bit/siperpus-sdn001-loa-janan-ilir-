/**
 * SiPerpus SDN 001 Loa Janan Ilir
 * 03-model-risiko.js
 * Model risiko keterlambatan: Naïve Bayes + Decision Tree C4.5 (soft voting) dan 5-fold cross validation.
 */
'use strict';

/* ================= model risiko (SM Zailani) ================= */
const ATTR = ['kelas', 'kat', 'lama', 'riw'];
const ATTR_LBL = { kelas: 'Tingkat kelas', kat: 'Seri buku', lama: 'Lama pinjam', riw: 'Riwayat terlambat' };
function feat(kelas, seri, lama, riw) {
  return {
    kelas: 'Kelas ' + kelas,
    kat: seri,
    lama: lama <= 3 ? '≤ 3 hari' : lama <= 7 ? '4–7 hari' : lama <= 14 ? '8–14 hari' : '> 14 hari',
    riw: riw === 0 ? '0 kali' : riw === 1 ? '1 kali' : '≥ 2 kali',
  };
}
function trainingRows() {
  const done = S.loans
    .filter((l) => l.tgl_kembali)
    .slice()
    .sort((a, b) => (a.tgl_pinjam < b.tgl_pinjam ? -1 : a.tgl_pinjam > b.tgl_pinjam ? 1 : 0));
  const hist = {};
  return done.map((l) => {
    const hh = hist[l.anggota] || [];
    const riw = hh.filter((x) => x.k < l.tgl_pinjam && x.late).length;
    const late = isLate(l);
    (hist[l.anggota] = hist[l.anggota] || []).push({ k: l.tgl_kembali, late });
    const b = IX.book[l.kode_buku];
    return { x: feat(l.kelas, b ? b.seri : '-', diff(l.batas, l.tgl_pinjam), riw), y: late ? 1 : 0, l };
  });
}
function weights(rows) {
  const n = rows.length,
    n1 = rows.filter((r) => r.y).length || 1,
    n0 = n - n1 || 1;
  return [n / (2 * n0), n / (2 * n1)];
}
function trainNB(rows) {
  const W = weights(rows),
    cnt = {},
    tot = [0, 0],
    vals = {};
  rows.forEach((r) => {
    const wt = W[r.y];
    tot[r.y] += wt;
    ATTR.forEach((a) => {
      const v = r.x[a];
      (vals[a] = vals[a] || new Set()).add(v);
      const k = a + '|' + v;
      (cnt[k] = cnt[k] || [0, 0])[r.y] += wt;
    });
  });
  return (x) => {
    const lp = [Math.log(tot[0]), Math.log(tot[1])];
    ATTR.forEach((a) => {
      const c = cnt[a + '|' + x[a]] || [0, 0],
        V = vals[a] ? vals[a].size : 1;
      for (const y of [0, 1]) lp[y] += Math.log((c[y] + 1) / (tot[y] + V));
    });
    const m = Math.max(...lp),
      e = lp.map((v) => Math.exp(v - m));
    return e[1] / (e[0] + e[1]);
  };
}
function trainC45(rows, depth = 3, minN = 12) {
  const W = weights(rows);
  const wc = (rs) => {
    let a = 0,
      b = 0;
    rs.forEach((r) => (r.y ? (b += W[1]) : (a += W[0])));
    return [a, b];
  };
  const ent = (rs) => {
    const [a, b] = wc(rs),
      t = a + b;
    if (!t) return 0;
    return [a, b].reduce((s, v) => (v ? s - (v / t) * Math.log2(v / t) : s), 0);
  };
  const leaf = (rs) => {
    const [a, b] = wc(rs);
    return { leaf: true, p: (b + 1) / (a + b + 2), n: rs.length };
  };
  const gr = (rs, a) => {
    const g = {};
    rs.forEach((r) => (g[r.x[a]] = g[r.x[a]] || []).push(r));
    const parts = Object.values(g);
    if (parts.length < 2) return { gr: 0, g };
    const T = wc(rs).reduce((x, y) => x + y, 0),
      E = ent(rs);
    let rem = 0,
      si = 0;
    parts.forEach((p) => {
      const f = wc(p).reduce((x, y) => x + y, 0) / T;
      rem += f * ent(p);
      si -= f * Math.log2(f);
    });
    return { gr: si > 0 ? (E - rem) / si : 0, gain: E - rem, g };
  };
  function build(rs, attrs, d) {
    if (d === 0 || rs.length < minN || !attrs.length || rs.every((r) => r.y === rs[0].y)) return leaf(rs);
    let best = null;
    attrs.forEach((a) => {
      const r = gr(rs, a);
      if (!best || r.gr > best.gr) best = Object.assign({ a }, r);
    });
    if (!best || best.gr <= 0.005) return leaf(rs);
    const node = { a: best.a, kids: {}, fb: leaf(rs), n: rs.length };
    for (const v in best.g)
      node.kids[v] = build(
        best.g[v],
        attrs.filter((x) => x !== best.a),
        d - 1,
      );
    return node;
  }
  const root = build(rows, ATTR, depth);
  const pred = (x) => {
    let nd = root;
    while (!nd.leaf) nd = nd.kids[x[nd.a]] || nd.fb;
    return nd.p;
  };
  pred.root = root;
  pred.rank = ATTR.map((a) => ({ a, ...gr(rows, a) })).sort((p, q) => q.gr - p.gr);
  return pred;
}
function getModel() {
  if (MODEL) return MODEL;
  const rows = trainingRows();
  if (rows.length < 20 || !rows.some((r) => r.y)) {
    MODEL = { ok: false, rows };
    return MODEL;
  }
  const nb = trainNB(rows),
    c45 = trainC45(rows);
  MODEL = { ok: true, rows, nb, c45, ens: (x) => (nb(x) + c45(x)) / 2 };
  return MODEL;
}
function riskOf(kelas, kodeBuku, lama, riw) {
  const m = getModel();
  if (!m.ok) return null;
  const b = IX.book[kodeBuku];
  const x = feat(kelas, b ? b.seri : '-', lama, riw);
  const p = m.ens(x);
  return { p, level: p >= 0.6 ? 'Tinggi' : p >= 0.45 ? 'Sedang' : 'Rendah', x };
}
const riskLevel = (p) => (p >= 0.6 ? 'Tinggi' : p >= 0.45 ? 'Sedang' : 'Rendah');
/* Penanda risiko yang tersimpan di database (kolom risiko, diisi modul Python SM) dipakai lebih dulu;
   transaksi yang belum punya nilai dihitung di browser dengan model yang sama. */
function riskForLoan(l) {
  if (l.risiko != null && l.risiko !== '') {
    const p = +l.risiko;
    return { p, level: riskLevel(p), tersimpan: true };
  }
  return riskOf(l.kelas, l.kode_buku, diff(l.batas, l.tgl_pinjam), memberLateCount(l.anggota, l.tgl_pinjam));
}
function riskHTML(r) {
  if (!r) return '<span class="muted small">—</span>';
  const cls = r.level === 'Tinggi' ? 'bad' : r.level === 'Sedang' ? 'warn' : 'good';
  const col = `var(--${cls})`;
  return `<span class="risk" title="Peluang terlambat (ensemble NB + C4.5): ${(r.p * 100).toFixed(0)}%"><span class="meter"><span style="width:${Math.round(r.p * 100)}%;background:${col}"></span></span><span class="chip ${cls} plain">${r.level}</span></span>`;
}
function crossVal(k = 5) {
  const rows = getModel().rows.slice();
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = rows.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [rows[i], rows[j]] = [rows[j], rows[i]];
  }
  const pos = rows.filter((r) => r.y),
    neg = rows.filter((r) => !r.y),
    folds = [...Array(k)].map(() => []);
  pos.forEach((r, i) => folds[i % k].push(r));
  neg.forEach((r, i) => folds[i % k].push(r));
  const M = { nb: [0, 0, 0, 0], c45: [0, 0, 0, 0], ens: [0, 0, 0, 0] }; // tp fp fn tn
  folds.forEach((test, fi) => {
    const train = folds.filter((_, j) => j !== fi).flat();
    const nb = trainNB(train),
      c = trainC45(train);
    test.forEach((r) => {
      const pr = { nb: nb(r.x), c45: c(r.x) };
      pr.ens = (pr.nb + pr.c45) / 2;
      for (const m in pr) {
        const yh = pr[m] >= 0.5 ? 1 : 0;
        const a = M[m];
        if (yh && r.y) a[0]++;
        else if (yh && !r.y) a[1]++;
        else if (!yh && r.y) a[2]++;
        else a[3]++;
      }
    });
  });
  const out = {};
  for (const m in M) {
    const [tp, fp, fn, tn] = M[m];
    const acc = (tp + tn) / (tp + fp + fn + tn),
      pre = tp / (tp + fp || 1),
      rec = tp / (tp + fn || 1),
      f1 = (2 * pre * rec) / (pre + rec || 1);
    out[m] = { tp, fp, fn, tn, acc, pre, rec, f1 };
  }
  return out;
}
