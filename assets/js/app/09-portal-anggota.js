/**
 * SiPerpus SDN 001 Loa Janan Ilir
 * 09-portal-anggota.js
 * Halaman untuk anggota: katalog, pinjaman saya, reservasi saya, kartu.
 */
'use strict';

/* ================= ANGGOTA: katalog, pinjaman, reservasi, kartu ================= */
let KF = { q: '', kat: '' };
function vKatalog() {
  const me = SESSION.kode,
    q = KF.q.toLowerCase();
  const list = S.books.filter(
    (b) =>
      (!KF.kat || b.seri === KF.kat) &&
      (!q || (b.judul + ' ' + b.pengarang + ' ' + b.kode + ' ' + b.seri).toLowerCase().includes(q)),
  );
  const notif = notifsFor(me);
  return `${notif}<div class="toolbar"><label class="f grow" for="kf-q">Cari buku<input class="input" id="kf-q" data-input="kf-q" value="${h(KF.q)}" placeholder="Judul atau pengarang"></label><label class="f" for="kf-k">Seri<select class="input" id="kf-k" data-change="kf-k"><option value="">Semua seri</option>${seriList()
    .map((k) => `<option ${KF.kat === k ? 'selected' : ''}>${h(k)}</option>`)
    .join('')}</select></label></div>
  <div class="cat-grid">${
    list
      .map((b) => {
        const tot = (IX.copiesOf[b.kode] || []).length,
          a = avail(b.kode),
          q = queue(b.kode).length;
        const mine = S.reservations.find(
          (r) =>
            r.anggota === me && r.kode_buku === b.kode && ['Menunggu', 'Siap Diambil'].includes(r.status),
        );
        const borrowing = (IX.activeByMem[me] || []).some((l) => l.kode_buku === b.kode);
        let act;
        if (borrowing) act = '<span class="chip info plain">Sedang kamu pinjam</span>';
        else if (mine)
          act =
            mine.status === 'Siap Diambil'
              ? '<span class="chip warn">Siap diambil</span>'
              : `<span class="chip pri plain">Antrean ke-${queue(b.kode).findIndex((r) => r.id === mine.id) + 1}</span>`;
        else if (a && !S.settings.resvTersedia)
          act = '<span class="muted small">Pinjam di perpustakaan</span>';
        else
          act = `<button class="btn sm primary" data-act="kat-resv" data-k="${b.kode}">Pesan buku</button>`;
        return `<div class="book"><div class="spine ${SERI_CLS(b.seri)}">${b.kode}</div><div style="min-width:0"><div class="t">${h(b.judul)}</div><div class="a">${h(b.pengarang)} · ${h(b.penerbit)}</div><div class="a">${h(b.seri)}</div></div><div class="foot"><span>${a ? `<span class="chip good">Tersedia ${a}/${tot}</span>` : `<span class="chip bad">Semua dipinjam</span>${q ? ` <span class="muted small">${q} antre</span>` : ''}`}</span>${act}</div></div>`;
      })
      .join('') || '<div class="empty">Buku tidak ditemukan.</div>'
  }</div>`;
}
function notifsFor(me) {
  const out = [];
  S.reservations
    .filter((r) => r.anggota === me && r.status === 'Siap Diambil')
    .forEach((r) =>
      out.push([
        'warn',
        `Buku pesananmu <b>${h(IX.book[r.kode_buku].judul)}</b> sudah tersedia. Ambil di perpustakaan paling lambat <b>${fmtLong(r.batas_ambil)}</b>.`,
      ]),
    );
  (IX.activeByMem[me] || []).forEach((l) => {
    const d = diff(l.batas, today());
    const t = h(IX.book[l.kode_buku].judul);
    if (d < 0)
      out.push(['bad', `<b>${t}</b> sudah terlambat ${-d} hari. Segera kembalikan ke perpustakaan.`]);
    else if (d <= 1)
      out.push(['warn', `<b>${t}</b> harus dikembalikan ${d ? 'besok' : 'hari ini'} (${fmt(l.batas)}).`]);
  });
  S.reservations
    .filter(
      (r) =>
        r.anggota === me && r.status === 'Kedaluwarsa' && r.batas_ambil && diff(today(), r.batas_ambil) <= 7,
    )
    .forEach((r) =>
      out.push([
        'info',
        `Reservasi ${h(IX.book[r.kode_buku].judul)} kedaluwarsa karena tidak diambil sampai ${fmt(r.batas_ambil)}.`,
      ]),
    );
  return out.length
    ? `<div class="stack" style="gap:8px">${out.map(([c, t]) => `<div class="msg ${c}">${t}</div>`).join('')}</div>`
    : '';
}
function vPinjamanSaya() {
  const me = SESSION.kode,
    act = IX.activeByMem[me] || [],
    hist = S.loans
      .filter((l) => l.anggota === me && l.tgl_kembali)
      .sort((a, b) => (a.tgl_pinjam < b.tgl_pinjam ? 1 : -1));
  return `${notifsFor(me)}<div class="panel"><div class="panel-h"><h2>Sedang dipinjam</h2><span class="muted small">${act.length} dari maks. ${S.settings.maks} buku</span></div>${
    act.length
      ? `<div class="cat-grid">${act
          .map((l) => {
            const b = IX.book[l.kode_buku];
            return `<div class="book"><div class="spine ${SERI_CLS(b.seri)}">${b.kode}</div><div style="min-width:0"><div class="t">${h(b.judul)}</div><div class="a">Dipinjam ${fmt(l.tgl_pinjam)} · <span class="mono">${l.eksemplar}</span></div></div><div class="foot"><span class="small">Kembalikan sebelum <b>${fmt(l.batas)}</b></span>${dueChip(l)}</div></div>`;
          })
          .join('')}</div>`
      : '<div class="empty">Tidak ada buku yang sedang kamu pinjam.</div>'
  }</div>
  <div class="panel"><div class="panel-h"><h2>Riwayat peminjaman</h2></div><div class="tbl-wrap"><table><thead><tr><th>Judul</th><th>Pinjam</th><th>Tenggat</th><th>Kembali</th><th>Status</th></tr></thead><tbody>${hist.map((l) => `<tr><td>${h(IX.book[l.kode_buku]?.judul)}</td><td class="num">${fmt(l.tgl_pinjam)}</td><td class="num">${fmt(l.batas)}</td><td class="num">${fmt(l.tgl_kembali)}</td><td>${statusChip(l.status)}</td></tr>`).join('') || '<tr><td colspan="5" class="empty">Belum ada riwayat.</td></tr>'}</tbody></table></div></div>`;
}
function vReservasiSaya() {
  const me = SESSION.kode,
    rs = S.reservations
      .filter((r) => r.anggota === me)
      .sort((a, b) => (a.tgl_reservasi < b.tgl_reservasi ? 1 : -1));
  return `${notifsFor(me)}<div class="panel"><div class="panel-h"><div><h2>Reservasi saya</h2><p class="muted small">${S.settings.resvTersedia ? `Pesan buku dari halaman Katalog. Jika buku tersedia, satu eksemplar langsung disimpankan; jika semua sedang dipinjam, kamu masuk antrean. Buku bisa diambil dalam ${S.settings.masaAmbil} hari.` : `Pesan buku yang sedang dipinjam semua dari halaman Katalog. Saat buku kembali, kamu punya ${S.settings.masaAmbil} hari untuk mengambilnya.`}</p></div><button type="button" class="btn sm" data-act="nav" data-v="katalog">Buka katalog</button></div>
  ${
    rs.length
      ? `<div class="tbl-wrap"><table><thead><tr><th>ID</th><th>Judul</th><th>Dipesan</th><th>Status</th><th>Keterangan</th><th></th></tr></thead><tbody>${rs
          .map((r) => {
            const pos = queue(r.kode_buku).findIndex((x) => x.id === r.id);
            return `<tr><td class="mono">${r.id}</td><td>${h(IX.book[r.kode_buku]?.judul)}</td><td class="num">${fmt(r.tgl_reservasi)}</td><td>${statusChip(r.status)}</td><td class="small">${r.status === 'Menunggu' ? `Antrean ke-${pos + 1}` : r.status === 'Siap Diambil' ? `Ambil s.d. ${fmt(r.batas_ambil)} · eksemplar <span class="mono">${r.eksemplar}</span>` : h(r.catatan || '')}</td><td>${['Menunggu', 'Siap Diambil'].includes(r.status) ? `<button class="btn sm danger" data-act="resv-cancel" data-id="${r.id}">Batalkan</button>` : ''}</td></tr>`;
          })
          .join('')}</tbody></table></div>`
      : '<div class="empty">Belum ada reservasi.</div>'
  }</div>`;
}
function vKartu() {
  const m = IX.mem[SESSION.kode];
  return `<div class="panel stack" style="max-width:520px"><div>${kartuHTML(m)}</div><p class="muted small">Tunjukkan kartu ini kepada petugas saat meminjam. Petugas memindai barcode <span class="mono">${m.kode}</span>.</p><button class="btn sm" data-act="my-pw" style="justify-self:start">Ganti kata sandi</button></div>`;
}
