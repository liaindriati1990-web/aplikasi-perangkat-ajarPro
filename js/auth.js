import { APP } from './config.js';
import {
  createPasswordRecord,
  verifyPasswordRecord
} from './crypto.js';
import {
  getAuthSession,
  getMeta,
  getState,
  list,
  parseBool,
  setAuthSession,
  setMeta,
  update
} from './store.js';
import { authLogoutGas, flushAutoSync, getGasUrl, hasPendingSync, userLoginGas } from './sync.js';
import { closeModal, escapeHtml, h, openModal, toast } from './ui.js';

const MAX_LOCAL_FAILS = 5;
const LOCAL_COOLDOWN_MS = 30 * 1000;
let failCount = 0;
let lockedUntilMs = 0;

export function getSession() {
  return getAuthSession();
}

export function isAdmin() {
  return getSession()?.role === 'admin';
}

export function isGuru() {
  return getSession()?.role === 'guru';
}

export function getDefaultRouteForSession(ses = getSession()) {
  if (!ses) return 'dashboard';
  return ses.role === 'admin' ? 'admin-dashboard' : 'dashboard';
}

export function authenticateLocal(username, password) {
  const now = Date.now();
  if (lockedUntilMs > now) {
    const sisa = Math.ceil((lockedUntilMs - now) / 1000);
    return {
      ok: false,
      error: `Terlalu banyak percobaan gagal. Coba lagi dalam ${sisa} detik.`
    };
  }

  const cleanUser = String(username || '').trim().toLowerCase();
  const pwd = String(password || '');
  if (!cleanUser || !pwd) {
    return { ok: false, error: 'Username dan kata sandi wajib diisi.' };
  }

  const state = getState();
  const meta = state._meta || {};
  const adminUser = String(meta.adminUsername || 'admin').trim().toLowerCase();

  if (cleanUser === adminUser) {
    const ok = verifyPasswordRecord(pwd, meta.adminPasswordSalt, meta.adminPasswordHash);
    if (ok) {
      failCount = 0;
      lockedUntilMs = 0;
      return {
        ok: true,
        session: {
          role: 'admin',
          userId: 'admin',
          guruId: '',
          username: meta.adminUsername || 'admin',
          nama: meta.adminNama || 'Administrator Sekolah',
          nip: meta.nipKepsek || '',
          salt: meta.adminPasswordSalt || '',
          isDefaultPwd: meta.adminIsDefaultPwd === 'true'
        }
      };
    }
  } else {
    const gurus = list('guru');
    const matched = gurus.find(
      (g) =>
        String(g.username || '').trim().toLowerCase() === cleanUser ||
        String(g.nip || '').trim().toLowerCase() === cleanUser ||
        String(g.id || '').trim().toLowerCase() === cleanUser
    );
    if (matched) {
      if (matched.status === 'Nonaktif') {
        return { ok: false, error: 'Akun guru ini sedang dinonaktifkan oleh Admin Sekolah.' };
      }
      const ok = verifyPasswordRecord(pwd, matched.passwordSalt, matched.passwordHash);
      if (ok) {
        failCount = 0;
        lockedUntilMs = 0;
        return {
          ok: true,
          session: {
            role: 'guru',
            userId: matched.id,
            guruId: matched.id,
            username: matched.username,
            nama: matched.nama || matched.username,
            nip: matched.nip || '',
            salt: matched.passwordSalt || '',
            isDefaultPwd: parseBool(matched.isDefaultPwd)
          }
        };
      }
    }
  }

  failCount += 1;
  if (failCount >= MAX_LOCAL_FAILS) {
    lockedUntilMs = now + LOCAL_COOLDOWN_MS;
    failCount = 0;
    return {
      ok: false,
      error: '5 kali gagal masuk. Tunggu 30 detik sebelum mencoba kembali.'
    };
  }
  return {
    ok: false,
    error: `Username atau kata sandi tidak cocok (sisa percobaan: ${MAX_LOCAL_FAILS - failCount}).`
  };
}

export async function loginWithCredentials({ username, password, gasUrl = '', useCloud = 'auto' } = {}) {
  const cleanUser = String(username || '').trim();
  const pwd = String(password || '');
  if (!cleanUser || !pwd) {
    throw new Error('Username dan kata sandi wajib diisi.');
  }

  const targetUrl = String(gasUrl || getGasUrl() || '').trim();
  const online = typeof navigator === 'undefined' ? true : navigator.onLine !== false;
  const shouldUseCloud =
    useCloud === true || (useCloud === 'auto' && Boolean(targetUrl) && online);

  if (shouldUseCloud && targetUrl) {
    try {
      const res = await userLoginGas({ username: cleanUser, password: pwd, customUrl: targetUrl });
      if (String(getMeta()?.gasUrl || '').trim() !== targetUrl) {
        setMeta({ gasUrl: targetUrl });
      }
      const nextSes =
        res.role === 'admin'
          ? {
            role: 'admin',
            userId: 'admin',
            guruId: '',
            username: res.user?.username || getMeta().adminUsername || cleanUser,
            nama: res.user?.nama || getMeta().adminNama || 'Administrator Sekolah',
            nip: getMeta().nipKepsek || '',
            salt: getMeta().adminPasswordSalt || '',
            isDefaultPwd: Boolean(res.isDefaultPassword),
            cloudConnected: true
          }
          : {
            role: 'guru',
            userId: res.user?.id || '',
            guruId: res.user?.id || '',
            username: res.user?.username || cleanUser,
            nama: res.user?.nama || cleanUser,
            nip: res.user?.nip || '',
            salt: res.user?.salt || '',
            isDefaultPwd: Boolean(res.isDefaultPassword),
            cloudConnected: true
          };
      return setAuthSession(nextSes);
    } catch (cloudErr) {
      // Jika mode otomatis dan server tidak dapat dijangkau (bukan kesalahan password), izinkan fallback login cache lokal bila cocok
      const msg = String(cloudErr?.message || '');
      const isNetworkIssue = /tidak dapat menghubungi|timeout|melampaui batas waktu|failed to fetch|network/i.test(msg);
      if (useCloud === 'auto' && isNetworkIssue) {
        const localRes = authenticateLocal(cleanUser, pwd);
        if (localRes.ok) {
          toast('Database cloud tidak terjangkau — masuk menggunakan cache offline lokal. Data akan disinkronkan saat koneksi kembali.', 'warn', 5000);
          return setAuthSession({ ...localRes.session, cloudConnected: false });
        }
      }
      throw cloudErr;
    }
  }

  const localRes = authenticateLocal(cleanUser, pwd);
  if (!localRes.ok) {
    throw new Error(localRes.error || 'Gagal masuk.');
  }
  if (targetUrl && !online) {
    toast('Sedang luring (offline) — masuk memakai cache lokal. Perubahan akan otomatis dikirim ke database saat internet kembali.', 'info', 4800);
  }
  return setAuthSession({ ...localRes.session, cloudConnected: false });
}

