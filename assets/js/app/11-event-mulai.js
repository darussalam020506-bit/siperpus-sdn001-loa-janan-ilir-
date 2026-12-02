/**
 * SiPerpus SDN 001 Loa Janan Ilir
 * 11-event-mulai.js
 * Penanganan klik/input dan proses mulai aplikasi.
 */
'use strict';

/* ================= events ================= */
const ACT = {
  nav: (t, e) => {
    e.preventDefault();
    go(t.dataset.v);
  },
  'fill-login': (t) => {
    $('#lg-u').value = t.dataset.u;
    $('#lg-p').value = t.dataset.p;
    $('#lg-err').hidden = true;
    doLogin(t.dataset.u, t.dataset.p);
  },
  logout: (t, e) => {
    e.preventDefault();
    logout();
  },
  'modal-close': () => closeModal(),
  'modal-bg': (t, e) => {
    if (e.target === t) closeModal();
  },
  'scan-go': (t) => {
    const i = $('#' + t.dataset.for);
    const v = i.value;
    i.value = '';
    deliverScan(t.dataset.for, v);
  },
  'demo-scan': (t) => deliverScan(t.dataset.for, t.dataset.code),
  cam: (t) => openCamera(t.dataset.for),
  'pj-reset': () => {
    PJ = { member: null, cart: [], msg: null, slip: null };
    renderView();
  },
  'pj-new': () => {
    PJ = { member: null, cart: [], msg: null, slip: null };
    renderView();
  },
  'cart-del': (t) => {
    PJ.cart.splice(+t.dataset.i, 1);
    PJ.msg = null;
    renderView();
  },
  'pj-save': () => savePinjam(),
  'kb-save': () => saveKembali(),
  'kb-ext': () => extendLoan(),
  'kb-clear': () => {
    KB.loan = null;
    KB.msg = null;
    KB.member = null;
    renderView();
  },
  'kb-pick': (t) => {
    KB.loan = t.dataset.no;
    KB.msg = null;
    renderView();
  },
  wa: (t) => waModal(t.dataset.kind, t.dataset.id),
  'loan-detail': (t, e) => {
    if (e.target.closest('[data-act=wa]')) return;
    const l = S.loans.find((x) => x.no === t.dataset.no);
    if (!l) return;
    KB.loan = l.no;
    KB.msg = null;
    go('kembali');
  },
  'resv-new': () => resvNewModal(),
  'resv-cancel': (t) =>
    confirmBox(
      'Batalkan reservasi?',
      `Reservasi ${h(t.dataset.id)} akan dibatalkan. Jika buku sedang ditahan, buku diteruskan ke antrean berikutnya.`,
      'Batalkan reservasi',
      () => cancelReservation(t.dataset.id),
    ),
  'kat-resv': (t) => {
    const b = IX.book[t.dataset.k];
    confirmBox(
      'Pesan buku ini?',
      avail(b.kode)
        ? `Satu eksemplar <b>${h(b.judul)}</b> akan ditahan untukmu selama ${S.settings.masaAmbil} hari.`
        : `<b>${h(b.judul)}</b> sedang dipinjam semua. Kamu akan masuk antrean ke-${queue(b.kode).length + 1} dan diberi tahu saat buku tersedia.`,
      'Pesan buku',
      () => {
        if (createReservation(SESSION.kode, b.kode)) refresh();
      },
      false,
    );
  },
  'book-detail': (t) => bookDetail(t.dataset.k),
  'book-new': () => bookForm(null),
  'book-edit': (t) => bookForm(t.dataset.k),
  'book-del': (t) => {
    const k = t.dataset.k;
    const n = S.loans.filter((l) => l.kode_buku === k).length;
    if (n) {
      toast(
        `Judul ini punya ${n} transaksi, jadi tidak dapat dihapus agar riwayat tetap utuh. Ubah status eksemplar menjadi Rusak/Hilang bila perlu.`,
        true,
      );
      return;
    }
    confirmBox('Hapus judul?', `${h(IX.book[k].judul)} beserta eksemplarnya akan dihapus.`, 'Hapus', () => {
      S.books = S.books.filter((b) => b.kode !== k);
      S.copies = S.copies.filter((c) => c.kode !== k);
      S.reservations = S.reservations.filter((r) => r.kode_buku !== k);
      save();
      toast('Judul dihapus');
      refresh();
    });
  },
  'copy-add': (t) => {
    const n = Math.min(50, Math.max(1, +$('#add-n').value || 1));
    addCopies(t.dataset.k, n);
    S.copies
      .filter((c) => c.kode === t.dataset.k && c.status === 'Tersedia')
      .forEach((c) => {
        if (queue(c.kode).length) allocate(c);
      });
    save();
    toast(`${n} eksemplar ditambahkan`);
    refresh();
    bookDetail(t.dataset.k);
  },
  'mem-detail': (t) => memDetail(t.dataset.k),
  'mem-new': () => memForm(null),
  'mem-edit': (t) => memForm(t.dataset.k),
  'mem-del': (t) => {
    const k = t.dataset.k;
    const n = S.loans.filter((l) => l.anggota === k).length;
    if (n) {
      toast(`Anggota ini punya ${n} transaksi, jadi tidak dapat dihapus agar riwayat tetap utuh.`, true);
      return;
    }
    confirmBox('Hapus anggota?', `${h(IX.mem[k].nama)} (${k}) akan dihapus.`, 'Hapus', () => {
      S.members = S.members.filter((m) => m.kode !== k);
      S.reservations = S.reservations.filter((r) => r.anggota !== k);
      save();
      toast('Anggota dihapus');
      refresh();
    });
  },
  'mem-pw': (t) => pwForm('Atur ulang sandi anggota', { kind: 'anggota', kode: t.dataset.k }),
  'my-pw': () => pwForm('Ganti kata sandi', { kind: 'anggota', kode: SESSION.kode }),
  'af-page': (t) => {
    AF.page += +t.dataset.d;
    renderView();
  },
  'bcf-tab': (t) => {
    BCF.tab = t.dataset.t;
    renderView();
  },
  print: () => {
    try {
      window.print();
    } catch (e) {}
  },
  'lf-tab': (t) => {
    LF.tab = t.dataset.t;
    renderView();
  },
  export: (t) => exportCurrent(t.dataset.name),
  'user-new': () => userForm(),
  'user-pw': (t) => pwForm('Atur ulang sandi', { kind: 'user', id: +t.dataset.id }),
  'user-del': (t) =>
    confirmBox('Hapus akun?', 'Akun petugas ini tidak bisa masuk lagi.', 'Hapus', () => {
      if (SERVER) {
        api('user_del', { id: +t.dataset.id })
          .then((j) => {
            S.users = j.users;
            toast('Akun dihapus');
            refresh();
          })
          .catch((e) => toast(e.message, true));
        return;
      }
      S.users = S.users.filter((u) => u.id != t.dataset.id);
      save();
      toast('Akun dihapus');
      refresh();
    }),
  'set-date': () => setDate($('#st-tg').value),
  'date-shift': (t) => setDate(addDays(today(), +t.dataset.d)),
  'date-real': () => {
    S.settings.modeTanggal = 'otomatis';
    save();
    const ch = processReservations();
    toast(
      'Mode operasional: tanggal mengikuti komputer (' +
        fmtLong(today()) +
        ')' +
        (ch ? ' · status reservasi diperbarui' : ''),
    );
    refresh();
  },
  'konf-export': () =>
    saveFile(
      'konfirmasi-aturan-sirkulasi.csv',
      csv([
        ['Aturan', 'Nilai', 'Status', 'Tanggal', 'Catatan'],
        ...RULES().map(([k, l, v]) => {
          const c = (S.settings.konfirmasi || {})[k] || {};
          return [l, v, c.status || 'Usulan', c.tgl ? fmt(c.tgl) : '', c.catatan || ''];
        }),
      ]),
    ),
  'reset-data': () =>
    confirmBox(
      'Kembalikan data awal?',
      'Semua transaksi, reservasi, dan perubahan yang dibuat selama demo akan dihapus.',
      'Kembalikan data awal',
      async () => {
        const u = SESSION;
        if (SERVER) {
          try {
            await api('reset', {});
            await serverLoad();
          } catch (e) {
            return toast(e.message, true);
          }
        } else {
          S = fresh();
          save();
        }
        PJ = { member: null, cart: [], msg: null, slip: null };
        KB = { loan: null, msg: null, done: [] };
        SESSION = u;
        toast('Data dikembalikan ke kondisi awal');
        refresh();
      },
    ),
};
document.addEventListener('click', (e) => {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const f = ACT[t.dataset.act];
  if (f) f(t, e);
});
const CHG = {
  'konf-status': (t) => {
    const K = (S.settings.konfirmasi = S.settings.konfirmasi || {});
    const c = (K[t.dataset.k] = K[t.dataset.k] || {});
    c.status = t.value;
    c.tgl = today();
    save();
    toast('Status aturan dicatat');
    renderView();
  },
  'konf-note': (t) => {
    const K = (S.settings.konfirmasi = S.settings.konfirmasi || {});
    const c = (K[t.dataset.k] = K[t.dataset.k] || {});
    c.catatan = t.value.trim();
    c.tgl = today();
    save();
    toast('Catatan disimpan');
  },
  'cart-lama': (t) => {
    const it = PJ.cart[+t.dataset.i];
    const m = IX.mem[PJ.member];
    it.lama = +t.value;
    it.batas = dueFrom(today(), it.lama);
    it.risk = riskOf(m.kelas, it.kode, diff(it.batas, today()), memberLateCount(m.kode));
    renderView();
  },
  'rf-status': (t) => {
    RF.status = t.value;
    renderView();
  },
  'bf-kat': (t) => {
    BF.kat = t.value;
    renderView();
  },
  'af-k': (t) => {
    AF.kelas = t.value;
    AF.page = 0;
    renderView();
  },
  'kf-k': (t) => {
    KF.kat = t.value;
    renderView();
  },
  'bcf-k': (t) => {
    BCF.kode = t.value;
    renderView();
  },
  'bcf-c': (t) => {
    BCF.kelas = t.value;
    renderView();
  },
  'lf-d': (t) => {
    if (t.value) {
      LF.dari = t.value;
      renderView();
    }
  },
  'lf-s': (t) => {
    if (t.value) {
      LF.sampai = t.value;
      renderView();
    }
  },
  'copy-status': (t) => {
    const c = IX.copy[t.dataset.id];
    c.status = t.value;
    let msg = 'Status eksemplar diperbarui';
    if (c.status === 'Tersedia' && queue(c.kode).length) {
      const r = allocate(c);
      if (r) msg += ' · ditahan untuk ' + IX.mem[r.anggota].nama;
    }
    save();
    toast(msg);
    const k = c.kode;
    refresh();
    bookDetail(k);
  },
};
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.change && CHG[t.dataset.change]) CHG[t.dataset.change](t);
  if (t.dataset.photoFor) {
    scanPhoto(t.dataset.photoFor, t.files[0]);
    t.value = '';
  }
  if (t.dataset.import) {
    const f = t.files[0];
    if (f) {
      const r = new FileReader();
      r.onload = () => importCSV(t.dataset.import, String(r.result));
      r.readAsText(f);
    }
    t.value = '';
  }
});
let inputTimer;
const INP = {
  'bf-q': (v) => (BF.q = v),
  'af-q': (v) => {
    AF.q = v;
    AF.page = 0;
  },
  'kf-q': (v) => (KF.q = v),
};
document.addEventListener('input', (e) => {
  const t = e.target;
  if (!t.dataset.input) return;
  clearTimeout(inputTimer);
  inputTimer = setTimeout(() => {
    INP[t.dataset.input](t.value);
    const id = t.id,
      pos = t.selectionStart;
    renderView();
    const n = document.getElementById(id);
    if (n) {
      n.focus();
      try {
        n.setSelectionRange(pos, pos);
      } catch (_) {}
    }
  }, 180);
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && $('#modal-root').innerHTML) closeModal();
  if (e.key === 'Enter' && (e.target.id === 'scan-pj' || e.target.id === 'scan-kb')) {
    e.preventDefault();
    const v = e.target.value;
    e.target.value = '';
    deliverScan(e.target.id, v);
  }
});
// tooltip for chart
const tip = document.createElement('div');
tip.className = 'tip';
tip.hidden = true;
document.body.appendChild(tip);
document.addEventListener('mousemove', (e) => {
  const g = e.target.closest && e.target.closest('[data-tip]');
  if (!g) {
    tip.hidden = true;
    return;
  }
  tip.textContent = g.dataset.tip;
  tip.hidden = false;
  const x = Math.min(e.clientX + 14, window.innerWidth - 250);
  tip.style.left = x + 'px';
  tip.style.top = e.clientY + 14 + 'px';
});
window.addEventListener('hashchange', () => route());
window.addEventListener('popstate', () => route());

/* ================= boot ================= */
(async () => {
  load();
  SERVER = await detectServer();
  if (SERVER) {
    try {
      const j = await api('me');
      if (j.session) {
        SESSION = j.session;
        await serverLoad();
        processReservations();
      }
    } catch (e) {
      SESSION = null;
    }
  } else {
    try {
      SESSION = JSON.parse(store.get(SKEY) || 'null');
    } catch (e) {
      SESSION = null;
    }
    if (SESSION && SESSION.role === 'anggota' && !IX.mem[SESSION.kode]) SESSION = null;
    processReservations();
  }
  route();
})();
window.addEventListener('load', () => {
  try {
    drawBarcodes();
  } catch (e) {}
});
