/**
 * SiPerpus SDN 001 Loa Janan Ilir
 * 06-sirkulasi.js
 * Peminjaman, pengembalian, dan reservasi buku (petugas).
 */
'use strict';

/* ================= PEMINJAMAN ================= */
let PJ = { member: null, cart: [], msg: null, slip: null };
function scanBlock(id, ph) {
  return `<div class="scanbox"><label class="f" for="${id}">Pindai barcode<span class="hint">Arahkan pemindai ke kolom ini, atau ketik kode lalu tekan Enter.</span></label>
  <div class="scanrow"><input class="input" id="${id}" placeholder="${ph}" autocomplete="off" spellcheck="false"><button class="btn primary" data-act="scan-go" data-for="${id}">Proses</button></div>
  <div class="row"><button class="btn sm" data-act="cam" data-for="${id}">Pindai pakai kamera</button><label class="btn sm" for="${id}-file">Pindai dari foto</label><input type="file" id="${id}-file" accept="image/*" capture="environment" hidden data-photo-for="${id}"></div></div>`;
}
function demoPinjam() {
  const hasActive = new Set(Object.keys(IX.activeByMem));
  const ready = S.reservations.find((r) => r.status === 'Siap Diambil');
  const wait = S.reservations.find((r) => r.status === 'Menunggu');
  const overM = S.loans.find((l) => !l.tgl_kembali && l.batas < today());
  const k1 = S.members
    .slice()
    .sort((a, b) => memberLateCount(b.kode) - memberLateCount(a.kode))
    .find((m) => !hasActive.has(m.kode));
  const k6 = S.members.find(
    (m) =>
      m.kelas >= 5 &&
      !hasActive.has(m.kode) &&
      memberLateCount(m.kode) === 0 &&
      S.loans.some((l) => l.anggota === m.kode),
  );
  const fullM = Object.keys(IX.activeByMem).find((k) => IX.activeByMem[k].length >= S.settings.maks);
  const mem = [
    ready && [ready.anggota, 'Punya reservasi siap'],
    k1 && [k1.kode, `Kelas ${k1.kelas}, terlambat ${memberLateCount(k1.kode)}×`],
    k6 && [k6.kode, `Kelas ${k6.kelas}, tanpa riwayat terlambat`],
    overM && [overM.anggota, 'Punya tunggakan'],
    fullM && [fullM, 'Sudah pinjam 2 buku'],
    wait && [wait.anggota, 'Menunggu antrean'],
  ].filter(Boolean);
  const pick = (kode) => (IX.copiesOf[kode] || []).find((c) => c.status === 'Tersedia');
  const cps = [
    ['B004', 'SIMASTER'],
    ['B017', 'SPM PLUS'],
    ['B014', 'BIDIK P5 Kearifan Lokal'],
    ['B010', 'BIDIK P5 Gaya Hidup'],
  ]
    .map(([k, t]) => {
      const c = pick(k);
      return c && [c.id, t];
    })
    .filter(Boolean);
  if (ready) cps.unshift([ready.eksemplar, 'Ditahan (reservasi)']);
  const borrowed = S.loans.find((l) => !l.tgl_kembali);
  if (borrowed) cps.push([borrowed.eksemplar, 'Sedang dipinjam']);
  return `<details class="demo" open><summary>Contoh barcode untuk demo</summary><div class="stack" style="gap:10px"><div><div class="eyebrow" style="margin-bottom:6px">Kartu anggota</div><div class="demo-chips">${mem.map(([k, t]) => `<button data-act="demo-scan" data-code="${k}" data-for="scan-pj">${k}<small>${h(IX.mem[k]?.nama)} · ${t}</small></button>`).join('')}</div></div>
   <div><div class="eyebrow" style="margin-bottom:6px">Eksemplar buku</div><div class="demo-chips">${cps.map(([k, t]) => `<button data-act="demo-scan" data-code="${k}" data-for="scan-pj">${k}<small>${h(IX.book[IX.copy[k]?.kode]?.judul?.slice(0, 26))}… · ${t}</small></button>`).join('')}</div></div></div></details>`;
}
function memberPanel(m) {
  const act = IX.activeByMem[m.kode] || [];
  const lateN = memberLateCount(m.kode);
  const ready = S.reservations.filter((r) => r.anggota === m.kode && r.status === 'Siap Diambil');
  return `<div class="member"><div class="ph">${h(initials(m.nama))}</div><div style="min-width:0"><h2>${h(m.nama)}</h2><div class="muted small"><span class="mono">${m.kode}</span> · ${idLbl(m)} <span class="mono">${m.nisn || '—'}</span> · ${h(kelasLbl(m))}</div></div></div>
  <div class="row"><span class="chip ${act.length >= S.settings.maks ? 'bad' : 'pri'}">Pinjaman aktif ${act.length}/${S.settings.maks}</span><span class="chip ${lateN ? 'warn' : 'good'}">Riwayat terlambat ${lateN}×</span>${act.some((l) => l.batas < today()) ? '<span class="chip bad">Ada tunggakan</span>' : ''}</div>
  ${act.length ? `<div class="small"><b>Sedang dipinjam:</b> ${act.map((l) => `${h(IX.book[l.kode_buku]?.judul)} <span class="mono muted">(${l.eksemplar}, tenggat ${fmt(l.batas)})</span>`).join('; ')}</div>` : ''}
  ${ready.map((r) => `<div class="msg warn">Reservasi ${r.id} siap diambil: <b>${h(IX.book[r.kode_buku]?.judul)}</b> — eksemplar <span class="mono">${r.eksemplar}</span>, batas ambil ${fmt(r.batas_ambil)}.</div>`).join('')}`;
}
function vPinjam() {
  const m = PJ.member ? IX.mem[PJ.member] : null;
  const step = (n) => {
    const st =
      n === 1
        ? m
          ? 'done'
          : 'on'
        : n === 2
          ? PJ.cart.length
            ? 'done'
            : m
              ? 'on'
              : ''
          : PJ.cart.length
            ? 'on'
            : '';
    return st;
  };
  const msg = PJ.msg ? `<div class="msg ${PJ.msg[0]}">${PJ.msg[1]}</div>` : '';
  if (PJ.slip) return slipView();
  return `<div class="grid2">
   <div class="panel stack"><div class="steps"><span class="step ${step(1)}"><i>1</i>Kartu anggota</span><span class="step ${step(2)}"><i>2</i>Barcode buku</span><span class="step ${step(3)}"><i>3</i>Simpan</span></div>
     ${scanBlock('scan-pj', m ? 'BK-000123' : 'AG-000001')}${msg}${demoPinjam()}
     <div class="notice">Aturan aktif: maks ${S.settings.maks} buku per anggota · lama pinjam standar ${S.settings.lama.standar} hari, pinjam singkat ${S.settings.lama.singkat} hari${S.settings.geserLibur ? ' · batas kembali yang jatuh Sabtu/Minggu digeser ke Senin' : ''}${S.settings.blokir ? ' · anggota dengan tunggakan tidak bisa meminjam' : ''}. Sesuai keterangan data mitra; detail lain menunggu konfirmasi sekolah.</div>
   </div>
   <div class="stack">
    <div class="panel stack">${m ? memberPanel(m) + `<div class="row"><button class="btn sm ghost" data-act="pj-reset">Ganti anggota</button></div>` : `<div class="empty">Pindai kartu anggota untuk memulai transaksi.</div>`}</div>
    <div class="panel"><div class="panel-h"><h2>Buku yang akan dipinjam</h2><span class="muted small">${PJ.cart.length} eksemplar</span></div>
     ${
       PJ.cart.length
         ? PJ.cart
             .map((it, i) => {
               const b = IX.book[it.kode];
               return `<div class="cart-item"><div style="min-width:0"><b>${h(b.judul)}</b><div class="muted small row" style="gap:6px"><span class="mono">${it.copy}</span> · ${h(b.seri)} · <label for="lama-${i}">lama</label><select class="input" id="lama-${i}" style="width:auto;padding:2px 6px" data-change="cart-lama" data-i="${i}">${[
                 ...new Set([
                   S.settings.lama.singkat,
                   S.settings.lama.standar,
                   S.settings.lama.panjang,
                   it.lama,
                 ]),
               ]
                 .sort((x, y) => x - y)
                 .map(
                   (v) =>
                     `<option value="${v}" ${v === it.lama ? 'selected' : ''}>${v} hari${v === S.settings.lama.singkat ? ' (singkat)' : v === S.settings.lama.standar ? ' (standar)' : ''}</option>`,
                 )
                 .join(
                   '',
                 )}</select></div><div class="row" style="margin-top:6px"><span class="chip info plain">Tenggat ${fmt(it.batas)}</span>${riskHTML(it.risk)}${it.resv ? `<span class="chip warn plain">Ambil reservasi ${it.resv}</span>` : ''}</div></div><button class="btn sm ghost" data-act="cart-del" data-i="${i}" aria-label="Hapus dari daftar">Hapus</button></div>`;
             })
             .join('')
         : `<div class="empty">${m ? 'Pindai barcode eksemplar buku.' : 'Belum ada buku.'}</div>`
     }
     ${PJ.cart.some((it) => it.risk && it.risk.level === 'Tinggi') ? `<div class="msg warn" style="margin-top:8px">Risiko keterlambatan tinggi. Ingatkan siswa tanggal pengembaliannya saat menyerahkan buku.</div>` : ''}
     <div class="row" style="justify-content:flex-end;margin-top:12px"><button class="btn primary" data-act="pj-save" ${PJ.cart.length ? '' : 'disabled'}>Simpan peminjaman</button></div>
    </div>
   </div></div>`;
}
AFTER.pinjam = () => {
  const i = $('#scan-pj');
  if (i) i.focus();
};
function slipView() {
  const s = PJ.slip,
    m = IX.mem[s.anggota];
  const maxDue = s.items
    .map((l) => l.batas)
    .sort()
    .pop();
  return `<div class="grid2"><div class="panel stack"><div class="msg good">✓ Peminjaman tersimpan. Status eksemplar berubah menjadi Dipinjam.</div><p>Serahkan buku dan sampaikan tanggal pengembaliannya kepada siswa.</p><div class="row"><button class="btn primary" data-act="pj-new">Transaksi berikutnya</button><button type="button" class="btn" data-act="nav" data-v="dashboard">Ke dasbor</button></div></div>
   <div class="slip"><span class="due">KEMBALIKAN<br>${fmt(maxDue)}</span><h3>Slip Peminjaman</h3><div>Perpustakaan SDN 001 Loa Janan Ilir</div><div>Tanggal : ${fmt(s.tgl)}</div><div>Anggota : ${h(m.nama)} (${m.kode})</div><div>Kelas   : ${m.kelas}</div><div style="margin:10px 0 0"><table><thead><tr><th>No. TRX</th><th>Eksemplar</th><th>Judul</th><th>Tenggat</th></tr></thead><tbody>${s.items.map((l) => `<tr><td>${l.no}</td><td>${l.eksemplar}</td><td>${h(IX.book[l.kode_buku].judul)}</td><td>${fmt(l.batas)}</td></tr>`).join('')}</tbody></table></div><div style="margin-top:10px">Petugas: ${h(SESSION.nama)}</div></div></div>`;
}
function handleScanPinjam(code) {
  code = code.trim().toUpperCase();
  if (!code) return;
  if (code.startsWith('AG-') || /^\d{10,18}$/.test(code)) {
    const m = IX.mem[code] || IX.memN[code];
    if (!m) {
      PJ.msg = ['bad', `Kartu <span class="mono">${h(code)}</span> tidak terdaftar sebagai anggota.`];
      return renderView();
    }
    if (PJ.member && PJ.member !== m.kode && PJ.cart.length) {
      PJ.msg = ['bad', 'Selesaikan atau kosongkan daftar buku sebelum mengganti anggota.'];
      return renderView();
    }
    PJ.member = m.kode;
    PJ.cart = [];
    const act = IX.activeByMem[m.kode] || [];
    if (S.settings.blokir && act.some((l) => l.batas < today()))
      PJ.msg = ['bad', `${h(m.nama)} memiliki buku lewat tenggat. Kembalikan dulu sebelum meminjam lagi.`];
    else if (act.length >= S.settings.maks)
      PJ.msg = ['bad', `${h(m.nama)} sudah meminjam ${act.length} buku (batas ${S.settings.maks}).`];
    else
      PJ.msg = ['good', `Anggota dikenali: ${h(m.nama)} (${h(kelasLbl(m))}). Sekarang pindai barcode buku.`];
    return renderView();
  }
  if (code.startsWith('BK-')) {
    if (!PJ.member) {
      PJ.msg = ['bad', 'Pindai kartu anggota terlebih dahulu.'];
      return renderView();
    }
    const m = IX.mem[PJ.member],
      c = IX.copy[code];
    if (!c) {
      PJ.msg = ['bad', `Eksemplar <span class="mono">${h(code)}</span> tidak ditemukan.`];
      return renderView();
    }
    const b = IX.book[c.kode],
      act = IX.activeByMem[m.kode] || [];
    if (PJ.cart.some((x) => x.copy === code)) {
      PJ.msg = ['warn', 'Eksemplar ini sudah ada di daftar.'];
      return renderView();
    }
    if (S.settings.blokir && act.some((l) => l.batas < today())) {
      PJ.msg = ['bad', `${h(m.nama)} masih memiliki buku lewat tenggat.`];
      return renderView();
    }
    if (act.length + PJ.cart.length >= S.settings.maks) {
      PJ.msg = ['bad', `Batas pinjam ${S.settings.maks} buku sudah tercapai.`];
      return renderView();
    }
    let resv = null;
    if (c.status === 'Dipinjam') {
      const l = IX.activeByCopy[c.id];
      PJ.msg = [
        'bad',
        `Eksemplar ${code} masih tercatat dipinjam oleh ${h(IX.mem[l?.anggota]?.nama || '-')} (tenggat ${fmt(l?.batas)}). Proses pengembaliannya dulu.`,
      ];
      return renderView();
    }
    if (c.status === 'Ditahan') {
      const r = S.reservations.find((r) => r.eksemplar === c.id && r.status === 'Siap Diambil');
      if (!r || r.anggota !== m.kode) {
        PJ.msg = [
          'bad',
          `Eksemplar ${code} ditahan untuk reservasi ${r?.id} atas nama ${h(IX.mem[r?.anggota]?.nama || '-')}.`,
        ];
        return renderView();
      }
      resv = r.id;
    }
    if (c.status === 'Rusak' || c.status === 'Hilang') {
      PJ.msg = ['bad', `Eksemplar ${code} berstatus ${c.status} dan tidak dapat dipinjam.`];
      return renderView();
    }
    if (!resv) {
      const myR = S.reservations.find(
        (r) => r.anggota === m.kode && r.kode_buku === c.kode && r.status === 'Siap Diambil',
      );
      if (myR) {
        PJ.msg = [
          'warn',
          `Anggota punya reservasi siap diambil untuk judul ini. Gunakan eksemplar ${myR.eksemplar} yang ditahan.`,
        ];
        return renderView();
      }
    }
    const lama = lamaFor(c.kode);
    const batas = dueFrom(today(), lama);
    PJ.cart.push({
      copy: c.id,
      kode: c.kode,
      lama,
      batas,
      resv,
      risk: riskOf(m.kelas, c.kode, diff(batas, today()), memberLateCount(m.kode)),
    });
    PJ.msg = ['good', `Ditambahkan: ${h(b.judul)} (${code}). Tenggat ${fmt(batas)}.`];
    return renderView();
  }
  PJ.msg = [
    'bad',
    `Kode <span class="mono">${h(code)}</span> tidak dikenali. Gunakan format AG-000001 (anggota) atau BK-000001 (buku).`,
  ];
  renderView();
}
function savePinjam() {
  const m = IX.mem[PJ.member];
  if (!m || !PJ.cart.length) return;
  const items = [];
  PJ.cart.forEach((it) => {
    const no = nextId(S.loans, 'no', 'TRX-', 3);
    const l = {
      no,
      tgl_pinjam: today(),
      nisn: m.nisn,
      nama: m.nama,
      anggota: m.kode,
      kelas: m.kelas,
      kode_buku: it.kode,
      eksemplar: it.copy,
      batas: it.batas,
      tgl_kembali: null,
      status: 'Dipinjam',
      petugas: SESSION.nama,
      risiko: it.risk ? +it.risk.p.toFixed(3) : null,
    };
    S.loans.push(l);
    items.push(l);
    IX.copy[it.copy].status = 'Dipinjam';
    if (it.resv) {
      const r = S.reservations.find((x) => x.id === it.resv);
      r.status = 'Selesai';
      r.tgl_selesai = today();
    }
  });
  save();
  PJ.slip = { anggota: m.kode, tgl: today(), items };
  PJ.msg = null;
  toast(`${items.length} peminjaman tersimpan`);
  refresh();
}