export async function logout({ alsoCloud = true } = {}) {
  if (alsoCloud) {
    try {
      if (hasPendingSync()) {
        await flushAutoSync();
      }
    } catch {
      // Lanjut logout meski offline
    }
    try {
      await authLogoutGas();
    } catch {
      // Abaikan gangguan jaringan saat logout
    }
  }
  setAuthSession(null);
}

export function isUsernameTaken(username, { excludeGuruId = '', excludeAdmin = false } = {}) {
  const clean = String(username || '').trim().toLowerCase();
  if (!clean) return false;
  const meta = getMeta();
  if (!excludeAdmin && clean === String(meta.adminUsername || 'admin').trim().toLowerCase()) {
    return true;
  }
  return list('guru').some(
    (g) => g.id !== excludeGuruId && String(g.username || '').trim().toLowerCase() === clean
  );
}

export function updateAdminAccount({ currentPassword, newUsername, newNama, newPassword = '' } = {}) {
  const meta = getMeta();
  if (!verifyPasswordRecord(currentPassword, meta.adminPasswordSalt, meta.adminPasswordHash)) {
    throw new Error('Kata sandi Admin saat ini tidak cocok.');
  }
  const cleanUser = String(newUsername || meta.adminUsername || 'admin').trim();
  if (!/^[a-zA-Z0-9._-]{3,32}$/.test(cleanUser)) {
    throw new Error('Username Admin harus 3–32 karakter (huruf, angka, titik, _ atau -).');
  }
  if (isUsernameTaken(cleanUser, { excludeAdmin: true })) {
    throw new Error(`Username "${cleanUser}" sudah dipakai oleh salah satu akun Guru.`);
  }
  const cleanNama = String(newNama || '').trim() || 'Administrator Sekolah';
  const patch = {
    adminUsername: cleanUser,
    adminNama: cleanNama
  };

  if (newPassword) {
    if (String(newPassword).length < 6) {
      throw new Error('Kata sandi baru Admin minimal 6 karakter.');
    }
    const creds = createPasswordRecord(newPassword);
    patch.adminPasswordSalt = creds.salt;
    patch.adminPasswordHash = creds.hash;
    patch.adminIsDefaultPwd = 'false';
  }

  setMeta(patch);

  const cur = getSession();
  if (cur?.role === 'admin') {
    setAuthSession(
      {
        ...cur,
        username: patch.adminUsername,
        nama: patch.adminNama,
        salt: patch.adminPasswordSalt || cur.salt,
        isDefaultPwd: (patch.adminIsDefaultPwd ?? meta.adminIsDefaultPwd) === 'true'
      },
      { silent: true }
    );
  }
}

export function updateGuruPasswordSelf({ guruId, currentPassword, newPassword }) {
  const guru = list('guru').find((g) => g.id === guruId);
  if (!guru) throw new Error('Akun guru tidak ditemukan.');
  if (!verifyPasswordRecord(currentPassword, guru.passwordSalt, guru.passwordHash)) {
    throw new Error('Kata sandi saat ini tidak cocok.');
  }
  if (!newPassword || String(newPassword).length < 6) {
    throw new Error('Kata sandi baru minimal 6 karakter.');
  }
  const creds = createPasswordRecord(newPassword);
  update('guru', guru.id, {
    passwordSalt: creds.salt,
    passwordHash: creds.hash,
    isDefaultPwd: 'false'
  });

  const cur = getSession();
  if (cur?.role === 'guru' && cur.guruId === guru.id) {
    setAuthSession(
      {
        ...cur,
        salt: creds.salt,
        isDefaultPwd: false
      },
      { silent: true }
    );
  }
}

export function resetGuruPasswordByAdmin({ guruId, newPassword }) {
  const guru = list('guru').find((g) => g.id === guruId);
  if (!guru) throw new Error('Data guru tidak ditemukan.');
  if (!newPassword || String(newPassword).length < 6) {
    throw new Error('Kata sandi baru minimal 6 karakter.');
  }
  const creds = createPasswordRecord(newPassword);
  update('guru', guru.id, {
    passwordSalt: creds.salt,
    passwordHash: creds.hash,
    isDefaultPwd: newPassword === 'guru123' ? 'true' : 'false'
  });
}

export function getDemoQuickAccounts() {
  const state = getState();
  const meta = state._meta || {};
  const listOut = [];

  if (meta.adminIsDefaultPwd === 'true') {
    listOut.push({
      label: 'Admin Sekolah',
      roleBadge: 'Admin',
      username: meta.adminUsername || 'admin',
      password: 'admin123'
    });
  }

  const demoGurus = (state.guru || []).filter(
    (g) => !parseBool(g.isDeleted) && g.status !== 'Nonaktif' && parseBool(g.isDefaultPwd)
  );
  for (const g of demoGurus.slice(0, 3)) {
    const mapelCount = (state.mapel || []).filter(
      (m) => !parseBool(m.isDeleted) && m.guruId === g.id
    ).length;
    listOut.push({
      label: `${g.nama}${mapelCount ? ` (${mapelCount} mapel)` : ''}`,
      roleBadge: 'Guru',
      username: g.username,
      password: 'guru123'
    });
  }

  return listOut;
}

