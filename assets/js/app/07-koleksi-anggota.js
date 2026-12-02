/**
 * SiPerpus SDN 001 Loa Janan Ilir
 * 07-koleksi-anggota.js
 * Data buku & eksemplar, data anggota, dan cetak barcode/kartu.
 */
'use strict';

/* ================= DATA BUKU ================= */
let BF = { q: '', kat: '' };
function vBuku() {
  const q = BF.q.toLowerCase();
  const list = S.books.filter(
    (b) =>
      (!BF.kat || b.seri === BF.kat) &&
      (!q ||
        (b.kode + ' ' + b.judul + ' ' + b.pengarang + ' ' + b.penerbit + ' ' + b.seri)
          .toLowerCase()
          .includes(q)),
  );
  const cnt = (k) => {
    const cs = IX.copiesOf[k] || [];
    const o = { t: cs.length, a: 0, d: 0, h: 0, x: 0 };
    cs.forEach((c) => {
      if (c.status === 'Tersedia') o.a++;
      else if (c.status === 'Dipinjam') o.d++;
      else if (c.status === 'Ditahan') o.h++;
      else o.x++;
    });
    return o;
  };
  return `<div class="toolbar"><label class="f grow" for="bf-q">Cari<input class="input" id="bf-q" data-input="bf-q" value="${h(BF.q)}" placeholder="Judul, kode, pengarang, penerbit"></label><label class="f" for="bf-kat">Seri<select class="input" id="bf-kat" data-change="bf-kat"><option value="">Semua seri</option>${seriList()
    .map((k) => `<option ${BF.kat === k ? 'selected' : ''}>${h(k)}</option>`)
    .join('')}</select></label><button class="btn primary" data-act="book-new">Tambah judul</button></div>
  <div class="tbl-wrap"><table><thead><tr><th>Kode</th><th>Judul</th><th>Penulis / penerbit</th><th>Seri</th><th class="r">Eksemplar</th><th class="r">Tersedia</th><th class="r">Dipinjam</th><th>Tgl perolehan</th></tr></thead><tbody>${
    list
      .map((b) => {
        const c = cnt(b.kode);
        return `<tr class="click" data-act="book-detail" data-k="${b.kode}"><td class="mono">${b.kode}</td><td><b>${h(b.judul)}</b></td><td class="small">${h(b.pengarang)}<div class="muted">${h(b.penerbit)}</div></td><td><span class="chip plain">${h(b.seri)}</span></td><td class="r num">${c.t}</td><td class="r num" style="color:${c.a ? 'var(--good)' : 'var(--bad)'};font-weight:700">${c.a}</td><td class="r num">${c.d}${c.h ? ` <span class="muted small">+${c.h} ditahan</span>` : ''}</td><td class="num">${fmt(b.tgl_perolehan)}</td></tr>`;
      })
      .join('') || '<tr><td colspan="8" class="empty">Tidak ada judul yang cocok.</td></tr>'
  }</tbody></table></div>
  <p class="muted small">Sumber: Buku Induk — Lampiran Belanja Modal BOSNAS Buku 2025 Tahap 2 SDN 001 Loa Janan Ilir (19 judul, B001–B019, ${S.copies.length} eksemplar). Setiap eksemplar fisik mendapat barcode unik berformat BK-000001 (Code 128).</p>`;
}
function bookDetail(k) {
  const b = IX.book[k],
    cs = IX.copiesOf[k] || [];
  const n = S.loans.filter((l) => l.kode_buku === k).length;
  modal(
    `${b.kode} · ${b.judul}`,
    `<dl class="kv"><dt>Penulis</dt><dd>${h(b.pengarang)}</dd><dt>Penerbit</dt><dd>${h(b.penerbit)}</dd><dt>Kategori / seri</dt><dd>${h(b.kategori)} · ${h(b.seri)}</dd><dt>Tgl perolehan</dt><dd>${fmt(b.tgl_perolehan)}${b.harga ? ` · harga satuan ${rupiah(b.harga)}` : ''}${b.sumber ? ` · ${h(b.sumber)}` : ''}</dd><dt>Riwayat</dt><dd>${n} kali dipinjam · antrean reservasi ${queue(k).length}</dd></dl>
   <div class="row between"><h3>Eksemplar (${cs.length})</h3><div class="row"><input class="input" id="add-n" type="number" min="1" max="50" value="1" style="width:70px" aria-label="Jumlah eksemplar baru"><button class="btn sm" data-act="copy-add" data-k="${k}">Tambah eksemplar</button></div></div>
   <div class="tbl-wrap tall" style="max-height:340px"><table><thead><tr><th>Barcode</th><th>Status</th><th>Keterangan</th><th>Ubah status</th></tr></thead><tbody>${cs
     .map((c) => {
       const l = IX.activeByCopy[c.id];
       const r = S.reservations.find((r) => r.eksemplar === c.id && r.status === 'Siap Diambil');
       return `<tr><td style="width:150px"><div style="background:#fff;padding:4px 6px;border-radius:4px">${bc(c.id, { h: 26, w: 1.1 })}</div></td><td>${statusChip(c.status)}</td><td class="small">${l ? `${h(IX.mem[l.anggota]?.nama)} · tenggat ${fmt(l.batas)}` : r ? `Ditahan untuk ${h(IX.mem[r.anggota]?.nama)}` : ''}</td><td>${['Dipinjam', 'Ditahan'].includes(c.status) ? '<span class="muted small">Terkunci transaksi</span>' : `<select class="input" style="width:auto;padding:4px 8px" data-change="copy-status" data-id="${c.id}" aria-label="Status ${c.id}">${['Tersedia', 'Rusak', 'Hilang'].map((s) => `<option ${c.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>`}</td></tr>`;
     })
     .join('')}</tbody></table></div>`,
    `<button class="btn danger" data-act="book-del" data-k="${k}">Hapus judul</button><button class="btn" data-act="book-edit" data-k="${k}">Ubah data</button><button class="btn primary" data-act="modal-close">Selesai</button>`,
    true,
  );
}
function bookForm(k) {
  const b = k
    ? IX.book[k]
    : {
        kode: nextId(S.books, 'kode', 'B', 3),
        judul: '',
        pengarang: '',
        penerbit: '',
        kategori: 'Penunjang Pendidikan',
        seri: '',
        tgl_perolehan: today(),
      };
  modal(
    k ? 'Ubah data buku' : 'Tambah judul buku',
    `<div class="form-grid"><label class="f" for="bk-kode">Kode<input class="input mono" id="bk-kode" value="${h(b.kode)}" ${k ? 'readonly' : ''}></label><label class="f" for="bk-kat">Kategori<input class="input" id="bk-kat" value="${h(b.kategori)}"></label>
   <label class="f full" for="bk-judul">Judul<input class="input" id="bk-judul" value="${h(b.judul)}"></label><label class="f" for="bk-peng">Penulis<input class="input" id="bk-peng" value="${h(b.pengarang)}"></label><label class="f" for="bk-pen">Penerbit<input class="input" id="bk-pen" value="${h(b.penerbit)}"></label><label class="f" for="bk-seri">Seri<input class="input" id="bk-seri" list="seri-dl" value="${h(b.seri)}"><datalist id="seri-dl">${seriList()
     .map((s) => `<option value="${h(s)}">`)
     .join(
       '',
     )}</datalist></label><label class="f" for="bk-tg">Tgl perolehan<input class="input" id="bk-tg" type="date" value="${h(b.tgl_perolehan || '')}"></label>
   ${k ? '' : `<label class="f" for="bk-n">Jumlah eksemplar<input class="input" id="bk-n" type="number" min="1" max="100" value="5"></label>`}</div><div class="err" id="bk-err" hidden></div>`,
    `<button class="btn" data-act="modal-close">Batal</button><button class="btn primary" id="bk-ok">Simpan</button>`,
  );
  $('#bk-ok').onclick = () => {
    const v = {
      kode: $('#bk-kode').value.trim().toUpperCase(),
      judul: $('#bk-judul').value.trim(),
      pengarang: $('#bk-peng').value.trim(),
      penerbit: $('#bk-pen').value.trim(),
      kategori: $('#bk-kat').value.trim() || 'Penunjang Pendidikan',
      seri: $('#bk-seri').value.trim() || 'Lainnya',
      tgl_perolehan: $('#bk-tg').value || null,
    };
    const er = $('#bk-err');
    if (!v.kode || !v.judul) {
      er.hidden = false;
      er.textContent = 'Kode dan judul wajib diisi.';
      return;
    }
    if (!k && IX.book[v.kode]) {
      er.hidden = false;
      er.textContent = 'Kode sudah dipakai.';
      return;
    }
    if (k) Object.assign(IX.book[k], v);
    else {
      S.books.push(v);
      addCopies(v.kode, Math.max(1, +$('#bk-n').value || 1));
    }
    save();
    closeModal();
    toast(k ? 'Data buku diperbarui' : 'Judul ditambahkan');
    refresh();
    bookDetail(v.kode);
  };
}
function addCopies(kode, n) {
  for (let i = 0; i < n; i++) {
    const c = { id: nextId(S.copies, 'id', 'BK-', 6), kode, status: 'Tersedia' };
    S.copies.push(c);
    IX.copy[c.id] = c;
    (IX.copiesOf[kode] = IX.copiesOf[kode] || []).push(c);
  }
}

/* ================= DATA ANGGOTA ================= */
let AF = { q: '', kelas: '', page: 0 };
function vAnggota() {
  const q = AF.q.toLowerCase();
  const stats = {};
  S.loans.forEach((l) => {
    const o = (stats[l.anggota] = stats[l.anggota] || { n: 0, late: 0, act: 0 });
    o.n++;
    if (isLate(l)) o.late++;
    if (!l.tgl_kembali) o.act++;
  });
  const list = S.members.filter(
    (m) =>
      (!AF.kelas || String(m.kelas) === AF.kelas) &&
      (!q || (m.kode + ' ' + m.nisn + ' ' + m.nama).toLowerCase().includes(q)),
  );
  const P = 25,
    pages = Math.max(1, Math.ceil(list.length / P));
  AF.page = Math.min(AF.page, pages - 1);
  const slice = list.slice(AF.page * P, AF.page * P + P);
  const inc = S.members.filter(
    (m) =>
      !m.nisn ||
      (m.tipe === 'Siswa' && !/^\d{10}$/.test(m.nisn)) ||
      (m.tipe !== 'Siswa' && !/^\d{18}$/.test(m.nisn)),
  );
  const incHTML =
    inc.length || (S.catatan || []).length
      ? `<details class="panel" ${inc.length ? 'open' : ''}><summary style="cursor:pointer"><b>Data perlu dilengkapi (${inc.length})</b> <span class="muted small">— berasal dari berkas sumber sekolah</span></summary><div class="stack" style="margin-top:12px;gap:8px">${(S.catatan || []).map((c) => `<div class="msg info">${h(c)}</div>`).join('')}${inc.map((m) => `<div class="cart-item" style="padding:8px 0"><div style="min-width:0"><b>${h(m.nama)}</b> <span class="mono muted small">${m.kode}</span><div class="muted small">${h(kelasLbl(m))} · ${!m.nisn ? (m.tipe === 'Siswa' ? 'NISN kosong' : 'NIP kosong') : m.tipe === 'Siswa' ? 'NISN bukan 10 digit' : `nomor ${m.nisn.length} digit (NIP 18 digit) — kemungkinan NUPTK/NIK`}</div></div><button class="btn sm" data-act="mem-edit" data-k="${m.kode}">Lengkapi</button></div>`).join('')}</div></details>`
      : '';
  return `${incHTML}<div class="toolbar"><label class="f grow" for="af-q">Cari<input class="input" id="af-q" data-input="af-q" value="${h(AF.q)}" placeholder="Nama, NISN, atau kode anggota"></label><label class="f" for="af-k">Kelas<select class="input" id="af-k" data-change="af-k"><option value="">Semua anggota</option>${[1, 2, 3, 4, 5, 6].map((k) => `<option value="${k}" ${AF.kelas == String(k) ? 'selected' : ''}>Kelas ${k}</option>`).join('')}<option value="0" ${AF.kelas === '0' ? 'selected' : ''}>Guru & tendik</option></select></label><button class="btn primary" data-act="mem-new">Tambah anggota</button></div>
  <div class="tbl-wrap"><table><thead><tr><th>Kode anggota</th><th>NISN / NIP</th><th>Nama</th><th>Kelas</th><th class="r">Total pinjam</th><th class="r">Terlambat</th><th>Pinjaman aktif</th></tr></thead><tbody>${
    slice
      .map((m) => {
        const s = stats[m.kode] || { n: 0, late: 0, act: 0 };
        return `<tr class="click" data-act="mem-detail" data-k="${m.kode}"><td class="mono">${m.kode}</td><td class="mono">${m.nisn || '<span class="muted">—</span>'}</td><td><b>${h(m.nama)}</b>${m.tipe && m.tipe !== 'Siswa' ? ` <span class="chip plain">${h(m.jabatan || m.tipe)}</span>` : ''}</td><td>${m.kelas || '—'}</td><td class="r num">${s.n}</td><td class="r num" style="${s.late ? 'color:var(--warn);font-weight:700' : ''}">${s.late}</td><td>${s.act ? `<span class="chip info">${s.act} buku</span>` : '<span class="muted small">—</span>'}</td></tr>`;
      })
      .join('') || '<tr><td colspan="7" class="empty">Tidak ada anggota yang cocok.</td></tr>'
  }</tbody></table></div>
  <div class="pager"><span class="muted small">${list.length} anggota · halaman ${AF.page + 1} dari ${pages}</span><div class="row"><button class="btn sm" data-act="af-page" data-d="-1" ${AF.page ? '' : 'disabled'}>Sebelumnya</button><button class="btn sm" data-act="af-page" data-d="1" ${AF.page < pages - 1 ? '' : 'disabled'}>Berikutnya</button></div></div>
  <p class="muted small">Sumber: Daftar Seluruh Siswa dan Guru SDN 001 Loa Janan Ilir — ${S.members.filter((m) => m.tipe === 'Siswa').length} siswa aktif (1 nama ganda digabung) dan ${S.members.filter((m) => m.tipe !== 'Siswa').length} guru & tenaga kependidikan. Data yang disimpan dibatasi pada NISN/NIP, nama, kelas, dan jabatan.</p>`;
}
function kartuHTML(m) {
  return `<div class="kartu"><div class="kh"><b>Kartu Anggota Perpustakaan</b><span>SDN 001 Loa Janan Ilir<br>Samarinda</span></div><div class="kb"><span class="n">${h(m.nama)}</span><span class="m">${m.nisn ? idLbl(m) + ' ' + m.nisn + ' · ' : ''}${h(kelasLbl(m))}</span></div><div class="kf">${bc(m.kode, { h: 40, w: 1.7 })}</div></div>`;
}
function memDetail(k) {
  const m = IX.mem[k];
  const ls = S.loans.filter((l) => l.anggota === k).sort((a, b) => (a.tgl_pinjam < b.tgl_pinjam ? 1 : -1));
  modal(
    m.nama,
    `<div class="grid-half" style="align-items:center"><div style="max-width:340px">${kartuHTML(m)}</div><dl class="kv"><dt>Kode</dt><dd class="mono">${m.kode}</dd><dt>${idLbl(m)}</dt><dd class="mono">${m.nisn || '—'}</dd><dt>${m.kelas ? 'Kelas' : 'Jabatan'}</dt><dd>${h(m.kelas || m.jabatan || m.tipe)}</dd><dt>No. WhatsApp</dt><dd class="mono">${h(m.hp || '–')}</dd><dt>Total pinjam</dt><dd>${ls.length}</dd><dt>Terlambat</dt><dd>${ls.filter(isLate).length} kali</dd></dl></div>
   <h3>Riwayat peminjaman</h3><div class="tbl-wrap tall" style="max-height:300px"><table><thead><tr><th>No. TRX</th><th>Judul</th><th>Pinjam</th><th>Tenggat</th><th>Kembali</th><th>Status</th></tr></thead><tbody>${ls.map((l) => `<tr><td class="mono">${l.no}</td><td>${h(IX.book[l.kode_buku]?.judul)}</td><td class="num">${fmt(l.tgl_pinjam)}</td><td class="num">${fmt(l.batas)}</td><td class="num">${fmt(l.tgl_kembali)}</td><td>${statusChip(l.status)}</td></tr>`).join('') || '<tr><td colspan="6" class="empty">Belum pernah meminjam.</td></tr>'}</tbody></table></div>`,
    `<button class="btn danger" data-act="mem-del" data-k="${k}">Hapus anggota</button>${SESSION.role === 'admin' ? `<button class="btn" data-act="mem-pw" data-k="${k}">Atur ulang sandi</button>` : ''}<button class="btn" data-act="mem-edit" data-k="${k}">Ubah data</button><button class="btn primary" data-act="modal-close">Selesai</button>`,
    true,
  );
}
function memForm(k) {
  const m = k
    ? IX.mem[k]
    : { kode: nextId(S.members, 'kode', 'AG-', 6), nisn: '', nama: '', kelas: 1, tipe: 'Siswa' };
  modal(
    k ? 'Ubah data anggota' : 'Tambah anggota',
    `<div class="form-grid"><label class="f" for="mf-kode">Kode anggota<input class="input mono" id="mf-kode" value="${m.kode}" readonly></label><label class="f" for="mf-tipe">Jenis<select class="input" id="mf-tipe">${['Siswa', 'Guru', 'Tenaga Kependidikan'].map((x) => `<option ${m.tipe === x ? 'selected' : ''}>${x}</option>`).join('')}</select></label><label class="f full" for="mf-nama">Nama lengkap<input class="input" id="mf-nama" value="${h(m.nama)}"></label><label class="f" for="mf-nisn">NISN / NIP<input class="input mono" id="mf-nisn" value="${h(m.nisn)}" inputmode="numeric"></label><label class="f" for="mf-kelas">Kelas<select class="input" id="mf-kelas"><option value="0">— (bukan siswa)</option>${[1, 2, 3, 4, 5, 6].map((x) => `<option value="${x}" ${m.kelas == x ? 'selected' : ''}>Kelas ${x}</option>`).join('')}</select></label><label class="f full" for="mf-hp">No. WhatsApp ${m.tipe === 'Siswa' ? 'orang tua/wali' : ''}<input class="input mono" id="mf-hp" value="${h(m.hp || '')}" inputmode="tel" placeholder="08xxxxxxxxxx"><span class="hint">Opsional. Dipakai untuk pengingat pengembalian dan reservasi lewat WhatsApp.</span></label></div><div class="err" id="mf-err" hidden></div>`,
    `<button class="btn" data-act="modal-close">Batal</button><button class="btn primary" id="mf-ok">Simpan</button>`,
  );
  $('#mf-ok').onclick = () => {
    const v = {
      kode: m.kode,
      nama: $('#mf-nama').value.trim(),
      nisn: $('#mf-nisn').value.trim(),
      kelas: +$('#mf-kelas').value,
      tipe: $('#mf-tipe').value,
    };
    if (m.jabatan) v.jabatan = m.jabatan;
    const hp = $('#mf-hp').value.replace(/[^\d+]/g, '');
    if (hp) v.hp = hp;
    const er = $('#mf-err');
    if (!v.nama || (v.tipe === 'Siswa' && !v.nisn)) {
      er.hidden = false;
      er.textContent = v.nama ? 'NISN wajib diisi untuk siswa.' : 'Nama wajib diisi.';
      return;
    }
    const dup = v.nisn && S.members.find((x) => x.nisn === v.nisn && x.kode !== m.kode);
    if (dup) {
      er.hidden = false;
      er.textContent = `NISN sudah dipakai ${dup.nama} (${dup.kode}).`;
      return;
    }
    if (k) Object.assign(IX.mem[k], v);
    else S.members.push(v);
    save();
    closeModal();
    toast(k ? 'Data anggota diperbarui' : 'Anggota ditambahkan · kartu siap dicetak');
    refresh();
    memDetail(v.kode);
  };
}

/* ================= CETAK BARCODE ================= */
let BCF = { tab: 'buku', kode: 'B001', kelas: '1' };
function vBarcode() {
  const printNote = inFrame
    ? `<div class="notice">Untuk mencetak label dan kartu, buka berkas HTML aplikasi ini langsung di browser (Chrome/Edge), lalu tekan tombol Cetak. Tampilan ini hanya pratinjau.</div>`
    : `<button class="btn primary" data-act="print">Cetak</button>`;
  let body = '';
  if (BCF.tab === 'buku') {
    const cs = BCF.kode === '*' ? S.copies : IX.copiesOf[BCF.kode] || [];
    body = `<div class="toolbar"><label class="f grow" for="bcf-k">Judul buku<select class="input" id="bcf-k" data-change="bcf-k">${S.books.map((b) => `<option value="${b.kode}" ${BCF.kode === b.kode ? 'selected' : ''}>${b.kode} · ${h(b.judul)} (${(IX.copiesOf[b.kode] || []).length})</option>`).join('')}<option value="*" ${BCF.kode === '*' ? 'selected' : ''}>Semua eksemplar (${S.copies.length})</option></select></label>${printNote}</div>
    <div class="print-area"><div class="labels">${cs
      .map((c) => {
        const b = IX.book[c.kode];
        return `<div class="label"><span class="t">${h(b.judul)}</span><span class="s">${b.kode} · Perpus SDN 001 Loa Janan Ilir</span>${bc(c.id, { h: 38, w: 1.5 })}</div>`;
      })
      .join('')}</div></div>`;
  } else {
    const ms = S.members.filter((m) => String(m.kelas) === BCF.kelas || (BCF.kelas === '0' && !m.kelas));
    body = `<div class="toolbar"><label class="f" for="bcf-c">Kelas<select class="input" id="bcf-c" data-change="bcf-c">${[1, 2, 3, 4, 5, 6].map((k) => `<option value="${k}" ${BCF.kelas == k ? 'selected' : ''}>Kelas ${k} (${S.members.filter((m) => m.kelas === k).length})</option>`).join('')}<option value="0" ${BCF.kelas === '0' ? 'selected' : ''}>Guru & tendik</option></select></label>${printNote}</div>
    <div class="print-area"><div class="cards">${ms.map(kartuHTML).join('') || '<div class="empty">Belum ada anggota.</div>'}</div></div>`;
  }
  return `<div class="tabs" role="tablist"><button class="${BCF.tab === 'buku' ? 'on' : ''}" data-act="bcf-tab" data-t="buku">Label eksemplar buku</button><button class="${BCF.tab === 'kartu' ? 'on' : ''}" data-act="bcf-tab" data-t="kartu">Kartu anggota</button></div>
  <p class="muted small">Simbologi Code 128. Format ID: <span class="mono">BK-000001</span> untuk eksemplar dan <span class="mono">AG-000001</span> untuk anggota (usulan, menunggu persetujuan sekolah).</p>${body}`;
}
