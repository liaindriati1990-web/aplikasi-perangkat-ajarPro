import { PENDEKATAN_KKTP } from '../config.js';
import { exportAnalisisKktpXlsx, exportKktpXlsx, runExportWithToast } from '../exporter.js';
import {
  analyzeNilaiKktp,
  buildTemplateNilaiCsv,
  formatRowsToCsvText,
  getSampleNilaiRows,
  parseNilaiCsv
} from '../kktpAnalyzer.js';
import {
  cloneRecord,
  getActiveMapelId,
  getMeta,
  getUi,
  insert,
  list,
  parseJson,
  remove,
  setUi,
  toJson,
  update
} from '../store.js';
import {
  closeModal,
  confirmDialog,
  debounce,
  escapeHtml,
  openModal,
  toast
} from '../ui.js';
import {
  buildDefaultInterval,
  buildDefaultKktpForTp
} from '../tahap2Builder.js';

let filterSemester = 'all';
let activeSubTab = 'kriteria'; // 'kriteria' | 'analisis'

function getSavedAnalisisState(mapelId, stateInput = null) {
  const ui = stateInput ? stateInput._ui || {} : getUi() || {};
  const byMapel = ui.analisisKktpByMapel || {};
  return byMapel[mapelId] || { tpId: '', rombel: '', csvText: '' };
}

function saveAnalisisState(mapelId, patch) {
  const ui = getUi() || {};
  const byMapel = { ...(ui.analisisKktpByMapel || {}) };
  byMapel[mapelId] = { ...(byMapel[mapelId] || { tpId: '', rombel: '', csvText: '' }), ...patch };
  setUi({ analisisKktpByMapel: byMapel });
}

const PENDEKATAN_LABEL = Object.fromEntries(
  PENDEKATAN_KKTP.map((p) => [p.value, p.label])
);

function getOrderedTps(mapelId) {
  return list('cpTpAtp', { where: { mapelId } }).sort((a, b) => {
    const sDiff = Number(a.semester || 0) - Number(b.semester || 0);
    if (sDiff !== 0) return sDiff;
    return Number(a.urutan || 0) - Number(b.urutan || 0);
  });
}