function isSafeImg(url) {
  return typeof url === 'string' && /^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml);/i.test(url.trim());
}

function normalizeWaNumber(rawPhone) {
  const digits = String(rawPhone || '').replace(/\D+/g, '');
  if (!digits || digits.length < 8) return '';
  if (digits.startsWith('0')) return `62${digits.slice(1)}`;
  if (digits.startsWith('8')) return `62${digits}`;
  return digits;
}

function isValidEmailFormat(rawEmail) {
  return /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(String(rawEmail || '').trim());
}

export function openHelpdeskModal() {
  const meta = getMeta() || {};
  const adminName = String(meta.adminNama || '').trim() || 'Administrator Sekolah';
  const schoolName = String(meta.namaSekolah || '').trim() || 'Satuan Pendidikan';
  const rawPhone = String(meta.telepon || '').trim();
  const waDigits = normalizeWaNumber(rawPhone);
  const waText = encodeURIComponent(`Halo ${adminName} (${schoolName}), saya membutuhkan bantuan terkait akun ${APP.name}.`);
  const waHref = waDigits ? `https://wa.me/${waDigits}?text=${waText}` : '';

  const rawEmail = String(meta.email || '').trim();
  const validEmail = isValidEmailFormat(rawEmail);
  const mailSubject = encodeURIComponent(`Bantuan Akun ${APP.name} - ${schoolName}`);
  const mailHref = validEmail ? `mailto:${escapeHtml(rawEmail)}?subject=${mailSubject}` : '';

  const content = h('div', {
    className: 'lp-modal-wrap',
    html: `
      <div class="lp-modal-lead">
        Hubungi <strong>Administrator Sekolah</strong> apabila Anda mengalami kendala akses akun, pengaturan penugasan mata pelajaran, atau sinkronisasi perangkat pembelajaran.
      </div>

      <div class="lp-modal-sec-title">Kontak Layanan Helpdesk</div>
      <div class="lp-contact-grid">
        <div class="lp-contact-card">
          <div class="lp-contact-icon is-admin" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><circle cx="12" cy="10" r="2.5"/><path d="M8.5 16a4 4 0 0 1 7 0"/></svg>
          </div>
          <div class="lp-contact-body">
            <span class="lp-contact-label">Kontak Admin</span>
            <strong class="lp-contact-val">${escapeHtml(adminName)}</strong>
            <small class="lp-contact-sub">${escapeHtml(schoolName)}</small>
          </div>
        </div>

        <div class="lp-contact-card">
          <div class="lp-contact-icon is-wa" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>
          </div>
          <div class="lp-contact-body">
            <span class="lp-contact-label">WhatsApp / Telepon</span>
            <strong class="lp-contact-val">${rawPhone ? escapeHtml(rawPhone) : 'Belum diatur Admin'}</strong>
            ${waHref
        ? `<a href="${waHref}" target="_blank" rel="noopener noreferrer" class="lp-contact-action is-wa">Chat WhatsApp →</a>`
        : `<small class="lp-contact-sub">Diatur melalui menu Pengaturan → Identitas</small>`
      }
          </div>
        </div>

        <div class="lp-contact-card">
          <div class="lp-contact-icon is-mail" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>
          </div>
          <div class="lp-contact-body">
            <span class="lp-contact-label">Email Resmi</span>
            <strong class="lp-contact-val">${rawEmail ? escapeHtml(rawEmail) : 'Belum diatur Admin'}</strong>
            ${mailHref
        ? `<a href="${mailHref}" class="lp-contact-action is-mail">Kirim Email →</a>`
        : `<small class="lp-contact-sub">Diatur melalui menu Pengaturan → Identitas</small>`
      }
          </div>
        </div>
      </div>

      <div class="lp-modal-sec-title" style="margin-top:18px">Pertanyaan yang Sering Diajukan (FAQ)</div>
      <div class="lp-faq-list">
        <details class="lp-faq-item" open>
          <summary>Bagaimana cara masuk (login) untuk Guru Mata Pelajaran?</summary>
          <div class="lp-faq-ans">
            Pilih tab <strong>Guru Mapel</strong> pada halaman masuk, ketik <strong>NIP (18 digit)</strong> atau <strong>NIK (16 digit)</strong> yang telah didaftarkan oleh Administrator Sekolah, kemudian masukkan kata sandi akun Anda. Setiap pendidik cukup menggunakan satu akun terpadu untuk seluruh mata pelajaran dan kelas yang diampu.
          </div>
        </details>
        <details class="lp-faq-item">
          <summary>Apa yang harus dilakukan jika saya lupa kata sandi akun?</summary>
          <div class="lp-faq-ans">
            Silakan hubungi <strong>Administrator Sekolah</strong> melalui kontak WhatsApp atau Email di atas untuk meminta pengaturan ulang (<em>Reset Kata Sandi</em>) pada menu <strong>Guru → Edit → Reset Sandi</strong>. Setelah berhasil masuk kembali, segera perbarui kata sandi Anda melalui menu <strong>Profil → Keamanan Akun</strong>.
          </div>
        </details>
        <details class="lp-faq-item">
          <summary>Mengapa daftar mata pelajaran belum muncul di akun Guru saya?</summary>
          <div class="lp-faq-ans">
            Penugasan mata pelajaran dikelola secara terpusat oleh Admin Sekolah. Mohon konfirmasi kepada Admin agar menambahkan mata pelajaran yang Anda ampu melalui menu <strong>Guru → tombol Mapel</strong>. Setelah tersimpan di basis data sekolah, mata pelajaran otomatis muncul saat Anda masuk.
          </div>
        </details>
        <details class="lp-faq-item">
          <summary>Bagaimana cara menyusun dan mencetak perangkat ajar ke PDF, Word, atau Excel?</summary>
          <div class="lp-faq-ans">
            Buka menu <strong>Perangkat Ajar</strong>, pilih mata pelajaran aktif beserta jenis dokumen (APE, CP-TP-ATP, PROTA, PROMES, KKTP, Modul Ajar/RPM, LKPD, atau Asesmen). Anda dapat menggunakan tombol <em>Muat Preset Kurikulum</em> untuk mempercepat penyusunan, lalu menekan <strong>Pratinjau &amp; Cetak</strong> guna mengunduh berkas <strong>PDF</strong>, <strong>DOCX</strong>, atau <strong>XLSX</strong> siap tanda tangan.
          </div>
        </details>
        <details class="lp-faq-item">
          <summary>Apakah aplikasi tetap dapat digunakan tanpa koneksi internet (Offline)?</summary>
          <div class="lp-faq-ans">
            Ya. <strong>${escapeHtml(APP.name)}</strong> dirancang dengan arsitektur <em>Offline-First Progressive Web App (PWA)</em> dan penyimpanan lokal berkapasitas besar (<em>IndexedDB</em>). Seluruh penyusunan maupun pencetakan dokumen perangkat ajar tetap berjalan lancar meskipun internet terputus.
          </div>
        </details>
      </div>
    `
  });

  openModal({
    title: 'Helpdesk & Pusat Bantuan',
    content,
    large: true,
    footerButtons: [
      h('button', { type: 'button', className: 'btn btn-primary', onclick: () => closeModal() }, 'Tutup')
    ]
  });
}

