import { FASE_KELAS, PAPER_SIZES, TABLES } from '../config.js';
import { JENJANG_LIST, PRESET_MAPEL, RUMPUN_MAPEL } from '../cpReferensi.js';
import { buildPresetBundle } from '../presetBuilder.js';
import {
  cloneMapel,
  getActiveMapelId,
  getMeta,
  getState,
  insert,
  insertBundle,
  list,
  parseJson,
  remove,
  setActiveMapelId,
  setMeta,
  toJson,
  update
} from '../store.js';
import {
  compressImageToDataUrl,
  confirmDialog,
  createTagInput,
  debounce,
  escapeHtml,
  openModal,
  closeModal,
  promptDialog,
  toast
} from '../ui.js';
import { validasiNip, validasiNpsn } from '../validators.js';

let currentStep = 1;

const STEPS = [
  { num: 1, label: 'Instansi & Sekolah' },
  { num: 2, label: 'Pejabat & Guru' },
  { num: 3, label: 'Mata Pelajaran' },
  { num: 4, label: 'Pengaturan Dokumen' }
];

function provisionApeAndTpFromPreset(mapelRecord, preset, opts = {}) {
  if (!preset) return;
  const meta = getMeta();
  const bundle = buildPresetBundle(preset, {
    mapelRecord,
    tahunAjaran: meta.tahunAjaran || '2025/2026',
    deterministicIds: false
  });
  insertBundle({ ...bundle, mapel: null }, { activate: false, ...opts });
}

