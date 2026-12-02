/**
 * SiPerpus SDN 001 Loa Janan Ilir
 * 05-dasbor.js
 * Halaman dasbor: ringkasan, pinjaman aktif, grafik transaksi per bulan.
 */
'use strict';

/* ================= DASHBOARD ================= */
function vDashboard() {
  const act = S.loans.filter((l) => !l.tgl_kembali),
    over = act.filter((l) => l.batas < today());
  const resA = S.reservations.filter((r) => r.status === 'Menunggu' || r.status === 'Siap Diambil');
  const tiles = [
    [S.books.length, 'Judul buku'],
    [S.copies.length, 'Eksemplar'],
    [S.members.length, 'Anggota'],
    [act.length, 'Sedang dipinjam'],
    [over.length, 'Lewat tenggat', over.length ? 'alert' : ''],
    [resA.length, 'Reservasi aktif'],
  ];
  const list = act.slice().sort((a, b) => (a.batas < b.batas ? -1 : 1));
  const rows = list
    .map((l) => {
      const m = IX.mem[l.anggota],
        b = IX.book[l.kode_buku];
      return `<tr class="click" data-act="loan-detail" data-no="${l.no}"><td class="mono">${l.no}</td><td>${h(m?.nama)}<div class="muted small">Kelas ${l.kelas} · ${l.anggota}</div></td><td>${h(b?.judul)}<div class="muted small"><span class="mono">${l.eksemplar || '–'}</span>${l.eksemplar_sementara ? ' · label belum ditempel' : ''}</div></td><td class="num">${fmt(l.batas)}</td><td>${dueChip(l)}</td><td>${riskHTML(riskForLoan(l))}</td><td><button class="btn sm" data-act="wa" data-kind="loan" data-id="${l.no}">WhatsApp</button></td></tr>`;
    })
    .join('');
  // monthly
  const months = {};
  S.loans.forEach((l) => {
    const k = l.tgl_pinjam.slice(0, 7);
    const o = (months[k] = months[k] || { ok: 0, late: 0, open: 0 });
    if (!l.tgl_kembali) o.open++;
    else if (isLate(l)) o.late++;
    else o.ok++;
  });
  const keys = Object.keys(months).sort();
  // per kelas
  const kel = {};
  S.loans
    .filter((l) => l.tgl_kembali)
    .forEach((l) => {
      const o = (kel[l.kelas] = kel[l.kelas] || { n: 0, late: 0 });
      o.n++;
      if (isLate(l)) o.late++;
    });
  const kmax = Math.max(...Object.values(kel).map((o) => o.late / o.n), 0.01);
  const kelRows = Object.keys(kel)
    .sort()
    .map((k) => {
      const o = kel[k],
        p = o.late / o.n;
      return `<div class="hbar"><span>Kelas ${k}</span><div class="track"><div class="fill" style="width:${Math.max(2, (p / kmax) * 100)}%"></div></div><span class="num r" style="text-align:right">${(p * 100).toFixed(0)}%</span></div>`;
    })
    .join('');
  const top = {};
  S.loans.forEach((l) => (top[l.kode_buku] = (top[l.kode_buku] || 0) + 1));
  const topL = Object.entries(top)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const tmax = topL[0] ? topL[0][1] : 1;
  const ready = S.reservations.filter((r) => r.status === 'Siap Diambil');
  return `
  ${over.length || ready.length ? `<div class="msg warn">⚑ <span>${over.length ? `<b>${over.length} buku lewat tenggat</b> perlu ditagih.` : ''} ${ready.length ? `<b>${ready.length} reservasi siap diambil</b> — simpan buku di rak tahan.` : ''}</span></div>` : ''}
  <div class="tiles">${tiles.map((t) => `<div class="tile ${t[2] || ''}"><span class="v">${t[0].toLocaleString('id-ID')}</span><span class="l">${t[1]}</span></div>`).join('')}</div>
  <div class="panel"><div class="panel-h"><div><h2>Pinjaman aktif & pengingat</h2><p class="muted small">Diurutkan dari tenggat terdekat. Kolom risiko berasal dari model klasifikasi keterlambatan (skema SM).</p></div><button type="button" class="btn sm" data-act="nav" data-v="kembali">Proses pengembalian</button></div>
   <div class="tbl-wrap tall"><table><thead><tr><th>No. TRX</th><th>Peminjam</th><th>Buku / eksemplar</th><th>Tenggat</th><th>Status</th><th>Risiko terlambat</th><th>Pengingat</th></tr></thead><tbody>${rows || '<tr><td colspan="7" class="empty">Tidak ada pinjaman aktif.</td></tr>'}</tbody></table></div></div>
  <div class="grid-half">
   <div class="panel chart"><div class="panel-h"><div><h2>Transaksi per bulan</h2><p class="muted small">Berdasarkan tanggal pinjam</p></div><div class="legend"><span><i style="background:var(--bar-ok)"></i>Tepat waktu</span><span><i style="background:var(--bar-late)"></i>Terlambat</span><span><i style="background:var(--bar-open)"></i>Masih dipinjam</span></div></div>${monthChart(keys, months)}</div>
   <div class="stack">
    <div class="panel"><div class="panel-h"><div><h2>Tingkat keterlambatan per kelas</h2><p class="muted small">Persentase transaksi selesai yang terlambat</p></div></div><div class="stack" style="gap:9px">${kelRows}</div></div>
    <div class="panel"><div class="panel-h"><h2>Buku paling sering dipinjam</h2></div><div class="stack" style="gap:9px">${topL.map(([k, n]) => `<div class="hbar" style="grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) 34px"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${h(IX.book[k]?.judul)}"><span class="mono muted">${k}</span> ${h(IX.book[k]?.judul)}</span><div class="track"><div class="fill pri" style="width:${(n / tmax) * 100}%"></div></div><span class="num" style="text-align:right">${n}</span></div>`).join('')}</div></div>
   </div>
  </div>`;
}
function monthChart(keys, months) {
  const W = 620,
    H = 250,
    pl = 34,
    pr = 8,
    pt = 10,
    pb = 28;
  const iw = W - pl - pr,
    ih = H - pt - pb;
  const max = Math.max(1, ...keys.map((k) => months[k].ok + months[k].late + months[k].open));
  const step = max > 60 ? 20 : max > 30 ? 10 : 5;
  const top = Math.ceil(max / step) * step;
  const y = (v) => pt + ih - (v / top) * ih;
  const bw = Math.min(40, (iw / keys.length) * 0.6);
  let g = '';
  for (let v = 0; v <= top; v += step)
    g += `<line class="grid" x1="${pl}" x2="${W - pr}" y1="${y(v)}" y2="${y(v)}"/><text x="${pl - 6}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
  keys.forEach((k, i) => {
    const o = months[k],
      cx = pl + (iw / keys.length) * (i + 0.5),
      x = cx - bw / 2;
    let base = 0;
    const seg = (v, col) => {
      if (!v) return '';
      const y1 = y(base + v),
        y0 = y(base);
      base += v;
      return `<rect x="${x}" y="${y1}" width="${bw}" height="${Math.max(0, y0 - y1 - 1.5)}" fill="${col}" rx="2"/>`;
    };
    const tot = o.ok + o.late + o.open;
    g += `<g data-tip="${BLN[+k.slice(5) - 1]} ${k.slice(0, 4)}: ${tot} transaksi · ${o.ok} tepat waktu · ${o.late} terlambat${o.open ? ' · ' + o.open + ' masih dipinjam' : ''}">${seg(o.ok, 'var(--bar-ok)')}${seg(o.late, 'var(--bar-late)')}${seg(o.open, 'var(--bar-open)')}<rect x="${cx - iw / keys.length / 2}" y="${pt}" width="${iw / keys.length}" height="${ih}" fill="transparent"/></g><text x="${cx}" y="${H - 8}" text-anchor="middle">${BLS[+k.slice(5) - 1]}</text>`;
  });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik transaksi per bulan">${g}</svg>`;
}