export function openRegulasiModal() {
  const content = h('div', {
    className: 'lp-modal-wrap',
    html: `
      <div class="lp-modal-lead">
        Seluruh struktur dokumen, referensi Capaian Pembelajaran (Fase A–F jenjang SD, SMP, SMA, dan SMK), serta instrumen perencanaan dan asesmen pada <strong>${escapeHtml(APP.name)}</strong> diselaraskan dengan regulasi pendidikan nasional terbaru.
      </div>

      <div class="lp-reg-group">
        <div class="lp-modal-sec-title">1. Regulasi Kurikulum Nasional &amp; Pembelajaran Mendalam Terbaru</div>
        <div class="lp-reg-card is-featured">
          <div class="lp-reg-head">
            <span class="lp-reg-badge is-new">Terbaru</span>
            <strong>Permendikdasmen Nomor 13 Tahun 2025</strong>
          </div>
          <p>
            Perubahan atas <em>Permendikbudristek Nomor 12 Tahun 2024</em> tentang Kurikulum pada Pendidikan Anak Usia Dini, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah. Menetapkan penguatan pendekatan <strong>Pembelajaran Mendalam (<em>Deep Learning</em>: Berkesadaran, Bermakna, dan Menggembirakan)</strong>, penyelarasan <strong>8 Dimensi Profil Lulusan</strong>, penguatan kegiatan kokurikuler lintas disiplin, serta mata pelajaran pilihan <strong>Koding dan Kecerdasan Artifisial (KKA)</strong>.
          </p>
        </div>
        <div class="lp-reg-card">
          <div class="lp-reg-head">
            <span class="lp-reg-badge">Kurikulum</span>
            <strong>Permendikbudristek Nomor 12 Tahun 2024</strong>
          </div>
          <p>
            Kerangka dasar dan struktur Kurikulum Merdeka secara nasional pada PAUD, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah (intrakurikuler, kokurikuler, dan ekstrakurikuler).
          </p>
        </div>
      </div>

      <div class="lp-reg-group">
        <div class="lp-modal-sec-title">2. Regulasi Capaian Pembelajaran (CP) Terbaru</div>
        <div class="lp-reg-card is-featured">
          <div class="lp-reg-head">
            <span class="lp-reg-badge is-new">CP 2025/2026</span>
            <strong>Keputusan Kepala BSKAP Kemendikdasmen Nomor 046/H/KR/2025</strong>
          </div>
          <p>
            Tentang Capaian Pembelajaran pada PAUD, Jenjang Pendidikan Dasar, dan Jenjang Pendidikan Menengah (menggantikan <em>Kepka BSKAP Nomor 032/H/KR/2024</em>). Menjadi rujukan utama rumusan elemen CP, Tujuan Pembelajaran (TP), dan Alur Tujuan Pembelajaran (ATP) meliputi:
          </p>
          <ul class="lp-reg-list">
            <li><strong>Lampiran I:</strong> Capaian Pembelajaran PAUD (Fase Fondasi).</li>
            <li><strong>Lampiran II:</strong> Capaian Pembelajaran SD/MI (Fase A–C), SMP/MTs (Fase D), dan SMA/MA (Fase E–F).</li>
            <li><strong>Lampiran III:</strong> Capaian Pembelajaran SMK/MAK Mata Pelajaran Umum &amp; Kejuruan (Fase E–F).</li>
          </ul>
        </div>
        <div class="lp-reg-card">
          <div class="lp-reg-head">
            <span class="lp-reg-badge">Pembaruan PAI</span>
            <strong>Keputusan Kepala BKPDM Nomor 020 Tahun 2026</strong>
          </div>
          <p>
            Penyesuaian dan pemutakhiran Capaian Pembelajaran mata pelajaran Pendidikan Agama Islam dan Budi Pekerti pada Kurikulum Nasional.
          </p>
        </div>
      </div>

      <div class="lp-reg-group">
        <div class="lp-modal-sec-title">3. Standar Nasional Pendidikan, Proses &amp; Penilaian</div>
        <div class="lp-reg-grid-2">
          <div class="lp-reg-card">
            <div class="lp-reg-head">
              <span class="lp-reg-badge">SKL 2025</span>
              <strong>Permendikdasmen No. 10 Tahun 2025</strong>
            </div>
            <p>Standar Kompetensi Lulusan yang menetapkan <strong>8 Dimensi Profil Lulusan</strong> (Keimanan &amp; Ketakwaan, Kewargaan, Penalaran Kritis, Kreativitas, Kolaborasi, Kemandirian, Kesehatan, dan Komunikasi).</p>
          </div>
          <div class="lp-reg-card">
            <div class="lp-reg-head">
              <span class="lp-reg-badge">Standar Isi</span>
              <strong>Permendikdasmen No. 12 Tahun 2025</strong>
            </div>
            <p>Standar Isi pada PAUD, Pendidikan Dasar, dan Pendidikan Menengah sebagai kriteria minimal ruang lingkup materi pembelajaran.</p>
          </div>
          <div class="lp-reg-card">
            <div class="lp-reg-head">
              <span class="lp-reg-badge">Standar Proses</span>
              <strong>Permendikbudristek No. 16 Tahun 2022</strong>
            </div>
            <p>Pedoman perencanaan dan pelaksanaan pembelajaran yang menjadi acuan penyusunan Modul Ajar / Rencana Pembelajaran Mendalam (RPM) serta LKPD.</p>
          </div>
          <div class="lp-reg-card">
            <div class="lp-reg-head">
              <span class="lp-reg-badge">Standar Penilaian</span>
              <strong>Permendikbudristek No. 21 Tahun 2022</strong>
            </div>
            <p>Pedoman penilaian hasil belajar peserta didik yang menjadi acuan perumusan KKTP (rubrik, deskripsi kriteria, dan interval nilai) serta asesmen formatif &amp; sumatif.</p>
          </div>
        </div>
      </div>

      <div class="lp-reg-group">
        <div class="lp-modal-sec-title">4. Dasar Hukum Aplikasi &amp; Tata Kelola Sistem Elektronik</div>
        <div class="lp-reg-card">
          <ul class="lp-reg-list">
            <li><strong>Undang-Undang Nomor 20 Tahun 2003</strong> tentang Sistem Pendidikan Nasional.</li>
            <li><strong>Undang-Undang Nomor 14 Tahun 2005</strong> tentang Guru dan Dosen (kewajiban profesional guru dalam merencanakan pembelajaran, melaksanakan proses pembelajaran yang bermutu, serta menilai dan mengevaluasi hasil pembelajaran).</li>
            <li><strong>Peraturan Pemerintah Nomor 57 Tahun 2021 jo. PP Nomor 4 Tahun 2022</strong> tentang Standar Nasional Pendidikan.</li>
            <li><strong>Undang-Undang Nomor 27 Tahun 2022</strong> tentang Pelindungan Data Pribadi (UU PDP) &amp; <strong>PP Nomor 71 Tahun 2019</strong> tentang Penyelenggaraan Sistem dan Transaksi Elektronik (PSTE) sebagai landasan keamanan pengelolaan akun pendidik dan data elektronik sekolah.</li>
          </ul>
        </div>
      </div>
    `
  });

  openModal({
    title: 'Regulasi Kurikulum, CP & Dasar Hukum Aplikasi',
    content,
    large: true,
    footerButtons: [
      h('button', { type: 'button', className: 'btn btn-primary', onclick: () => closeModal() }, 'Tutup')
    ]
  });
}