export function openPresetPackageModal(optsOrCb) {
  const opts = typeof optsOrCb === 'function' ? { onSaved: optsOrCb } : (optsOrCb || {});
  const { onSaved, showGuruPicker = false, defaultGuruId = '' } = opts;
  const gurus = list('guru').filter((g) => g.status !== 'Nonaktif');
  const existingMapels = list('mapel', { unscoped: true });
  const existingByKey = new Map(
    existingMapels.map((m) => [
      `${String(m.kodeMapel).toLowerCase()}|${String(m.kelas).toUpperCase()}`,
      m
    ])
  );

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info">
      <div>
        <strong>Katalog Lengkap Mapel SD, SMP, SMA &amp; SMK (${PRESET_MAPEL.length} Paket — CP Terbaru):</strong>
        Saring berdasarkan Jenjang, Rumpun, Fase/Kelas, atau pencarian lalu centang mata pelajaran yang diampu. Seluruh perangkat Semester 1–2 terisi otomatis sesuai BSKAP No. 046/H/KR/2025 (termasuk Lampiran III SMK), Permendikdasmen No. 13/2025 (KKA), dan Kepka BKPDM No. 020/2026 (PAI).
      </div>
    </div>
    <div class="grid-2 mb-12" style="gap:8px">
      <div class="field" style="margin:0">
        <label for="pmSearch" style="font-size:12px">Cari Mata Pelajaran</label>
        <input class="input input-sm" id="pmSearch" placeholder="Ketik: Matematika, IPAS, TJKT, PPLG, Kuliner..." />
      </div>
      <div class="field" style="margin:0">
        <label for="pmJenjang" style="font-size:12px">Filter Jenjang</label>
        <select class="select input-sm" id="pmJenjang">
          <option value="">Semua Jenjang (SD, SMP, SMA, SMK)</option>
          ${JENJANG_LIST.map((j) => `<option value="${escapeHtml(j.id)}">${escapeHtml(j.label)}</option>`).join('')}
        </select>
      </div>
      <div class="field" style="margin:0">
        <label for="pmRumpun" style="font-size:12px">Filter Rumpun</label>
        <select class="select input-sm" id="pmRumpun">
          <option value="">Semua Rumpun (${PRESET_MAPEL.length} paket)</option>
          ${RUMPUN_MAPEL.map((r) => `<option value="${escapeHtml(r)}">${escapeHtml(r)}</option>`).join('')}
        </select>
      </div>
      <div class="field" style="margin:0">
        <label for="pmFase" style="font-size:12px">Filter Fase / Kelas</label>
        <select class="select input-sm" id="pmFase">
          <option value="">Semua Fase &amp; Kelas</option>
          <option value="A|1">SD · Fase A · Kelas 1</option>
          <option value="A|2">SD · Fase A · Kelas 2</option>
          <option value="B|3">SD · Fase B · Kelas 3</option>
          <option value="B|4">SD · Fase B · Kelas 4</option>
          <option value="C|5">SD · Fase C · Kelas 5</option>
          <option value="C|6">SD · Fase C · Kelas 6</option>
          <option value="D|VII">SMP · Fase D · Kelas VII</option>
          <option value="D|VIII">SMP · Fase D · Kelas VIII</option>
          <option value="D|IX">SMP · Fase D · Kelas IX</option>
          <option value="E|X">SMA/SMK · Fase E · Kelas X</option>
          <option value="F|XI">SMA/SMK · Fase F · Kelas XI</option>
          <option value="F|XII">SMA/SMK · Fase F · Kelas XII</option>
        </select>
      </div>
    </div>
    <div class="flex-between mb-12" style="gap:8px;flex-wrap:wrap">
      <div class="flex gap-8" style="align-items:center">
        <button type="button" class="btn btn-soft btn-xs" id="pmCheckVisible">Centang yang Tampil</button>
        <button type="button" class="btn btn-light btn-xs" id="pmClearAll">Kosongkan Pilihan</button>
      </div>
      <span class="badge badge-info" id="pmSelectedBadge">0 dipilih</span>
    </div>
    <div class="table-wrap mb-12" style="max-height:330px;overflow:auto">
      <table class="data-table">
        <thead>
          <tr>
            <th style="width:40px" class="text-center"><input type="checkbox" id="pmCheckAll" aria-label="Pilih semua paket yang tampil" /></th>
            <th>Mata Pelajaran &amp; Rumpun</th>
            <th>Fase / Kelas</th>
            <th>JP</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody id="pmTableBody">
          ${PRESET_MAPEL.map((p) => {
            const exist = existingByKey.get(`${p.kodeMapel.toLowerCase()}|${p.kelas.toUpperCase()}`);
            const isArchived = exist && exist.status === 'Arsip';
            const isActive = exist && !isArchived;
            const badge = !exist
              ? '<span class="badge badge-ok">Tersedia</span>'
              : isArchived
              ? '<span class="badge badge-warn">Arsip</span>'
              : '<span class="badge badge-muted">Sudah aktif</span>';
            const j = p.jenjang || 'SMA';
            return `
              <tr class="pm-row" data-search="${escapeHtml(`${p.namaMapel} ${p.kodeMapel} ${p.rumpun || ''} ${j}`.toLowerCase())}" data-jenjang="${escapeHtml(j)}" data-rumpun="${escapeHtml(p.rumpun || '')}" data-fk="${escapeHtml(`${p.fase}|${p.kelas}`)}">
                <td class="text-center">
                  <input type="checkbox" class="pm-check" value="${escapeHtml(p.key)}" ${isActive ? 'disabled title="Mata pelajaran ini sudah aktif"' : ''} />
                </td>
                <td>
                  <strong>${escapeHtml(p.namaMapel)}</strong>
                  <div class="muted" style="font-size:11.5px"><span class="badge badge-info" style="font-size:10px;padding:1px 6px;margin-right:4px">${escapeHtml(j)}</span>${escapeHtml(p.rumpun || 'Umum')} · ${escapeHtml(p.kurikulum)}</div>
                </td>
                <td>Fase ${escapeHtml(p.fase)} · Kls ${escapeHtml(p.kelas)}</td>
                <td>${p.jpPerMinggu} JP</td>
                <td>${badge}</td>
              </tr>
            `;
          }).join('')}
        </tbody>
      </table>
    </div>
    ${
      showGuruPicker
        ? `
          <div class="field mb-12">
            <label for="pmGuruAssign" style="font-size:12.5px">Tugaskan Paket Terpilih ke Guru Pengampu (Opsional)</label>
            <select class="select input-sm" id="pmGuruAssign">
              <option value="">-- Belum ditugaskan (dapat diatur nanti di Kelola Mapel) --</option>
              ${gurus
                .map(
                  (g) =>
                    `<option value="${escapeHtml(g.id)}" ${defaultGuruId === g.id ? 'selected' : ''}>${escapeHtml(g.nama)} (${escapeHtml(g.username)})</option>`
                )
                .join('')}
            </select>
          </div>
        `
        : ''
    }
    <label style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600;cursor:pointer">
      <input type="checkbox" id="pmAutoFill" checked />
      <span>Otomatis isi seluruh perangkat (APE, CP-TP-ATP, PROTA, PROMES, KKTP, Modul Ajar, LKPD &amp; Asesmen)</span>
    </label>
  `;

  const checkAll = wrap.querySelector('#pmCheckAll');
  const checks = () => Array.from(wrap.querySelectorAll('.pm-check'));
  const visibleRows = () => Array.from(wrap.querySelectorAll('.pm-row')).filter((tr) => tr.style.display !== 'none');
  const selectedBadge = wrap.querySelector('#pmSelectedBadge');
  const searchEl = wrap.querySelector('#pmSearch');
  const jenjangEl = wrap.querySelector('#pmJenjang');
  const rumpunEl = wrap.querySelector('#pmRumpun');
  const faseEl = wrap.querySelector('#pmFase');

  const syncSelectedCount = () => {
    const cnt = checks().filter((cb) => cb.checked).length;
    if (selectedBadge) selectedBadge.textContent = `${cnt} dipilih`;
    const visChecks = visibleRows().map((tr) => tr.querySelector('.pm-check')).filter((cb) => cb && !cb.disabled);
    if (checkAll) {
      checkAll.checked = visChecks.length > 0 && visChecks.every((cb) => cb.checked);
    }
  };

  const applyFilter = () => {
    const q = (searchEl?.value || '').trim().toLowerCase();
    const j = jenjangEl?.value || '';
    const r = rumpunEl?.value || '';
    const fk = faseEl?.value || '';
    wrap.querySelectorAll('.pm-row').forEach((tr) => {
      const okQ = !q || (tr.dataset.search || '').includes(q);
      const rowJ = tr.dataset.jenjang || 'SMA';
      const okJ = !j || rowJ === j || (j === 'SMK' && rowJ === 'SMA');
      const okR = !r || tr.dataset.rumpun === r;
      const okF = !fk || tr.dataset.fk === fk;
      tr.style.display = okQ && okJ && okR && okF ? '' : 'none';
    });
    syncSelectedCount();
  };

  searchEl?.addEventListener('input', applyFilter);
  jenjangEl?.addEventListener('change', applyFilter);
  rumpunEl?.addEventListener('change', applyFilter);
  faseEl?.addEventListener('change', applyFilter);
  checks().forEach((cb) => cb.addEventListener('change', syncSelectedCount));

  checkAll?.addEventListener('change', () => {
    visibleRows().forEach((tr) => {
      const cb = tr.querySelector('.pm-check');
      if (cb && !cb.disabled) cb.checked = checkAll.checked;
    });
    syncSelectedCount();
  });

  wrap.querySelector('#pmCheckVisible')?.addEventListener('click', () => {
    visibleRows().forEach((tr) => {
      const cb = tr.querySelector('.pm-check');
      if (cb && !cb.disabled) cb.checked = true;
    });
    syncSelectedCount();
  });

  wrap.querySelector('#pmClearAll')?.addEventListener('click', () => {
    checks().forEach((cb) => {
      cb.checked = false;
    });
    syncSelectedCount();
  });

  const btnApply = document.createElement('button');
  btnApply.type = 'button';
  btnApply.className = 'btn';
  btnApply.textContent = 'Tambahkan Paket Terpilih';
  btnApply.addEventListener('click', () => {
    const selectedKeys = checks()
      .filter((cb) => cb.checked)
      .map((cb) => cb.value);
    if (!selectedKeys.length) {
      toast('Pilih minimal satu mata pelajaran.', 'warn');
      return;
    }
    const autoFill = wrap.querySelector('#pmAutoFill')?.checked;
    const pickedGuruId = showGuruPicker ? (wrap.querySelector('#pmGuruAssign')?.value || '') : defaultGuruId;
    const meta = getMeta();
    let firstTargetId = '';
    let addedCount = 0;
    let reactivatedCount = 0;
    selectedKeys.forEach((key) => {
      const preset = PRESET_MAPEL.find((p) => p.key === key);
      if (!preset) return;
      const exist = existingByKey.get(`${preset.kodeMapel.toLowerCase()}|${preset.kelas.toUpperCase()}`);
      if (exist) {
        const patchExist = {};
        if (exist.status === 'Arsip') {
          patchExist.status = 'Aktif';
          reactivatedCount += 1;
        }
        if (pickedGuruId && !exist.guruId) {
          patchExist.guruId = pickedGuruId;
        }
        if (Object.keys(patchExist).length) update('mapel', exist.id, patchExist);
        if (!firstTargetId) firstTargetId = exist.id;
        return;
      }
      if (autoFill) {
        const bundle = buildPresetBundle(preset, {
          tahunAjaran: meta.tahunAjaran || '2025/2026',
          deterministicIds: false
        });
        if (pickedGuruId && bundle.mapel) bundle.mapel.guruId = pickedGuruId;
        const created = insertBundle(bundle, { activate: false, silent: true });
        if (created && !firstTargetId) firstTargetId = created.id;
      } else {
        const created = insert('mapel', {
          kodeMapel: preset.kodeMapel,
          namaMapel: preset.namaMapel,
          fase: preset.fase,
          kelas: preset.kelas,
          daftarRombelJson: toJson(preset.rombel),
          jpPerMinggu: preset.jpPerMinggu,
          menitPerJp: preset.menitPerJp,
          kurikulum: preset.kurikulum,
          status: 'Aktif',
          guruId: pickedGuruId
        });
        if (created && !firstTargetId) firstTargetId = created.id;
      }
      addedCount += 1;
    });
    if (firstTargetId) setActiveMapelId(firstTargetId);
    const parts = [];
    if (addedCount) parts.push(`${addedCount} mapel${autoFill ? ' beserta seluruh perangkat pembelajaran' : ''} ditambahkan`);
    if (reactivatedCount) parts.push(`${reactivatedCount} mapel diaktifkan kembali`);
    toast(`${parts.join(', ')}.`, 'success');
    closeModal();
    onSaved?.();
  });

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn btn-light';
  btnCancel.textContent = 'Batal';
  btnCancel.addEventListener('click', () => closeModal());

  openModal({
    title: 'Pilih Paket Mapel & Perangkat CP Terbaru',
    content: wrap,
    large: true,
    footerButtons: [btnCancel, btnApply]
  });
}

export function openMapelModal(existing, onSaved, opts = {}) {
  const { showGuruPicker = false, defaultGuruId = '' } = opts;
  const gurus = list('guru').filter((g) => g.status !== 'Nonaktif');
  const isEdit = Boolean(existing);
  let selectedPresetKey = '';
  const initialFase = FASE_KELAS[existing?.fase] ? existing.fase : 'E';
  const draft = {
    kodeMapel: existing?.kodeMapel || '',
    namaMapel: existing?.namaMapel || '',
    fase: initialFase,
    kelas: existing?.kelas || FASE_KELAS[initialFase]?.kelas?.[0] || 'X',
    rombel: parseJson(existing?.daftarRombelJson, []),
    jpPerMinggu: existing?.jpPerMinggu || 2,
    menitPerJp: existing?.menitPerJp || 45,
    kurikulum: existing?.kurikulum || 'Kurikulum Merdeka (Kepka BKPDM 020/2026)',
    status: existing?.status || 'Aktif',
    guruId: existing?.guruId ?? defaultGuruId ?? ''
  };

  const form = document.createElement('div');
  const faseOptions = Object.entries(FASE_KELAS)
    .map(([k, v]) => `<option value="${k}" ${draft.fase === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>`)
    .join('');

  const buildKelasOptions = (fase, selectedKelas) => {
    const baseList = FASE_KELAS[fase]?.kelas || ['X'];
    const listKelas =
      selectedKelas && !baseList.includes(selectedKelas) ? [...baseList, selectedKelas] : baseList;
    return listKelas
      .map((k) => `<option value="${escapeHtml(k)}" ${selectedKelas === k ? 'selected' : ''}>Kelas ${escapeHtml(k)}</option>`)
      .join('');
  };

  form.innerHTML = `
    ${
      !isEdit
        ? `
          <div class="alert alert-info" style="flex-direction:column;gap:8px">
            <div><strong>Isi Cepat dari Referensi Resmi (Opsional):</strong> Pilih paket SMA Fase E/F untuk mengisi otomatis seluruh kolom.</div>
            <select class="select input-sm" id="mPresetSelect">
              <option value="">-- Isi manual atau pilih paket mapel --</option>
              ${RUMPUN_MAPEL.map((r) => {
                const items = PRESET_MAPEL.filter((p) => p.rumpun === r);
                if (!items.length) return '';
                return `<optgroup label="${escapeHtml(r)}">${items
                  .map((p) => `<option value="${escapeHtml(p.key)}">${escapeHtml(p.label)}</option>`)
                  .join('')}</optgroup>`;
              }).join('')}
            </select>
            <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;cursor:pointer">
              <input type="checkbox" id="mAutoProvision" checked />
              <span>Isi otomatis seluruh perangkat (APE, CP-TP-ATP, PROTA, PROMES, KKTP, Modul Ajar, LKPD &amp; Asesmen) bila memilih paket resmi</span>
            </label>
          </div>
        `
        : ''
    }
    <div class="grid-2">
      <div class="field">
        <label for="mKode">Kode Mapel <span class="req">*</span></label>
        <input class="input" id="mKode" value="${escapeHtml(draft.kodeMapel)}" placeholder="Contoh: PAI-X atau PP-XI" />
      </div>
      <div class="field">
        <label for="mNama">Nama Mata Pelajaran <span class="req">*</span></label>
        <input class="input" id="mNama" value="${escapeHtml(draft.namaMapel)}" placeholder="Contoh: Pendidikan Agama Islam dan Budi Pekerti" />
      </div>
    </div>
    <div class="grid-2">
      <div class="field">
        <label for="mFase">Fase</label>
        <select class="select" id="mFase">${faseOptions}</select>
      </div>
      <div class="field">
        <label for="mKelas">Kelas</label>
        <select class="select" id="mKelas">${buildKelasOptions(draft.fase, draft.kelas)}</select>
      </div>
    </div>
    <div class="field">
      <label>Daftar Rombel / Kelas Paralel</label>
      <div id="mRombelHost"></div>
      <span class="field-hint">Ketik nama rombel (misal X-1) lalu tekan Enter.</span>
    </div>
    <div class="grid-3">
      <div class="field">
        <label for="mJp">JP per Minggu <span class="req">*</span></label>
        <input class="input" id="mJp" type="number" min="1" max="30" value="${escapeHtml(draft.jpPerMinggu)}" />
      </div>
      <div class="field">
        <label for="mMenit">Menit per JP</label>
        <input class="input" id="mMenit" type="number" min="20" max="90" value="${escapeHtml(draft.menitPerJp)}" />
      </div>
      <div class="field">
        <label for="mStatus">Status</label>
        <select class="select" id="mStatus">
          <option value="Aktif" ${draft.status === 'Aktif' ? 'selected' : ''}>Aktif</option>
          <option value="Arsip" ${draft.status === 'Arsip' ? 'selected' : ''}>Arsip</option>
        </select>
      </div>
    </div>
    <div class="field">
      <label for="mKurikulum">Kurikulum</label>
      <input class="input" id="mKurikulum" value="${escapeHtml(draft.kurikulum)}" />
    </div>
    ${
      showGuruPicker
        ? `
          <div class="field">
            <label for="mGuruId">Guru Pengampu</label>
            <select class="select" id="mGuruId">
              <option value="">-- Belum ditugaskan --</option>
              ${gurus
                .map(
                  (g) =>
                    `<option value="${escapeHtml(g.id)}" ${draft.guruId === g.id ? 'selected' : ''}>${escapeHtml(g.nama)} (${escapeHtml(g.username)})</option>`
                )
                .join('')}
            </select>
          </div>
        `
        : ''
    }
  `;

  const rombelHost = form.querySelector('#mRombelHost');
  const renderRombelTagInput = () => {
    rombelHost.innerHTML = '';
    rombelHost.appendChild(
      createTagInput({
        values: draft.rombel,
        hintText: 'Ketik rombel lalu Enter...',
        onChange: (vals) => {
          draft.rombel = vals;
        }
      })
    );
  };
  renderRombelTagInput();

  const faseSel = form.querySelector('#mFase');
  const kelasSel = form.querySelector('#mKelas');
  faseSel.addEventListener('change', () => {
    const f = faseSel.value;
    const defaultK = FASE_KELAS[f].kelas[0];
    kelasSel.innerHTML = buildKelasOptions(f, defaultK);
  });

  form.querySelector('#mPresetSelect')?.addEventListener('change', (e) => {
    selectedPresetKey = e.target.value;
    const preset = PRESET_MAPEL.find((p) => p.key === selectedPresetKey);
    if (!preset) return;
    form.querySelector('#mKode').value = preset.kodeMapel;
    form.querySelector('#mNama').value = preset.namaMapel;
    faseSel.value = preset.fase;
    kelasSel.innerHTML = buildKelasOptions(preset.fase, preset.kelas);
    kelasSel.value = preset.kelas;
    form.querySelector('#mJp').value = preset.jpPerMinggu;
    form.querySelector('#mMenit').value = preset.menitPerJp;
    form.querySelector('#mKurikulum').value = preset.kurikulum;
    draft.rombel = [...preset.rombel];
    renderRombelTagInput();
  });

  const btnSave = document.createElement('button');
  btnSave.type = 'button';
  btnSave.className = 'btn';
  btnSave.textContent = isEdit ? 'Simpan Perubahan' : 'Tambah Mapel';
  btnSave.addEventListener('click', () => {
    const kodeMapel = form.querySelector('#mKode').value.trim();
    const namaMapel = form.querySelector('#mNama').value.trim();
    const fase = faseSel.value;
    const kelas = kelasSel.value;
    const rawJp = Number(form.querySelector('#mJp').value);
    const jpPerMinggu = Number.isFinite(rawJp) ? Math.min(30, Math.round(rawJp)) : 0;
    const rawMenit = Number(form.querySelector('#mMenit').value);
    const menitPerJp = Number.isFinite(rawMenit) && rawMenit >= 15 ? Math.min(120, Math.round(rawMenit)) : 45;
    const status = form.querySelector('#mStatus').value;
    const kurikulum = form.querySelector('#mKurikulum').value.trim() || 'Kurikulum Merdeka';

    if (!kodeMapel || !namaMapel || jpPerMinggu < 1) {
      toast('Kode mapel, nama mapel, dan JP per minggu (minimal 1 JP) wajib diisi.', 'warn');
      return;
    }

    const payload = {
      kodeMapel,
      namaMapel,
      fase,
      kelas,
      daftarRombelJson: toJson(draft.rombel),
      jpPerMinggu,
      menitPerJp,
      kurikulum,
      status,
      guruId: showGuruPicker ? (form.querySelector('#mGuruId')?.value || '') : draft.guruId
    };

    if (isEdit) {
      update('mapel', existing.id, payload);
      toast('Mata pelajaran berhasil diperbarui.', 'success');
    } else {
      const created = insert('mapel', payload);
      const preset = PRESET_MAPEL.find((p) => p.key === selectedPresetKey);
      const shouldAuto = form.querySelector('#mAutoProvision')?.checked;
      if (preset && shouldAuto) {
        provisionApeAndTpFromPreset(created, preset);
        toast('Mata pelajaran beserta seluruh perangkat pembelajaran otomatis ditambahkan.', 'success');
      } else {
        toast('Mata pelajaran baru ditambahkan.', 'success');
      }
      setActiveMapelId(created.id);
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
    title: isEdit ? `Edit Mapel: ${existing.namaMapel}` : 'Tambah Mata Pelajaran',
    content: form,
    footerButtons: [btnCancel, btnSave]
  });
}

function bindLiveMetaInput(input, key, validator) {
  const errEl = input.parentElement?.querySelector('.field-error');
  const apply = debounce(() => {
    const val = input.value;
    if (validator) {
      const res = validator(val);
      input.classList.toggle('is-invalid', !res.valid);
      if (errEl) errEl.textContent = res.valid ? '' : res.message;
    }
    setMeta({ [key]: val });
  }, 250);
  input.addEventListener('input', apply);
}

export default {
  id: 'identitas',
  title: 'Identitas & Mapel',
  orientasi: 'portrait',

  render(container, { rerender }) {
    const meta = getMeta();
    const mapels = list('mapel');
    const activeMapelId = getActiveMapelId();

    const stepHeader = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Identitas Sekolah & Mata Pelajaran</h1>
          <p class="workspace-subtitle">Data induk global untuk kop surat, tanda tangan, dan relasi seluruh perangkat.</p>
        </div>
      </div>
      <div class="wizard-steps" role="tablist">
        ${STEPS.map(
          (s) => `
            <button type="button" class="wizard-step ${currentStep === s.num ? 'active' : ''}" data-step="${s.num}">
              <span class="wizard-step-num">${s.num}</span>
              <span>${escapeHtml(s.label)}</span>
            </button>
          `
        ).join('')}
      </div>
    `;

    let bodyHtml = '';

    if (currentStep === 1) {
      const npsnCheck = validasiNpsn(meta.npsn);
      bodyHtml = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">1. Data Instansi & Satuan Pendidikan</h3>
              <p class="card-subtitle">Ditampilkan otomatis pada kop surat setiap dokumen cetak.</p>
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="fInstansi">Instansi / Dinas Naungan</label>
              <input class="input" id="fInstansi" data-meta="instansi" value="${escapeHtml(meta.instansi)}" placeholder="Contoh: DINAS PENDIDIKAN KABUPATEN..." />
            </div>
            <div class="field">
              <label for="fSekolah">Nama Sekolah <span class="req">*</span></label>
              <input class="input" id="fSekolah" data-meta="namaSekolah" value="${escapeHtml(meta.namaSekolah)}" placeholder="Contoh: SMA NEGERI 1 SUKAMAJU" />
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="fNpsn">NPSN (8 digit)</label>
              <input class="input ${npsnCheck.valid ? '' : 'is-invalid'}" id="fNpsn" data-meta="npsn" value="${escapeHtml(meta.npsn)}" placeholder="20212345" />
              <span class="field-error">${escapeHtml(npsnCheck.message)}</span>
            </div>
            <div class="field">
              <label for="fTelepon">Telepon Sekolah</label>
              <input class="input" id="fTelepon" data-meta="telepon" value="${escapeHtml(meta.telepon)}" placeholder="(021) 555-0142" />
            </div>
          </div>
          <div class="field">
            <label for="fAlamat">Alamat Lengkap</label>
            <input class="input" id="fAlamat" data-meta="alamat" value="${escapeHtml(meta.alamat)}" placeholder="Jl. Pendidikan No. 12..." />
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="fEmail">Email Sekolah</label>
              <input class="input" id="fEmail" data-meta="email" value="${escapeHtml(meta.email)}" placeholder="info@sekolah.sch.id" />
            </div>
            <div class="field">
              <label for="fWebsite">Website</label>
              <input class="input" id="fWebsite" data-meta="website" value="${escapeHtml(meta.website)}" placeholder="https://sekolah.sch.id" />
            </div>
          </div>

          <div class="grid-2 mt-12">
            <div class="field">
              <label>Logo Instansi / Pemerintah Daerah (Kiri Kop)</label>
              <div class="logo-box">
                <div class="logo-thumb">
                  ${String(meta.logoInstansi || '').startsWith('data:image/') ? `<img src="${escapeHtml(meta.logoInstansi)}" alt="Logo Instansi" />` : 'Kosong'}
                </div>
                <div style="flex:1">
                  <input type="file" id="uploadLogoInstansi" accept="image/*" style="display:none" />
                  <div class="flex gap-8" style="flex-wrap:wrap">
                    <button type="button" class="btn btn-soft btn-sm" id="btnUploadInstansi">Unggah Logo</button>
                    ${meta.logoInstansi ? `<button type="button" class="btn btn-danger-outline btn-sm" id="btnHapusInstansi">Hapus</button>` : ''}
                  </div>
                  <div class="field-hint mt-12" style="margin-top:4px">Otomatis dikompres maks. 300px agar ringan.</div>
                </div>
              </div>
            </div>
            <div class="field">
              <label>Logo Sekolah (Kanan Kop)</label>
              <div class="logo-box">
                <div class="logo-thumb">
                  ${String(meta.logoSekolah || '').startsWith('data:image/') ? `<img src="${escapeHtml(meta.logoSekolah)}" alt="Logo Sekolah" />` : 'Kosong'}
                </div>
                <div style="flex:1">
                  <input type="file" id="uploadLogoSekolah" accept="image/*" style="display:none" />
                  <div class="flex gap-8" style="flex-wrap:wrap">
                    <button type="button" class="btn btn-soft btn-sm" id="btnUploadSekolah">Unggah Logo</button>
                    ${meta.logoSekolah ? `<button type="button" class="btn btn-danger-outline btn-sm" id="btnHapusSekolah">Hapus</button>` : ''}
                  </div>
                  <div class="field-hint" style="margin-top:4px">Format PNG transparan, JPG, atau SVG.</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      `;
    } else if (currentStep === 2) {
      const nipKepsekCheck = validasiNip(meta.nipKepsek);
      const nipGuruCheck = validasiNip(meta.nipGuru);
      bodyHtml = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">2. Pejabat Penandatangan & Data Guru</h3>
              <p class="card-subtitle">Digunakan otomatis pada blok pengesahan Kepala Sekolah dan Guru.</p>
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="fKepsek">Nama Kepala Sekolah <span class="req">*</span></label>
              <input class="input" id="fKepsek" data-meta="namaKepsek" value="${escapeHtml(meta.namaKepsek)}" placeholder="Nama lengkap beserta gelar" />
            </div>
            <div class="field">
              <label for="fNipKepsek">NIP Kepala Sekolah</label>
              <input class="input ${nipKepsekCheck.valid ? '' : 'is-invalid'}" id="fNipKepsek" data-meta="nipKepsek" value="${escapeHtml(meta.nipKepsek)}" placeholder="18 digit tanpa spasi" />
              <span class="field-error">${escapeHtml(nipKepsekCheck.message)}</span>
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="fGuru">Nama Guru Mata Pelajaran <span class="req">*</span></label>
              <input class="input" id="fGuru" data-meta="namaGuru" value="${escapeHtml(meta.namaGuru)}" placeholder="Nama lengkap beserta gelar" />
            </div>
            <div class="field">
              <label for="fNipGuru">NIP Guru</label>
              <input class="input ${nipGuruCheck.valid ? '' : 'is-invalid'}" id="fNipGuru" data-meta="nipGuru" value="${escapeHtml(meta.nipGuru)}" placeholder="18 digit tanpa spasi" />
              <span class="field-error">${escapeHtml(nipGuruCheck.message)}</span>
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="fKota">Kota / Kabupaten Tanda Tangan</label>
              <input class="input" id="fKota" data-meta="kotaTtd" value="${escapeHtml(meta.kotaTtd)}" placeholder="Contoh: Sukamaju" />
            </div>
            <div class="field">
              <label for="fTa">Tahun Ajaran Aktif <span class="req">*</span></label>
              <input class="input" id="fTa" data-meta="tahunAjaran" value="${escapeHtml(meta.tahunAjaran)}" placeholder="2025/2026" />
            </div>
          </div>
        </div>
      `;
    } else if (currentStep === 3) {
      bodyHtml = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">3. Daftar Mata Pelajaran</h3>
              <p class="card-subtitle">Pilih mapel aktif di topbar atau duplikasi perangkat untuk kelas paralel/lintas tingkat.</p>
            </div>
            <div class="flex gap-8" style="flex-wrap:wrap">
              <button type="button" class="btn btn-soft btn-sm" id="btnPresetMapel">⚡ Pilih Paket Mapel Resmi</button>
              <button type="button" class="btn btn-sm" id="btnAddMapel">+ Tambah Mapel</button>
            </div>
          </div>
          ${
            mapels.length
              ? `
                <div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Kode</th>
                        <th>Mata Pelajaran</th>
                        <th>Fase / Kelas</th>
                        <th>Rombel</th>
                        <th>JP/Mg</th>
                        <th>Status</th>
                        <th class="text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody>
                      ${mapels
                        .map((m) => {
                          const rombels = parseJson(m.daftarRombelJson, []);
                          const isActive = m.id === activeMapelId;
                          return `
                            <tr>
                              <td><strong>${escapeHtml(m.kodeMapel)}</strong></td>
                              <td>
                                <div>${escapeHtml(m.namaMapel)}</div>
                                ${isActive ? '<span class="badge badge-info" style="margin-top:3px">Mapel Aktif</span>' : ''}
                              </td>
                              <td>Fase ${escapeHtml(m.fase)} · Kls ${escapeHtml(m.kelas)}</td>
                              <td>${rombels.length ? escapeHtml(rombels.join(', ')) : '<span class="muted">-</span>'}</td>
                              <td>${escapeHtml(m.jpPerMinggu)} JP</td>
                              <td><span class="badge ${m.status === 'Aktif' ? 'badge-ok' : 'badge-muted'}">${escapeHtml(m.status || 'Aktif')}</span></td>
                              <td class="text-right">
                                <div class="row-actions">
                                  ${!isActive ? `<button type="button" class="btn btn-light btn-xs" data-select-mapel="${escapeHtml(m.id)}">Pilih</button>` : ''}
                                  <button type="button" class="btn btn-light btn-xs" data-toggle-status="${escapeHtml(m.id)}">${m.status === 'Arsip' ? 'Aktifkan' : 'Arsipkan'}</button>
                                  <button type="button" class="btn btn-soft btn-xs" data-edit-mapel="${escapeHtml(m.id)}">Edit</button>
                                  <button type="button" class="btn btn-light btn-xs" data-clone-mapel="${escapeHtml(m.id)}" title="Duplikasi mapel beserta seluruh perangkatnya">Duplikasi</button>
                                  <button type="button" class="btn btn-danger-outline btn-xs" data-del-mapel="${escapeHtml(m.id)}">Hapus</button>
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
                  <h3>Belum ada mata pelajaran</h3>
                  <p>Klik "+ Tambah Mapel" untuk mendaftarkan mata pelajaran yang Anda ampu.</p>
                </div>
              `
          }
        </div>
      `;
    } else {
      bodyHtml = `
        <div class="card">
          <div class="card-header">
            <div>
              <h3 class="card-title">4. Pengaturan Dokumen Cetak Default</h3>
              <p class="card-subtitle">Berlaku sebagai bawaan awal sebelum Anda menyesuaikan per dokumen di panel pratinjau.</p>
            </div>
          </div>
          <div class="grid-2">
            <div class="field">
              <label for="fPaper">Ukuran Kertas Default</label>
              <select class="select" id="fPaper">
                ${Object.entries(PAPER_SIZES)
                  .map(([k, v]) => `<option value="${k}" ${meta.ukuranKertas === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>`)
                  .join('')}
              </select>
            </div>
            <div class="field">
              <label for="fOrientasi">Orientasi Default</label>
              <select class="select" id="fOrientasi">
                <option value="portrait" ${meta.orientasi === 'portrait' ? 'selected' : ''}>Portrait (Tegak)</option>
                <option value="landscape" ${meta.orientasi === 'landscape' ? 'selected' : ''}>Landscape (Mendatar)</option>
              </select>
            </div>
          </div>
        </div>
      `;
    }

    const footerHtml = `
      <div class="wizard-footer">
        <button type="button" class="btn btn-light" id="btnPrevStep" ${currentStep === 1 ? 'disabled' : ''}>← Sebelumnya</button>
        <span class="muted" style="font-size:12.5px">Langkah ${currentStep} dari ${STEPS.length}</span>
        <button type="button" class="btn" id="btnNextStep" ${currentStep === STEPS.length ? 'disabled' : ''}>Berikutnya →</button>
      </div>
    `;

    container.innerHTML = stepHeader + bodyHtml + footerHtml;

    // Navigasi langkah
    container.querySelectorAll('.wizard-step').forEach((btn) => {
      btn.addEventListener('click', () => {
        currentStep = Number(btn.dataset.step);
        rerender();
      });
    });
    container.querySelector('#btnPrevStep')?.addEventListener('click', () => {
      if (currentStep > 1) {
        currentStep -= 1;
        rerender();
      }
    });
    container.querySelector('#btnNextStep')?.addEventListener('click', () => {
      if (currentStep < STEPS.length) {
        currentStep += 1;
        rerender();
      }
    });

    // Bind live meta inputs
    container.querySelectorAll('[data-meta]').forEach((input) => {
      const key = input.dataset.meta;
      let validator = null;
      if (key === 'npsn') validator = validasiNpsn;
      if (key === 'nipKepsek' || key === 'nipGuru') validator = validasiNip;
      bindLiveMetaInput(input, key, validator);
    });

    // Upload logo
    const bindLogoUpload = (btnId, fileId, hapusId, metaKey) => {
      const fileEl = container.querySelector(`#${fileId}`);
      container.querySelector(`#${btnId}`)?.addEventListener('click', () => fileEl?.click());
      fileEl?.addEventListener('change', async () => {
        const file = fileEl.files?.[0];
        if (!file) return;
        try {
          const dataUrl = await compressImageToDataUrl(file, 300);
          setMeta({ [metaKey]: dataUrl });
          toast('Logo berhasil diperbarui.', 'success');
          rerender();
        } catch (err) {
          toast(err.message || 'Gagal mengunggah logo.', 'error');
        }
      });
      container.querySelector(`#${hapusId}`)?.addEventListener('click', () => {
        setMeta({ [metaKey]: '' });
        toast('Logo dihapus.', 'info');
        rerender();
      });
    };
    bindLogoUpload('btnUploadInstansi', 'uploadLogoInstansi', 'btnHapusInstansi', 'logoInstansi');
    bindLogoUpload('btnUploadSekolah', 'uploadLogoSekolah', 'btnHapusSekolah', 'logoSekolah');

    // Mapel actions
    container.querySelector('#btnPresetMapel')?.addEventListener('click', () => {
      openPresetPackageModal(rerender);
    });
    container.querySelector('#btnAddMapel')?.addEventListener('click', () => {
      openMapelModal(null, rerender);
    });
    container.querySelectorAll('[data-select-mapel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setActiveMapelId(btn.dataset.selectMapel);
      });
    });
    container.querySelectorAll('[data-toggle-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = mapels.find((m) => m.id === btn.dataset.toggleStatus);
        if (!row) return;
        const nextStatus = row.status === 'Arsip' ? 'Aktif' : 'Arsip';
        update('mapel', row.id, { status: nextStatus });
        toast(`${row.namaMapel} (${row.kelas}) diubah menjadi ${nextStatus}.`, 'info');
        rerender();
      });
    });
    container.querySelectorAll('[data-edit-mapel]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = mapels.find((m) => m.id === btn.dataset.editMapel);
        if (row) openMapelModal(row, rerender);
      });
    });
    container.querySelectorAll('[data-clone-mapel]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const src = mapels.find((m) => m.id === btn.dataset.cloneMapel);
        if (!src) return;
        const newLabel = await promptDialog({
          title: `Duplikasi Perangkat: ${src.namaMapel}`,
          label: 'Masukkan Kelas atau Nama Rombel Baru',
          defaultValue: src.kelas,
          hint: 'Seluruh perangkat (APE, CP-TP-ATP, PROTA, PROMES, KKTP, Modul, LKPD, & Asesmen) akan ikut disalin.',
          confirmLabel: 'Duplikasi'
        });
        if (newLabel === null) return;
        const cleanLabel = newLabel.trim() || src.kelas;
        const allValidGrades = new Set(Object.values(FASE_KELAS).flatMap((f) => f.kelas.map((k) => k.toUpperCase())));
        const isStandardGrade = allValidGrades.has(cleanLabel.toUpperCase());
        const targetKelas = isStandardGrade ? cleanLabel.toUpperCase() : src.kelas;
        const overrides = {
          namaMapel: `${src.namaMapel} (${cleanLabel})`,
          kelas: targetKelas
        };
        if (!isStandardGrade) {
          overrides.daftarRombelJson = toJson([cleanLabel]);
        }
        cloneMapel(src.id, overrides);
        toast('Mata pelajaran beserta perangkat turunannya berhasil diduplikasi.', 'success');
      });
    });
    container.querySelectorAll('[data-del-mapel]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = mapels.find((m) => m.id === btn.dataset.delMapel);
        if (!row) return;
        const ok = await confirmDialog({
          title: 'Hapus Mata Pelajaran',
          message: `Yakin ingin menghapus "${row.namaMapel}"? Data akan ditandai terhapus (soft delete).`,
          confirmLabel: 'Hapus',
          danger: true
        });
        if (!ok) return;
        remove('mapel', row.id);
        toast('Mata pelajaran dihapus.', 'info');
        rerender();
      });
    });

    // Pengaturan dokumen
    container.querySelector('#fPaper')?.addEventListener('change', (e) => {
      setMeta({ ukuranKertas: e.target.value });
      toast(`Ukuran kertas default diatur ke ${e.target.value}.`, 'success');
    });
    container.querySelector('#fOrientasi')?.addEventListener('change', (e) => {
      setMeta({ orientasi: e.target.value });
      toast('Orientasi default diperbarui.', 'success');
    });
  },

  renderDoc(state) {
    const meta = state._meta || {};
    const mapels = (state.mapel || []).filter((m) => !m.isDeleted);
    const gurus = new Map(
      (state.guru || []).filter((g) => !g.isDeleted).map((g) => [g.id, g])
    );

    return `
      <div class="doc-title">
        <h2>Profil Kerja &amp; Identitas Perangkat Pembelajaran</h2>
        <p>Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')}</p>
      </div>

      <h3 class="doc-section-title">A. Identitas Satuan Pendidikan dan Pendidik</h3>
      <table class="doc-meta-table">
        <tr><td style="width:32%">Instansi / Dinas</td><td style="width:14px">:</td><td>${escapeHtml(meta.instansi || '-')}</td></tr>
        <tr><td>Nama Sekolah</td><td>:</td><td><strong>${escapeHtml(meta.namaSekolah || '-')}</strong></td></tr>
        <tr><td>NPSN</td><td>:</td><td>${escapeHtml(meta.npsn || '-')}</td></tr>
        <tr><td>Alamat Sekolah</td><td>:</td><td>${escapeHtml(meta.alamat || '-')}</td></tr>
        <tr><td>Kontak / Website</td><td>:</td><td>${escapeHtml([meta.telepon, meta.email, meta.website].filter(Boolean).join(' · ') || '-')}</td></tr>
        <tr><td>Kepala Sekolah</td><td>:</td><td>${escapeHtml(meta.namaKepsek || '-')} ${meta.nipKepsek ? `(NIP. ${escapeHtml(meta.nipKepsek)})` : ''}</td></tr>
        <tr><td>Guru Mata Pelajaran</td><td>:</td><td>${escapeHtml(meta.namaGuru || '-')} ${meta.nipGuru ? `(NIP. ${escapeHtml(meta.nipGuru)})` : ''}</td></tr>
      </table>

      <h3 class="doc-section-title">B. Daftar Mata Pelajaran &amp; Guru Pengampu</h3>
      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:34px">No</th>
            <th>Kode</th>
            <th>Mata Pelajaran</th>
            <th>Fase / Kelas</th>
            <th>Guru Pengampu</th>
            <th>JP/Minggu</th>
            <th>Kurikulum</th>
          </tr>
        </thead>
        <tbody>
          ${
            (() => {
              const activeOnly = mapels.filter((m) => m.status !== 'Arsip');
              const shownMapels = activeOnly.length ? activeOnly : mapels;
              return shownMapels.length
                ? shownMapels
                    .map((m, i) => {
                      const rombel = parseJson(m.daftarRombelJson, []);
                      const gName = (m.guruId && gurus.get(m.guruId)?.nama) || '-';
                      return `
                        <tr>
                          <td class="num">${i + 1}</td>
                          <td>${escapeHtml(m.kodeMapel)}</td>
                          <td>${escapeHtml(m.namaMapel)}${rombel.length ? `<br/><small>Rombel: ${escapeHtml(rombel.join(', '))}</small>` : ''}</td>
                          <td class="num">Fase ${escapeHtml(m.fase)} / ${escapeHtml(m.kelas)}</td>
                          <td>${escapeHtml(gName)}</td>
                          <td class="num">${escapeHtml(m.jpPerMinggu)} JP (@${escapeHtml(m.menitPerJp || 45)}&apos;)</td>
                          <td>${escapeHtml(m.kurikulum || 'Kurikulum Merdeka')}</td>
                        </tr>
                      `;
                    })
                    .join('')
                : '<tr><td colspan="7" class="num">Belum ada data mata pelajaran.</td></tr>';
            })()
          }
        </tbody>
      </table>
    `;
  }
};