/* ================= PENGEMBALIAN ================= */
let KB = { loan: null, msg: null, done: [], member: null };
function vKembali() {
  const l = KB.loan ? S.loans.find((x) => x.no === KB.loan) : null;
  const act = S.loans.filter((x) => !x.tgl_kembali).sort((a, b) => (a.batas < b.batas ? -1 : 1));
  const demo = [
    ...act.filter((x) => x.batas < today()).slice(0, 2),
    ...act.filter((x) => queue(x.kode_buku).length).slice(0, 2),
    ...act.filter((x) => x.batas === today()).slice(0, 2),
    ...act.filter((x) => x.batas > today()).slice(0, 3),
  ]
    .filter((x, i, a) => a.indexOf(x) === i)
    .slice(0, 7);
  let card = '<div class="empty">Pindai barcode buku yang dikembalikan, atau kartu anggota peminjam.</div>';
  if (!l && KB.member) {
    const mm = IX.mem[KB.member],
      ls = IX.activeByMem[KB.member] || [];
    card = `<div class="stack"><div><div class="eyebrow">${mm.kode}</div><h2>${h(mm.nama)}</h2><p class="muted small">${h(kelasLbl(mm))} · pilih buku yang dikembalikan</p></div>${ls.length ? ls.map((x) => `<div class="cart-item"><div style="min-width:0"><b>${h(IX.book[x.kode_buku]?.judul)}</b><div class="muted small">${x.no} · <span class="mono">${x.eksemplar || '–'}</span> · tenggat ${fmt(x.batas)}</div></div><div class="row">${dueChip(x)}<button class="btn sm primary" data-act="kb-pick" data-no="${x.no}">Pilih</button></div></div>`).join('') : '<div class="empty">Anggota ini tidak sedang meminjam buku.</div>'}</div>`;
  }
  if (l) {
    const m = IX.mem[l.anggota],
      b = IX.book[l.kode_buku],
      late = Math.max(0, diff(today(), l.batas)),
      q = queue(l.kode_buku);
    const canExt = !late && !q.length && (l.perpanjang || 0) < S.settings.perpanjangMaks;
    card = `<div class="stack"><div class="row between"><div><div class="eyebrow">${l.no} · eksemplar <span class="mono">${l.eksemplar || '–'}</span></div><h2>${h(b.judul)}</h2></div>${dueChip(l)}</div>${l.eksemplar_sementara ? `<div class="msg info">Pinjaman ini berasal dari arsip buku besar, yang tidak mencatat buku fisik mana yang dipinjam. Sistem mencadangkan eksemplar <b class="mono">${l.eksemplar}</b>. Tempelkan label barcode ${l.eksemplar} pada buku ini saat diterima.</div>` : ''}
     <dl class="kv"><dt>Peminjam</dt><dd>${h(m?.nama)} <span class="muted">(${l.anggota}, kelas ${l.kelas})</span></dd><dt>Tanggal pinjam</dt><dd>${fmt(l.tgl_pinjam)}</dd><dt>Tenggat</dt><dd>${fmt(l.batas)}${l.perpanjang ? ` <span class="chip plain">diperpanjang ${l.perpanjang}×</span>` : ''}</dd><dt>Dikembalikan</dt><dd>${fmt(today())}</dd><dt>Keterlambatan</dt><dd>${late ? `<span style="color:var(--bad)">${late} hari</span>${S.settings.denda ? ` · denda ${rupiah(late * S.settings.denda)}` : ''}` : 'Tepat waktu'}</dd><dt>Antrean reservasi</dt><dd>${q.length ? `${q.length} anggota — buku akan ditahan untuk ${h(IX.mem[q[0].anggota]?.nama)}` : 'Tidak ada'}</dd></dl>
     <div class="row"><button class="btn primary" data-act="kb-save">Proses pengembalian</button><button class="btn" data-act="kb-ext" ${canExt ? '' : 'disabled'} title="${canExt ? '' : 'Tidak bisa diperpanjang: terlambat, ada antrean reservasi, atau batas perpanjangan tercapai'}">Perpanjang ${lamaFor(l.kode_buku)} hari</button><button class="btn ghost" data-act="kb-clear">Batal</button></div></div>`;
  }
  return `<div class="grid2"><div class="panel stack">${scanBlock('scan-kb', 'BK-000123')}${KB.msg ? `<div class="msg ${KB.msg[0]}">${KB.msg[1]}</div>` : ''}
    <details class="demo" open><summary>Contoh barcode untuk demo</summary><div class="stack" style="gap:10px"><div><div class="eyebrow" style="margin-bottom:6px">Kartu anggota peminjam</div><div class="demo-chips">${[
      ...new Set(act.map((x) => x.anggota)),
    ]
      .slice(0, 4)
      .map(
        (k) =>
          `<button data-act="demo-scan" data-code="${k}" data-for="scan-kb">${k}<small>${h(IX.mem[k]?.nama)} · ${(IX.activeByMem[k] || []).length} buku</small></button>`,
      )
      .join(
        '',
      )}</div></div><div><div class="eyebrow" style="margin-bottom:6px">Eksemplar buku</div><div class="demo-chips">${demo.map((x) => `<button data-act="demo-scan" data-code="${x.eksemplar}" data-for="scan-kb">${x.eksemplar}<small>${h(IX.mem[x.anggota]?.nama)} · ${x.batas < today() ? 'lewat tenggat' : queue(x.kode_buku).length ? 'ada antrean' : x.batas === today() ? 'jatuh tempo hari ini' : 'tenggat ' + fmt(x.batas)}</small></button>`).join('')}</div></div></div></details></div>
   <div class="stack"><div class="panel">${card}</div>
   <div class="panel"><div class="panel-h"><h2>Pengembalian sesi ini</h2></div>${
     KB.done.length
       ? `<div class="tbl-wrap"><table><thead><tr><th>No. TRX</th><th>Eksemplar</th><th>Peminjam</th><th>Status</th><th>Buku selanjutnya</th></tr></thead><tbody>${KB.done
           .map((d) => {
             const x = S.loans.find((y) => y.no === d.no);
             return `<tr><td class="mono">${d.no}</td><td class="mono">${x.eksemplar || '–'}</td><td>${h(IX.mem[x.anggota]?.nama)}</td><td>${statusChip(x.status)}</td><td>${d.resv ? `<span class="chip warn">Ditahan · ${d.resv}</span>` : '<span class="chip good">Kembali ke rak</span>'}</td></tr>`;
           })
           .join('')}</tbody></table></div>`
       : '<div class="empty">Belum ada.</div>'
   }</div></div></div>`;
}
AFTER.kembali = () => {
  const i = $('#scan-kb');
  if (i) i.focus();
};
function handleScanKembali(code) {
  code = code.trim().toUpperCase();
  if (!code) return;
  if (code.startsWith('AG-') || /^\d{10,18}$/.test(code)) {
    const m = IX.mem[code] || IX.memN[code];
    if (!m) {
      KB.msg = ['bad', `Kartu <span class="mono">${h(code)}</span> tidak terdaftar.`];
      KB.loan = null;
      KB.member = null;
      return renderView();
    }
    const ls = IX.activeByMem[m.kode] || [];
    KB.member = m.kode;
    KB.loan = ls.length === 1 ? ls[0].no : null;
    KB.msg = ls.length ? null : ['warn', `${h(m.nama)} tidak sedang meminjam buku.`];
    return renderView();
  }
  KB.member = null;
  const c = IX.copy[code];
  if (!c) {
    KB.msg = ['bad', `Eksemplar <span class="mono">${h(code)}</span> tidak ditemukan.`];
    KB.loan = null;
    return renderView();
  }
  const l = IX.activeByCopy[code];
  if (!l) {
    KB.msg = ['warn', `Eksemplar ${code} tidak sedang dipinjam (status: ${c.status}).`];
    KB.loan = null;
    return renderView();
  }
  KB.loan = l.no;
  KB.msg = null;
  renderView();
}
function saveKembali() {
  const l = S.loans.find((x) => x.no === KB.loan);
  if (!l) return;
  const late = Math.max(0, diff(today(), l.batas));
  l.tgl_kembali = today();
  l.status = late ? `Terlambat (${late} Hari)` : 'Kembali';
  l.denda = late * S.settings.denda;
  l.petugas_kembali = SESSION.nama;
  if (l.eksemplar_sementara) l.eksemplar_sementara = false;
  KB.member = null;
  const c = IX.copy[l.eksemplar];
  const r = allocate(c);
  KB.done.unshift({ no: l.no, resv: r ? r.id : null });
  KB.loan = null;
  KB.msg = r
    ? [
        'warn',
        `Dikembalikan. Ada antrean reservasi: eksemplar ${c.id} <b>ditahan untuk ${h(IX.mem[r.anggota].nama)}</b> (${r.id}) sampai ${fmt(r.batas_ambil)}. Simpan di rak tahan.`,
      ]
    : [
        'good',
        `Pengembalian ${l.no} tersimpan${late ? ` — terlambat ${late} hari` : ', tepat waktu'}. Buku kembali tersedia.`,
      ];
  save();
  toast('Pengembalian tersimpan');
  refresh();
}
function extendLoan() {
  const l = S.loans.find((x) => x.no === KB.loan);
  if (!l) return;
  l.batas = dueFrom(today(), lamaFor(l.kode_buku));
  l.perpanjang = (l.perpanjang || 0) + 1;
  save();
  KB.msg = ['good', `${l.no} diperpanjang. Tenggat baru ${fmt(l.batas)}.`];
  KB.loan = null;
  refresh();
}

