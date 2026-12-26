import { FASE_KELAS } from '../config.js';
import { JENJANG_LIST, PRESET_MAPEL } from '../cpReferensi.js';
import {
  cloneMapel,
  insert,
  list,
  parseJson,
  remove,
  setActiveMapelId,
  toJson,
  update
} from '../store.js';
import {
  closeModal,
  confirmDialog,
  escapeHtml,
  openModal,
  promptDialog,
  toast
} from '../ui.js';
import identitasMod, { openMapelModal, openPresetPackageModal } from './identitas.js';

let activeTab = 'aktif'; // 'aktif' | 'tambahan'
let searchMapel = '';
let filterStatus = 'Aktif';
let searchTambahan = '';

export function openMapelTambahanModal(existing = null, onSaved = null) {
  const isEdit = Boolean(existing);
  const initialFase = FASE_KELAS[existing?.fase] ? existing.fase : 'E';

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info">
      <div>
        <strong>Mapel Tambahan Opsional (Database):</strong>
        Simpan mata pelajaran khusus sekolah (Muatan Lokal, Bahasa Daerah, Kejuruan khusus, dll.) ke database backend agar bisa dipilih oleh semua guru/admin. Mapel bawaan (205 preset SD–SMK) tetap di frontend agar cepat.
      </div>
    </div>
    <div class="grid-2">
      <div class="field">
        <label for="mtKode">Kode Mapel <span class="req">*</span></label>
        <input class="input" id="mtKode" value="${escapeHtml(existing?.kodeMapel || '')}" placeholder="Contoh: MULOK-JAWA-X" />
      </div>
      <div class="field">
        <label for="mtNama">Nama Mata Pelajaran <span class="req">*</span></label>
        <input class="input" id="mtNama" value="${escapeHtml(existing?.namaMapel || '')}" placeholder="Contoh: Bahasa Jawa" />
      </div>
    </div>
    <div class="grid-3">
      <div class="field">
        <label for="mtJenjang">Jenjang</label>
        <select class="select" id="mtJenjang">
          ${JENJANG_LIST.map((j) => `<option value="${escapeHtml(j.id)}" ${(existing?.jenjang || 'SMA') === j.id ? 'selected' : ''}>${escapeHtml(j.id)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="mtFase">Fase</label>
        <select class="select" id="mtFase">
          ${Object.entries(FASE_KELAS).map(([k, v]) => `<option value="${k}" ${initialFase === k ? 'selected' : ''}>Fase ${k}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="mtKelas">Kelas</label>
        <select class="select" id="mtKelas"></select>
      </div>
    </div>
    <div class="grid-3">
      <div class="field">
        <label for="mtJp">JP / Minggu <span class="req">*</span></label>
        <input class="input" id="mtJp" type="number" min="1" max="30" value="${escapeHtml(existing?.jpPerMinggu || 2)}" />
      </div>
      <div class="field">
        <label for="mtMenit">Menit / JP</label>
        <input class="input" id="mtMenit" type="number" min="15" max="120" value="${escapeHtml(existing?.menitPerJp || 45)}" />
      </div>
      <div class="field">
        <label for="mtStatus">Status</label>
        <select class="select" id="mtStatus">
          <option value="Aktif" ${(existing?.status || 'Aktif') === 'Aktif' ? 'selected' : ''}>Aktif</option>
          <option value="Nonaktif" ${existing?.status === 'Nonaktif' ? 'selected' : ''}>Nonaktif</option>
        </select>
      </div>
    </div>
    <div class="field">
      <label for="mtKurikulum">Kurikulum / Dasar</label>
      <input class="input" id="mtKurikulum" value="${escapeHtml(existing?.kurikulum || 'Kurikulum Merdeka (Muatan Lokal)')}" />
    </div>
    <div class="field">
      <label for="mtCatatan">Catatan (Opsional)</label>
      <input class="input" id="mtCatatan" value="${escapeHtml(existing?.catatan || '')}" placeholder="Keterangan singkat mapel tambahan sekolah" />
    </div>
  `;

  const faseSel = wrap.querySelector('#mtFase');
  const kelasSel = wrap.querySelector('#mtKelas');
  const fillKelas = (pick) => {
    const opts = FASE_KELAS[faseSel.value]?.kelas || ['X'];
    kelasSel.innerHTML = opts.map((k) => `<option value="${k}" ${k === pick ? 'selected' : ''}>Kelas ${k}</option>`).join('');
  };
  fillKelas(existing?.kelas || FASE_KELAS[initialFase].kelas[0]);
  faseSel.addEventListener('change', () => fillKelas(FASE_KELAS[faseSel.value].kelas[0]));

  const btnSave = document.createElement('button');
  btnSave.type = 'button';
  btnSave.className = 'btn';
  btnSave.textContent = isEdit ? 'Simpan Perubahan' : 'Simpan ke Database';
  btnSave.addEventListener('click', () => {
    const kodeMapel = wrap.querySelector('#mtKode').value.trim();
    const namaMapel = wrap.querySelector('#mtNama').value.trim();
    const jenjang = wrap.querySelector('#mtJenjang').value;
    const fase = faseSel.value;
    const kelas = kelasSel.value;
    const jpPerMinggu = Math.min(30, Math.max(1, Math.round(Number(wrap.querySelector('#mtJp').value) || 2)));
    const menitPerJp = Math.min(120, Math.max(15, Math.round(Number(wrap.querySelector('#mtMenit').value) || 45)));
    const status = wrap.querySelector('#mtStatus').value;
    const kurikulum = wrap.querySelector('#mtKurikulum').value.trim() || 'Kurikulum Merdeka';
    const catatan = wrap.querySelector('#mtCatatan').value.trim();

    if (!kodeMapel || !namaMapel) {
      toast('Kode mapel dan nama mata pelajaran wajib diisi.', 'warn');
      return;
    }

    const payload = { kodeMapel, namaMapel, jenjang, fase, kelas, jpPerMinggu, menitPerJp, kurikulum, status, catatan };
    if (isEdit) {
      update('mapelTambahan', existing.id, payload);
      toast(`Mapel tambahan "${namaMapel}" diperbarui.`, 'success');
    } else {
      insert('mapelTambahan', payload);
      toast(`Mapel tambahan "${namaMapel}" disimpan ke database.`, 'success');
    }
    closeModal();
    onSaved?.();
  });

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn btn-light';
  btnCancel.textContent = 'Batal';
  btnCancel.addEventListener('click', () => closeModal());

  openModal({
    title: isEdit ? `Edit Mapel Tambahan: ${existing.namaMapel}` : 'Tambah Mapel Tambahan Opsional (Database)',
    content: wrap,
    footerButtons: [btnCancel, btnSave]
  });
}

function renderAktifTab({ mapels }) {
  const q = searchMapel.trim().toLowerCase();
  const filtered = mapels.filter((m) => {
    if (filterStatus !== 'all' && (m.status || 'Aktif') !== filterStatus) return false;
    if (!q) return true;
    return `${m.kodeMapel} ${m.namaMapel} ${m.kelas}`.toLowerCase().includes(q);
  });

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Daftar Mata Pelajaran Aktif (${filtered.length} dari ${mapels.length})</h3>
          <p class="card-subtitle">${PRESET_MAPEL.length} paket bawaan tersimpan lokal. Penugasan guru diatur melalui menu <strong>Guru → Mapel</strong>.</p>
        </div>
        <div class="flex gap-8" style="flex-wrap:nowrap;align-items:center">
          <input class="input input-sm" id="amSearch" value="${escapeHtml(searchMapel)}" placeholder="Cari kode / mapel..." style="width:200px;min-width:140px" />
          <select class="select input-sm" id="amFilterStatus" style="width:auto;min-width:110px">
            <option value="Aktif" ${filterStatus === 'Aktif' ? 'selected' : ''}>Aktif</option>
            <option value="Arsip" ${filterStatus === 'Arsip' ? 'selected' : ''}>Arsip</option>
            <option value="all" ${filterStatus === 'all' ? 'selected' : ''}>Semua Status</option>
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
                    <th style="width:120px">Kode</th>
                    <th style="min-width:290px;width:46%">Mata Pelajaran</th>
                    <th style="width:145px">Fase / Kelas</th>
                    <th style="width:75px">JP</th>
                    <th style="width:90px">Status</th>
                    <th style="width:185px;text-align:right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered
                    .map(
                      (m) => `
                        <tr>
                          <td><strong>${escapeHtml(m.kodeMapel)}</strong></td>
                          <td>
                            <div><strong>${escapeHtml(m.namaMapel)}</strong></div>
                            <div class="muted" style="font-size:11.5px">${escapeHtml(m.kurikulum || 'Kurikulum Merdeka')}</div>
                          </td>
                          <td>Fase ${escapeHtml(m.fase)} · Kls ${escapeHtml(m.kelas)}</td>
                          <td>${escapeHtml(m.jpPerMinggu)} JP</td>
                          <td>
                            <span class="badge ${m.status === 'Arsip' ? 'badge-muted' : 'badge-ok'}">${escapeHtml(m.status || 'Aktif')}</span>
                          </td>
                          <td class="text-right">
                            <div class="row-actions" style="justify-content:flex-end">
                              <button type="button" class="btn btn-light btn-xs" data-edit="${escapeHtml(m.id)}">Edit</button>
                              <button type="button" class="btn btn-light btn-xs" data-toggle="${escapeHtml(m.id)}">${m.status === 'Arsip' ? 'Aktifkan' : 'Arsipkan'}</button>
                              <button type="button" class="btn btn-danger-outline btn-xs" data-del="${escapeHtml(m.id)}" title="Hapus mata pelajaran" aria-label="Hapus ${escapeHtml(m.namaMapel)}" style="padding:4px 7px;display:inline-flex;align-items:center">
                                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
                              </button>
                            </div>
                          </td>
                        </tr>
                      `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          `
          : `
            <div class="empty-state">
              <h3>Tidak Ada Mata Pelajaran</h3>
              <p>Klik "⚡ Paket ${PRESET_MAPEL.length} Mapel (SD–SMK)" untuk memuat perangkat lengkap atau "+ Tambah Mapel".</p>
              <button type="button" class="btn" id="admEmptyPreset">⚡ Muat Paket Mapel</button>
            </div>
          `
      }
    </div>
  `;
}

function renderTambahanTab({ tambahanList, activeMapels }) {
  const q = searchTambahan.trim().toLowerCase();
  const activeKeySet = new Set(
    activeMapels.map((m) => `${String(m.kodeMapel).toLowerCase()}|${String(m.kelas).toUpperCase()}`)
  );
  const filtered = tambahanList.filter((t) => {
    if (!q) return true;
    return `${t.kodeMapel} ${t.namaMapel} ${t.jenjang} ${t.kelas}`.toLowerCase().includes(q);
  });

  return `
    <div class="alert alert-info">
      <div>
        <strong>Tersimpan di Database Backend (<code>mapelTambahan</code>):</strong>
        Daftar mapel tambahan opsional ini (misal: Muatan Lokal, Bahasa Daerah, Konsentrasi Khusus Sekolah) otomatis disinkronkan ke Google Sheets sehingga tersedia bagi seluruh Admin &amp; Guru. Mapel bawaan (${PRESET_MAPEL.length} preset SD–SMK) tetap disimpan di frontend agar cepat.
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Katalog Mapel Tambahan Opsional (${filtered.length})</h3>
          <p class="card-subtitle">Klik "+ Aktifkan" untuk memasukkan mapel opsional ke daftar mapel aktif / penugasan guru.</p>
        </div>
        <div class="flex gap-8" style="flex-wrap:wrap">
          <input class="input input-sm" id="amtSearch" value="${escapeHtml(searchTambahan)}" placeholder="Cari mapel tambahan..." style="min-width:190px" />
          <button type="button" class="btn btn-sm" id="amtAddBtn">+ Tambah Mapel Opsional</button>
        </div>
      </div>

      ${
        filtered.length
          ? `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th>Kode</th>
                    <th>Nama Mata Pelajaran</th>
                    <th>Jenjang / Fase / Kelas</th>
                    <th>JP</th>
                    <th>Status</th>
                    <th class="text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${filtered
                    .map((t) => {
                      const alreadyActive = activeKeySet.has(
                        `${String(t.kodeMapel).toLowerCase()}|${String(t.kelas).toUpperCase()}`
                      );
                      return `
                        <tr>
                          <td><strong>${escapeHtml(t.kodeMapel)}</strong></td>
                          <td>
                            <div><strong>${escapeHtml(t.namaMapel)}</strong></div>
                            <div class="muted" style="font-size:11.5px">${escapeHtml(t.kurikulum || 'Kurikulum Merdeka')}${t.catatan ? ` · ${escapeHtml(t.catatan)}` : ''}</div>
                          </td>
                          <td><span class="badge badge-info" style="font-size:10.5px">${escapeHtml(t.jenjang || 'SMA')}</span> Fase ${escapeHtml(t.fase)} · Kls ${escapeHtml(t.kelas)}</td>
                          <td>${escapeHtml(t.jpPerMinggu)} JP</td>
                          <td>
                            ${
                              alreadyActive
                                ? '<span class="badge badge-ok">Sudah Aktif</span>'
                                : `<span class="badge ${t.status === 'Nonaktif' ? 'badge-muted' : 'badge-info'}">${escapeHtml(t.status || 'Aktif')}</span>`
                            }
                          </td>
                          <td class="text-right">
                            <div class="row-actions">
                              ${
                                !alreadyActive
                                  ? `<button type="button" class="btn btn-soft btn-xs" data-amt-activate="${escapeHtml(t.id)}" title="Masukkan ke mapel aktif">+ Aktifkan</button>`
                                  : ''
                              }
                              <button type="button" class="btn btn-light btn-xs" data-amt-edit="${escapeHtml(t.id)}">Edit</button>
                              <button type="button" class="btn btn-danger-outline btn-xs" data-amt-del="${escapeHtml(t.id)}" title="Hapus mapel tambahan" aria-label="Hapus ${escapeHtml(t.namaMapel)}">
                                <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>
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
              <h3>Belum Ada Mapel Tambahan Opsional</h3>
              <p>Gunakan tab ini untuk menambahkan mapel khusus sekolah (Muatan Lokal, Bahasa Daerah, dll.) yang tersimpan di database cloud.</p>
              <button type="button" class="btn" id="amtEmptyAdd">+ Tambah Mapel Opsional</button>
            </div>
          `
      }
    </div>
  `;
}

export default {
  id: 'admin-mapel',
  title: 'Kelola Mapel',
  orientasi: 'portrait',

  render(container, { navigate, rerender }) {
    const mapels = list('mapel', { unscoped: true });
    const tambahanList = list('mapelTambahan');
    const gurus = list('guru');
    const activeGurus = gurus.filter((g) => g.status !== 'Nonaktif');
    const guruMap = new Map(gurus.map((g) => [g.id, g]));

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Mata Pelajaran</h1>
          <p class="workspace-subtitle">${PRESET_MAPEL.length} paket bawaan tersimpan lokal; mata pelajaran tambahan disimpan di database.</p>
        </div>
        <div class="workspace-actions" style="flex-wrap:wrap">
          <button type="button" class="btn btn-soft btn-sm" id="admPresetMapel">⚡ Katalog ${PRESET_MAPEL.length} Paket</button>
          <button type="button" class="btn btn-sm" id="admAddMapel">+ Tambah</button>
        </div>
      </div>

      <div class="tabs mb-12" role="tablist" aria-label="Kategori Mata Pelajaran">
        <button type="button" class="tab-btn ${activeTab === 'aktif' ? 'active' : ''}" data-am-tab="aktif" role="tab" aria-selected="${activeTab === 'aktif'}">
          Aktif (${mapels.length})
        </button>
        <button type="button" class="tab-btn ${activeTab === 'tambahan' ? 'active' : ''}" data-am-tab="tambahan" role="tab" aria-selected="${activeTab === 'tambahan'}">
          Tambahan Database (${tambahanList.length})
        </button>
      </div>

      ${
        activeTab === 'aktif'
          ? renderAktifTab({ mapels })
          : renderTambahanTab({ tambahanList, activeMapels: mapels })
      }
    `;

    container.querySelectorAll('[data-am-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.amTab;
        rerender();
      });
    });

    const openPreset = () => openPresetPackageModal({ showGuruPicker: true, onSaved: rerender });
    container.querySelector('#admPresetMapel')?.addEventListener('click', openPreset);
    container.querySelector('#admEmptyPreset')?.addEventListener('click', openPreset);
    container.querySelector('#admAddMapel')?.addEventListener('click', () => {
      if (activeTab === 'tambahan') openMapelTambahanModal(null, rerender);
      else openMapelModal(null, rerender, { showGuruPicker: true });
    });

    // Bind Tab Aktif (hapus listener mati filterGuru/assign/pantau/clone)
    container.querySelector('#amSearch')?.addEventListener('input', (e) => {
      searchMapel = e.target.value;
      const q = searchMapel.trim().toLowerCase();
      container.querySelectorAll('.data-table tbody tr').forEach((tr) => {
        const txt = (tr.textContent || '').toLowerCase();
        tr.style.display = !q || txt.includes(q) ? '' : 'none';
      });
    });
    container.querySelector('#amFilterStatus')?.addEventListener('change', (e) => {
      filterStatus = e.target.value;
      rerender();
    });

    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = mapels.find((m) => m.id === btn.dataset.edit);
        if (row) openMapelModal(row, rerender, { showGuruPicker: true });
      });
    });

    container.querySelectorAll('[data-toggle]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = mapels.find((m) => m.id === btn.dataset.toggle);
        if (!row) return;
        const nextStatus = row.status === 'Arsip' ? 'Aktif' : 'Arsip';
        update('mapel', row.id, { status: nextStatus });
        toast(`${row.namaMapel} diubah menjadi ${nextStatus}.`, 'info');
        rerender();
      });
    });

    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = mapels.find((m) => m.id === btn.dataset.del);
        if (!row) return;
        const ok = await confirmDialog({
          title: 'Hapus Mata Pelajaran',
          message: `Yakin ingin menghapus "${row.namaMapel}" beserta seluruh perangkat ajarnya?`,
          confirmLabel: 'Hapus',
          danger: true
        });
        if (!ok) return;
        remove('mapel', row.id);
        toast('Mata pelajaran dihapus.', 'info');
        rerender();
      });
    });

    // Bind Tab Mapel Tambahan Opsional (Database)
    container.querySelector('#amtSearch')?.addEventListener('input', (e) => {
      searchTambahan = e.target.value;
      const q = searchTambahan.trim().toLowerCase();
      container.querySelectorAll('.data-table tbody tr').forEach((tr) => {
        const txt = (tr.textContent || '').toLowerCase();
        tr.style.display = !q || txt.includes(q) ? '' : 'none';
      });
    });
    const addTambahanHandler = () => openMapelTambahanModal(null, rerender);
    container.querySelector('#amtAddBtn')?.addEventListener('click', addTambahanHandler);
    container.querySelector('#amtEmptyAdd')?.addEventListener('click', addTambahanHandler);

    container.querySelectorAll('[data-amt-activate]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = tambahanList.find((t) => t.id === btn.dataset.amtActivate);
        if (!row) return;
        const created = insert('mapel', {
          kodeMapel: row.kodeMapel,
          namaMapel: row.namaMapel,
          fase: row.fase,
          kelas: row.kelas,
          daftarRombelJson: toJson([`${row.kelas}-1`]),
          jpPerMinggu: Number(row.jpPerMinggu) || 2,
          menitPerJp: Number(row.menitPerJp) || 45,
          kurikulum: row.kurikulum || 'Kurikulum Merdeka',
          status: 'Aktif',
          guruId: ''
        });
        setActiveMapelId(created.id);
        toast(`"${row.namaMapel}" diaktifkan ke daftar mata pelajaran.`, 'success');
        rerender();
      });
    });

    container.querySelectorAll('[data-amt-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = tambahanList.find((t) => t.id === btn.dataset.amtEdit);
        if (row) openMapelTambahanModal(row, rerender);
      });
    });

    container.querySelectorAll('[data-amt-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = tambahanList.find((t) => t.id === btn.dataset.amtDel);
        if (!row) return;
        const ok = await confirmDialog({
          title: 'Hapus Mapel Tambahan',
          message: `Hapus "${row.namaMapel}" dari katalog database mapel tambahan opsional?`,
          confirmLabel: 'Hapus',
          danger: true
        });
        if (!ok) return;
        remove('mapelTambahan', row.id);
        toast('Mapel tambahan dihapus dari database.', 'info');
        rerender();
      });
    });
  },

  renderDoc(state) {
    return identitasMod.renderDoc(state);
  }
};
