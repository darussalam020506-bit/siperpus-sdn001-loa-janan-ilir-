/**
 * SiPerpus SDN 001 Loa Janan Ilir
 * 10-whatsapp-kamera.js
 * Pengingat WhatsApp dan pemindaian barcode lewat kamera/foto.
 */
'use strict';

/* ================= WhatsApp ================= */
const waNum = (s) => {
  s = String(s || '').replace(/[^\d]/g, '');
  if (s.startsWith('0')) s = '62' + s.slice(1);
  else if (s.startsWith('8')) s = '62' + s;
  return s;
};
function waText(kind, id) {
  const sek = 'Perpustakaan SDN 001 Loa Janan Ilir';
  if (kind === 'loan') {
    const l = S.loans.find((x) => x.no === id),
      m = IX.mem[l.anggota],
      b = IX.book[l.kode_buku],
      d = diff(l.batas, today());
    const sap =
      m.tipe === 'Siswa' ? `Yth. Bapak/Ibu orang tua/wali ${m.nama} (kelas ${m.kelas}),` : `Yth. ${m.nama},`;
    return {
      m,
      text:
        d < 0
          ? `${sap}\nbuku perpustakaan "${b.judul}" yang dipinjam pada ${fmt(l.tgl_pinjam)} sudah melewati batas pengembalian (${fmtLong(l.batas)}), terlambat ${-d} hari. Mohon buku segera dikembalikan ke perpustakaan.\nTerima kasih.\n— ${sek}`
          : `${sap}\nmengingatkan buku perpustakaan "${b.judul}" yang dipinjam pada ${fmt(l.tgl_pinjam)} perlu dikembalikan paling lambat ${fmtLong(l.batas)}.\nTerima kasih.\n— ${sek}`,
    };
  }
  const r = S.reservations.find((x) => x.id === id),
    m = IX.mem[r.anggota],
    b = IX.book[r.kode_buku];
  const sap =
    m.tipe === 'Siswa' ? `Yth. Bapak/Ibu orang tua/wali ${m.nama} (kelas ${m.kelas}),` : `Yth. ${m.nama},`;
  return {
    m,
    text: `${sap}\nbuku pesanan "${b.judul}" sudah tersedia di perpustakaan dan dapat diambil paling lambat ${fmtLong(r.batas_ambil)}. Setelah tanggal tersebut pesanan dibatalkan otomatis.\nTerima kasih.\n— ${sek}`,
  };
}
function waModal(kind, id) {
  const { m, text } = waText(kind, id);
  modal(
    'Kirim pengingat WhatsApp',
    `<dl class="kv"><dt>Penerima</dt><dd>${h(m.nama)} <span class="muted">(${m.kode})</span></dd></dl>
   <label class="f" for="wa-hp">No. WhatsApp ${m.tipe === 'Siswa' ? 'orang tua/wali' : ''}<input class="input mono" id="wa-hp" value="${h(m.hp || '')}" inputmode="tel" placeholder="08xxxxxxxxxx"><span class="hint">Nomor disimpan ke data anggota agar tidak perlu diisi lagi.</span></label>
   <label class="f" for="wa-tx">Pesan<textarea class="input" id="wa-tx" rows="7">${h(text)}</textarea></label><div class="err" id="wa-err" hidden></div>`,
    `<button class="btn" id="wa-copy">Salin pesan</button><a class="btn primary" id="wa-go" href="#" target="_blank" rel="noopener">Buka WhatsApp</a>`,
  );
  const upd = () => {
    const n = waNum($('#wa-hp').value),
      go = $('#wa-go');
    go.href = n.length >= 10 ? `https://wa.me/${n}?text=${encodeURIComponent($('#wa-tx').value)}` : '#';
    go.toggleAttribute('aria-disabled', n.length < 10);
  };
  $('#wa-hp').addEventListener('input', upd);
  $('#wa-tx').addEventListener('input', upd);
  upd();
  $('#wa-go').addEventListener('click', (e) => {
    const n = waNum($('#wa-hp').value);
    if (n.length < 10) {
      e.preventDefault();
      const er = $('#wa-err');
      er.hidden = false;
      er.textContent = 'Isi nomor WhatsApp yang valid terlebih dahulu.';
      return;
    }
    if ($('#wa-hp').value.trim() !== (m.hp || '')) {
      m.hp = $('#wa-hp').value.replace(/[^\d+]/g, '');
      save();
    }
    toast('WhatsApp dibuka di tab baru. Tekan Kirim di WhatsApp.');
  });
  $('#wa-copy').onclick = () => {
    const tx = $('#wa-tx');
    const done = () => toast('Pesan disalin');
    try {
      navigator.clipboard.writeText(tx.value).then(done, () => {
        tx.select();
        document.execCommand && document.execCommand('copy');
        done();
      });
    } catch (e) {
      tx.select();
    }
  };
}