export function openPrivasiModal() {
  const content = h('div', {
    className: 'lp-modal-wrap',
    html: `
      <div class="lp-priv-banner">
        <div>
          <strong>Komitmen Pelindungan Data &amp; Privasi Pendidik</strong>
          <span>Berlaku untuk ${escapeHtml(APP.name)} Versi ${escapeHtml(APP.version)} · Selaras UU No. 27 Tahun 2022 (UU PDP)</span>
        </div>
        <span class="lp-reg-badge is-new">Terlindungi</span>
      </div>

      <div class="lp-legal-list">
        <section class="lp-legal-sec">
          <h4>1. Pendahuluan dan Ruang Lingkup</h4>
          <p>
            Kebijakan Privasi ini menjelaskan secara transparan bagaimana <strong>${escapeHtml(APP.name)}</strong> mengumpulkan, memproses, menyimpan, dan melindungi informasi pengguna—baik Administrator Sekolah maupun Guru Mata Pelajaran—dalam rangka penyusunan, pengelolaan, dan pencetakan perangkat pembelajaran digital di lingkungan satuan pendidikan.
          </p>
        </section>

        <section class="lp-legal-sec">
          <h4>2. Kategori Data yang Dikelola</h4>
          <p>Aplikasi hanya memproses data yang relevan secara fungsional untuk administrasi pembelajaran, meliputi:</p>
          <ul>
            <li><strong>Data Identitas Satuan Pendidikan:</strong> Nama instansi/dinas, nama sekolah, NPSN, alamat, kontak resmi, logo sekolah/instansi, serta identitas Kepala Sekolah untuk pengesahan dokumen.</li>
            <li><strong>Data Akun Pendidik:</strong> Nomor Induk Pegawai (NIP 18 digit) atau Nomor Induk Kependudukan (NIK 16 digit) sebagai identitas autentikasi tunggal, nama lengkap beserta gelar, surel/nomor telepon opsional, serta daftar penugasan mata pelajaran.</li>
            <li><strong>Dokumen Perangkat Pembelajaran:</strong> Analisis Pekan Efektif (APE), CP-TP-ATP, Program Tahunan (PROTA), Program Semester (PROMES), KKTP, Modul Ajar/RPM, LKPD, dan Instrumen Asesmen beserta kisi-kisi soal.</li>
          </ul>
        </section>

        <section class="lp-legal-sec">
          <h4>3. Arsitektur Penyimpanan Hibrida (Basis Data Sekolah &amp; Perangkat Lokal)</h4>
          <p>
            Untuk menjamin kedaulatan data sekolah sekaligus kecepatan kinerja aplikasi, sistem menerapkan pemisahan penyimpanan yang terukur:
          </p>
          <ul>
            <li><strong>Basis Data Terpusat Milik Sekolah:</strong> Metadata identitas sekolah, daftar akun guru, dan mata pelajaran tambahan disinkronkan langsung ke infrastruktur <em>Google Apps Script &amp; Google Sheets</em> milik satuan pendidikan sendiri—tanpa melewati server komersial pihak ketiga.</li>
            <li><strong>Penyimpanan Lokal Perangkat (IndexedDB):</strong> Seluruh naskah kerja perangkat pembelajaran disimpan di peramban perangkat pengguna melalui basis data lokal berkapasitas besar (<em>IndexedDB</em>) sehingga responsif dan tetap berfungsi penuh dalam mode luring (<em>Offline PWA</em>).</li>
          </ul>
        </section>

        <section class="lp-legal-sec">
          <h4>4. Keamanan Kredensial dan Enkripsi Kriptografi</h4>
          <p>
            Kata sandi akun Administrator maupun Guru <strong>tidak pernah disimpan dalam bentuk teks terbuka (<em>plaintext</em>)</strong>. Setiap kata sandi diproses menggunakan fungsi <em>hashing</em> kriptografi satu arah <strong>SHA-256 disertai nilai acak unik (<em>Cryptographic Salt</em>)</strong> pada masing-masing akun, serta dilindungi mekanisme pembatasan percobaan masuk berulang (<em>rate-limiting</em>) guna mencegah akses tanpa izin.
          </p>
        </section>

        <section class="lp-legal-sec">
          <h4>5. Kerahasiaan Kunci API Asisten Kecerdasan Artifisial (Opsional)</h4>
          <p>
            Apabila pengguna mengaktifkan fitur opsional Asisten AI (seperti <em>Google Gemini API</em>) untuk membantu penyusunan draf pembelajaran, kunci akses (<em>API Key</em>) hanya disimpan secara lokal pada peramban perangkat pengguna yang bersangkutan dan tidak diunggah ke basis data terpusat. Pengiriman konteks materi ke penyedia AI hanya terjadi secara eksplisit saat pengguna menekan tombol bantu susun.
          </p>
        </section>

        <section class="lp-legal-sec">
          <h4>6. Larangan Komersialisasi dan Pembagian Data Pihak Ketiga</h4>
          <p>
            <strong>${escapeHtml(APP.name)}</strong> bebas dari perangkat pelacak periklanan (<em>ad-trackers</em>). Kami tidak menjual, menyewakan, memperdagangkan, atau menyerahkan data pribadi pendidik maupun dokumen perangkat ajar kepada pihak ketiga mana pun di luar kewenangan resmi satuan pendidikan.
          </p>
        </section>

        <section class="lp-legal-sec">
          <h4>7. Hak Subjek Data, Cadangan, dan Penghapusan Data</h4>
          <p>
            Sesuai prinsip Pelindungan Data Pribadi, pengguna dan satuan pendidikan memegang kendali penuh atas datanya, termasuk hak untuk memeriksa dan memperbarui profil akun, mengganti kata sandi kapan saja, mengunduh salinan cadangan data (<em>Backup JSON</em> maupun ekspor <em>PDF/DOCX/XLSX</em>), serta menghapus data penyimpanan lokal perangkat atau menonaktifkan akun pendidik melalui Administrator Sekolah.
          </p>
        </section>
      </div>
    `
  });

  openModal({
    title: 'Kebijakan Privasi & Pelindungan Data',
    content,
    large: true,
    footerButtons: [
      h('button', { type: 'button', className: 'btn btn-primary', onclick: () => closeModal() }, 'Saya Mengerti & Tutup')
    ]
  });
}

