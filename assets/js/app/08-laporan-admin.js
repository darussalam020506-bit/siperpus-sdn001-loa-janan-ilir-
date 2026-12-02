/**
 * SiPerpus SDN 001 Loa Janan Ilir
 * 08-laporan-admin.js
 * Laporan sirkulasi, manajemen pengguna, aturan sirkulasi, impor CSV.
 */
'use strict';

/* ================= LAPORAN ================= */
let LF = { tab: 'pinjam', dari: '2026-01-01', sampai: null };
function vLaporan() {
  const sampai = LF.sampai || today();
  const inR = (d) => d && d >= LF.dari && d <= sampai;
  const pin = S.loans.filter((l) => inR(l.tgl_pinjam)),
    kem = S.loans.filter((l) => inR(l.tgl_kembali)),
    lat = kem.filter(isLate);
  const actOver = S.loans.filter((l) => !l.tgl_kembali && l.batas < today());
  const tabs = [
    ['pinjam', 'Peminjaman'],
    ['kembali', 'Pengembalian'],
    ['telat', 'Keterlambatan'],
    ['populer', 'Buku terpopuler'],
    ['model', 'Model risiko (SM)'],
  ];
  let body = '',
    exp = null;
  const rl = (l) => {
    const r = riskForLoan(l);
    return r ? [(r.p * 100).toFixed(1).replace('.', ','), r.level] : ['', ''];
  };
  const row = (l) => {
    const m = IX.mem[l.anggota],
      b = IX.book[l.kode_buku];
    return [
      l.no,
      fmt(l.tgl_pinjam),
      l.nisn,
      l.nama || m?.nama,
      l.kelas,
      l.kode_buku,
      b?.judul,
      fmt(l.batas),
      fmt(l.tgl_kembali),
      l.status,
      ...rl(l),
    ];
  };
  const head = [
    'No TRX',
    'Tgl Pinjam',
    'NISN',
    'Nama Peminjam',
    'Kelas',
    'Kode Buku',
    'Judul Buku',
    'Batas Kembali',
    'Tgl Kembali',
    'Status Peminjaman',
    'Peluang Terlambat (%)',
    'Level Risiko',
  ];
  const table = (rows) =>
    `<div class="tbl-wrap tall"><table><thead><tr>${head
      .slice(0, 10)
      .map((x) => `<th>${x}</th>`)
      .join('')}<th>Risiko terlambat</th></tr></thead><tbody>${
      rows
        .map((l) => {
          const r = row(l);
          return `<tr><td class="mono">${r[0]}</td><td class="num">${r[1]}</td><td class="mono">${r[2]}</td><td>${h(r[3])}</td><td>${r[4]}</td><td class="mono">${r[5]}</td><td>${h(r[6])}</td><td class="num">${r[7]}</td><td class="num">${r[8]}</td><td>${statusChip(r[9])}</td><td>${riskHTML(riskForLoan(l))}</td></tr>`;
        })
        .join('') || `<tr><td colspan="11" class="empty">Tidak ada data pada periode ini.</td></tr>`
    }</tbody></table></div>`;
  if (LF.tab === 'pinjam') {
    body = table(pin);
    exp = ['laporan-peminjaman', [head, ...pin.map(row)]];
  } else if (LF.tab === 'kembali') {
    body = table(kem);
    exp = ['laporan-pengembalian', [head, ...kem.map(row)]];
  } else if (LF.tab === 'telat') {
    const all = [...lat, ...actOver.filter((l) => inR(l.tgl_pinjam))];
    body =
      `<p class="muted small">Transaksi yang dikembalikan terlambat pada periode ini, ditambah pinjaman aktif yang sudah lewat tenggat per ${fmt(today())}.</p>` +
      table(all);
    exp = ['laporan-keterlambatan', [head, ...all.map(row)]];
  } else if (LF.tab === 'populer') {
    const c = {};
    pin.forEach((l) => {
      const o = (c[l.kode_buku] = c[l.kode_buku] || { n: 0, late: 0 });
      o.n++;
      if (isLate(l)) o.late++;
    });
    const r = Object.entries(c).sort((a, b) => b[1].n - a[1].n);
    body = `<div class="tbl-wrap"><table><thead><tr><th>Peringkat</th><th>Kode</th><th>Judul</th><th>Seri</th><th class="r">Dipinjam</th><th class="r">Terlambat</th></tr></thead><tbody>${r.map(([k, o], i) => `<tr><td class="num">${i + 1}</td><td class="mono">${k}</td><td>${h(IX.book[k]?.judul)}</td><td>${h(IX.book[k]?.seri)}</td><td class="r num">${o.n}</td><td class="r num">${o.late}</td></tr>`).join('')}</tbody></table></div>`;
    exp = [
      'laporan-buku-terpopuler',
      [
        ['Peringkat', 'Kode', 'Judul', 'Seri', 'Dipinjam', 'Terlambat'],
        ...r.map(([k, o], i) => [i + 1, k, IX.book[k]?.judul, IX.book[k]?.seri, o.n, o.late]),
      ],
    ];
  } else {
    body = modelReport();
    if (S.hasil_sm && S.hasil_sm.kinerja_model) exp = ['laporan-model-risiko-sm', null];
  }
  const tile = (v, l) => `<div class="tile"><span class="v">${v}</span><span class="l">${l}</span></div>`;
  return `<div class="toolbar"><label class="f" for="lf-d">Dari<input class="input" type="date" id="lf-d" data-change="lf-d" value="${LF.dari}"></label><label class="f" for="lf-s">Sampai<input class="input" type="date" id="lf-s" data-change="lf-s" value="${sampai}"></label>${exp ? `<button class="btn" data-act="export" data-name="${exp[0]}">Unduh CSV</button>` : ''}</div>
  <div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">${tile(pin.length, 'Peminjaman')}${tile(kem.length, 'Pengembalian')}${tile(lat.length, 'Kembali terlambat')}${tile(kem.length ? ((lat.length / kem.length) * 100).toFixed(1) + '%' : '—', 'Tingkat keterlambatan')}${tile(actOver.length, 'Lewat tenggat saat ini')}</div>
  <div class="tabs" role="tablist">${tabs.map(([k, l]) => `<button class="${LF.tab === k ? 'on' : ''}" data-act="lf-tab" data-t="${k}">${l}</button>`).join('')}</div>${body}`;
  function _() {}
}
let LAST_EXPORT = null;
function modelReport() {
  const m = getModel();
  if (!m.ok) return '<div class="empty">Data berlabel belum cukup untuk melatih model.</div>';
  const tree = (nd, ind = '') => {
    if (nd.leaf) return `${ind}→ P(terlambat) = ${(nd.p * 100).toFixed(0)}%  (n=${nd.n})\n`;
    let s = '';
    for (const v in nd.kids) {
      s += `${ind}${ATTR_LBL[nd.a]} = ${v}\n` + tree(nd.kids[v], ind + '   ');
    }
    return s;
  };
  const pohon = `<div class="panel"><div class="panel-h"><h2>Aturan pohon keputusan C4.5</h2><span class="muted small">kedalaman maks. 3</span></div><div class="tree">${h(tree(m.c45.root))}</div></div>`;
  const catatan =
    'Kelas positif = terlambat. Ambang prediksi 0,5. Penanda di modul sirkulasi: Tinggi ≥ 60%, Sedang 45–59%, Rendah &lt; 45%. Atribut “seri buku” dipakai sebagai kategori karena seluruh buku induk berkategori Penunjang Pendidikan.';
  const H = S.hasil_sm;
  if (H && H.kinerja_model) {
    /* Hasil resmi analisis SM (Python/scikit-learn) — sama dengan dasbor SM */
    const d3 = (v) => (+v).toLocaleString('id-ID', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
    const K = H.kinerja_model,
      G = (H.gain_ratio_atribut || []).slice().sort((a, b) => b.gain_ratio - a.gain_ratio),
      U = H.ensemble_vs_tunggal || [],
      R = (H.ringkasan_data || [])[0] || {};
    const e = K.find((r) => r.model === 'Ensemble'),
      nb = K.find((r) => r.model === 'Naïve Bayes'),
      c = K.find((r) => r.model === 'C4.5');
    const lolos = e && nb && c && e.akurasi > Math.max(nb.akurasi, c.akurasi) && e.f1 > Math.max(nb.f1, c.f1);
    const uF1 = U.find((x) => x.metrik === 'f1'),
      uAk = U.find((x) => x.metrik === 'akurasi');
    const nama = {
      Ensemble: 'Ensemble (soft voting)',
      'Naïve Bayes': 'Naïve Bayes',
      'C4.5': 'Decision Tree C4.5',
    };
    const tersimpan = S.loans.filter((l) => l.risiko != null).length;
    return `<div class="msg info"><div>Angka di halaman ini adalah <b>hasil resmi analisis SM</b> (Python, scikit-learn, stratified 5-fold, random_state 42) dari berkas ${h(H.sumber || 'data peminjaman')}, dibuat ${h(H.dibuat || '')}. Angkanya sama dengan dasbor SM. Penanda risiko tersimpan di database untuk ${tersimpan} dari ${S.loans.length} transaksi; transaksi baru dihitung di browser dengan model yang sama.</div></div>
   <div class="grid-half"><div class="panel"><div class="panel-h"><h2>5-fold cross validation</h2><span class="muted small">${R.terlambat ?? ''} terlambat · ${R.tepat_waktu ?? ''} tepat waktu</span></div><div class="tbl-wrap"><table><thead><tr><th>Model</th><th class="r">Akurasi</th><th class="r">Presisi</th><th class="r">Recall</th><th class="r">F1</th></tr></thead><tbody>${K.map((r) => `<tr><td><b>${nama[r.model] || h(r.model)}</b><div class="muted small">TP ${r.tp} · FP ${r.fp} · FN ${r.fn} · TN ${r.tn}</div></td><td class="r num">${d3(r.akurasi)}<div class="muted small">± ${d3(r.sd_akurasi)}</div></td><td class="r num">${d3(r.presisi)}<div class="muted small">± ${d3(r.sd_presisi)}</div></td><td class="r num">${d3(r.recall)}<div class="muted small">± ${d3(r.sd_recall)}</div></td><td class="r num">${d3(r.f1)}<div class="muted small">± ${d3(r.sd_f1)}</div></td></tr>`).join('')}</tbody></table></div>
   <div class="msg ${lolos ? 'good' : 'warn'}" style="margin-top:10px"><div><b>${lolos ? 'Hipotesis terpenuhi.' : 'Hipotesis belum terpenuhi pada data ini.'}</b> ${lolos ? 'Ensemble lebih tinggi pada akurasi dan F1 dibanding kedua model tunggal.' : 'Akurasi dan F1 ensemble tidak sekaligus lebih tinggi daripada kedua model tunggal.'}${uF1 ? ` Pada uji ulang 10 × 5-fold, ensemble unggul di ${uF1.fold_ensemble_unggul} dari ${uF1.total_fold} fold (F1)${uAk ? ` dan ${uAk.fold_ensemble_unggul} fold (akurasi)` : ''}.` : ''}</div></div>
   <p class="muted small" style="margin-top:8px">${catatan}</p></div>
   <div class="panel"><div class="panel-h"><h2>Atribut paling berpengaruh</h2><span class="muted small">Gain ratio</span></div><div class="stack" style="gap:9px">${G.map((r) => `<div class="hbar" style="grid-template-columns:130px minmax(0,1fr) 56px"><span>${h(r.atribut)}</span><div class="track"><div class="fill pri" style="width:${Math.max(2, (r.gain_ratio / G[0].gain_ratio) * 100)}%"></div></div><span class="num mono" style="text-align:right">${d3(r.gain_ratio)}</span></div>`).join('')}</div></div></div>
   ${pohon}`;
  }
  const cv = crossVal(5),
    n = m.rows.length,
    n1 = m.rows.filter((r) => r.y).length;
  const pc = (v) => (v * 100).toFixed(1) + '%';
  return `<div class="msg warn"><div>Hasil resmi analisis Python belum tersimpan di database. Angka di bawah dihitung ulang di browser sehingga bisa berbeda dari dasbor SM. Jalankan <code>python analisis/main.py</code> lalu <code>python analisis/simpan_database.py</code> di folder dasbor-sm.</div></div>
   <div class="grid-half"><div class="panel"><div class="panel-h"><h2>5-fold cross validation</h2><span class="muted small">${n1} terlambat · ${n - n1} tepat waktu</span></div><div class="tbl-wrap"><table><thead><tr><th>Model</th><th class="r">Akurasi</th><th class="r">Presisi</th><th class="r">Recall</th><th class="r">F1</th></tr></thead><tbody>${[
     ['ens', 'Ensemble (voting)'],
     ['nb', 'Naïve Bayes'],
     ['c45', 'Decision Tree C4.5'],
   ]
     .map(
       ([k, l]) =>
         `<tr><td><b>${l}</b><div class="muted small">TP ${cv[k].tp} · FP ${cv[k].fp} · FN ${cv[k].fn} · TN ${cv[k].tn}</div></td><td class="r num">${pc(cv[k].acc)}</td><td class="r num">${pc(cv[k].pre)}</td><td class="r num">${pc(cv[k].rec)}</td><td class="r num">${pc(cv[k].f1)}</td></tr>`,
     )
     .join('')}</tbody></table></div><p class="muted small" style="margin-top:8px">${catatan}</p></div>
   <div class="panel"><div class="panel-h"><h2>Atribut paling berpengaruh</h2><span class="muted small">Gain ratio</span></div><div class="stack" style="gap:9px">${m.c45.rank.map((r) => `<div class="hbar" style="grid-template-columns:130px minmax(0,1fr) 56px"><span>${ATTR_LBL[r.a]}</span><div class="track"><div class="fill pri" style="width:${Math.max(2, (r.gr / m.c45.rank[0].gr) * 100)}%"></div></div><span class="num mono" style="text-align:right">${r.gr.toFixed(3)}</span></div>`).join('')}</div></div></div>
   ${pohon}`;
}
function exportCurrent(name) {
  const sampai = LF.sampai || today();
  const inR = (d) => d && d >= LF.dari && d <= sampai;
  const head = [
    'No TRX',
    'Tgl Pinjam',
    'NISN',
    'Nama Peminjam',
    'Kelas',
    'Kode Buku',
    'Judul Buku',
    'Batas Kembali',
    'Tgl Kembali',
    'Status Peminjaman',
    'Peluang Terlambat (%)',
    'Level Risiko',
  ];
  const rl = (l) => {
    const r = riskForLoan(l);
    return r ? [(r.p * 100).toFixed(1).replace('.', ','), r.level] : ['', ''];
  };
  const row = (l) => [
    l.no,
    fmt(l.tgl_pinjam),
    l.nisn,
    l.nama || IX.mem[l.anggota]?.nama,
    l.kelas,
    l.kode_buku,
    IX.book[l.kode_buku]?.judul,
    fmt(l.batas),
    fmt(l.tgl_kembali),
    l.status,
    ...rl(l),
  ];
  if (LF.tab === 'model') {
    const H = S.hasil_sm;
    if (!H) return;
    const d3 = (v) => String(v).replace('.', ',');
    const lv = (p) => (p >= 0.6 ? 'Tinggi' : p >= 0.45 ? 'Sedang' : 'Rendah');
    const out = [
      [
        'Hasil resmi analisis SM (Python, stratified 5-fold)',
        'Dibuat ' + (H.dibuat || ''),
        'Sumber ' + (H.sumber || ''),
      ],
      [],
      [
        'Model',
        'Akurasi',
        'SD Akurasi',
        'Presisi',
        'SD Presisi',
        'Recall',
        'SD Recall',
        'F1',
        'SD F1',
        'TP',
        'FP',
        'FN',
        'TN',
      ],
      ...H.kinerja_model.map((r) => [
        r.model,
        d3(r.akurasi),
        d3(r.sd_akurasi),
        d3(r.presisi),
        d3(r.sd_presisi),
        d3(r.recall),
        d3(r.sd_recall),
        d3(r.f1),
        d3(r.sd_f1),
        r.tp,
        r.fp,
        r.fn,
        r.tn,
      ]),
      [],
      ['Atribut', 'Gain Ratio', 'Information Gain'],
      ...(H.gain_ratio_atribut || []).map((r) => [r.atribut, d3(r.gain_ratio), d3(r.information_gain)]),
      [],
      ['Penanda risiko pinjaman aktif', 'Jumlah'],
      ...['Tinggi', 'Sedang', 'Rendah'].map((k) => [
        k,
        S.loans.filter((l) => !l.tgl_kembali && riskForLoan(l)?.level === k).length,
      ]),
    ];
    return saveFile(`${name}_${today()}.csv`, csv(out));
  }
  let rows;
  if (LF.tab === 'pinjam') rows = S.loans.filter((l) => inR(l.tgl_pinjam));
  else if (LF.tab === 'kembali') rows = S.loans.filter((l) => inR(l.tgl_kembali));
  else if (LF.tab === 'telat')
    rows = [
      ...S.loans.filter((l) => inR(l.tgl_kembali) && isLate(l)),
      ...S.loans.filter((l) => !l.tgl_kembali && l.batas < today() && inR(l.tgl_pinjam)),
    ];
  if (rows) return saveFile(`${name}_${LF.dari}_${sampai}.csv`, csv([head, ...rows.map(row)]));
  const c = {};
  S.loans
    .filter((l) => inR(l.tgl_pinjam))
    .forEach((l) => {
      const o = (c[l.kode_buku] = c[l.kode_buku] || { n: 0, late: 0 });
      o.n++;
      if (isLate(l)) o.late++;
    });
  saveFile(
    `${name}_${LF.dari}_${sampai}.csv`,
    csv([
      ['Peringkat', 'Kode', 'Judul', 'Seri', 'Dipinjam', 'Terlambat'],
      ...Object.entries(c)
        .sort((a, b) => b[1].n - a[1].n)
        .map(([k, o], i) => [i + 1, k, IX.book[k]?.judul, IX.book[k]?.seri, o.n, o.late]),
    ]),
  );
}

/* ================= PENGGUNA ================= */
function vPengguna() {
  return `<div class="panel"><div class="panel-h"><div><h2>Akun petugas & admin</h2><p class="muted small">Kata sandi disimpan sebagai hash, bukan teks asli${SERVER ? ' (bcrypt di database server)' : ' (SHA-256)'}.</p></div><button class="btn primary" data-act="user-new">Tambah petugas</button></div>
  <div class="tbl-wrap"><table><thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th>Hash sandi</th><th></th></tr></thead><tbody>${S.users.map((u) => `<tr><td><b>${h(u.nama)}</b></td><td class="mono">${h(u.username)}</td><td><span class="chip ${u.role === 'admin' ? 'pri' : 'info'} plain">${u.role === 'admin' ? 'Admin' : 'Petugas'}</span></td><td class="mono muted small">${u.hash ? u.hash.slice(0, 16) + '…' : 'bcrypt · di server'}</td><td><div class="row"><button class="btn sm" data-act="user-pw" data-id="${u.id}">Atur ulang sandi</button>${u.username !== 'admin' ? `<button class="btn sm danger" data-act="user-del" data-id="${u.id}">Hapus</button>` : ''}</div></td></tr>`).join('')}</tbody></table></div></div>
  <div class="panel"><div class="panel-h"><h2>Akun anggota</h2></div><p>${S.members.length} anggota dapat masuk memakai kode anggota atau NISN. Sandi awal <span class="mono">siswa123</span>; admin dapat mengatur ulang dari halaman Data Anggota.</p></div>
  <div class="panel"><div class="panel-h"><h2>Hak akses per peran</h2></div><div class="tbl-wrap"><table><thead><tr><th>Fitur</th><th>Admin</th><th>Petugas</th><th>Anggota</th></tr></thead><tbody>${[
    ['Peminjaman & pengembalian', '✓', '✓', '—'],
    ['Kelola reservasi', '✓', '✓', 'Reservasi milik sendiri'],
    ['Kelola buku & anggota', '✓', '✓', '—'],
    ['Cetak barcode', '✓', '✓', 'Kartu sendiri'],
    ['Laporan sirkulasi', '✓', '✓', '—'],
    ['Katalog & ketersediaan', '✓', '✓', '✓'],
    ['Pengguna & aturan sirkulasi', '✓', '—', '—'],
  ]
    .map(
      (r) =>
        `<tr>${r.map((c, i) => `<td>${i ? `<span class="${c === '✓' ? '' : 'muted'}">${c}</span>` : c}</td>`).join('')}</tr>`,
    )
    .join('')}</tbody></table></div></div>`;
}
function userForm() {
  modal(
    'Tambah petugas',
    `<label class="f" for="uf-n">Nama<input class="input" id="uf-n"></label><label class="f" for="uf-u">Username<input class="input mono" id="uf-u" autocomplete="off"></label><label class="f" for="uf-p">Kata sandi<input class="input" id="uf-p" type="password" autocomplete="new-password"><span class="hint">Minimal 6 karakter.</span></label><div class="err" id="uf-err" hidden></div>`,
    `<button class="btn" data-act="modal-close">Batal</button><button class="btn primary" id="uf-ok">Simpan</button>`,
  );
  $('#uf-ok').onclick = () => {
    const n = $('#uf-n').value.trim(),
      u = $('#uf-u').value.trim(),
      p = $('#uf-p').value,
      er = $('#uf-err');
    if (!n || !u || p.length < 6) {
      er.hidden = false;
      er.textContent = 'Lengkapi nama, username, dan sandi minimal 6 karakter.';
      return;
    }
    if (S.users.some((x) => x.username.toLowerCase() === u.toLowerCase()) || IX.mem[u.toUpperCase()]) {
      er.hidden = false;
      er.textContent = 'Username sudah dipakai.';
      return;
    }
    if (SERVER) {
      api('user_add', { nama: n, username: u, password: p })
        .then((j) => {
          S.users = j.users;
          closeModal();
          toast('Petugas ditambahkan');
          refresh();
        })
        .catch((e) => {
          er.hidden = false;
          er.textContent = e.message;
        });
      return;
    }
    S.users.push({
      id: Math.max(...S.users.map((x) => x.id)) + 1,
      nama: n,
      username: u,
      role: 'petugas',
      hash: sha256(p),
    });
    save();
    closeModal();
    toast('Petugas ditambahkan');
    refresh();
  };
}
function pwForm(title, target) {
  modal(
    title,
    `<label class="f" for="pw-1">Sandi baru<input class="input" id="pw-1" type="password" autocomplete="new-password"><span class="hint">Minimal 6 karakter.</span></label><div class="err" id="pw-err" hidden></div>`,
    `<button class="btn" data-act="modal-close">Batal</button><button class="btn primary" id="pw-ok">Simpan sandi</button>`,
  );
  $('#pw-ok').onclick = () => {
    const p = $('#pw-1').value,
      e = $('#pw-err');
    if (p.length < 6) {
      e.hidden = false;
      e.textContent = 'Sandi minimal 6 karakter.';
      return;
    }
    if (SERVER) {
      api('password', Object.assign({ password: p }, target))
        .then(() => {
          closeModal();
          toast('Sandi diperbarui');
        })
        .catch((x) => {
          e.hidden = false;
          e.textContent = x.message;
        });
      return;
    }
    if (target.kind === 'user') S.users.find((u) => u.id == target.id).hash = sha256(p);
    else S.memberHash[target.kode] = sha256(p);
    save();
    closeModal();
    toast('Sandi diperbarui');
  };
}

/* ================= ATURAN & DATA ================= */
function vAturan() {
  const s = S.settings;
  return `<div class="grid-half"><form class="panel stack" id="set-form"><div><h2>Aturan sirkulasi</h2><p class="muted small">Lama pinjam mengikuti keterangan data mitra (umumnya 7 hari, 3 hari untuk pinjam singkat). Aturan lain masih usulan dan perlu dikonfirmasi bersama petugas.</p></div>
   <div class="form-grid"><label class="f" for="st-lp">Lama pinjam standar (hari)<input class="input" id="st-lp" type="number" min="1" max="60" value="${s.lama.standar}"></label><label class="f" for="st-lu">Pinjam singkat (hari)<input class="input" id="st-lu" type="number" min="1" max="60" value="${s.lama.singkat}"></label><label class="f" for="st-lr">Pinjam panjang (hari)<input class="input" id="st-lr" type="number" min="1" max="60" value="${s.lama.panjang}"></label><label class="f" for="st-mx">Maks. buku per anggota<input class="input" id="st-mx" type="number" min="1" max="10" value="${s.maks}"></label><label class="f" for="st-ma">Masa ambil reservasi (hari)<input class="input" id="st-ma" type="number" min="1" max="14" value="${s.masaAmbil}"></label><label class="f" for="st-pp">Maks. perpanjangan<input class="input" id="st-pp" type="number" min="0" max="5" value="${s.perpanjangMaks}"></label><label class="f" for="st-dn">Denda per hari (Rp)<input class="input" id="st-dn" type="number" min="0" step="100" value="${s.denda}"><span class="hint">0 = sekolah tidak menerapkan denda</span></label><label class="f" for="st-bl" style="align-content:start">Tunggakan<span class="row" style="font-weight:400"><input type="checkbox" id="st-bl" ${s.blokir ? 'checked' : ''}> Tolak peminjaman jika ada buku lewat tenggat</span></label><label class="f" for="st-gl" style="align-content:start">Hari libur<span class="row" style="font-weight:400"><input type="checkbox" id="st-gl" ${s.geserLibur ? 'checked' : ''}> Geser batas kembali Sabtu/Minggu ke Senin</span></label><label class="f" for="st-rt" style="align-content:start">Reservasi<span class="row" style="font-weight:400"><input type="checkbox" id="st-rt" ${s.resvTersedia ? 'checked' : ''}> Izinkan reservasi walau buku masih tersedia (eksemplar langsung ditahan)</span></label></div>
   <div class="row"><button class="btn primary" type="submit">Simpan aturan</button></div></form>
  <div class="stack"><div class="panel stack"><div class="row between"><h2>Tanggal sistem</h2>${s.modeTanggal === 'demo' ? '<span class="chip warn">Mode demo</span>' : '<span class="chip good">Mengikuti tanggal komputer</span>'}</div><p class="muted small">Acuan tenggat, keterlambatan, dan masa ambil reservasi. <b>Mode demo</b> memakai tanggal tetap (data sekolah berstatus per 28/09/2026). <b>Operasional</b> memakai tanggal komputer hari ini dan dipakai saat aplikasi digunakan sungguhan.</p>
    <div class="row"><input class="input" type="date" id="st-tg" value="${s.tanggal}" style="width:auto"><button class="btn ${s.modeTanggal === 'demo' ? 'primary' : ''}" data-act="set-date">Pakai tanggal demo ini</button><button class="btn" data-act="date-shift" data-d="1">+1 hari</button><button class="btn" data-act="date-shift" data-d="7">+7 hari</button><button class="btn ${s.modeTanggal === 'otomatis' ? 'primary' : ''}" data-act="date-real">Mode operasional (tanggal hari ini)</button></div></div>
   <div class="panel stack"><div><h2>Impor data mitra (CSV)</h2><p class="muted small">Perbarui data dengan berkas terbaru dari sekolah. Transaksi memakai kolom arsip: No TRX, Tgl Pinjam, NISN, Nama Peminjam, Kelas, Kode Buku, Batas Kembali, Tgl Kembali, Status Peminjaman (tanggal dd/mm/yyyy). Anggota: NISN, Nama, Kelas.</p></div>
    <div class="row"><label class="btn" for="imp-tx">Impor transaksi…</label><input type="file" id="imp-tx" accept=".csv,text/csv" hidden data-import="tx"><label class="btn" for="imp-ag">Impor anggota…</label><input type="file" id="imp-ag" accept=".csv,text/csv" hidden data-import="ag"></div></div>
   <div class="panel stack"><div><h2>${SERVER ? 'Data server' : 'Data demo'}</h2><p class="muted small">${SERVER ? 'Data tersimpan di database MySQL dan dipakai bersama oleh semua komputer yang membuka aplikasi ini. Kembalikan data awal hanya bila ingin mengulang dari data sekolah.' : 'Semua perubahan tersimpan di browser ini saja. Kembalikan ke data awal sebelum presentasi berikutnya.'}</p></div><div class="row"><button class="btn danger" data-act="reset-data">Kembalikan data awal</button></div><p class="small muted">Saat ini: ${S.books.length} judul · ${S.copies.length} eksemplar · ${S.members.length} anggota · ${S.loans.length} transaksi · ${S.reservations.length} reservasi</p></div></div></div>   <div class="panel stack" style="gap:10px"><div class="row between"><div><h2>Konfirmasi aturan dengan sekolah</h2><p class="muted small">Catat keputusan petugas saat demo. Status dan catatan langsung tersimpan.</p></div><button class="btn sm" type="button" data-act="konf-export">Unduh CSV</button></div>
   <div class="tbl-wrap"><table><thead><tr><th>Aturan</th><th>Nilai sekarang</th><th>Status</th><th>Catatan sekolah</th></tr></thead><tbody>${RULES()
     .map(([k, l, v]) => {
       const c = (s.konfirmasi || {})[k] || {};
       return `<tr><td>${l}</td><td class="small"><b>${h(v)}</b></td><td><select class="input" style="width:auto;padding:4px 8px" data-change="konf-status" data-k="${k}" aria-label="Status ${h(l)}">${['Usulan', 'Disetujui', 'Diubah'].map((x) => `<option ${(c.status || 'Usulan') === x ? 'selected' : ''}>${x}</option>`).join('')}</select>${c.tgl ? `<div class="muted small">${fmt(c.tgl)}</div>` : ''}</td><td><input class="input" style="min-width:160px" data-change="konf-note" data-k="${k}" value="${h(c.catatan || '')}" placeholder="Catatan…" aria-label="Catatan ${h(l)}"></td></tr>`;
     })
     .join('')}</tbody></table></div></div>`;
}
AFTER.aturan = () => {
  $('#set-form').onsubmit = (e) => {
    e.preventDefault();
    const n = (id) => Math.max(0, parseInt($(id).value) || 0);
    const s = S.settings;
    s.lama = { standar: n('#st-lp') || 7, singkat: n('#st-lu') || 3, panjang: n('#st-lr') || 14 };
    s.geserLibur = $('#st-gl').checked;
    s.resvTersedia = $('#st-rt').checked;
    s.maks = n('#st-mx') || 1;
    s.masaAmbil = n('#st-ma') || 1;
    s.perpanjangMaks = n('#st-pp');
    s.denda = n('#st-dn');
    s.blokir = $('#st-bl').checked;
    save();
    toast('Aturan sirkulasi disimpan');
    refresh();
  };
};
function RULES() {
  const s = S.settings;
  return [
    [
      'lama',
      'Lama pinjam standar / singkat / panjang',
      `${s.lama.standar} / ${s.lama.singkat} / ${s.lama.panjang} hari`,
    ],
    ['libur', 'Batas kembali di hari libur', s.geserLibur ? 'Digeser ke Senin' : 'Tidak digeser'],
    ['maks', 'Maksimal buku per anggota', s.maks + ' buku'],
    ['blokir', 'Anggota dengan tunggakan', s.blokir ? 'Tidak boleh meminjam' : 'Tetap boleh meminjam'],
    ['denda', 'Denda keterlambatan', s.denda ? rupiah(s.denda) + '/hari' : 'Tanpa denda'],
    ['perpanjang', 'Perpanjangan', s.perpanjangMaks ? `Maks. ${s.perpanjangMaks}×` : 'Tidak boleh'],
    [
      'resv',
      'Reservasi',
      s.resvTersedia ? 'Boleh walau buku tersedia' : 'Hanya saat semua eksemplar dipinjam',
    ],
    ['ambil', 'Masa ambil reservasi', s.masaAmbil + ' hari kalender'],
    ['barcode', 'Format barcode', 'Code 128 · BK-000001 / AG-000001'],
    ['notif', 'Pemberitahuan', 'Dalam aplikasi + WhatsApp ke orang tua/wali'],
  ];
}
function setDate(d) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) return;
  S.settings.tanggal = d;
  S.settings.modeTanggal = 'demo';
  save();
  const ch = processReservations();
  toast('Tanggal sistem: ' + fmtLong(d) + (ch ? ' · status reservasi diperbarui' : ''));
  refresh();
}
function parseCSV(text) {
  const rows = [];
  let row = [],
    f = '',
    q = false;
  const sep =
    (text.split('\n')[0].match(/;/g) || []).length > (text.split('\n')[0].match(/,/g) || []).length
      ? ';'
      : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          f += '"';
          i++;
        } else q = false;
      } else f += c;
    } else if (c === '"') q = true;
    else if (c === sep) {
      row.push(f);
      f = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(f);
      f = '';
      if (row.some((x) => x.trim())) rows.push(row);
      row = [];
    } else f += c;
  }
  row.push(f);
  if (row.some((x) => x.trim())) rows.push(row);
  return rows;
}
const pDate = (s) => {
  s = (s || '').trim();
  if (!s || s === '-') return null;
  let m = s.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{4})$/);
  if (m) return `${m[3]}-${pad(m[2], 2)}-${pad(m[1], 2)}`;
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? m[0] : null;
};
function importCSV(kind, text) {
  const rows = parseCSV(text.replace(/^﻿/, ''));
  if (rows.length < 2) return toast('Berkas kosong atau formatnya tidak dikenali.', true);
  const H = rows[0].map((x) => x.trim().toLowerCase());
  const col = (...names) => H.findIndex((x) => names.some((n) => x.replace(/[^a-z]/g, '') === n));
  if (kind === 'ag') {
    const iN = col('nisn'),
      iNm = col('nama', 'namasiswa', 'namalengkap'),
      iK = col('kelas');
    if (iN < 0 || iNm < 0) return toast('Kolom NISN dan Nama wajib ada.', true);
    let add = 0,
      upd = 0;
    rows.slice(1).forEach((r) => {
      const nisn = (r[iN] || '').trim();
      if (!nisn) return;
      const nama = (r[iNm] || '').trim();
      const kelas = parseInt(r[iK]) || 0;
      const ex = IX.memN[nisn];
      if (ex) {
        ex.nama = nama || ex.nama;
        ex.kelas = kelas || ex.kelas;
        upd++;
      } else {
        const m = {
          kode: nextId(S.members, 'kode', 'AG-', 6),
          nisn,
          nama,
          kelas,
          tipe: kelas ? 'Siswa' : 'Guru',
        };
        S.members.push(m);
        IX.memN[nisn] = m;
        add++;
      }
    });
    save();
    toast(`Anggota diimpor: ${add} baru, ${upd} diperbarui`);
    return refresh();
  }
  const iNo = col('notrx', 'no', 'notransaksi'),
    iTp = col('tglpinjam', 'tanggalpinjam'),
    iNi = col('nisn'),
    iNm = col('namapeminjam', 'nama'),
    iKl = col('kelas'),
    iKb = col('kodebuku'),
    iBt = col('bataskembali', 'tenggat'),
    iTk = col('tglkembali', 'tanggalkembali'),
    iSt = col('statuspeminjaman', 'status');
  if ([iTp, iNi, iKb, iBt].some((x) => x < 0))
    return toast('Kolom wajib: Tgl Pinjam, NISN, Kode Buku, Batas Kembali.', true);
  const loans = [],
    skip = [];
  rows.slice(1).forEach((r, i) => {
    const tp = pDate(r[iTp]),
      bt = pDate(r[iBt]),
      kb = (r[iKb] || '').trim().toUpperCase(),
      nisn = (r[iNi] || '').trim();
    if (!tp || !bt || !IX.book[kb] || !nisn) {
      skip.push(i + 2);
      return;
    }
    let m = IX.memN[nisn];
    if (!m) {
      m = {
        kode: nextId(S.members, 'kode', 'AG-', 6),
        nisn,
        nama: (r[iNm] || 'Tanpa nama').trim(),
        kelas: parseInt(r[iKl]) || 0,
        tipe: 'Siswa',
      };
      S.members.push(m);
      IX.memN[nisn] = m;
      IX.mem[m.kode] = m;
    }
    const tk = iTk >= 0 ? pDate(r[iTk]) : null;
    const raw = iSt >= 0 ? (r[iSt] || '').trim() : '';
    let st;
    if (!tk) st = 'Dipinjam';
    else {
      const d = diff(tk, bt);
      st = d > 0 ? `Terlambat (${d} Hari)` : 'Kembali';
      if (/terlambat/i.test(raw) && d <= 0) st = raw;
    }
    loans.push({
      no: (iNo >= 0 && r[iNo].trim()) || 'TRX-' + pad(loans.length + 1, 3),
      tgl_pinjam: tp,
      nisn,
      nama: (iNm >= 0 && r[iNm].trim()) || m.nama,
      anggota: m.kode,
      kelas: parseInt(r[iKl]) || m.kelas,
      kode_buku: kb,
      eksemplar: null,
      batas: bt,
      tgl_kembali: tk,
      status: st,
      petugas: 'Impor',
    });
  });
  if (!loans.length) return toast('Tidak ada baris valid. Periksa format tanggal dan kode buku.', true);
  // tetapkan eksemplar
  S.copies.forEach((c) => {
    if (c.status === 'Dipinjam' || c.status === 'Ditahan') c.status = 'Tersedia';
  });
  loans
    .sort((a, b) => (a.tgl_pinjam < b.tgl_pinjam ? -1 : 1))
    .forEach((l) => {
      if (l.tgl_kembali) return;
      const c = (IX.copiesOf[l.kode_buku] || []).find((c) => c.status === 'Tersedia');
      if (c) {
        l.eksemplar = c.id;
        l.eksemplar_sementara = true;
        c.status = 'Dipinjam';
      }
    });
  S.loans = loans;
  S.reservations = [];
  save();
  toast(
    `${loans.length} transaksi diimpor${skip.length ? `, ${skip.length} baris dilewati (baris ${skip.slice(0, 5).join(', ')}${skip.length > 5 ? '…' : ''})` : ''}`,
  );
  refresh();
}
