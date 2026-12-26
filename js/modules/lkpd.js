import { FORMAT_JAWABAN_LKPD, TAHAP_PM, TIPE_KERJA_LKPD } from '../config.js';
import { generateWithAi, hasAiKey } from '../aiHelper.js';
import { exportLkpdDocx, runExportWithToast } from '../exporter.js';
import {
  createAcademicToolbar,
  createStimulusImageControl,
  formatAcademicHtml,
  packStimulus,
  renderStimulusBlockHtml,
  unpackStimulus
} from '../richText.js';
import {
  cloneRecord,
  getActiveMapelId,
  insert,
  list,
  parseJson,
  remove,
  toJson,
  update
} from '../store.js';
import { buildLkpdDraft } from '../tahap3Builder.js';
import {
  closeModal,
  confirmDialog,
  debounce,
  escapeHtml,
  openModal,
  toast
} from '../ui.js';

let editingLkpdId = null;

function getOrderedTps(mapelId) {
  return list('cpTpAtp', { where: { mapelId } }).sort((a, b) => {
    const s = Number(a.semester || 0) - Number(b.semester || 0);
    return s !== 0 ? s : Number(a.urutan || 0) - Number(b.urutan || 0);
  });
}

function openCreateLkpdModal({ mapel, moduls, tps, existingLkpds, onCreated }) {
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info">
      <div>
        <strong>Buat LKPD dari Modul Ajar / TP:</strong> Sistem akan menyusun stimulus kontekstual serta aktivitas belajar bertahap <strong>Memahami — Mengaplikasi — Merefleksi</strong> otomatis.
      </div>
    </div>
    <div class="field">
      <label for="lkSrcModul">Sumber Modul Ajar (Opsional)</label>
      <select class="select" id="lkSrcModul">
        <option value="">-- Tidak menautkan modul (ambil TP langsung) --</option>
        ${moduls
          .map(
            (m) => `<option value="${escapeHtml(m.id)}">[Smt ${escapeHtml(m.semester)}] ${escapeHtml(m.judulModul)}</option>`
          )
          .join('')}
      </select>
    </div>
    <div class="field">
      <label for="lkSrcTp">Tujuan Pembelajaran (TP) <span class="req">*</span></label>
      <select class="select" id="lkSrcTp">
        ${
          tps.length
            ? tps
                .map(
                  (t) => `<option value="${escapeHtml(t.id)}">[Smt ${escapeHtml(t.semester)} · ${escapeHtml(t.kodeTp)}] ${escapeHtml(t.lingkupMateri)}</option>`
                )
                .join('')
            : '<option value="">-- Belum ada TP --</option>'
        }
      </select>
    </div>
    <div class="field">
      <label for="lkSrcTipe">Tipe Kerja Siswa</label>
      <select class="select" id="lkSrcTipe">
        ${TIPE_KERJA_LKPD.map((t) => `<option value="${escapeHtml(t)}" ${t === 'Kelompok' ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
      </select>
    </div>
  `;

  const modSel = wrap.querySelector('#lkSrcModul');
  const tpSel = wrap.querySelector('#lkSrcTp');

  modSel?.addEventListener('change', () => {
    const mod = moduls.find((m) => m.id === modSel.value);
    if (!mod) return;
    const mTpIds = parseJson(mod.tpIdsJson, []);
    if (mTpIds[0] && tpSel) {
      tpSel.value = mTpIds[0];
    }
  });

  const btnBatchModuls = document.createElement('button');
  btnBatchModuls.type = 'button';
  btnBatchModuls.className = 'btn btn-soft';
  btnBatchModuls.textContent = '⚡ Buat untuk Semua Modul';
  btnBatchModuls.disabled = moduls.length === 0;
  btnBatchModuls.addEventListener('click', () => {
    const coveredModIds = new Set(existingLkpds.map((l) => l.modulId).filter(Boolean));
    let count = 0;
    let firstId = null;
    moduls.forEach((mod) => {
      if (coveredModIds.has(mod.id)) return;
      const mTpIds = parseJson(mod.tpIdsJson, []);
      const firstTp = tps.find((t) => t.id === mTpIds[0]) || tps[0] || null;
      const created = insert('lkpd', buildLkpdDraft({ mapel, modul: mod, tp: firstTp }));
      if (!firstId) firstId = created.id;
      count += 1;
    });
    if (count === 0) {
      toast('Semua Modul Ajar sudah memiliki LKPD.', 'info');
    } else {
      if (firstId) editingLkpdId = firstId;
      toast(`${count} LKPD otomatis dibuat untuk Modul Ajar yang belum punya LKPD.`, 'success');
    }
    closeModal();
    onCreated?.();
  });

  const btnCreate = document.createElement('button');
  btnCreate.type = 'button';
  btnCreate.className = 'btn';
  btnCreate.textContent = 'Buat LKPD';
  btnCreate.addEventListener('click', () => {
    const mod = moduls.find((m) => m.id === modSel.value) || null;
    const tp = tps.find((t) => t.id === tpSel.value) || null;
    const tipeKerja = wrap.querySelector('#lkSrcTipe').value;
    const draft = buildLkpdDraft({ mapel, modul: mod, tp });
    draft.tipeKerja = tipeKerja;
    const created = insert('lkpd', draft);
    editingLkpdId = created.id;
    toast('LKPD berhasil dibuat.', 'success');
    closeModal();
    onCreated?.();
  });

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn btn-light';
  btnCancel.textContent = 'Batal';
  btnCancel.addEventListener('click', () => closeModal());

  openModal({
    title: 'Buat LKPD Baru',
    content: wrap,
    footerButtons: [btnCancel, btnBatchModuls, btnCreate]
  });
}

function renderLkpdEditor(container, { mapel, lkpd, moduls, tps, rerender }) {
  const petunjuk = parseJson(lkpd.petunjukJson, []);
  const aktivitas = parseJson(lkpd.aktivitasJson, []);
  const rubrik = parseJson(lkpd.rubrikPenilaianJson, []);
  const stimUnpacked = unpackStimulus(lkpd.stimulus);
  let stimImgState = {
    imageDataUrl: stimUnpacked.imageDataUrl,
    imageCaption: stimUnpacked.imageCaption
  };
  const totalSkor = aktivitas.reduce((a, b) => a + Math.max(0, Number(b.skorMaks) || 0), 0);

  container.innerHTML = `
    <div class="workspace-header">
      <div>
        <div class="flex gap-8" style="align-items:center;margin-bottom:4px">
          <button type="button" class="btn btn-light btn-sm" id="lkBack">← Kembali ke Daftar</button>
          <span class="badge ${totalSkor === 100 ? 'badge-ok' : 'badge-warn'}" id="lkSkorBadge">
            Total Skor Aktivitas: ${totalSkor}/100
          </span>
        </div>
        <h1 class="workspace-title" style="font-size:18px">${escapeHtml(lkpd.judulLkpd)}</h1>
      </div>
      <div class="workspace-actions">
        <button type="button" class="btn btn-sm" id="lkExportDocx">📄 Ekspor Word (.docx)</button>
        <button type="button" class="btn btn-soft btn-sm" id="lkAutoTemplate">✨ Template Pintar</button>
        <button type="button" class="btn btn-light btn-sm" id="lkAiStimulus">🤖 Perkaya Stimulus (AI)</button>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Identitas &amp; Relasi LKPD</h3>
          <p class="card-subtitle">Tautkan dengan Modul Ajar atau TP agar tujuan pembelajaran terisi otomatis.</p>
        </div>
      </div>

      <div class="field">
        <label for="lkJudul">Judul LKPD <span class="req">*</span></label>
        <input class="input" id="lkJudul" value="${escapeHtml(lkpd.judulLkpd)}" />
      </div>

      <div class="grid-2">
        <div class="field">
          <label for="lkModul">Modul Ajar Tertaut</label>
          <select class="select" id="lkModul">
            <option value="">-- Tanpa tautan modul --</option>
            ${moduls
              .map(
                (m) => `<option value="${escapeHtml(m.id)}" ${lkpd.modulId === m.id ? 'selected' : ''}>[Smt ${escapeHtml(m.semester)}] ${escapeHtml(m.judulModul)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="field">
          <label for="lkTp">Tujuan Pembelajaran (TP)</label>
          <select class="select" id="lkTp">
            <option value="">-- Pilih TP --</option>
            ${tps
              .map(
                (t) => `<option value="${escapeHtml(t.id)}" ${lkpd.tpId === t.id ? 'selected' : ''}>[Smt ${escapeHtml(t.semester)} · ${escapeHtml(t.kodeTp)}] ${escapeHtml(t.lingkupMateri)}</option>`
              )
              .join('')}
          </select>
        </div>
      </div>

      <div class="grid-2">
        <div class="field">
          <label for="lkTipe">Tipe Kerja</label>
          <select class="select" id="lkTipe">
            ${TIPE_KERJA_LKPD.map((t) => `<option value="${escapeHtml(t)}" ${lkpd.tipeKerja === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="lkMenit">Alokasi Waktu (Menit)</label>
          <input class="input" id="lkMenit" type="number" min="15" max="240" value="${escapeHtml(lkpd.alokasiMenit || 90)}" />
        </div>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Petunjuk Belajar &amp; Stimulus Kontekstual</h3>
          <p class="card-subtitle">Berikan konteks masalah nyata/dalil/kasus untuk memicu rasa ingin tahu siswa.</p>
        </div>
      </div>

      <div class="field">
        <label for="lkPetunjuk">Petunjuk Pengerjaan (satu baris per poin)</label>
        <textarea class="textarea" id="lkPetunjuk" rows="3">${escapeHtml(petunjuk.join('\n'))}</textarea>
      </div>

      <div id="lkStimImgHost"></div>
      <div id="lkAcadToolbarHost"></div>

      <div class="field">
        <label for="lkStimulus">Stimulus / Wacana / Studi Kasus (Mendukung Simbol MIPA &amp; Arab RTL)</label>
        <textarea class="textarea" id="lkStimulus" rows="4">${escapeHtml(stimUnpacked.text)}</textarea>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Langkah Aktivitas Siswa (Memahami — Mengaplikasi — Merefleksi)</h3>
          <p class="card-subtitle">Rangkaian instruksi tugas siswa beserta format jawaban dan bobot skor.</p>
        </div>
        <button type="button" class="btn btn-soft btn-sm" id="lkAddAct">+ Tambah Aktivitas</button>
      </div>

      <div id="lkActHost">
        ${aktivitas
          .map(
            (act, idx) => `
              <div class="kktp-grid-item lk-act-row" data-idx="${idx}">
                <div class="grid-4" style="align-items:end;margin-bottom:8px">
                  <div class="field" style="margin-bottom:0">
                    <label>No.</label>
                    <input class="input input-sm act-no" type="number" min="1" value="${escapeHtml(act.nomor || idx + 1)}" />
                  </div>
                  <div class="field" style="margin-bottom:0">
                    <label>Tahap Pembelajaran</label>
                    <select class="select input-sm act-tahap">
                      ${TAHAP_PM.map((t) => `<option value="${escapeHtml(t)}" ${act.tahap === t ? 'selected' : ''}>${escapeHtml(t)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="field" style="margin-bottom:0">
                    <label>Format Jawaban</label>
                    <select class="select input-sm act-fmt">
                      ${FORMAT_JAWABAN_LKPD.map((f) => `<option value="${escapeHtml(f)}" ${act.formatJawaban === f ? 'selected' : ''}>${escapeHtml(f)}</option>`).join('')}
                    </select>
                  </div>
                  <div class="field" style="margin-bottom:0">
                    <label>Skor Maks</label>
                    <div class="flex gap-8">
                      <input class="input input-sm act-skor" type="number" min="1" max="100" value="${escapeHtml(act.skorMaks || 25)}" />
                      <button type="button" class="btn btn-danger-outline btn-xs" data-del-act="${idx}">Hapus</button>
                    </div>
                  </div>
                </div>
                <div class="field">
                  <label>Instruksi Aktivitas</label>
                  <textarea class="textarea act-inst" rows="2">${escapeHtml(act.instruksi || '')}</textarea>
                </div>
              </div>
            `
          )
          .join('')}
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Rubrik Penilaian LKPD</h3>
          <p class="card-subtitle">Pedoman penilaian kinerja peserta didik selama mengerjakan lembar kerja.</p>
        </div>
        <button type="button" class="btn btn-soft btn-xs" id="lkAddRub">+ Tambah Aspek</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Aspek Penilaian</th>
              <th style="width:84px" class="text-center">Skor Maks</th>
              <th>Kriteria Pencapaian</th>
              <th style="width:74px" class="text-right">Aksi</th>
            </tr>
          </thead>
          <tbody id="lkRubBody">
            ${rubrik
              .map(
                (r, idx) => `
                  <tr class="lk-rub-row">
                    <td><input class="input input-sm r-aspek" value="${escapeHtml(r.aspek)}" /></td>
                    <td><input class="input input-sm input-num r-skor" type="number" min="1" max="100" value="${escapeHtml(r.skorMaks || 25)}" /></td>
                    <td><input class="input input-sm r-krit" value="${escapeHtml(r.kriteria)}" /></td>
                    <td class="text-right"><button type="button" class="btn btn-danger-outline btn-xs" data-del-rub="${idx}">Hapus</button></td>
                  </tr>
                `
              )
              .join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;

  container.querySelector('#lkBack')?.addEventListener('click', () => {
    editingLkpdId = null;
    rerender();
  });

  container.querySelector('#lkExportDocx')?.addEventListener('click', () => {
    runExportWithToast(() => exportLkpdDocx(lkpd.id), 'Menyiapkan LKPD Word (.docx)...');
  });

  const stimInputEl = container.querySelector('#lkStimulus');
  const actHostEl = container.querySelector('#lkActHost');
  const rubBodyEl = container.querySelector('#lkRubBody');

  const savePackedStimulus = () => {
    if (!stimInputEl || !stimInputEl.isConnected) return;
    const txt = stimInputEl.value ?? '';
    update('lkpd', lkpd.id, {
      stimulus: packStimulus({
        text: txt,
        imageDataUrl: stimImgState.imageDataUrl,
        imageCaption: stimImgState.imageCaption
      })
    });
  };

  let lastFocusedEl = stimInputEl;
  const onFocusIn = (e) => {
    if (!stimInputEl || !stimInputEl.isConnected) {
      container.removeEventListener('focusin', onFocusIn);
      return;
    }
    if (e.target && (e.target.tagName === 'TEXTAREA' || (e.target.tagName === 'INPUT' && e.target.type === 'text'))) {
      lastFocusedEl = e.target;
    }
  };
  container.addEventListener('focusin', onFocusIn);

  container.querySelector('#lkStimImgHost')?.appendChild(
    createStimulusImageControl({
      initialDataUrl: stimImgState.imageDataUrl,
      initialCaption: stimImgState.imageCaption,
      pasteTarget: stimInputEl,
      onChange: (next) => {
        stimImgState = next;
        savePackedStimulus();
      }
    })
  );

  container.querySelector('#lkAcadToolbarHost')?.appendChild(
    createAcademicToolbar({
      getTarget: () => (lastFocusedEl && lastFocusedEl.isConnected ? lastFocusedEl : stimInputEl),
      compact: true
    })
  );

  const fieldDebouncers = [];
  const bindField = (sel, fn) => {
    const el = container.querySelector(sel);
    if (!el) return;
    const d = debounce(() => {
      if (!el.isConnected) return;
      fn(el.value);
    }, 250);
    fieldDebouncers.push(d);
    el.addEventListener('input', d);
  };
  bindField('#lkJudul', (v) => update('lkpd', lkpd.id, { judulLkpd: v }));
  bindField('#lkMenit', (v) => update('lkpd', lkpd.id, { alokasiMenit: Math.max(10, Number(v) || 45) }));
  bindField('#lkStimulus', () => savePackedStimulus());
  bindField('#lkPetunjuk', (v) => {
    const lines = v.split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
    update('lkpd', lkpd.id, { petunjukJson: toJson(lines) });
  });

  container.querySelector('#lkModul')?.addEventListener('change', (e) => {
    const mod = moduls.find((m) => m.id === e.target.value);
    const patch = { modulId: e.target.value };
    if (mod) {
      const mTpIds = parseJson(mod.tpIdsJson, []);
      if (mTpIds[0]) patch.tpId = mTpIds[0];
    }
    update('lkpd', lkpd.id, patch);
    rerender();
  });
  container.querySelector('#lkTp')?.addEventListener('change', (e) => {
    update('lkpd', lkpd.id, { tpId: e.target.value });
  });
  container.querySelector('#lkTipe')?.addEventListener('change', (e) => {
    update('lkpd', lkpd.id, { tipeKerja: e.target.value });
  });

  const readAktivitasFromDom = () => {
    if (!actHostEl || !actHostEl.isConnected) return null;
    const listAct = [];
    actHostEl.querySelectorAll('.lk-act-row').forEach((row, idx) => {
      listAct.push({
        nomor: Number(row.querySelector('.act-no')?.value) || idx + 1,
        tahap: row.querySelector('.act-tahap')?.value || 'Memahami',
        formatJawaban: row.querySelector('.act-fmt')?.value || 'Uraian Tertulis',
        skorMaks: Math.max(1, Number(row.querySelector('.act-skor')?.value) || 0),
        instruksi: row.querySelector('.act-inst')?.value || ''
      });
    });
    const sum = listAct.reduce((a, b) => a + b.skorMaks, 0);
    const badge = container.querySelector('#lkSkorBadge');
    if (badge) {
      badge.className = `badge ${sum === 100 ? 'badge-ok' : 'badge-warn'}`;
      badge.textContent = `Total Skor Aktivitas: ${sum}/100`;
    }
    update('lkpd', lkpd.id, { aktivitasJson: toJson(listAct) });
    return listAct;
  };

  const saveActDebounced = debounce(readAktivitasFromDom, 220);
  container.querySelectorAll('#lkActHost input, #lkActHost select, #lkActHost textarea').forEach((el) => {
    el.addEventListener('input', saveActDebounced);
    el.addEventListener('change', saveActDebounced);
  });

  container.querySelector('#lkAddAct')?.addEventListener('click', () => {
    saveActDebounced.cancel();
    const cur = readAktivitasFromDom() || parseJson(lkpd.aktivitasJson, []);
    cur.push({
      nomor: cur.length + 1,
      tahap: 'Mengaplikasi',
      formatJawaban: 'Uraian Tertulis',
      skorMaks: 20,
      instruksi: 'Tuliskan instruksi aktivitas siswa...'
    });
    update('lkpd', lkpd.id, { aktivitasJson: toJson(cur) });
    rerender();
  });

  container.querySelectorAll('[data-del-act]').forEach((btn) => {
    btn.addEventListener('click', () => {
      saveActDebounced.cancel();
      const cur = readAktivitasFromDom() || parseJson(lkpd.aktivitasJson, []);
      cur.splice(Number(btn.dataset.delAct), 1);
      update('lkpd', lkpd.id, { aktivitasJson: toJson(cur) });
      rerender();
    });
  });

  const readRubrikFromDom = () => {
    if (!rubBodyEl || !rubBodyEl.isConnected) return null;
    const listRub = [];
    rubBodyEl.querySelectorAll('.lk-rub-row').forEach((tr) => {
      listRub.push({
        aspek: tr.querySelector('.r-aspek')?.value || '',
        skorMaks: Math.max(1, Number(tr.querySelector('.r-skor')?.value) || 0),
        kriteria: tr.querySelector('.r-krit')?.value || ''
      });
    });
    update('lkpd', lkpd.id, { rubrikPenilaianJson: toJson(listRub) });
    return listRub;
  };
  const saveRubDebounced = debounce(readRubrikFromDom, 220);
  container.querySelectorAll('#lkRubBody input').forEach((el) => el.addEventListener('input', saveRubDebounced));

  container.querySelector('#lkAddRub')?.addEventListener('click', () => {
    saveRubDebounced.cancel();
    const cur = readRubrikFromDom() || parseJson(lkpd.rubrikPenilaianJson, []);
    cur.push({ aspek: 'Aspek Baru', skorMaks: 20, kriteria: 'Kriteria pencapaian...' });
    update('lkpd', lkpd.id, { rubrikPenilaianJson: toJson(cur) });
    rerender();
  });

  container.querySelectorAll('[data-del-rub]').forEach((btn) => {
    btn.addEventListener('click', () => {
      saveRubDebounced.cancel();
      const cur = readRubrikFromDom() || parseJson(lkpd.rubrikPenilaianJson, []);
      cur.splice(Number(btn.dataset.delRub), 1);
      update('lkpd', lkpd.id, { rubrikPenilaianJson: toJson(cur) });
      rerender();
    });
  });

  container.querySelector('#lkAutoTemplate')?.addEventListener('click', () => {
    fieldDebouncers.forEach((d) => d.cancel?.());
    saveActDebounced.cancel();
    saveRubDebounced.cancel();
    const mod = moduls.find((m) => m.id === lkpd.modulId) || null;
    const tp = tps.find((t) => t.id === lkpd.tpId) || null;
    const fresh = buildLkpdDraft({ mapel, modul: mod, tp });
    update('lkpd', lkpd.id, {
      petunjukJson: fresh.petunjukJson,
      stimulus: packStimulus({
        text: fresh.stimulus,
        imageDataUrl: stimImgState.imageDataUrl,
        imageCaption: stimImgState.imageCaption
      }),
      aktivitasJson: fresh.aktivitasJson,
      rubrikPenilaianJson: fresh.rubrikPenilaianJson
    });
    toast('Stimulus, aktivitas, dan rubrik LKPD diisi ulang dari Template Pintar.', 'success');
    rerender();
  });

  container.querySelector('#lkAiStimulus')?.addEventListener('click', async () => {
    if (!hasAiKey()) {
      toast('Isi API Key AI di menu Pengaturan untuk fitur ini, atau gunakan "✨ Template Pintar" gratis.', 'warn', 4500);
      return;
    }
    const tp = tps.find((t) => t.id === lkpd.tpId);
    const btn = container.querySelector('#lkAiStimulus');
    btn.disabled = true;
    btn.textContent = 'Menyusun...';
    try {
      const stimulusText = await generateWithAi({
        expectJson: false,
        systemInstruction: 'Anda adalah guru SMA profesional penyusun LKPD Pembelajaran Mendalam berbahasa Indonesia.',
        prompt: `Buatkan 1 paragraf stimulus studi kasus kontekstual yang menarik dan menantang daya kritis siswa SMA Kelas ${mapel.kelas} untuk mata pelajaran ${mapel.namaMapel}, topik "${tp?.lingkupMateri || lkpd.judulLkpd}". Tanpa markdown.`
      });
      update('lkpd', lkpd.id, {
        stimulus: packStimulus({
          text: stimulusText,
          imageDataUrl: stimImgState.imageDataUrl,
          imageCaption: stimImgState.imageCaption
        })
      });
      toast('Stimulus diperkaya oleh AI. Silakan tinjau & sunting seperlunya.', 'success');
      rerender();
    } catch (err) {
      toast(err.message || 'Gagal menghubungi AI.', 'error', 5000);
      btn.disabled = false;
      btn.textContent = '🤖 Perkaya Stimulus (AI)';
    }
  });
}

export default {
  id: 'lkpd',
  title: 'LKPD (Lembar Kerja Peserta Didik)',
  orientasi: 'portrait',

  render(container, { navigate, rerender }) {
    const mapels = list('mapel');
    const activeMapel = mapels.find((m) => m.id === getActiveMapelId()) || null;

    if (!activeMapel) {
      container.innerHTML = `
        <div class="workspace-header">
          <div>
            <h1 class="workspace-title">Lembar Kerja Peserta Didik (LKPD)</h1>
            <p class="workspace-subtitle">Aktivitas siswa berbasis Memahami, Mengaplikasi, Merefleksi siap cetak.</p>
          </div>
        </div>
        <div class="empty-state">
          <h3>Belum Ada Mata Pelajaran Aktif</h3>
          <p>Hubungi Admin Sekolah untuk menugaskan mata pelajaran ke akun Anda, atau kembali ke Dashboard.</p>
          <button type="button" class="btn" id="lkGoId">Kembali ke Dashboard</button>
        </div>
      `;
      container.querySelector('#lkGoId')?.addEventListener('click', () => navigate('dashboard'));
      return;
    }

    const tps = getOrderedTps(activeMapel.id);
    const moduls = list('modulAjar', { where: { mapelId: activeMapel.id } });
    const lkpds = list('lkpd', { where: { mapelId: activeMapel.id } });

    if (editingLkpdId) {
      const target = lkpds.find((l) => l.id === editingLkpdId);
      if (target) {
        renderLkpdEditor(container, { mapel: activeMapel, lkpd: target, moduls, tps, rerender });
        return;
      }
      editingLkpdId = null;
    }

    const tpMap = new Map(tps.map((t) => [t.id, t]));
    const modMap = new Map(moduls.map((m) => [m.id, m]));

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Lembar Kerja Peserta Didik (LKPD)</h1>
          <p class="workspace-subtitle">
            Mapel: <strong>${escapeHtml(activeMapel.namaMapel)}</strong> (Kelas ${escapeHtml(activeMapel.kelas)})
            &nbsp;·&nbsp; <span class="badge badge-info">${lkpds.length} LKPD tersedia</span>
          </p>
        </div>
        <div class="workspace-actions">
          <button type="button" class="btn btn-soft btn-sm" id="btnNewLkpdModal">⚡ Buat LKPD dari Modul / TP</button>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Daftar Lembar Kerja Peserta Didik</h3>
            <p class="card-subtitle">Klik Edit untuk menyunting stimulus, instruksi tugas, dan rubrik penilaian secara bebas.</p>
          </div>
        </div>

        ${
          lkpds.length
            ? lkpds
                .map((l) => {
                  const tp = tpMap.get(l.tpId);
                  const mod = modMap.get(l.modulId);
                  const acts = parseJson(l.aktivitasJson, []);
                  const totalSkor = acts.reduce((a, b) => a + (Number(b.skorMaks) || 0), 0);
                  return `
                    <div class="kktp-grid-item">
                      <div class="flex-between">
                        <div class="flex gap-8" style="flex-wrap:wrap">
                          <span class="badge badge-info">${escapeHtml(l.tipeKerja || 'Kelompok')}</span>
                          <span class="badge badge-muted">${escapeHtml(l.alokasiMenit || 90)} menit</span>
                          ${tp ? `<span class="badge badge-ok">TP ${escapeHtml(tp.kodeTp)}</span>` : ''}
                          <span class="badge ${totalSkor === 100 ? 'badge-ok' : 'badge-warn'}">${acts.length} aktivitas (${totalSkor} poin)</span>
                        </div>
                        <div class="row-actions">
                          <button type="button" class="btn btn-soft btn-xs" data-edit="${escapeHtml(l.id)}">Edit</button>
                          <button type="button" class="btn btn-light btn-xs" data-docx="${escapeHtml(l.id)}">.docx</button>
                          <button type="button" class="btn btn-light btn-xs" data-clone="${escapeHtml(l.id)}">Salin</button>
                          <button type="button" class="btn btn-danger-outline btn-xs" data-del="${escapeHtml(l.id)}">Hapus</button>
                        </div>
                      </div>
                      <div style="font-weight:700;font-size:14px;margin-top:7px">${escapeHtml(l.judulLkpd)}</div>
                      ${mod ? `<div class="muted" style="font-size:12px">Tautan Modul: ${escapeHtml(mod.judulModul)}</div>` : ''}
                    </div>
                  `;
                })
                .join('')
            : `
              <div class="empty-state">
                <h3>Belum Ada LKPD untuk Mapel Ini</h3>
                <p>Buat LKPD otomatis dari Modul Ajar atau TP agar langsung memuat stimulus kasus dan aktivitas terstruktur.</p>
                <button type="button" class="btn" id="btnEmptyCreateLkpd">⚡ Buat LKPD dari Modul / TP</button>
              </div>
            `
        }
      </div>
    `;

    const openCreate = () =>
      openCreateLkpdModal({
        mapel: activeMapel,
        moduls,
        tps,
        existingLkpds: lkpds,
        onCreated: rerender
      });
    container.querySelector('#btnNewLkpdModal')?.addEventListener('click', openCreate);
    container.querySelector('#btnEmptyCreateLkpd')?.addEventListener('click', openCreate);

    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingLkpdId = btn.dataset.edit;
        rerender();
      });
    });

    container.querySelectorAll('[data-docx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        runExportWithToast(() => exportLkpdDocx(btn.dataset.docx), 'Menyiapkan LKPD Word (.docx)...');
      });
    });

    container.querySelectorAll('[data-clone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = lkpds.find((l) => l.id === btn.dataset.clone);
        if (!src) return;
        cloneRecord('lkpd', src.id, { judulLkpd: `${src.judulLkpd} (Salinan)` });
        toast('LKPD berhasil disalin.', 'success');
        rerender();
      });
    });

    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const src = lkpds.find((l) => l.id === btn.dataset.del);
        if (!src) return;
        const ok = await confirmDialog({
          title: 'Hapus LKPD',
          message: `Hapus "${src.judulLkpd}"?`,
          confirmLabel: 'Hapus',
          danger: true
        });
        if (!ok) return;
        remove('lkpd', src.id);
        toast('LKPD dihapus.', 'info');
        rerender();
      });
    });
  },

  renderDoc(state) {
    const meta = state._meta || {};
    const mapels = (state.mapel || []).filter((m) => !m.isDeleted);
    const activeMapel = mapels.find((m) => m.id === state._ui?.activeMapelId) || mapels[0];
    if (!activeMapel) return null;

    const lkpds = (state.lkpd || []).filter((l) => !l.isDeleted && l.mapelId === activeMapel.id);
    const lkpd = (editingLkpdId && lkpds.find((l) => l.id === editingLkpdId)) || lkpds[0];

    if (!lkpd) {
      return `
        <div class="doc-title">
          <h2>Lembar Kerja Peserta Didik (LKPD)</h2>
          <p>${escapeHtml(activeMapel.namaMapel)} · Kelas ${escapeHtml(activeMapel.kelas)}</p>
        </div>
        <p style="text-align:center;margin:24px 0">Belum ada LKPD untuk mata pelajaran ini.</p>
      `;
    }

    const tp = (state.cpTpAtp || []).find((t) => !t.isDeleted && t.id === lkpd.tpId);
    const petunjuk = parseJson(lkpd.petunjukJson, []);
    const aktivitas = parseJson(lkpd.aktivitasJson, []);
    const rubrik = parseJson(lkpd.rubrikPenilaianJson, []);

    return `
      <div class="doc-title">
        <h2>Lembar Kerja Peserta Didik (LKPD)</h2>
        <p>${escapeHtml(lkpd.judulLkpd)}</p>
      </div>

      <table class="doc-table doc-table-compact">
        <tr>
          <td style="width:52%">
            <strong>Mata Pelajaran:</strong> ${escapeHtml(activeMapel.namaMapel)}<br/>
            <strong>Fase / Kelas:</strong> Fase ${escapeHtml(activeMapel.fase)} / ${escapeHtml(activeMapel.kelas)}<br/>
            <strong>Tipe Kerja / Waktu:</strong> ${escapeHtml(lkpd.tipeKerja || 'Kelompok')} (${escapeHtml(lkpd.alokasiMenit || 90)} menit)
          </td>
          <td>
            <strong>Nama / Kelompok:</strong> .....................................................<br/>
            <strong>Anggota:</strong> 1. ....................... 2. .......................<br/>
            <strong>Kelas / Tanggal:</strong> ....................... / ............................
          </td>
        </tr>
      </table>

      ${
        tp
          ? `<div style="font-size:9.8pt;margin:6px 0 8px"><strong>Tujuan Pembelajaran (${escapeHtml(tp.kodeTp)}):</strong> ${escapeHtml(tp.rumusanTp)}</div>`
          : ''
      }

      ${
        petunjuk.length
          ? `
            <div class="doc-rekap-box" style="padding:6px 10px">
              <strong>Petunjuk Belajar:</strong>
              <ol style="margin:3px 0 0 18px;padding:0;font-size:9.5pt">
                ${petunjuk.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}
              </ol>
            </div>
          `
          : ''
      }

      <h3 class="doc-section-title">A. Stimulus &amp; Pemantik Masalah</h3>
      ${renderStimulusBlockHtml(lkpd.stimulus, { emptyFallback: '<div class="doc-stimulus-box">-</div>' })}

      <h3 class="doc-section-title">B. Aktivitas Belajar (Memahami — Mengaplikasi — Merefleksi)</h3>
      ${aktivitas
        .map(
          (a, idx) => `
            <div class="doc-lkpd-task">
              <div class="flex-between" style="font-size:9.8pt">
                <strong>Tugas ${escapeHtml(a.nomor || idx + 1)} [Tahap: ${escapeHtml(a.tahap || '-')}] — Format: ${escapeHtml(a.formatJawaban || '-')}</strong>
                <span><em>(Skor maks: ${escapeHtml(a.skorMaks || 0)})</em></span>
              </div>
              <div style="margin:4px 0 6px;font-size:9.8pt">${formatAcademicHtml(a.instruksi || '')}</div>
              <div class="doc-answer-space"></div>
            </div>
          `
        )
        .join('')}

      ${
        rubrik.length
          ? `
            <h3 class="doc-section-title">C. Rubrik Penilaian</h3>
            <table class="doc-table doc-table-compact">
              <thead>
                <tr>
                  <th>Aspek Penilaian</th>
                  <th>Kriteria</th>
                  <th style="width:66px">Skor Maks</th>
                  <th style="width:74px">Perolehan</th>
                </tr>
              </thead>
              <tbody>
                ${rubrik
                  .map(
                    (r) => `
                      <tr>
                        <td><strong>${escapeHtml(r.aspek)}</strong></td>
                        <td>${escapeHtml(r.kriteria)}</td>
                        <td class="num">${escapeHtml(r.skorMaks)}</td>
                        <td class="num"></td>
                      </tr>
                    `
                  )
                  .join('')}
              </tbody>
            </table>
          `
          : ''
      }
    `;
  }
};