export function renderLoginScreen(container, { onSuccess } = {}) {
  if (!container) return;
  const meta = getMeta();
  const activeGasUrl = getGasUrl();
  const hasCloudDb = Boolean(activeGasUrl);
  const demoAccounts = hasCloudDb ? [] : getDemoQuickAccounts();
  let selectedRole = 'guru'; // 'guru' | 'admin'
  const schoolName = meta.namaSekolah || 'Portal Perangkat Pembelajaran';
  const instansiName = meta.instansi || 'KURIKULUM MERDEKA · PEMBELAJARAN MENDALAM';
  const taText = meta.tahunAjaran || '2025/2026';

  const schoolLogoImg = isSafeImg(meta.logoSekolah)
    ? `<img src="${escapeHtml(meta.logoSekolah)}" alt="Logo Sekolah" class="lp-logo-img" />`
    : `<span class="lp-logo-svg" aria-hidden="true">
        <svg viewBox="0 0 40 40" width="34" height="34">
          <path d="M8 14.5 20 8.5l12 6-12 6-12-6Z" fill="#fff"/>
          <path d="M12.5 18.2v7.6c0 2.5 3.4 4.5 7.5 4.5s7.5-2 7.5-4.5v-7.6" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/>
          <path d="M32 14.5v9" stroke="#bae6fd" stroke-width="2.4" stroke-linecap="round"/>
        </svg>
      </span>`;

  const instansiLogoImg = isSafeImg(meta.logoInstansi)
    ? `<img src="${escapeHtml(meta.logoInstansi)}" alt="Logo Instansi" class="lp-logo-img lp-logo-instansi" />`
    : '';

  container.innerHTML = `
    <div class="lp-wrapper">
      <div class="lp-card-frame">
        <!-- Panel Kiri: Showcase Visual Perangkat Pembelajaran Modern -->
        <section class="lp-hero" aria-label="Informasi PerangkatAjar Pro">
          <div class="lp-hero-grid-bg" aria-hidden="true"></div>
          <div class="lp-hero-orb lp-hero-orb-1" aria-hidden="true"></div>
          <div class="lp-hero-orb lp-hero-orb-2" aria-hidden="true"></div>

          <div class="lp-hero-inner">
            <div class="lp-hero-top">
              <div class="lp-emblem-row">
                ${instansiLogoImg}
                <div class="lp-logo-badge">${schoolLogoImg}</div>
              </div>
              <div class="lp-hero-org">
                <span class="lp-kicker">${escapeHtml(instansiName)}</span>
                <strong class="lp-school-name">${escapeHtml(schoolName)}</strong>
              </div>
              <span class="lp-year-pill lp-year-pill-top">
                <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2"><rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/></svg>
                ${escapeHtml(taText)}
              </span>
            </div>

            <div class="lp-hero-body">
              <div class="lp-visual-stage">
                <div class="lp-visual-frame">
                  <img
                    src="icons/login-hero.jpg"
                    alt="Ilustrasi Perangkat Pembelajaran Digital: Laptop, Kalender PROMES, Modul Ajar, dan Asesmen"
                    class="lp-visual-img"
                    decoding="async"
                  />
                </div>
                <div class="lp-float-badge lp-float-badge-tr" aria-hidden="true">
                  <span class="lp-float-dot"></span>
                  <span>205 Paket SD–SMK</span>
                </div>
                <div class="lp-float-badge lp-float-badge-bl" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>
                  <span>APE · CP-TP-ATP · Modul · Soal</span>
                </div>
              </div>

              <div class="lp-hero-copy">
                <h1 class="lp-hero-title">PerangkatAjar <span>Pro</span></h1>
                <p class="lp-hero-subtitle">
                  Susun, kelola, dan cetak perangkat pembelajaran Kurikulum Merdeka berbasis
                  <strong>Pembelajaran Mendalam</strong> lebih cepat, rapi, dan terukur.
                </p>
              </div>

              <div class="lp-mini-chips">
                <div class="lp-mini-chip">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14a9 3 0 0 0 18 0V5"/><path d="M3 12a9 3 0 0 0 18 0"/></svg>
                  <span>Sync Cepat</span>
                </div>
                <div class="lp-mini-chip">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M5 12.55a11 11 0 0 1 14.08 0"/><path d="M1.42 9a16 16 0 0 1 21.16 0"/><path d="M8.53 16.11a6 6 0 0 1 6.95 0"/><circle cx="12" cy="20" r="1"/></svg>
                  <span>Offline PWA</span>
                </div>
                <div class="lp-mini-chip">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
                  <span>PDF · DOCX · XLSX</span>
                </div>
              </div>
            </div>

            <div class="lp-hero-footer">
              <div class="lp-trust-badge">
                Developed by <strong>Lia Indriati</strong>
              </div>
              <span>Versi ${escapeHtml(APP.version)}</span>
            </div>
          </div>
        </section>

        <!-- Panel Kanan: Form Login Elegan -->
        <section class="lp-form-panel" aria-label="Formulir Masuk">
          <div class="lp-form-inner">
            <div class="lp-form-header">
              <div class="lp-app-brand">
                <div class="lp-app-logo-stage" aria-hidden="true">
                  <div class="lp-app-logo-bob">
                    <img src="icons/icon-192.png" alt="Logo ${escapeHtml(APP.name)}" width="72" height="72" />
                  </div>
                  <span class="lp-app-logo-shadow"></span>
                </div>
                <div class="lp-app-brand-name">
                  <span class="lp-brand-word">Perangkat Ajar</span>
                  <span class="lp-brand-pro-pill">Pro</span>
                </div>
              </div>
              <h2>Selamat Datang</h2>
            </div>

            <div class="lp-role-switch" role="tablist" aria-label="Pilih peran login">
              <button type="button" class="lp-role-tab active" data-hint-role="guru" role="tab" aria-selected="true">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>
                Guru Mapel
              </button>
              <button type="button" class="lp-role-tab" data-hint-role="admin" role="tab" aria-selected="false">
                <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
                Admin Sekolah
              </button>
            </div>

            <form id="loginForm" class="lp-form" novalidate>
              <div class="lp-field">
                <label for="loginUsername" id="loginUsernameLabel">NIP / NIK (16–18 digit)</label>
                <div class="lp-input-wrap">
                  <span class="lp-input-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
                  </span>
                  <input
                    class="lp-input"
                    id="loginUsername"
                    type="text"
                    autocomplete="username"
                    placeholder="Contoh: 198703152010012008"
                    required
                  />
                </div>
              </div>

              <div class="lp-field">
                <label for="loginPassword">Kata Sandi</label>
                <div class="lp-input-wrap">
                  <span class="lp-input-icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>
                  </span>
                  <input
                    class="lp-input lp-input-pwd"
                    id="loginPassword"
                    type="password"
                    autocomplete="current-password"
                    placeholder="Masukkan kata sandi akun"
                    required
                  />
                  <button type="button" class="lp-eye-btn" id="btnToggleLoginPwd" aria-label="Tampilkan atau sembunyikan kata sandi" title="Tampilkan / sembunyikan kata sandi">
                    <svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>
                  </button>
                </div>
              </div>

              <div class="alert alert-danger" id="loginErrorBox" hidden role="alert" style="margin:6px 0 2px;font-size:12.5px"></div>

              <button type="submit" class="lp-submit-btn" id="btnLoginSubmit">
                <span>Masuk sebagai Guru Mapel</span>
                <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>
              </button>
            </form>

            <div class="lp-info-links" aria-label="Informasi Bantuan, Regulasi, dan Privasi">
              <button type="button" class="lp-info-btn" id="btnLoginHelpdesk">
                <svg viewBox="0 0 24 24" width="13.5" height="13.5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>
                <span>Helpdesk</span>
              </button>
              <button type="button" class="lp-info-btn" id="btnLoginRegulasi">
                <svg viewBox="0 0 24 24" width="13.5" height="13.5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/><path d="M8 7h8M8 11h6"/></svg>
                <span>Regulasi</span>
              </button>
              <button type="button" class="lp-info-btn" id="btnLoginPrivasi">
                <svg viewBox="0 0 24 24" width="13.5" height="13.5" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>
                <span>Kebijakan Privasi</span>
              </button>
            </div>

            ${demoAccounts.length
      ? `
                  <div class="lp-demo-box">
                    <div class="lp-demo-title">Akun Demo Lokal (klik untuk isi cepat)</div>
                    <div class="lp-demo-list">
                      ${demoAccounts
        .map(
          (acc) => `
                            <button
                              type="button"
                              class="lp-demo-btn"
                              data-demo-role="${acc.roleBadge === 'Admin' ? 'admin' : 'guru'}"
                              data-demo-user="${escapeHtml(acc.username)}"
                              data-demo-pwd="${escapeHtml(acc.password)}"
                            >
                              <span class="badge ${acc.roleBadge === 'Admin' ? 'badge-info' : 'badge-ok'}">${escapeHtml(acc.roleBadge)}</span>
                              <span class="lp-demo-cred"><strong>${escapeHtml(acc.username)}</strong> / <code>${escapeHtml(acc.password)}</code></span>
                              <small>${escapeHtml(acc.label)}</small>
                            </button>
                          `
        )
        .join('')}
                    </div>
                  </div>
                `
      : ''
    }
          </div>
        </section>
      </div>
    </div>
  `;

  const form = container.querySelector('#loginForm');
  const userIn = container.querySelector('#loginUsername');
  const userLabel = container.querySelector('#loginUsernameLabel');
  const pwdIn = container.querySelector('#loginPassword');
  const errBox = container.querySelector('#loginErrorBox');
  const submitBtn = container.querySelector('#btnLoginSubmit');
  const submitLabel = submitBtn?.querySelector('span');
  const eyeBtn = container.querySelector('#btnToggleLoginPwd');

  container.querySelector('#btnLoginHelpdesk')?.addEventListener('click', () => openHelpdeskModal());
  container.querySelector('#btnLoginRegulasi')?.addEventListener('click', () => openRegulasiModal());
  container.querySelector('#btnLoginPrivasi')?.addEventListener('click', () => openPrivasiModal());

  const applyRoleUi = (role) => {
    selectedRole = role === 'admin' ? 'admin' : 'guru';
    container.querySelectorAll('[data-hint-role]').forEach((b) => {
      const isActive = b.dataset.hintRole === selectedRole;
      b.classList.toggle('active', isActive);
      b.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    if (selectedRole === 'admin') {
      if (userLabel) userLabel.textContent = 'Username Admin';
      if (userIn) userIn.placeholder = `Contoh: ${meta.adminUsername || 'admin'}`;
      if (submitLabel) submitLabel.textContent = 'Masuk sebagai Admin Sekolah';
    } else {
      if (userLabel) userLabel.textContent = 'NIP / NIK (16–18 digit)';
      if (userIn) userIn.placeholder = 'Contoh: 198703152010012008';
      if (submitLabel) submitLabel.textContent = 'Masuk sebagai Guru Mapel';
    }
  };

  eyeBtn?.addEventListener('click', () => {
    const isHidden = pwdIn.type === 'password';
    pwdIn.type = isHidden ? 'text' : 'password';
    eyeBtn.classList.toggle('is-active', isHidden);
    eyeBtn.innerHTML = isHidden
      ? `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.4 0-10-7-10-7a18.5 18.5 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c6.4 0 10 7 10 7a18.5 18.5 0 0 1-2.16 3.19"/><path d="M1 1l22 22"/></svg>`
      : `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`;
  });

  container.querySelectorAll('[data-hint-role]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextRole = btn.dataset.hintRole;
      applyRoleUi(nextRole);
      if (nextRole === 'admin') {
        if (!userIn.value.trim()) userIn.value = meta.adminUsername || 'admin';
        pwdIn?.focus();
      } else {
        if (userIn.value.trim() === (meta.adminUsername || 'admin')) userIn.value = '';
        userIn?.focus();
      }
    });
  });

  container.querySelectorAll('[data-demo-user]').forEach((btn) => {
    btn.addEventListener('click', () => {
      applyRoleUi(btn.dataset.demoRole || 'guru');
      userIn.value = btn.dataset.demoUser || '';
      pwdIn.value = btn.dataset.demoPwd || '';
      errBox.hidden = true;
      submitBtn?.focus();
    });
  });

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    errBox.hidden = true;
    const username = userIn.value.trim();
    const password = pwdIn.value;
    const gasUrl = getGasUrl();

    if (!username || !password) {
      errBox.textContent = 'Username dan kata sandi wajib diisi.';
      errBox.hidden = false;
      return;
    }

    submitBtn.disabled = true;
    if (submitLabel) {
      submitLabel.textContent = gasUrl ? 'Memverifikasi & Memuat Database...' : 'Memeriksa Akun...';
    }
    try {
      const ses = await loginWithCredentials({ username, password, gasUrl, useCloud: 'auto' });
      toast(`Selamat datang, ${ses.nama}!`, 'success', 2600);
      onSuccess?.(ses);
    } catch (err) {
      errBox.textContent = err?.message || 'Gagal masuk. Periksa kembali akun Anda.';
      errBox.hidden = false;
      submitBtn.disabled = false;
      applyRoleUi(selectedRole);
    }
  });

  queueMicrotask(() => userIn?.focus());
}