/* ================= kamera / foto ================= */
let CAM = null;
async function openCamera(target) {
  modal(
    'Pindai pakai kamera',
    `<div id="qr-reader"></div><div id="cam-msg" class="notice">Meminta akses kamera…</div><p class="muted small">Arahkan barcode Code 128 ke tengah bingkai. Jika kamera tidak tersedia, gunakan tombol “Pindai dari foto”.</p>`,
    `<button class="btn" data-act="modal-close">Tutup</button>`,
    false,
    () => {
      if (CAM) {
        CAM.stop()
          .catch(() => {})
          .finally(() => {
            try {
              CAM.clear();
            } catch (e) {}
            CAM = null;
          });
      }
    },
  );
  if (!window.Html5Qrcode) {
    $('#cam-msg').textContent = 'Pustaka pemindai belum termuat. Periksa koneksi internet.';
    return;
  }
  try {
    const fmts = window.Html5QrcodeSupportedFormats
      ? [Html5QrcodeSupportedFormats.CODE_128, Html5QrcodeSupportedFormats.QR_CODE]
      : undefined;
    CAM = new Html5Qrcode('qr-reader', { formatsToSupport: fmts, verbose: false });
    await CAM.start(
      { facingMode: 'environment' },
      {
        fps: 10,
        qrbox: (w, hh) => ({
          width: Math.round(Math.min(w * 0.95, 520)),
          height: Math.round(Math.min(hh * 0.6, 220)),
        }),
      },
      (txt) => {
        const c = CAM;
        CAM = null;
        c.stop()
          .catch(() => {})
          .finally(() => {
            try {
              c.clear();
            } catch (e) {}
          });
        closeModal();
        deliverScan(target, txt, true);
      },
      () => {},
    );
    $('#cam-msg').hidden = true;
  } catch (e) {
    CAM = null;
    const m = $('#cam-msg');
    if (m)
      m.innerHTML =
        'Kamera tidak bisa dibuka. Kamera hanya diizinkan browser di alamat <b>localhost</b>, alamat <b>https</b>, atau file aplikasi yang dibuka langsung. Gunakan pemindai barcode USB, ketik kode, atau pilih <b>Pindai dari foto</b>.';
  }
}
async function scanPhoto(target, file) {
  if (!file) return;
  if (!window.Html5Qrcode) return toast('Pustaka pemindai belum termuat.', true);
  let host = $('#qr-file-host');
  if (!host) {
    host = document.createElement('div');
    host.id = 'qr-file-host';
    host.hidden = true;
    document.body.appendChild(host);
  }
  try {
    const fmts = window.Html5QrcodeSupportedFormats
      ? [Html5QrcodeSupportedFormats.CODE_128, Html5QrcodeSupportedFormats.QR_CODE]
      : undefined;
    const r = new Html5Qrcode('qr-file-host', { formatsToSupport: fmts, verbose: false });
    const txt = await r.scanFile(file, false);
    try {
      r.clear();
    } catch (e) {}
    deliverScan(target, txt, true);
  } catch (e) {
    toast('Barcode tidak terbaca dari foto. Pastikan foto tajam dan barcode memenuhi bingkai.', true);
  }
}
function deliverScan(target, code, announce) {
  if (announce) toast('Terbaca: ' + code);
  if (target === 'scan-pj') handleScanPinjam(code);
  else if (target === 'scan-kb') handleScanKembali(code);
}