function openBatchKktpModal({ tps, existingKktps, onSaved }) {
  const coveredIds = new Set(existingKktps.map((k) => k.tpId));
  const missingCount = tps.filter((t) => !coveredIds.has(t.id)).length;

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info">
      <div>
        <strong>Generator Template Pintar KKTP:</strong>
        Sistem menyusun kriteria rubrik, skala interval nilai, dan deskripsi kriteria secara kontekstual sesuai elemen PAIBP / Pendidikan Pancasila untuk setiap TP.
        Ditemukan <strong>${tps.length} TP</strong> (${missingCount} belum memiliki KKTP).
      </div>
    </div>
    <div class="grid-2">
      <div class="field">
        <label for="bkPendekatan">Pendekatan Bawaan</label>
        <select class="select" id="bkPendekatan">
          ${PENDEKATAN_KKTP.map((p) => `<option value="${escapeHtml(p.value)}">${escapeHtml(p.label)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="bkBatas">Batas Ketercapaian / Tuntas (0–100)</label>
        <input class="input" id="bkBatas" type="number" min="50" max="95" value="75" />
      </div>
    </div>
    <div class="field">
      <label style="justify-content:flex-start;cursor:pointer">
        <input type="checkbox" id="bkReplace" ${missingCount === 0 ? 'checked' : ''} />
        <span>Timpa KKTP yang sudah ada (jika tidak dicentang, hanya buat untuk TP yang belum punya KKTP)</span>
      </label>
    </div>
  `;

  const btnRun = document.createElement('button');
  btnRun.type = 'button';
  btnRun.className = 'btn';
  btnRun.textContent = 'Buat KKTP Otomatis';
  btnRun.addEventListener('click', () => {
    const pendekatan = wrap.querySelector('#bkPendekatan').value;
    const batasTuntas = Math.min(95, Math.max(50, Number(wrap.querySelector('#bkBatas').value) || 75));
    const replaceAll = Boolean(wrap.querySelector('#bkReplace')?.checked);

    if (replaceAll) {
      existingKktps.forEach((k) => remove('kktp', k.id));
    }

    let createdCount = 0;
    tps.forEach((tp) => {
      if (!replaceAll && coveredIds.has(tp.id)) return;
      insert('kktp', buildDefaultKktpForTp(tp, { pendekatan, batasTuntas }));
      createdCount += 1;
    });

    if (createdCount === 0) {
      toast('Seluruh TP sudah memiliki KKTP. Centang "Timpa" jika ingin membuat ulang.', 'info');
    } else {
      toast(`${createdCount} KKTP kontekstual berhasil dibuat.`, 'success');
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
    title: 'Buat KKTP Otomatis dari Daftar TP',
    content: wrap,
    footerButtons: [btnCancel, btnRun]
  });
}

function openKktpModal({ mapel, tps, allKktps = [], existing, onSaved }) {
  const isEdit = Boolean(existing);
  const coveredTpIds = new Set((allKktps || []).map((k) => k.tpId));
  const firstTp = existing
    ? tps.find((t) => t.id === existing.tpId) || tps[0]
    : tps.find((t) => !coveredTpIds.has(t.id)) || tps[0];

  if (!firstTp) {
    toast('Tambahkan Tujuan Pembelajaran di menu CP-TP-ATP terlebih dahulu.', 'warn');
    return;
  }

  const baseDraft = existing ? null : buildDefaultKktpForTp(firstTp, { pendekatan: 'rubrik', batasTuntas: 75 });
  const draft = {
    tpId: existing?.tpId || firstTp.id,
    pendekatan: existing?.pendekatan || 'rubrik',
    batasTuntas: Number(existing?.batasTuntas) || 75,
    skalaInterval: parseJson(existing?.skalaIntervalJson || baseDraft.skalaIntervalJson, buildDefaultInterval(75)),
    rubrik: parseJson(existing?.rubrikKriteriaJson || baseDraft.rubrikKriteriaJson, []),
    deskripsi: parseJson(existing?.deskripsiKriteriaJson || baseDraft.deskripsiKriteriaJson, [])
  };

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="field">
      <label for="kkTp">Tujuan Pembelajaran (TP) <span class="req">*</span></label>
      <select class="select" id="kkTp" ${isEdit ? 'disabled' : ''}>
        ${tps
          .map(
            (t) => `<option value="${escapeHtml(t.id)}" ${draft.tpId === t.id ? 'selected' : ''}>[S${escapeHtml(t.semester)} · ${escapeHtml(t.kodeTp)}] ${escapeHtml(t.elemen)} — ${escapeHtml(t.lingkupMateri)}</option>`
          )
          .join('')}
      </select>
      <div class="field-hint" id="kkTpRumusan">${escapeHtml(firstTp.rumusanTp)}</div>
    </div>

    <div class="grid-3">
      <div class="field">
        <label for="kkPendekatan">Pendekatan KKTP</label>
        <select class="select" id="kkPendekatan">
          ${PENDEKATAN_KKTP.map(
            (p) => `<option value="${escapeHtml(p.value)}" ${draft.pendekatan === p.value ? 'selected' : ''}>${escapeHtml(p.label)}</option>`
          ).join('')}
        </select>
      </div>
      <div class="field">
        <label for="kkBatas">Batas Tuntas (0–100)</label>
        <input class="input" id="kkBatas" type="number" min="50" max="95" value="${escapeHtml(draft.batasTuntas)}" />
      </div>
      <div class="field" style="justify-content:flex-end">
        <button type="button" class="btn btn-soft btn-sm" id="btnRefillKktp" style="margin-top:20px">↻ Template Kontekstual</button>
      </div>
    </div>

    <div id="kkEditorHost" class="mt-12"></div>
  `;

  const editorHost = wrap.querySelector('#kkEditorHost');
  const tpSel = wrap.querySelector('#kkTp');
  const pendSel = wrap.querySelector('#kkPendekatan');
  const batasInput = wrap.querySelector('#kkBatas');

  const syncRubrikFromDom = () => {
    const rows = [];
    editorHost.querySelectorAll('.kk-rub-row').forEach((el) => {
      rows.push({
        aspek: el.querySelector('.rk-aspek').value.trim(),
        baruBerkembang: el.querySelector('.rk-bb').value.trim(),
        layak: el.querySelector('.rk-ly').value.trim(),
        cakap: el.querySelector('.rk-ck').value.trim(),
        mahir: el.querySelector('.rk-mh').value.trim()
      });
    });
    if (rows.length || editorHost.querySelector('#kkRubWrap')) {
      draft.rubrik = rows;
    }
  };

  const syncIntervalFromDom = () => {
    const rows = [];
    editorHost.querySelectorAll('.kk-int-row').forEach((tr) => {
      rows.push({
        min: Number(tr.querySelector('.in-min').value) || 0,
        max: Number(tr.querySelector('.in-max').value) || 0,
        label: tr.querySelector('.in-label').value.trim(),
        tindakLanjut: tr.querySelector('.in-tindak').value.trim()
      });
    });
    if (rows.length) draft.skalaInterval = rows;
  };

  const syncDeskripsiFromDom = () => {
    const rows = [];
    editorHost.querySelectorAll('.kk-desk-row').forEach((tr, idx) => {
      rows.push({
        kriteria: tr.querySelector('.dk-text').value.trim(),
        memadai: Boolean(tr.querySelector('.dk-ok').checked),
        catatan: draft.deskripsi[idx]?.catatan || ''
      });
    });
    if (rows.length || editorHost.querySelector('#kkDeskWrap')) {
      draft.deskripsi = rows;
    }
  };

  const syncCurrentEditor = () => {
    syncRubrikFromDom();
    syncIntervalFromDom();
    syncDeskripsiFromDom();
  };

  const renderEditor = () => {
    const mode = pendSel.value;
    if (mode === 'rubrik') {
      editorHost.innerHTML = `
        <div id="kkRubWrap">
          <div class="flex-between mb-12">
            <strong>Kriteria Rubrik (4 Tingkat Penguasaan)</strong>
            <button type="button" class="btn btn-soft btn-xs" id="btnAddRubrik">+ Tambah Aspek</button>
          </div>
          ${draft.rubrik
            .map(
              (r, idx) => `
                <div class="kktp-grid-item kk-rub-row">
                  <div class="flex-between mb-12">
                    <input class="input input-sm rk-aspek" style="flex:1;font-weight:600" value="${escapeHtml(r.aspek)}" placeholder="Nama aspek / kriteria penilaian" />
                    <button type="button" class="btn btn-danger-outline btn-xs" data-del-rub="${idx}">Hapus</button>
                  </div>
                  <div class="grid-2">
                    <div>
                      <div class="kktp-level-hdr">Baru Berkembang</div>
                      <textarea class="textarea rk-bb" rows="2">${escapeHtml(r.baruBerkembang)}</textarea>
                    </div>
                    <div>
                      <div class="kktp-level-hdr">Layak</div>
                      <textarea class="textarea rk-ly" rows="2">${escapeHtml(r.layak)}</textarea>
                    </div>
                    <div>
                      <div class="kktp-level-hdr">Cakap</div>
                      <textarea class="textarea rk-ck" rows="2">${escapeHtml(r.cakap)}</textarea>
                    </div>
                    <div>
                      <div class="kktp-level-hdr">Mahir</div>
                      <textarea class="textarea rk-mh" rows="2">${escapeHtml(r.mahir)}</textarea>
                    </div>
                  </div>
                </div>
              `
            )
            .join('')}
        </div>
      `;
      editorHost.querySelector('#btnAddRubrik')?.addEventListener('click', () => {
        syncRubrikFromDom();
        draft.rubrik.push({
          aspek: 'Aspek Penilaian Baru',
          baruBerkembang: '',
          layak: '',
          cakap: '',
          mahir: ''
        });
        renderEditor();
      });
      editorHost.querySelectorAll('[data-del-rub]').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncRubrikFromDom();
          draft.rubrik.splice(Number(btn.dataset.delRub), 1);
          renderEditor();
        });
      });
    } else if (mode === 'interval') {
      editorHost.innerHTML = `
        <div class="flex-between mb-12">
          <strong>Skala Interval Nilai &amp; Tindak Lanjut</strong>
          <button type="button" class="btn btn-soft btn-xs" id="btnResetInterval">↻ Sesuaikan ke Batas Tuntas</button>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:74px" class="text-center">Min</th>
                <th style="width:74px" class="text-center">Maks</th>
                <th>Kategori / Keterangan</th>
                <th>Tindak Lanjut (Remedial / Pengayaan)</th>
              </tr>
            </thead>
            <tbody>
              ${draft.skalaInterval
                .map(
                  (it) => `
                    <tr class="kk-int-row">
                      <td class="text-center"><input type="number" class="input input-sm input-num in-min" min="0" max="100" value="${escapeHtml(it.min)}" /></td>
                      <td class="text-center"><input type="number" class="input input-sm input-num in-max" min="0" max="100" value="${escapeHtml(it.max)}" /></td>
                      <td><input type="text" class="input input-sm in-label" value="${escapeHtml(it.label)}" /></td>
                      <td><input type="text" class="input input-sm in-tindak" value="${escapeHtml(it.tindakLanjut)}" /></td>
                    </tr>
                  `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `;
      editorHost.querySelector('#btnResetInterval')?.addEventListener('click', () => {
        draft.batasTuntas = Math.min(95, Math.max(50, Number(batasInput.value) || 75));
        draft.skalaInterval = buildDefaultInterval(draft.batasTuntas);
        renderEditor();
      });
    } else {
      editorHost.innerHTML = `
        <div id="kkDeskWrap">
          <div class="flex-between mb-12">
            <strong>Daftar Kriteria Deskripsi (Memadai / Belum Memadai)</strong>
            <button type="button" class="btn btn-soft btn-xs" id="btnAddDesk">+ Tambah Kriteria</button>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Pernyataan Kriteria Ketercapaian</th>
                  <th style="width:110px" class="text-center">Target Default</th>
                  <th style="width:76px" class="text-right">Aksi</th>
                </tr>
              </thead>
              <tbody>
                ${draft.deskripsi
                  .map(
                    (d, idx) => `
                      <tr class="kk-desk-row">
                        <td><input type="text" class="input input-sm dk-text" value="${escapeHtml(d.kriteria)}" /></td>
                        <td class="text-center"><label style="font-size:12px"><input type="checkbox" class="dk-ok" ${d.memadai ? 'checked' : ''} /> Memadai</label></td>
                        <td class="text-right"><button type="button" class="btn btn-danger-outline btn-xs" data-del-desk="${idx}">Hapus</button></td>
                      </tr>
                    `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>
      `;
      editorHost.querySelector('#btnAddDesk')?.addEventListener('click', () => {
        syncDeskripsiFromDom();
        draft.deskripsi.push({ kriteria: 'Kriteria baru...', memadai: true, catatan: '' });
        renderEditor();
      });
      editorHost.querySelectorAll('[data-del-desk]').forEach((btn) => {
        btn.addEventListener('click', () => {
          syncDeskripsiFromDom();
          draft.deskripsi.splice(Number(btn.dataset.delDesk), 1);
          renderEditor();
        });
      });
    }
  };
  renderEditor();

  tpSel?.addEventListener('change', () => {
    const tp = tps.find((t) => t.id === tpSel.value);
    if (!tp) return;
    draft.tpId = tp.id;
    wrap.querySelector('#kkTpRumusan').textContent = tp.rumusanTp;
    if (!isEdit) {
      const fresh = buildDefaultKktpForTp(tp, {
        pendekatan: pendSel.value,
        batasTuntas: Number(batasInput.value) || 75
      });
      draft.skalaInterval = parseJson(fresh.skalaIntervalJson, []);
      draft.rubrik = parseJson(fresh.rubrikKriteriaJson, []);
      draft.deskripsi = parseJson(fresh.deskripsiKriteriaJson, []);
      renderEditor();
    }
  });

  pendSel?.addEventListener('change', () => {
    syncCurrentEditor();
    draft.pendekatan = pendSel.value;
    renderEditor();
  });

  wrap.querySelector('#btnRefillKktp')?.addEventListener('click', () => {
    const tp = tps.find((t) => t.id === (tpSel?.value || draft.tpId));
    if (!tp) return;
    const b = Math.min(95, Math.max(50, Number(batasInput.value) || 75));
    const fresh = buildDefaultKktpForTp(tp, { pendekatan: pendSel.value, batasTuntas: b });
    draft.skalaInterval = parseJson(fresh.skalaIntervalJson, []);
    draft.rubrik = parseJson(fresh.rubrikKriteriaJson, []);
    draft.deskripsi = parseJson(fresh.deskripsiKriteriaJson, []);
    renderEditor();
    toast('Template kontekstual diisi ulang sesuai elemen TP.', 'success');
  });

  const btnSave = document.createElement('button');
  btnSave.type = 'button';
  btnSave.className = 'btn';
  btnSave.textContent = isEdit ? 'Simpan Perubahan' : 'Simpan KKTP';
  btnSave.addEventListener('click', () => {
    syncCurrentEditor();
    const batasTuntas = Math.min(95, Math.max(50, Number(batasInput.value) || 75));
    const payload = {
      mapelId: mapel.id,
      tpId: draft.tpId,
      pendekatan: pendSel.value,
      batasTuntas,
      skalaIntervalJson: toJson(draft.skalaInterval),
      rubrikKriteriaJson: toJson(draft.rubrik),
      deskripsiKriteriaJson: toJson(draft.deskripsi)
    };

    if (isEdit) {
      update('kktp', existing.id, payload);
      toast('KKTP diperbarui.', 'success');
    } else {
      insert('kktp', payload);
      toast('KKTP berhasil ditambahkan.', 'success');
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
    title: isEdit ? `Edit KKTP (${firstTp.kodeTp})` : 'Tambah KKTP',
    content: wrap,
    large: true,
    footerButtons: [btnCancel, btnSave]
  });
}

const TIER_BADGE_CLS = {
  baru_berkembang: 'kktp-chip-bb',
  layak: 'kktp-chip-ly',
  cakap: 'kktp-chip-ck',
  mahir: 'kktp-chip-mh'
};

function resolveAnalisisContext(state, activeMapel) {
  const saved = getSavedAnalisisState(activeMapel.id, state);
  const allTps = (state.cpTpAtp || [])
    .filter((t) => !t.isDeleted && t.mapelId === activeMapel.id)
    .sort((a, b) => Number(a.semester) - Number(b.semester) || Number(a.urutan) - Number(b.urutan));
  const allKktps = (state.kktp || []).filter((k) => !k.isDeleted && k.mapelId === activeMapel.id);

  const selectedTp = allTps.find((t) => t.id === saved.tpId) || allTps[0] || null;
  const linkedKktp = selectedTp ? allKktps.find((k) => k.tpId === selectedTp.id) || null : allKktps[0] || null;
  const rombels = parseJson(activeMapel.daftarRombelJson, []);
  const rombelLabel = saved.rombel || rombels[0] || `Kelas ${activeMapel.kelas}`;

  const parsedRows = parseNilaiCsv(saved.csvText || '');
  const analysis = analyzeNilaiKktp(parsedRows, linkedKktp);

  return {
    saved,
    allTps,
    allKktps,
    selectedTp,
    linkedKktp,
    rombelLabel,
    parsedRows,
    analysis
  };
}

function renderAnalisisKetuntasanPanel(container, { activeMapel, rerender }) {
  const ctx = resolveAnalisisContext({ ...getMeta(), cpTpAtp: list('cpTpAtp'), kktp: list('kktp'), _ui: getUi() }, activeMapel);
  const { saved, allTps, selectedTp, linkedKktp, rombelLabel, analysis } = ctx;

  container.innerHTML = `
    <div class="workspace-header">
      <div>
        <h1 class="workspace-title">Analisis Ketuntasan KKTP &amp; Tindak Lanjut</h1>
        <p class="workspace-subtitle">
          Mapel: <strong>${escapeHtml(activeMapel.namaMapel)}</strong> (${escapeHtml(rombelLabel)})
          &nbsp;·&nbsp; <span class="badge badge-info">Batas Tuntas ≥ ${analysis.batasTuntas}</span>
          ${
            analysis.count
              ? `&nbsp;·&nbsp; <span class="badge ${analysis.isKlasikalTuntas ? 'badge-ok' : 'badge-warn'}">Ketuntasan Klasikal: ${analysis.pctTuntas}%</span>`
              : ''
          }
        </p>
      </div>
      <div class="workspace-actions" style="flex-wrap:wrap">
        <div class="tabs" role="tablist" aria-label="Mode halaman KKTP">
          <button type="button" class="tab-btn" data-kktp-tab="kriteria">📋 Kriteria KKTP</button>
          <button type="button" class="tab-btn active" data-kktp-tab="analisis">📈 Analisis Ketuntasan (CSV)</button>
        </div>
        <button type="button" class="btn btn-soft btn-sm" id="btnExpAnalisisXlsx" ${analysis.count ? '' : 'disabled'}>
          📊 Ekspor Laporan (.xlsx)
        </button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Impor Nilai Siswa (CSV / Excel / Google Forms)</h3>
          <p class="card-subtitle">Unggah berkas CSV atau tempel daftar <em>Nama;Nilai</em> untuk memetakan kelompok Remedial &amp; Pengayaan secara otomatis.</p>
        </div>
        <div class="flex gap-8" style="flex-wrap:wrap">
          <button type="button" class="btn btn-sm" id="btnPickNilaiCsv">📂 Impor CSV Nilai</button>
          <button type="button" class="btn btn-soft btn-sm" id="btnLoadSampleNilai">⚡ Muat Contoh 24 Siswa</button>
          <button type="button" class="btn btn-light btn-sm" id="btnDlTemplateCsv">⬇ Template CSV</button>
          ${analysis.count ? `<button type="button" class="btn btn-danger-outline btn-sm" id="btnClearNilai">🗑 Kosongkan</button>` : ''}
          <input type="file" id="fileNilaiCsv" accept=".csv,.tsv,.txt,text/csv" style="display:none" />
        </div>
      </div>

      <div class="grid-2">
        <div class="field">
          <label for="anTpSelect">Tujuan Pembelajaran (TP) &amp; Acuan KKTP</label>
          <select class="select" id="anTpSelect">
            ${
              allTps.length
                ? allTps
                    .map((t) => {
                      const kk = ctx.allKktps.find((x) => x.tpId === t.id);
                      return `<option value="${escapeHtml(t.id)}" ${selectedTp?.id === t.id ? 'selected' : ''}>[Smt ${escapeHtml(t.semester)} · ${escapeHtml(t.kodeTp)}] ${escapeHtml(t.lingkupMateri)} (Tuntas ≥ ${escapeHtml(kk?.batasTuntas || 75)})</option>`;
                    })
                    .join('')
                : '<option value="">-- Belum ada TP --</option>'
            }
          </select>
        </div>
        <div class="field">
          <label for="anRombel">Kelas / Rombel</label>
          <input class="input" id="anRombel" value="${escapeHtml(rombelLabel)}" placeholder="Contoh: X-1 / XII Merdeka 2" />
        </div>
      </div>

      <div class="field">
        <label for="anRawCsv">
          <span>Daftar Nilai Siswa (Format: <code>Nama Siswa;Nilai</code> atau tempel langsung 2 kolom dari Excel)</span>
          <span class="muted">${analysis.count} siswa terbaca</span>
        </label>
        <textarea class="textarea" id="anRawCsv" rows="4" placeholder="Contoh:&#10;Aditya Pratama;88&#10;Aisyah Nur Rahma;94&#10;Bagas Saputra;68">${escapeHtml(saved.csvText || '')}</textarea>
      </div>
    </div>

    ${
      analysis.count
        ? `
          <div class="card">
            <div class="card-header">
              <div>
                <h3 class="card-title">Ringkasan Hasil Analisis &amp; Rekomendasi Pedagogis</h3>
                <p class="card-subtitle">Acuan KKTP: Pendekatan ${escapeHtml(PENDEKATAN_LABEL[linkedKktp?.pendekatan] || 'Interval/Rubrik')} · Batas Ketuntasan ≥ ${analysis.batasTuntas}</p>
              </div>
              <span class="badge ${analysis.isKlasikalTuntas ? 'badge-ok' : 'badge-warn'}">
                ${analysis.isKlasikalTuntas ? '✓ Tuntas Klasikal (≥ 85%)' : '⚠ Perlu Penguatan Klasikal (< 85%)'}
              </span>
            </div>

            <div class="grid-4 mb-12">
              <div class="stat-box accent-blue">
                <div class="stat-label">Rata-Rata Kelas</div>
                <div class="stat-value">${analysis.avg}</div>
                <div class="stat-note">Rentang: ${analysis.min} – ${analysis.max}</div>
              </div>
              <div class="stat-box accent-green">
                <div class="stat-label">Ketuntasan Klasikal</div>
                <div class="stat-value">${analysis.pctTuntas}%</div>
                <div class="stat-note">${analysis.tuntasCount} dari ${analysis.count} siswa tuntas</div>
              </div>
              <div class="stat-box accent-indigo">
                <div class="stat-label">Kelompok Pengayaan</div>
                <div class="stat-value">${analysis.tiers.mahir + analysis.tiers.cakap} <span style="font-size:13px;font-weight:500">siswa</span></div>
                <div class="stat-note">${analysis.tiers.mahir} Mahir · ${analysis.tiers.cakap} Cakap</div>
              </div>
              <div class="stat-box accent-sky">
                <div class="stat-label">Kelompok Remedial</div>
                <div class="stat-value">${analysis.belumTuntasCount} <span style="font-size:13px;font-weight:500">siswa</span></div>
                <div class="stat-note">${analysis.tiers.baru_berkembang} Baru Berkembang · ${analysis.tiers.layak} Layak</div>
              </div>
            </div>

            <div class="kktp-dist-grid mb-12">
              <div class="stat-box" style="border-left:4px solid #dc2626">
                <div class="stat-label">Baru Berkembang</div>
                <div class="stat-value">${analysis.tiers.baru_berkembang}</div>
                <div class="stat-note">Remedial bimbingan intensif</div>
              </div>
              <div class="stat-box" style="border-left:4px solid #d97706">
                <div class="stat-label">Layak</div>
                <div class="stat-value">${analysis.tiers.layak}</div>
                <div class="stat-note">Remedial indikator &amp; tutor</div>
              </div>
              <div class="stat-box" style="border-left:4px solid #2563eb">
                <div class="stat-label">Cakap (Tuntas)</div>
                <div class="stat-value">${analysis.tiers.cakap}</div>
                <div class="stat-note">Penguatan kontekstual</div>
              </div>
              <div class="stat-box" style="border-left:4px solid #16a34a">
                <div class="stat-label">Mahir (Unggul)</div>
                <div class="stat-value">${analysis.tiers.mahir}</div>
                <div class="stat-note">Pengayaan HOTS / Tutor</div>
              </div>
            </div>

            <div class="alert ${analysis.isKlasikalTuntas ? 'alert-info' : 'alert-warn'}" style="margin-bottom:12px">
              <div><strong>Rekomendasi Tindak Lanjut Guru:</strong> ${escapeHtml(analysis.rekomendasiKlasikal)}</div>
            </div>

            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th style="width:44px">No</th>
                    <th>Nama Peserta Didik</th>
                    <th style="width:74px" class="text-center">Nilai</th>
                    <th style="width:140px">Kategori KKTP</th>
                    <th style="width:92px">Status</th>
                    <th>Program Tindak Lanjut (Remedial / Pengayaan)</th>
                  </tr>
                </thead>
                <tbody>
                  ${analysis.students
                    .map(
                      (s) => `
                        <tr>
                          <td>${s.no}</td>
                          <td><strong>${escapeHtml(s.nama)}</strong></td>
                          <td class="text-center"><strong>${s.nilai}</strong></td>
                          <td><span class="badge ${TIER_BADGE_CLS[s.tierKey] || 'badge-muted'}">${escapeHtml(s.kategori)}</span></td>
                          <td><span class="badge ${s.tuntas ? 'badge-ok' : 'badge-warn'}">${s.tuntas ? 'Tuntas' : 'Remedial'}</span></td>
                          <td style="font-size:12.5px">${escapeHtml(s.tindakLanjut)}</td>
                        </tr>
                      `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          </div>
        `
        : `
          <div class="empty-state">
            <h3>Belum Ada Data Nilai Siswa</h3>
            <p>Klik <strong>"⚡ Muat Contoh 24 Siswa"</strong> untuk mencoba simulasi instan, atau unggah berkas CSV hasil kuis Google Forms / Excel Anda.</p>
            <button type="button" class="btn" id="btnEmptySampleNilai">⚡ Muat Contoh 24 Siswa</button>
          </div>
        `
    }
  `;

  container.querySelectorAll('[data-kktp-tab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSubTab = btn.dataset.kktpTab;
      rerender();
    });
  });

  container.querySelector('#anTpSelect')?.addEventListener('change', (e) => {
    saveAnalisisState(activeMapel.id, { tpId: e.target.value });
    rerender();
  });

  const rombelIn = container.querySelector('#anRombel');
  rombelIn?.addEventListener(
    'input',
    debounce(() => {
      saveAnalisisState(activeMapel.id, { rombel: rombelIn.value.trim() });
    }, 250)
  );

  const rawIn = container.querySelector('#anRawCsv');
  rawIn?.addEventListener(
    'input',
    debounce(() => {
      const selStart = rawIn.selectionStart;
      const selEnd = rawIn.selectionEnd;
      const wasFocused = document.activeElement === rawIn;
      saveAnalisisState(activeMapel.id, { csvText: rawIn.value });
      rerender();
      if (wasFocused) {
        const nextIn = container.querySelector('#anRawCsv');
        if (nextIn) {
          nextIn.focus();
          if (typeof selStart === 'number' && typeof selEnd === 'number') {
            const len = nextIn.value.length;
            nextIn.setSelectionRange(Math.min(selStart, len), Math.min(selEnd, len));
          }
        }
      }
    }, 450)
  );

  const loadSample = () => {
    const csvText = formatRowsToCsvText(getSampleNilaiRows());
    saveAnalisisState(activeMapel.id, { csvText, tpId: selectedTp?.id || '' });
    toast('Contoh nilai 24 siswa berhasil dimuat dan dianalisis.', 'success');
    rerender();
  };
  container.querySelector('#btnLoadSampleNilai')?.addEventListener('click', loadSample);
  container.querySelector('#btnEmptySampleNilai')?.addEventListener('click', loadSample);

  container.querySelector('#btnClearNilai')?.addEventListener('click', async () => {
    const ok = await confirmDialog({
      title: 'Kosongkan Daftar Nilai',
      message: 'Hapus daftar nilai siswa pada simulasi/analisis KKTP mata pelajaran ini?',
      confirmLabel: 'Kosongkan',
      danger: true
    });
    if (!ok) return;
    saveAnalisisState(activeMapel.id, { csvText: '' });
    rerender();
  });

  container.querySelector('#btnDlTemplateCsv')?.addEventListener('click', () => {
    const liveRombel = container.querySelector('#anRombel')?.value.trim() || rombelLabel;
    const csv = buildTemplateNilaiCsv(liveRombel);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `template-nilai-kktp-${(activeMapel.kodeMapel || 'mapel').toLowerCase()}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Template CSV nilai diunduh.', 'success');
  });

  const fileIn = container.querySelector('#fileNilaiCsv');
  container.querySelector('#btnPickNilaiCsv')?.addEventListener('click', () => fileIn?.click());
  fileIn?.addEventListener('change', async () => {
    const f = fileIn.files?.[0];
    if (!f) return;
    if (f.size > 5 * 1024 * 1024) {
      toast('Ukuran berkas CSV terlalu besar (maksimal 5 MB).', 'error');
      fileIn.value = '';
      return;
    }
    try {
      const txt = await f.text();
      const rows = parseNilaiCsv(txt);
      if (!rows.length) {
        toast('Tidak ditemukan baris Nama & Nilai yang valid pada berkas CSV.', 'warn', 4500);
      } else {
        saveAnalisisState(activeMapel.id, { csvText: formatRowsToCsvText(rows) });
        toast(`${rows.length} nilai siswa berhasil diimpor dan dianalisis.`, 'success');
        rerender();
      }
    } catch {
      toast('Gagal membaca berkas CSV.', 'error');
    }
    fileIn.value = '';
  });

  container.querySelector('#btnExpAnalisisXlsx')?.addEventListener('click', () => {
    const liveRombel = container.querySelector('#anRombel')?.value.trim() || rombelLabel;
    runExportWithToast(
      () =>
        exportAnalisisKktpXlsx(activeMapel, {
          tp: selectedTp,
          kktp: linkedKktp,
          rombel: liveRombel,
          analysis
        }),
      'Mengekspor Laporan Analisis Ketuntasan KKTP (.xlsx)...'
    );
  });
}

function renderAnalisisDoc(state, activeMapel, meta) {
  const { selectedTp, rombelLabel, analysis } = resolveAnalisisContext(state, activeMapel);
  return `
    <div class="doc-title">
      <h2>Laporan Analisis Ketuntasan KKTP &amp; Program Tindak Lanjut</h2>
      <p>${escapeHtml(activeMapel.namaMapel)} · ${escapeHtml(rombelLabel)} · Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')}</p>
    </div>

    <table class="doc-meta-table">
      <tr><td style="width:22%">Mata Pelajaran</td><td style="width:10px">:</td><td><strong>${escapeHtml(activeMapel.namaMapel)}</strong></td><td style="width:22%">Batas Ketuntasan</td><td style="width:10px">:</td><td>≥ ${analysis.batasTuntas}</td></tr>
      <tr><td>Tujuan Pembelajaran</td><td>:</td><td colspan="4">${selectedTp ? `<strong>[${escapeHtml(selectedTp.kodeTp)}]</strong> ${escapeHtml(selectedTp.rumusanTp)}` : '-'}</td></tr>
    </table>

    <div class="doc-rekap-box">
      <table>
        <tr>
          <td><strong>Jumlah Peserta:</strong> ${analysis.count} siswa</td>
          <td><strong>Rata-Rata:</strong> ${analysis.avg} (${analysis.min}–${analysis.max})</td>
          <td><strong>Tuntas:</strong> ${analysis.tuntasCount} siswa (${analysis.pctTuntas}%)</td>
          <td><strong>Remedial:</strong> ${analysis.belumTuntasCount} siswa</td>
        </tr>
        <tr>
          <td colspan="4" style="padding-top:4px"><strong>Kesimpulan &amp; Tindak Lanjut Klasikal:</strong> ${escapeHtml(analysis.rekomendasiKlasikal)}</td>
        </tr>
      </table>
    </div>

    <table class="doc-table doc-table-compact">
      <thead>
        <tr>
          <th style="width:28px">No</th>
          <th style="width:24%">Nama Peserta Didik</th>
          <th style="width:46px">Nilai</th>
          <th style="width:16%">Kategori KKTP</th>
          <th style="width:12%">Status</th>
          <th>Rekomendasi Program Remedial / Pengayaan</th>
        </tr>
      </thead>
      <tbody>
        ${
          analysis.students.length
            ? analysis.students
                .map(
                  (s) => `
                    <tr>
                      <td class="num">${s.no}</td>
                      <td>${escapeHtml(s.nama)}</td>
                      <td class="num"><strong>${s.nilai}</strong></td>
                      <td class="num">${escapeHtml(s.kategori)}</td>
                      <td class="num">${s.tuntas ? 'Tuntas' : 'Remedial'}</td>
                      <td>${escapeHtml(s.tindakLanjut)}</td>
                    </tr>
                  `
                )
                .join('')
            : '<tr><td colspan="6" class="num">Belum ada data nilai siswa yang dimasukkan.</td></tr>'
        }
      </tbody>
    </table>
  `;
}

export default {
  id: 'kktp',
  title: 'KKTP (Kriteria Ketercapaian Tujuan Pembelajaran)',
  orientasi: 'landscape',

  render(container, { navigate, rerender }) {
    const mapels = list('mapel');
    const activeMapel = mapels.find((m) => m.id === getActiveMapelId()) || null;

    if (!activeMapel) {
      container.innerHTML = `
        <div class="workspace-header">
          <div>
            <h1 class="workspace-title">Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)</h1>
            <p class="workspace-subtitle">Susun rubrik, interval nilai, atau deskripsi kriteria untuk setiap TP.</p>
          </div>
        </div>
        <div class="empty-state">
          <h3>Belum Ada Mata Pelajaran Aktif</h3>
          <p>Hubungi Admin Sekolah untuk menugaskan mata pelajaran ke akun Anda, atau kembali ke Dashboard.</p>
          <button type="button" class="btn" id="kktpGoId">Kembali ke Dashboard</button>
        </div>
      `;
      container.querySelector('#kktpGoId')?.addEventListener('click', () => navigate('dashboard'));
      return;
    }

    const allTps = getOrderedTps(activeMapel.id);
    const tpMap = new Map(allTps.map((t) => [t.id, t]));
    const allKktps = list('kktp', { where: { mapelId: activeMapel.id } });

    if (activeSubTab === 'analisis') {
      renderAnalisisKetuntasanPanel(container, {
        activeMapel,
        allTps,
        allKktps,
        rerender
      });
      return;
    }

    const filtered = allKktps
      .filter((k) => {
        if (filterSemester === 'all') return true;
        const tp = tpMap.get(k.tpId);
        return tp && String(tp.semester) === filterSemester;
      })
      .sort((a, b) => {
        const ta = tpMap.get(a.tpId);
        const tb = tpMap.get(b.tpId);
        const sDiff = Number(ta?.semester || 0) - Number(tb?.semester || 0);
        if (sDiff !== 0) return sDiff;
        return Number(ta?.urutan || 0) - Number(tb?.urutan || 0);
      });

    const coveredCount = allTps.filter((t) => allKktps.some((k) => k.tpId === t.id)).length;
    const progressBadge =
      allTps.length === 0
        ? '<span class="badge badge-muted">Belum ada TP</span>'
        : coveredCount === allTps.length
        ? `<span class="badge badge-ok">✓ Lengkap (${coveredCount}/${allTps.length} TP)</span>`
        : `<span class="badge badge-warn">⚠ ${coveredCount}/${allTps.length} TP memiliki KKTP</span>`;

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">KKTP</h1>
          <p class="workspace-subtitle">
            Mapel: <strong>${escapeHtml(activeMapel.namaMapel)}</strong> (Kelas ${escapeHtml(activeMapel.kelas)})
            &nbsp;·&nbsp; ${progressBadge}
          </p>
        </div>
        <div class="workspace-actions" style="flex-wrap:wrap">
          <div class="tabs" role="tablist" aria-label="Mode halaman KKTP">
            <button type="button" class="tab-btn ${activeSubTab === 'kriteria' ? 'active' : ''}" data-kktp-tab="kriteria">📋 Kriteria KKTP</button>
            <button type="button" class="tab-btn ${activeSubTab === 'analisis' ? 'active' : ''}" data-kktp-tab="analisis">📈 Analisis Ketuntasan (CSV)</button>
          </div>
          ${activeSubTab === 'kriteria' && filtered.length ? `<button type="button" class="btn btn-soft btn-sm" id="btnExportKktpXlsx">📊 Ekspor Excel (.xlsx)</button>` : ''}
          ${
            activeSubTab === 'kriteria'
              ? `
                <div class="tabs" role="tablist">
                  <button type="button" class="tab-btn ${filterSemester === 'all' ? 'active' : ''}" data-fsem="all">Semua</button>
                  <button type="button" class="tab-btn ${filterSemester === '1' ? 'active' : ''}" data-fsem="1">Sem 1</button>
                  <button type="button" class="tab-btn ${filterSemester === '2' ? 'active' : ''}" data-fsem="2">Sem 2</button>
                </div>
              `
              : ''
          }
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Daftar KKTP per Tujuan Pembelajaran</h3>
            <p class="card-subtitle">Mendukung 3 pendekatan resmi Kurikulum Merdeka: Rubrik, Interval Nilai, dan Deskripsi Kriteria.</p>
          </div>
          <div class="flex gap-8" style="flex-wrap:wrap">
            <button type="button" class="btn btn-soft btn-sm" id="btnBatchKktp" ${allTps.length ? '' : 'disabled'}>⚡ Buat KKTP Otomatis</button>
            <button type="button" class="btn btn-sm" id="btnAddKktp" ${allTps.length ? '' : 'disabled'}>+ Tambah KKTP</button>
          </div>
        </div>

        ${
          filtered.length
            ? filtered
                .map((k) => {
                  const tp = tpMap.get(k.tpId);
                  const rub = parseJson(k.rubrikKriteriaJson, []);
                  const intv = parseJson(k.skalaIntervalJson, []);
                  const desk = parseJson(k.deskripsiKriteriaJson, []);

                  let previewHtml = '';
                  if (k.pendekatan === 'rubrik') {
                    previewHtml = `
                      <div class="muted" style="font-size:12px;margin-top:6px">
                        <strong>${rub.length} Aspek Rubrik:</strong> ${escapeHtml(rub.map((r) => r.aspek).join(' · ') || '-')}
                      </div>
                      <div class="chip-group mt-12" style="margin-top:6px">
                        <span class="badge kktp-chip-bb">Baru Berkembang</span>
                        <span class="badge kktp-chip-ly">Layak</span>
                        <span class="badge kktp-chip-ck">Cakap (Tuntas)</span>
                        <span class="badge kktp-chip-mh">Mahir</span>
                      </div>
                    `;
                  } else if (k.pendekatan === 'interval') {
                    previewHtml = `
                      <div class="chip-group" style="margin-top:6px">
                        ${intv
                          .map(
                            (it, i) =>
                              `<span class="badge ${i < 2 ? 'badge-warn' : 'badge-ok'}">${escapeHtml(it.min)}–${escapeHtml(it.max)}%: ${escapeHtml(it.label)}</span>`
                          )
                          .join('')}
                      </div>
                    `;
                  } else {
                    previewHtml = `
                      <ul style="margin:6px 0 0 18px;padding:0;font-size:12.5px;color:var(--text-soft)">
                        ${desk.map((d) => `<li>${escapeHtml(d.kriteria)}</li>`).join('')}
                      </ul>
                    `;
                  }

                  return `
                    <div class="kktp-grid-item">
                      <div class="flex-between">
                        <div>
                          <span class="badge badge-info">Smt ${escapeHtml(tp?.semester || '-')} · TP ${escapeHtml(tp?.kodeTp || '?')}</span>
                          <span class="badge badge-muted">${escapeHtml(PENDEKATAN_LABEL[k.pendekatan] || k.pendekatan)}</span>
                          <span class="badge badge-ok">Tuntas ≥ ${escapeHtml(k.batasTuntas || 75)}</span>
                        </div>
                        <div class="row-actions">
                          <button type="button" class="btn btn-soft btn-xs" data-edit="${escapeHtml(k.id)}">Edit</button>
                          <button type="button" class="btn btn-light btn-xs" data-clone="${escapeHtml(k.id)}">Salin</button>
                          <button type="button" class="btn btn-danger-outline btn-xs" data-del="${escapeHtml(k.id)}">Hapus</button>
                        </div>
                      </div>
                      <div style="font-weight:600;margin-top:7px">${escapeHtml(tp?.elemen || '-')} — ${escapeHtml(tp?.lingkupMateri || 'TP tidak ditemukan')}</div>
                      <div class="muted" style="font-size:12.5px;margin-top:2px">${escapeHtml(tp?.rumusanTp || '')}</div>
                      ${previewHtml}
                    </div>
                  `;
                })
                .join('')
            : `
              <div class="empty-state">
                <h3>Belum Ada KKTP ${filterSemester !== 'all' ? `untuk Semester ${escapeHtml(filterSemester)}` : ''}</h3>
                <p>Klik "⚡ Buat KKTP Otomatis" agar sistem menyusun rubrik, skala interval, dan deskripsi sesuai karakteristik mata pelajaran.</p>
                ${
                  allTps.length
                    ? `<button type="button" class="btn" id="btnEmptyBatchKktp">⚡ Buat KKTP Otomatis</button>`
                    : `<button type="button" class="btn" id="btnGoTp">Buka CP-TP-ATP</button>`
                }
              </div>
            `
        }
      </div>
    `;

    container.querySelectorAll('[data-kktp-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSubTab = btn.dataset.kktpTab;
        rerender();
      });
    });

    container.querySelectorAll('[data-fsem]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterSemester = btn.dataset.fsem;
        rerender();
      });
    });

    const openBatch = () =>
      openBatchKktpModal({
        tps: allTps,
        existingKktps: allKktps,
        onSaved: rerender
      });
    container.querySelector('#btnBatchKktp')?.addEventListener('click', openBatch);
    container.querySelector('#btnEmptyBatchKktp')?.addEventListener('click', openBatch);
    container.querySelector('#btnExportKktpXlsx')?.addEventListener('click', () => {
      runExportWithToast(() => exportKktpXlsx(activeMapel, filterSemester), 'Mengekspor KKTP ke Excel (.xlsx)...');
    });
    container.querySelector('#btnGoTp')?.addEventListener('click', () => navigate('cptpatp'));

    container.querySelector('#btnAddKktp')?.addEventListener('click', () =>
      openKktpModal({
        mapel: activeMapel,
        tps: allTps,
        allKktps,
        existing: null,
        onSaved: rerender
      })
    );

    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = allKktps.find((k) => k.id === btn.dataset.edit);
        if (row) {
          openKktpModal({
            mapel: activeMapel,
            tps: allTps,
            allKktps,
            existing: row,
            onSaved: rerender
          });
        }
      });
    });

    container.querySelectorAll('[data-clone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = allKktps.find((k) => k.id === btn.dataset.clone);
        if (!row) return;
        cloneRecord('kktp', row.id);
        toast('KKTP disalin.', 'success');
        rerender();
      });
    });

    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = allKktps.find((k) => k.id === btn.dataset.del);
        if (!row) return;
        const ok = await confirmDialog({
          title: 'Hapus KKTP',
          message: 'Yakin ingin menghapus kriteria KKTP ini?',
          confirmLabel: 'Hapus',
          danger: true
        });
        if (!ok) return;
        remove('kktp', row.id);
        toast('KKTP dihapus.', 'info');
        rerender();
      });
    });
  },

  renderDoc(state) {
    const meta = state._meta || {};
    const mapels = (state.mapel || []).filter((m) => !m.isDeleted);
    const activeMapel = mapels.find((m) => m.id === state._ui?.activeMapelId) || mapels[0];
    if (!activeMapel) return null;

    if (activeSubTab === 'analisis') {
      return renderAnalisisDoc(state, activeMapel, meta);
    }

    const tpMap = new Map(
      (state.cpTpAtp || [])
        .filter((t) => !t.isDeleted && t.mapelId === activeMapel.id)
        .map((t) => [t.id, t])
    );

    const kktps = (state.kktp || [])
      .filter((k) => !k.isDeleted && k.mapelId === activeMapel.id)
      .filter((k) => {
        if (filterSemester === 'all') return true;
        const tp = tpMap.get(k.tpId);
        return tp && String(tp.semester) === filterSemester;
      })
      .sort((a, b) => {
        const ta = tpMap.get(a.tpId);
        const tb = tpMap.get(b.tpId);
        const sDiff = Number(ta?.semester || 0) - Number(tb?.semester || 0);
        if (sDiff !== 0) return sDiff;
        return Number(ta?.urutan || 0) - Number(tb?.urutan || 0);
      });

    const semText =
      filterSemester === 'all' ? 'Semester 1 & 2' : `Semester ${filterSemester}`;

    const blocks = kktps
      .map((k, idx) => {
        const tp = tpMap.get(k.tpId);
        const header = `
          <div style="font-size:9.8pt;margin-bottom:4px">
            <strong>${idx + 1}. TP ${escapeHtml(tp?.kodeTp || '-')} (Semester ${escapeHtml(tp?.semester || '-')}) — ${escapeHtml(tp?.elemen || '')}</strong>
            &nbsp;[Pendekatan: ${escapeHtml(PENDEKATAN_LABEL[k.pendekatan] || k.pendekatan)} · Batas Tuntas: ≥ ${escapeHtml(k.batasTuntas || 75)}]
            <div>${escapeHtml(tp?.rumusanTp || '')}</div>
          </div>
        `;

        if (k.pendekatan === 'rubrik') {
          const rub = parseJson(k.rubrikKriteriaJson, []);
          return `
            <div class="doc-kktp-block">
              ${header}
              <table class="doc-table doc-table-compact">
                <thead>
                  <tr>
                    <th style="width:18%">Aspek / Kriteria</th>
                    <th>Baru Berkembang</th>
                    <th>Layak</th>
                    <th>Cakap (Tuntas)</th>
                    <th>Mahir</th>
                  </tr>
                </thead>
                <tbody>
                  ${rub
                    .map(
                      (r) => `
                        <tr>
                          <td><strong>${escapeHtml(r.aspek)}</strong></td>
                          <td>${escapeHtml(r.baruBerkembang)}</td>
                          <td>${escapeHtml(r.layak)}</td>
                          <td>${escapeHtml(r.cakap)}</td>
                          <td>${escapeHtml(r.mahir)}</td>
                        </tr>
                      `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          `;
        }

        if (k.pendekatan === 'interval') {
          const intv = parseJson(k.skalaIntervalJson, []);
          return `
            <div class="doc-kktp-block">
              ${header}
              <table class="doc-table doc-table-compact">
                <thead>
                  <tr>
                    <th style="width:16%">Interval Nilai</th>
                    <th style="width:30%">Keterangan Ketercapaian</th>
                    <th>Tindak Lanjut</th>
                  </tr>
                </thead>
                <tbody>
                  ${intv
                    .map(
                      (it) => `
                        <tr>
                          <td class="num"><strong>${escapeHtml(it.min)} – ${escapeHtml(it.max)}%</strong></td>
                          <td>${escapeHtml(it.label)}</td>
                          <td>${escapeHtml(it.tindakLanjut)}</td>
                        </tr>
                      `
                    )
                    .join('')}
                </tbody>
              </table>
            </div>
          `;
        }

        const desk = parseJson(k.deskripsiKriteriaJson, []);
        return `
          <div class="doc-kktp-block">
            ${header}
            <table class="doc-table doc-table-compact">
              <thead>
                <tr>
                  <th style="width:32px">No</th>
                  <th>Kriteria Ketercapaian Tujuan Pembelajaran</th>
                  <th style="width:92px">Memadai</th>
                  <th style="width:104px">Tidak Memadai</th>
                </tr>
              </thead>
              <tbody>
                ${desk
                  .map(
                    (d, i) => `
                      <tr>
                        <td class="num">${i + 1}</td>
                        <td>${escapeHtml(d.kriteria)}</td>
                        <td class="num"><span class="doc-check-box"></span></td>
                        <td class="num"><span class="doc-check-box"></span></td>
                      </tr>
                    `
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        `;
      })
      .join('');

    return `
      <div class="doc-title">
        <h2>Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)</h2>
        <p>${escapeHtml(activeMapel.namaMapel)} · Kelas ${escapeHtml(activeMapel.kelas)} · ${escapeHtml(semText)} · Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')}</p>
      </div>

      <table class="doc-meta-table">
        <tr><td style="width:20%">Satuan Pendidikan</td><td style="width:10px">:</td><td>${escapeHtml(meta.namaSekolah || '-')}</td><td style="width:18%">Fase / Kelas</td><td style="width:10px">:</td><td>Fase ${escapeHtml(activeMapel.fase)} / ${escapeHtml(activeMapel.kelas)}</td></tr>
        <tr><td>Mata Pelajaran</td><td>:</td><td><strong>${escapeHtml(activeMapel.namaMapel)}</strong></td><td>Kurikulum</td><td>:</td><td>${escapeHtml(activeMapel.kurikulum || 'Kurikulum Merdeka')}</td></tr>
      </table>

      ${blocks || '<p style="text-align:center;margin:24px 0">Belum ada data KKTP pada filter semester ini.</p>'}

      <p style="font-size:9pt;margin-top:8px">
        <em>Catatan:</em> Peserta didik dinyatakan mencapai tujuan pembelajaran apabila memenuhi minimal kriteria <strong>Cakap</strong> (pada pendekatan rubrik), berada pada interval nilai <strong>≥ batas ketuntasan</strong>, atau seluruh kriteria deskripsi dinilai <strong>Memadai</strong>.
      </p>
    `;
  }
};
