import { isUsernameTaken, resetGuruPasswordByAdmin } from '../auth.js';
import { createPasswordRecord } from '../crypto.js';
import { batch, insert, list, remove, toJson, update } from '../store.js';
import {
  closeModal,
  confirmDialog,
  escapeHtml,
  openModal,
  toast
} from '../ui.js';
import { validasiNikNip } from '../validators.js';
import identitasMod, { openPresetPackageModal } from './identitas.js';

let searchText = '';
let statusFilter = 'all';

const ICON_DEACTIVATE =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><line x1="5.6" y1="5.6" x2="18.4" y2="18.4"/></svg>';

const ICON_ACTIVATE =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>';

const ICON_TRASH =
  '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';

export function openResetGuruPasswordModal(guru, onDone) {
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info">
      <div>Atur ulang kata sandi login untuk <strong>${escapeHtml(guru.nama)}</strong> (<code>${escapeHtml(guru.username)}</code>).</div>
    </div>
    <form id="resetGuruPwdForm">
      <div class="field">
        <label for="rgNewPwd">Kata Sandi Baru (min. 6 karakter) <span class="req">*</span></label>
        <input class="input" id="rgNewPwd" type="password" placeholder="Masukkan kata sandi baru" autocomplete="new-password" required />
      </div>
      <div class="field">
        <label for="rgConfirmPwd">Ulangi Kata Sandi Baru <span class="req">*</span></label>
        <input class="input" id="rgConfirmPwd" type="password" placeholder="Ketik ulang kata sandi baru" autocomplete="new-password" required />
      </div>
    </form>
  `;

  const applySave = () => {
    const p1 = wrap.querySelector('#rgNewPwd')?.value || '';
    const p2 = wrap.querySelector('#rgConfirmPwd')?.value || '';
    if (p1.length < 6) {
      toast('Kata sandi minimal 6 karakter.', 'warn');
      return;
    }
    if (p1 !== p2) {
      toast('Konfirmasi kata sandi tidak cocok.', 'warn');
      return;
    }
    try {
      resetGuruPasswordByAdmin({ guruId: guru.id, newPassword: p1 });
      toast(`Kata sandi ${guru.nama} berhasil diperbarui.`, 'success');
      closeModal();
      onDone?.();
    } catch (err) {
      toast(err.message || 'Gagal memperbarui kata sandi.', 'error');
    }
  };

  wrap.querySelector('#resetGuruPwdForm')?.addEventListener('submit', (e) => {
    e.preventDefault();
    applySave();
  });

  const btnSave = document.createElement('button');
  btnSave.type = 'button';
  btnSave.className = 'btn';
  btnSave.textContent = 'Simpan Sandi Baru';
  btnSave.addEventListener('click', applySave);

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn btn-light';
  btnCancel.textContent = 'Batal';
  btnCancel.addEventListener('click', () => closeModal());

  openModal({
    title: `Reset Sandi Guru — ${guru.nama}`,
    content: wrap,
    footerButtons: [btnCancel, btnSave]
  });
}

export function openGuruMapelModal(guru, onSaved) {
  const allMapels = list('mapel', { unscoped: true }).filter((m) => m.status !== 'Arsip');
  const tambahanList = list('mapelTambahan').filter((t) => t.status !== 'Nonaktif');
  const allGurus = list('guru');
  const guruMap = new Map(allGurus.map((g) => [g.id, g]));

  const activeKeySet = new Set(
    allMapels.map((m) => `${String(m.kodeMapel).toLowerCase()}|${String(m.kelas).toUpperCase()}`)
  );
  const unactivatedTambahan = tambahanList.filter(
    (t) => !activeKeySet.has(`${String(t.kodeMapel).toLowerCase()}|${String(t.kelas).toUpperCase()}`)
  );

  const assignedCount = allMapels.filter((m) => m.guruId === guru.id).length;

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info" style="margin-bottom:12px">
      <div>
        Pilih mata pelajaran yang diampu oleh <strong>${escapeHtml(guru.nama)}</strong> (<code>${escapeHtml(guru.username)}</code>).
        Pilihan otomatis disimpan ke kolom <code>mapelJson</code> pada baris akun guru ini di database — bila dihapus dari sini, di database juga ikut terhapus.
      </div>
    </div>

    <div class="flex-between mb-12" style="gap:8px;flex-wrap:wrap">
      <input class="input input-sm" id="gmSearch" placeholder="Cari kode / nama mapel / kelas..." style="flex:1;min-width:200px" />
      <button type="button" class="btn btn-soft btn-xs" id="gmAddPresetBtn">⚡ Tambah dari Katalog Bawaan</button>
      <span class="badge badge-info" id="gmCountBadge">${assignedCount} dipilih</span>
    </div>

    ${
      allMapels.length || unactivatedTambahan.length
        ? `
          <div class="table-wrap" style="max-height:320px;overflow:auto">
            <table class="data-table">
              <thead>
                <tr>
                  <th style="width:42px" class="text-center">Pilih</th>
                  <th>Mata Pelajaran</th>
                  <th>Fase / Kelas / JP</th>
                  <th>Status / Pengampu</th>
                </tr>
              </thead>
              <tbody>
                ${allMapels
                  .map((m) => {
                    const mine = m.guruId === guru.id;
                    const other = m.guruId && !mine ? guruMap.get(m.guruId) : null;
                    return `
                      <tr class="gm-row" data-search="${escapeHtml(`${m.kodeMapel} ${m.namaMapel} ${m.kelas}`.toLowerCase())}">
                        <td class="text-center">
                          <input type="checkbox" class="gm-mapel-chk" value="${escapeHtml(m.id)}" ${mine ? 'checked' : ''} />
                        </td>
                        <td>
                          <strong>${escapeHtml(m.namaMapel)}</strong>
                          <div class="muted" style="font-size:11px">${escapeHtml(m.kodeMapel)}</div>
                        </td>
                        <td>Fase ${escapeHtml(m.fase)} · Kls ${escapeHtml(m.kelas)} (${escapeHtml(m.jpPerMinggu)} JP)</td>
                        <td>
                          ${
                            mine
                              ? '<span class="badge badge-ok">Diampu guru ini</span>'
                              : other
                                ? `<span class="badge badge-warn">${escapeHtml(other.nama)}</span>`
                                : '<span class="badge badge-muted">Belum bertuan</span>'
                          }
                        </td>
                      </tr>
                    `;
                  })
                  .join('')}
                ${unactivatedTambahan
                  .map(
                    (t) => `
                      <tr class="gm-row" data-search="${escapeHtml(`${t.kodeMapel} ${t.namaMapel} ${t.kelas} tambahan database`.toLowerCase())}">
                        <td class="text-center">
                          <input type="checkbox" class="gm-tambahan-chk" value="${escapeHtml(t.id)}" />
                        </td>
                        <td>
                          <strong>${escapeHtml(t.namaMapel)}</strong>
                          <div class="muted" style="font-size:11px">${escapeHtml(t.kodeMapel)} · <span class="badge badge-info" style="font-size:10px;padding:1px 5px">DB Opsional</span></div>
                        </td>
                        <td>Fase ${escapeHtml(t.fase)} · Kls ${escapeHtml(t.kelas)} (${escapeHtml(t.jpPerMinggu)} JP)</td>
                        <td><span class="badge badge-info">Otomatis diaktifkan</span></td>
                      </tr>
                    `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <span class="field-hint">Mencentang mapel yang sedang diampu guru lain akan memindahkan hak ampu ke ${escapeHtml(guru.nama)}.</span>
        `
        : `
          <div class="empty-state">
            <h3>Belum Ada Mata Pelajaran</h3>
            <p>Tambahkan mapel dari katalog bawaan (205 preset SD–SMK) atau dari menu Kelola Mapel.</p>
            <button type="button" class="btn btn-sm" id="gmEmptyPresetBtn">⚡ Tambah dari Katalog Bawaan</button>
          </div>
        `
    }
  `;

  const updateCount = () => {
    const n1 = wrap.querySelectorAll('.gm-mapel-chk:checked').length;
    const n2 = wrap.querySelectorAll('.gm-tambahan-chk:checked').length;
    const b = wrap.querySelector('#gmCountBadge');
    if (b) b.textContent = `${n1 + n2} dipilih`;
  };
  wrap.querySelectorAll('.gm-mapel-chk, .gm-tambahan-chk').forEach((cb) => cb.addEventListener('change', updateCount));

  wrap.querySelector('#gmSearch')?.addEventListener('input', (e) => {
    const q = e.target.value.trim().toLowerCase();
    wrap.querySelectorAll('.gm-row').forEach((tr) => {
      tr.style.display = !q || (tr.dataset.search || '').includes(q) ? '' : 'none';
    });
  });

  const launchPreset = () => {
    closeModal();
    openPresetPackageModal({
      showGuruPicker: true,
      defaultGuruId: guru.id,
      onSaved: () => {
        onSaved?.();
        openGuruMapelModal(guru, onSaved);
      }
    });
  };
  wrap.querySelector('#gmAddPresetBtn')?.addEventListener('click', launchPreset);
  wrap.querySelector('#gmEmptyPresetBtn')?.addEventListener('click', launchPreset);

  const btnSave = document.createElement('button');
  btnSave.type = 'button';
  btnSave.className = 'btn';
  btnSave.textContent = 'Simpan Penugasan Mapel';
  btnSave.addEventListener('click', () => {
    const checkedMapelIds = new Set(
      Array.from(wrap.querySelectorAll('.gm-mapel-chk:checked')).map((cb) => cb.value)
    );
    const checkedTambahanIds = Array.from(wrap.querySelectorAll('.gm-tambahan-chk:checked')).map((cb) => cb.value);

    batch(() => {
      for (const mp of allMapels) {
        if (checkedMapelIds.has(mp.id) && mp.guruId !== guru.id) {
          update('mapel', mp.id, { guruId: guru.id });
        } else if (!checkedMapelIds.has(mp.id) && mp.guruId === guru.id) {
          update('mapel', mp.id, { guruId: '' });
        }
      }
      for (const tid of checkedTambahanIds) {
        const t = unactivatedTambahan.find((x) => x.id === tid);
        if (!t) continue;
        insert('mapel', {
          kodeMapel: t.kodeMapel,
          namaMapel: t.namaMapel,
          fase: t.fase,
          kelas: t.kelas,
          daftarRombelJson: toJson([`${t.kelas}-1`]),
          jpPerMinggu: Number(t.jpPerMinggu) || 2,
          menitPerJp: Number(t.menitPerJp) || 45,
          kurikulum: t.kurikulum || 'Kurikulum Merdeka',
          status: 'Aktif',
          guruId: guru.id
        });
      }
    }, 'guru');

    toast(`Penugasan mata pelajaran untuk ${guru.nama} berhasil disimpan.`, 'success');
    closeModal();
    onSaved?.();
  });

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn btn-light';
  btnCancel.textContent = 'Batal';
  btnCancel.addEventListener('click', () => closeModal());

  openModal({
    title: `Atur Mapel Guru — ${guru.nama}`,
    content: wrap,
    large: true,
    footerButtons: [btnCancel, btnSave]
  });
}

function openGuruModal({ existing = null, onSaved } = {}) {
  const isEdit = Boolean(existing);

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info" style="margin-bottom:12px">
      <div>
        <strong>Aturan 1 Guru = 1 Akun:</strong> Gunakan <strong>NIK (16 digit)</strong> atau <strong>NIP (18 digit)</strong> sebagai ID unik sekaligus <strong>username login</strong> guru.
      </div>
    </div>

    <div class="grid-2">
      <div class="field">
        <label for="grNip">NIK / NIP (16–18 digit angka) <span class="req">*</span></label>
        <input
          class="input"
          id="grNip"
          inputmode="numeric"
          maxlength="18"
          value="${escapeHtml(existing?.nip || existing?.id || '')}"
          placeholder="Contoh: 198703152010012008"
          ${isEdit ? 'readonly style="background:var(--surface-alt);cursor:not-allowed"' : ''}
        />
        <span class="field-error" id="grNipErr"></span>
        <span class="field-hint">${isEdit ? 'ID &amp; username login unik guru (tidak diubah agar relasi database tetap utuh).' : 'Otomatis menjadi ID unik &amp; username login guru (hanya angka, tanpa spasi).'}</span>
      </div>
      <div class="field">
        <label for="grNama">Nama Lengkap Guru (beserta gelar) <span class="req">*</span></label>
        <input class="input" id="grNama" value="${escapeHtml(existing?.nama || '')}" placeholder="Contoh: Siti Rahmawati, S.Pd." />
      </div>
    </div>

    <div class="grid-2">
      <div class="field">
        <label for="grStatus">Status Akun</label>
        <select class="select" id="grStatus">
          <option value="Aktif" ${(existing?.status || 'Aktif') === 'Aktif' ? 'selected' : ''}>Aktif (Boleh Login)</option>
          <option value="Nonaktif" ${existing?.status === 'Nonaktif' ? 'selected' : ''}>Nonaktif (Dibekukan)</option>
        </select>
      </div>
      <div class="field">
        <label for="grTelp">Nomor HP / WhatsApp</label>
        <input class="input" id="grTelp" value="${escapeHtml(existing?.telepon || '')}" placeholder="0812..." />
      </div>
    </div>

    <div class="field">
      <label for="grEmail">Email</label>
      <input class="input" id="grEmail" type="email" value="${escapeHtml(existing?.email || '')}" placeholder="guru@sekolah.sch.id" />
    </div>

    ${
      isEdit
        ? ''
        : `
          <div class="field">
            <label for="grPassword">
              <span>Kata Sandi Awal Guru (min. 6 karakter) <span class="req">*</span></span>
              <button type="button" class="btn btn-xs btn-light" id="grTogglePwd">Tampilkan</button>
            </label>
            <input class="input" id="grPassword" type="password" value="guru123" placeholder="Minimal 6 karakter" autocomplete="new-password" />
          </div>
        `
    }

    <div class="field">
      <label for="grCatatan">Catatan (Opsional)</label>
      <input class="input" id="grCatatan" value="${escapeHtml(existing?.catatan || '')}" placeholder="Keterangan tugas tambahan / rumpun mapel" />
    </div>
    ${
      isEdit
        ? '<div class="field-hint">Untuk mengubah mata pelajaran yang diampu guru ini, gunakan tombol <strong>Mapel</strong> pada baris tabel.</div>'
        : ''
    }
  `;

  const pwdIn = wrap.querySelector('#grPassword');
  wrap.querySelector('#grTogglePwd')?.addEventListener('click', (e) => {
    if (!pwdIn) return;
    const h = pwdIn.type === 'password';
    pwdIn.type = h ? 'text' : 'password';
    e.currentTarget.textContent = h ? 'Sembunyikan' : 'Tampilkan';
  });

  const nipIn = wrap.querySelector('#grNip');
  const nipErr = wrap.querySelector('#grNipErr');
  nipIn?.addEventListener('input', () => {
    if (isEdit) return;
    nipIn.value = nipIn.value.replace(/\D/g, '').slice(0, 18);
    const res = validasiNikNip(nipIn.value);
    nipIn.classList.toggle('is-invalid', !res.valid);
    if (nipErr) nipErr.textContent = res.valid ? '' : res.message;
  });

  const btnSave = document.createElement('button');
  btnSave.type = 'button';
  btnSave.className = 'btn';
  btnSave.textContent = isEdit ? 'Simpan Perubahan' : 'Simpan Akun Guru';
  btnSave.addEventListener('click', () => {
    const nama = wrap.querySelector('#grNama').value.trim();
    const rawNip = wrap.querySelector('#grNip').value.trim();
    const status = wrap.querySelector('#grStatus').value;
    const email = wrap.querySelector('#grEmail').value.trim();
    const telepon = wrap.querySelector('#grTelp').value.trim();
    const password = wrap.querySelector('#grPassword')?.value || '';
    const catatan = wrap.querySelector('#grCatatan').value.trim();

    if (!nama) {
      toast('Nama guru wajib diisi.', 'warn');
      return;
    }

    if (isEdit) {
      update('guru', existing.id, { nama, status, email, telepon, catatan });
    } else {
      const nikNipCheck = validasiNikNip(rawNip);
      if (!nikNipCheck.valid) {
        toast(nikNipCheck.message, 'warn');
        nipIn?.classList.add('is-invalid');
        if (nipErr) nipErr.textContent = nikNipCheck.message;
        nipIn?.focus();
        return;
      }
      const cleanId = nikNipCheck.value;
      const dup = list('guru').find(
        (g) =>
          g.id === cleanId ||
          String(g.nip || '').replace(/[\s-]/g, '') === cleanId ||
          String(g.username || '').trim() === cleanId
      );
      if (dup || isUsernameTaken(cleanId)) {
        toast(`NIK / NIP ${cleanId} sudah terdaftar (${dup?.nama || 'akun lain'}). Setiap guru hanya boleh memiliki 1 akun.`, 'warn', 4500);
        return;
      }
      if (password.length < 6) {
        toast('Kata sandi awal guru minimal 6 karakter.', 'warn');
        return;
      }
      const creds = createPasswordRecord(password);
      insert('guru', {
        id: cleanId,
        username: cleanId,
        nama,
        nip: cleanId,
        email,
        telepon,
        passwordSalt: creds.salt,
        passwordHash: creds.hash,
        isDefaultPwd: password === 'guru123' ? 'true' : 'false',
        status,
        catatan,
        mapelJson: '[]'
      });
    }

    toast(isEdit ? `Data guru ${nama} diperbarui.` : `Akun guru ${nama} berhasil ditambahkan.`, 'success');
    closeModal();
    onSaved?.();
  });

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn btn-light';
  btnCancel.textContent = 'Batal';
  btnCancel.addEventListener('click', () => closeModal());

  const footerButtons = [btnCancel];
  if (isEdit) {
    const btnResetPwd = document.createElement('button');
    btnResetPwd.type = 'button';
    btnResetPwd.className = 'btn btn-soft';
    btnResetPwd.id = 'btnResetPwdInsideEdit';
    btnResetPwd.textContent = '🔑 Reset Sandi';
    btnResetPwd.addEventListener('click', () => {
      closeModal();
      openResetGuruPasswordModal(existing, onSaved);
    });
    footerButtons.push(btnResetPwd);
  }
  footerButtons.push(btnSave);

  openModal({
    title: isEdit ? `Edit Data Guru: ${existing.nama}` : 'Tambah Akun Guru Baru',
    content: wrap,
    footerButtons
  });
}

export default {
  id: 'admin-guru',
  title: 'Kelola Guru',
  orientasi: 'portrait',

  render(container, { rerender }) {
    const gurus = list('guru');
    const allMapels = list('mapel', { unscoped: true });
    const q = searchText.trim().toLowerCase();

    const filtered = gurus.filter((g) => {
      if (statusFilter !== 'all' && (g.status || 'Aktif') !== statusFilter) return false;
      if (!q) return true;
      return `${g.nama} ${g.username} ${g.nip}`.toLowerCase().includes(q);
    });

    const activeCount = gurus.filter((g) => g.status !== 'Nonaktif').length;
    const defaultPwdCount = gurus.filter((g) => String(g.isDefaultPwd) === 'true').length;
    const unassignedMapelCount = allMapels.filter((m) => m.status !== 'Arsip' && !m.guruId).length;

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Guru</h1>
          <p class="workspace-subtitle">Kelola akun guru berbasis NIP/NIK dan penugasan mata pelajaran.</p>
        </div>
        <div class="workspace-actions">
          <button type="button" class="btn btn-sm" id="btnAddGuru">+ Tambah Guru</button>
        </div>
      </div>

      <div class="grid-3 mb-12">
        <div class="stat-box accent-blue">
          <div class="stat-label">Total Akun Guru</div>
          <div class="stat-value">${gurus.length}</div>
          <div class="stat-note">${activeCount} aktif · ${gurus.length - activeCount} nonaktif</div>
        </div>
        <div class="stat-box accent-sky">
          <div class="stat-label">Mapel Belum Bertuan</div>
          <div class="stat-value">${unassignedMapelCount}</div>
          <div class="stat-note">Mapel aktif tanpa guru pengampu</div>
        </div>
        <div class="stat-box accent-indigo">
          <div class="stat-label">Sandi Bawaan</div>
          <div class="stat-value">${defaultPwdCount}</div>
          <div class="stat-note">Akun belum ubah sandi awal</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Daftar Akun Guru</h3>
            <p class="card-subtitle">Klik <strong>Edit</strong> untuk ubah biodata / reset sandi, dan klik <strong>Mapel</strong> untuk mengatur mata pelajaran yang diampu.</p>
          </div>
          <div class="flex gap-8" style="flex-wrap:nowrap;align-items:center">
            <input class="input input-sm" id="grSearch" value="${escapeHtml(searchText)}" placeholder="Cari nama / NIP / NIK..." style="width:210px;min-width:150px" />
            <select class="select input-sm" id="grStatusFilter" style="width:auto;min-width:120px">
              <option value="all" ${statusFilter === 'all' ? 'selected' : ''}>Semua Status</option>
              <option value="Aktif" ${statusFilter === 'Aktif' ? 'selected' : ''}>Aktif</option>
              <option value="Nonaktif" ${statusFilter === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option>
            </select>
          </div>
        </div>

        ${
          filtered.length
            ? `
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Nama Guru</th>
                      <th>ID / Login (NIP / NIK)</th>
                      <th>Mata Pelajaran Diampu</th>
                      <th>Status</th>
                      <th style="text-align:right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filtered
                      .map((g) => {
                        const myMapels = allMapels.filter((m) => m.guruId === g.id && m.status !== 'Arsip');
                        const isDef = String(g.isDefaultPwd) === 'true';
                        const isInactive = g.status === 'Nonaktif';
                        return `
                          <tr>
                            <td>
                              <strong>${escapeHtml(g.nama)}</strong>
                              <div class="muted" style="font-size:11.5px">${g.nip ? `NIP. ${escapeHtml(g.nip)}` : 'NIP belum diisi'}</div>
                            </td>
                            <td>
                              <code>${escapeHtml(g.username)}</code>
                              ${isDef ? '<div><span class="badge badge-warn" style="margin-top:3px">Sandi Bawaan</span></div>' : ''}
                            </td>
                            <td>
                              ${
                                myMapels.length
                                  ? `<div style="display:flex;flex-wrap:wrap;gap:4px">${myMapels
                                      .map(
                                        (m) =>
                                          `<span class="badge badge-info">${escapeHtml(m.kodeMapel)} (${escapeHtml(m.kelas)})</span>`
                                      )
                                      .join('')}</div>`
                                  : '<span class="muted">Belum ditugaskan ke mapel</span>'
                              }
                            </td>
                            <td>
                              <span class="badge ${isInactive ? 'badge-muted' : 'badge-ok'}">${escapeHtml(g.status || 'Aktif')}</span>
                            </td>
                            <td class="text-right">
                              <div class="row-actions" style="justify-content:flex-end">
                                <button type="button" class="btn btn-light btn-xs" data-edit-guru="${escapeHtml(g.id)}" title="Edit biodata & reset sandi">Edit</button>
                                <button type="button" class="btn btn-soft btn-xs" data-mapel-guru="${escapeHtml(g.id)}" title="Atur mata pelajaran yang diampu">Mapel</button>
                                <button type="button" class="btn btn-light btn-xs" data-toggle-guru="${escapeHtml(g.id)}" title="${isInactive ? 'Aktifkan akun guru' : 'Nonaktifkan akun guru'}" aria-label="${isInactive ? 'Aktifkan' : 'Nonaktifkan'} ${escapeHtml(g.nama)}" style="padding:4px 7px;display:inline-flex;align-items:center">
                                  ${isInactive ? ICON_ACTIVATE : ICON_DEACTIVATE}
                                </button>
                                <button type="button" class="btn btn-danger-outline btn-xs" data-del-guru="${escapeHtml(g.id)}" title="Hapus akun guru" aria-label="Hapus ${escapeHtml(g.nama)}" style="padding:4px 7px;display:inline-flex;align-items:center">
                                  ${ICON_TRASH}
                                </button>
                              </div>
                            </td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            `
            : `
              <div class="empty-state">
                <h3>Belum Ada Akun Guru</h3>
                <p>Klik "+ Tambah Guru" untuk membuat akun login guru baru.</p>
                <button type="button" class="btn" id="btnEmptyAddGuru">+ Tambah Guru</button>
              </div>
            `
        }
      </div>
    `;

    const addHandler = () => openGuruModal({ onSaved: rerender });
    container.querySelector('#btnAddGuru')?.addEventListener('click', addHandler);
    container.querySelector('#btnEmptyAddGuru')?.addEventListener('click', addHandler);

    container.querySelector('#grSearch')?.addEventListener('input', (e) => {
      searchText = e.target.value;
      const q = searchText.trim().toLowerCase();
      container.querySelectorAll('.data-table tbody tr').forEach((tr) => {
        const txt = (tr.textContent || '').toLowerCase();
        tr.style.display = !q || txt.includes(q) ? '' : 'none';
      });
    });
    container.querySelector('#grStatusFilter')?.addEventListener('change', (e) => {
      statusFilter = e.target.value;
      rerender();
    });

    container.querySelectorAll('[data-edit-guru]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = gurus.find((x) => x.id === btn.dataset.editGuru);
        if (g) openGuruModal({ existing: g, onSaved: rerender });
      });
    });

    container.querySelectorAll('[data-mapel-guru]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = gurus.find((x) => x.id === btn.dataset.mapelGuru);
        if (g) openGuruMapelModal(g, rerender);
      });
    });

    container.querySelectorAll('[data-toggle-guru]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const g = gurus.find((x) => x.id === btn.dataset.toggleGuru);
        if (!g) return;
        const nextStatus = g.status === 'Nonaktif' ? 'Aktif' : 'Nonaktif';
        update('guru', g.id, { status: nextStatus });
        toast(`Akun ${g.nama} diubah menjadi ${nextStatus}.`, 'info');
        rerender();
      });
    });

    container.querySelectorAll('[data-del-guru]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const g = gurus.find((x) => x.id === btn.dataset.delGuru);
        if (!g) return;
        const ok = await confirmDialog({
          title: 'Hapus Akun Guru',
          message: `Hapus akun "${g.nama}" (${g.username})? Perangkat mapel yang sudah dibuat tetap tersimpan dan mapelnya akan dilepas status pengampunya.`,
          confirmLabel: 'Hapus Akun',
          danger: true
        });
        if (!ok) return;
        remove('guru', g.id);
        toast(`Akun guru ${g.nama} dihapus.`, 'info');
        rerender();
      });
    });
  },

  renderDoc(state) {
    return identitasMod.renderDoc(state);
  }
};