/* ================= RESERVASI (petugas) ================= */
let RF = { status: 'aktif' };
function vReservasi() {
  const list = S.reservations
    .slice()
    .sort((a, b) => (a.tgl_reservasi < b.tgl_reservasi ? 1 : -1))
    .filter(
      (r) =>
        RF.status === 'semua' ||
        (RF.status === 'aktif' ? ['Menunggu', 'Siap Diambil'].includes(r.status) : r.status === RF.status),
    );
  const books = [
    ...new Set(
      S.reservations
        .filter((r) => r.status === 'Menunggu' || r.status === 'Siap Diambil')
        .map((r) => r.kode_buku),
    ),
  ];
  return `<div class="panel"><div class="panel-h"><div><h2>Antrean per judul</h2><p class="muted small">Buku yang dikembalikan otomatis ditahan untuk antrean pertama. Masa ambil ${S.settings.masaAmbil} hari kalender (usulan).</p></div><button class="btn primary" data-act="resv-new">Buat reservasi</button></div>
   ${
     books.length
       ? `<div class="grid-half">${books
           .map((k) => {
             const b = IX.book[k],
               rs = S.reservations.filter(
                 (r) => r.kode_buku === k && (r.status === 'Menunggu' || r.status === 'Siap Diambil'),
               );
             const q = queue(k);
             return `<div class="panel" style="background:var(--surface-2);border:none"><div class="row between"><b>${h(b.judul)}</b><span class="mono small muted">${k}</span></div><div class="small muted" style="margin:4px 0 8px">Tersedia ${avail(k)} dari ${(IX.copiesOf[k] || []).length} eksemplar</div>${rs
               .filter((r) => r.status === 'Siap Diambil')
               .map(
                 (r) =>
                   `<div class="row small" style="margin-bottom:4px">${statusChip('Siap Diambil')} ${h(IX.mem[r.anggota]?.nama)} · <span class="mono">${r.eksemplar}</span> · s.d. ${fmt(r.batas_ambil)}</div>`,
               )
               .join(
                 '',
               )}${q.map((r, i) => `<div class="row small" style="margin-bottom:4px"><span class="chip pri plain">Antrean ${i + 1}</span> ${h(IX.mem[r.anggota]?.nama)} <span class="muted">· sejak ${fmt(r.tgl_reservasi)}</span></div>`).join('')}</div>`;
           })
           .join('')}</div>`
       : '<div class="empty">Tidak ada antrean aktif.</div>'
   }</div>
  <div class="panel"><div class="panel-h"><h2>Semua reservasi</h2><select class="input" style="width:auto" id="rf-status" data-change="rf-status">${['aktif', 'semua', 'Menunggu', 'Siap Diambil', 'Selesai', 'Kedaluwarsa', 'Dibatalkan'].map((s) => `<option value="${s}" ${RF.status === s ? 'selected' : ''}>${s === 'aktif' ? 'Aktif (menunggu & siap)' : s === 'semua' ? 'Semua status' : s}</option>`).join('')}</select></div>
   <div class="tbl-wrap"><table><thead><tr><th>ID</th><th>Anggota</th><th>Judul</th><th>Tgl reservasi</th><th>Status</th><th>Eksemplar / batas ambil</th><th></th></tr></thead><tbody>${list.map((r) => `<tr><td class="mono">${r.id}</td><td>${h(IX.mem[r.anggota]?.nama)}<div class="muted small">${r.anggota} · kelas ${IX.mem[r.anggota]?.kelas}</div></td><td>${h(IX.book[r.kode_buku]?.judul)}</td><td class="num">${fmt(r.tgl_reservasi)}</td><td>${statusChip(r.status)}${r.catatan ? `<div class="muted small">${h(r.catatan)}</div>` : ''}</td><td class="small">${r.eksemplar ? `<span class="mono">${r.eksemplar}</span>` : '—'}${r.batas_ambil ? ` · s.d. ${fmt(r.batas_ambil)}` : ''}</td><td><div class="row">${r.status === 'Siap Diambil' ? `<button class="btn sm" data-act="wa" data-kind="resv" data-id="${r.id}">WhatsApp</button>` : ''}${['Menunggu', 'Siap Diambil'].includes(r.status) ? `<button class="btn sm danger" data-act="resv-cancel" data-id="${r.id}">Batalkan</button>` : ''}</div></td></tr>`).join('') || '<tr><td colspan="7" class="empty">Tidak ada data.</td></tr>'}</tbody></table></div></div>`;
}
function reserveCheck(mk, kode) {
  const m = IX.mem[mk],
    b = IX.book[kode];
  if (!m) return 'Anggota tidak ditemukan.';
  if (!b) return 'Judul tidak ditemukan.';
  if (avail(kode) > 0 && !S.settings.resvTersedia)
    return `“${b.judul}” masih tersedia ${avail(kode)} eksemplar. Silakan pinjam langsung di perpustakaan.`;
  if ((IX.activeByMem[mk] || []).some((l) => l.kode_buku === kode))
    return 'Anggota sedang meminjam judul ini.';
  if (
    S.reservations.some(
      (r) => r.anggota === mk && r.kode_buku === kode && ['Menunggu', 'Siap Diambil'].includes(r.status),
    )
  )
    return 'Anggota sudah mereservasi judul ini.';
  if (
    S.reservations.filter((r) => r.anggota === mk && ['Menunggu', 'Siap Diambil'].includes(r.status))
      .length >= 2
  )
    return 'Maksimal 2 reservasi aktif per anggota.';
  return null;
}
function createReservation(mk, kode) {
  const e = reserveCheck(mk, kode);
  if (e) {
    toast(e, true);
    return false;
  }
  const r = {
    id: nextId(S.reservations, 'id', 'RSV-', 3),
    anggota: mk,
    kode_buku: kode,
    tgl_reservasi: today(),
    tgl_diberitahu: null,
    batas_ambil: null,
    status: 'Menunggu',
    eksemplar: null,
  };
  S.reservations.push(r);
  const free = (IX.copiesOf[kode] || []).find((c) => c.status === 'Tersedia');
  if (free && queue(kode)[0] === r) {
    allocate(free);
    save();
    toast(`Reservasi ${r.id}: eksemplar ${free.id} langsung ditahan, ambil s.d. ${fmt(r.batas_ambil)}`);
    return true;
  }
  save();
  toast(`Reservasi ${r.id} tercatat · antrean ke-${queue(kode).findIndex((x) => x.id === r.id) + 1}`);
  return true;
}
function cancelReservation(id) {
  const r = S.reservations.find((x) => x.id === id);
  if (!r) return;
  const was = r.status;
  r.status = 'Dibatalkan';
  r.catatan = 'Dibatalkan ' + fmt(today());
  if (was === 'Siap Diambil') {
    const c = IX.copy[r.eksemplar];
    r.eksemplar = r.eksemplar;
    if (c) allocate(c);
  }
  save();
  toast(`Reservasi ${id} dibatalkan`);
  refresh();
}
function resvNewModal() {
  const full = S.books.filter((b) => S.settings.resvTersedia || avail(b.kode) === 0);
  modal(
    'Buat reservasi',
    `<p class="muted small">${S.settings.resvTersedia ? 'Jika masih ada eksemplar tersedia, satu eksemplar langsung ditahan untuk anggota.' : 'Reservasi hanya untuk judul yang seluruh eksemplarnya sedang dipinjam atau ditahan. Aturan ini bisa diubah admin di Aturan & Data.'}</p><label class="f" for="rv-m">Kode anggota / NISN<input class="input mono" id="rv-m" placeholder="AG-000001"></label><label class="f" for="rv-b">Judul buku<select class="input" id="rv-b">${full.length ? full.map((b) => `<option value="${b.kode}">${b.kode} · ${h(b.judul)} (antrean ${queue(b.kode).length})</option>`).join('') : '<option value="">Semua judul masih tersedia — tidak ada yang perlu direservasi</option>'}</select></label><div id="rv-err" class="err" hidden></div>`,
    `<button class="btn" data-act="modal-close">Batal</button><button class="btn primary" id="rv-ok">Simpan reservasi</button>`,
  );
  $('#rv-ok').onclick = () => {
    const v = $('#rv-m').value.trim().toUpperCase();
    const m = IX.mem[v] || IX.memN[v];
    const k = $('#rv-b').value;
    const e = !m ? 'Anggota tidak ditemukan.' : reserveCheck(m.kode, k);
    if (e) {
      const er = $('#rv-err');
      er.hidden = false;
      er.textContent = e;
      return;
    }
    createReservation(m.kode, k);
    closeModal();
    refresh();
  };
}
