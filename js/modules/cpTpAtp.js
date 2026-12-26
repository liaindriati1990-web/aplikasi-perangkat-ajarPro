import {
  DIMENSI_PROFIL,
  ELEMEN_UMUM,
  KELAS_TO_ANGKA,
  KKO_BLOOM,
  KKO_SOLO
} from '../config.js';
import { exportCpTpAtpDocx, runExportWithToast } from '../exporter.js';
import {
  CP_REFERENSI,
  PAKET_TP_RESMI,
  PRESET_MAPEL,
  RUMPUN_MAPEL,
  getCpTextByElemen,
  guessCpRefIdFromMapel,
  guessPresetKeyFromMapel
} from '../cpReferensi.js';
import {
  cloneRecord,
  getActiveMapelId,
  getMeta,
  getState,
  insert,
  list,
  parseJson,
  remove,
  toJson,
  update
} from '../store.js';
import { formatAcademicHtml } from '../richText.js';
import {
  closeModal,
  confirmDialog,
  createChipPicker,
  escapeHtml,
  openModal,
  toast
} from '../ui.js';
import { badgeHtml, cekJpAtp } from '../validators.js';

let activeSemester = '1';

function getOrderedTps(mapelId, semester) {
  return list('cpTpAtp', { where: { mapelId, semester: String(semester) } }).sort(
    (a, b) => Number(a.urutan || 0) - Number(b.urutan || 0)
  );
}

function getApeTargetJp(mapelId, semester) {
  const meta = getMeta();
  const rows = list('ape', { where: { mapelId, semester: String(semester) } });
  const ape = rows.find((r) => r.tahunAjaran === meta.tahunAjaran) || rows[0];
  return ape ? Number(ape.jamEfektifIntrakurikuler || 0) : 0;
}

function generateRumusanTp({ kko, lingkupMateri, dimensi }) {
  const verb = (kko || 'memahami').trim();
  const materi = (lingkupMateri || 'konsep dan keterampilan inti materi').trim();
  const sikap =
    dimensi && dimensi.length
      ? `dengan menunjukkan dimensi ${dimensi.slice(0, 2).join(' dan ').toLowerCase()}`
      : 'secara mandiri, kreatif, dan bernalar kritis';
  return `Peserta didik mampu ${verb} ${materi} melalui aktivitas pembelajaran bermakna ${sikap}.`;
}

function matchExactJp(items, targetJp) {
  const target = Math.round(Number(targetJp) || 0);
  if (!items.length || target <= 0 || target < items.length) return null;
  const sumOld = items.reduce((a, t) => a + Math.max(1, Number(t.alokasiJp) || 1), 0);
  const allocated = items.map((t) =>
    Math.max(1, Math.round((Math.max(1, Number(t.alokasiJp) || 1) / sumOld) * target))
  );
  let diff = target - allocated.reduce((a, b) => a + b, 0);
  let cursor = allocated.length - 1;
  let guard = 0;
  while (diff !== 0 && guard < 2000) {
    if (diff > 0) {
      allocated[cursor] += 1;
      diff -= 1;
    } else if (allocated[cursor] > 1) {
      allocated[cursor] -= 1;
      diff += 1;
    }
    cursor = (cursor - 1 + allocated.length) % allocated.length;
    guard += 1;
  }
  return allocated;
}

function attachCpBankSelector(container, mapel, { onApply }) {
  const defaultRefId = guessCpRefIdFromMapel(mapel);
  const groupSel = container.querySelector('[data-cp-group]');
  const elemSel = container.querySelector('[data-cp-elem]');
  const btnApply = container.querySelector('[data-cp-apply]');
  if (!groupSel || !elemSel) return;

  const groupedCp = RUMPUN_MAPEL.map((r) => {
    const items = CP_REFERENSI.filter((g) => g.rumpun === r);
    if (!items.length) return '';
    return `<optgroup label="${escapeHtml(r)}">${items
      .map((g) => `<option value="${escapeHtml(g.id)}" ${g.id === defaultRefId ? 'selected' : ''}>${escapeHtml(g.label)}</option>`)
      .join('')}</optgroup>`;
  }).join('');
  groupSel.innerHTML = groupedCp || CP_REFERENSI.map(
    (g) => `<option value="${escapeHtml(g.id)}" ${g.id === defaultRefId ? 'selected' : ''}>${escapeHtml(g.label)}</option>`
  ).join('');

  const fillElemenOptions = () => {
    const group = CP_REFERENSI.find((g) => g.id === groupSel.value) || CP_REFERENSI[0];
    elemSel.innerHTML =
      `<option value="">-- Pilih elemen untuk isi CP otomatis --</option>` +
      group.elemenList
        .map((e, idx) => `<option value="${idx}">${escapeHtml(e.elemen)}</option>`)
        .join('');
  };
  fillElemenOptions();

  const applySelection = () => {
    if (elemSel.value === '') return;
    const group = CP_REFERENSI.find((g) => g.id === groupSel.value);
    const item = group?.elemenList[Number(elemSel.value)];
    if (item) onApply(item, group);
  };

  groupSel.addEventListener('change', fillElemenOptions);
  elemSel.addEventListener('change', applySelection);
  btnApply?.addEventListener('click', applySelection);
}

function openTpFormModal({ mapel, semester, existing, nextUrutan, onSaved }) {
  const isEdit = Boolean(existing);
  const kelasAngka = KELAS_TO_ANGKA[mapel.kelas] || mapel.kelas || '10';
  const draft = {
    bab: existing?.bab || '',
    elemen: existing?.elemen || '',
    lingkupMateri: existing?.lingkupMateri || '',
    rumusanCp: existing?.rumusanCp || '',
    kodeTp: existing?.kodeTp || `${kelasAngka}.${nextUrutan}`,
    kataKerjaOperasional: existing?.kataKerjaOperasional || 'menganalisis',
    rumusanTp: existing?.rumusanTp || '',
    alokasiJp: existing?.alokasiJp || 6,
    dimensiProfil: parseJson(existing?.dimensiProfilJson, ['Penalaran Kritis']),
    sumberReferensi: existing?.sumberReferensi || ''
  };

  let activeKkoLevel = 'C2';
  const syncKkoLevel = (verb) => {
    for (const [lvl, info] of Object.entries(KKO_BLOOM)) {
      if (info.kata.includes(verb)) {
        activeKkoLevel = lvl;
        return;
      }
    }
  };
  syncKkoLevel(draft.kataKerjaOperasional);

  const defaultPresetKey = guessPresetKeyFromMapel(mapel);

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <datalist id="elemenList">
      ${ELEMEN_UMUM.map((e) => `<option value="${escapeHtml(e)}"></option>`).join('')}
    </datalist>

    <div class="alert alert-info" style="flex-direction:column;gap:8px">
      <div><strong>Tinggal Pilih — Bank CP &amp; TP Terbaru (Kepka BKPDM 020/2026 &amp; BSKAP 046/2025):</strong></div>
      <div class="grid-2" style="width:100%">
        <select class="select input-sm" data-cp-group aria-label="Pilih mata pelajaran dan fase CP"></select>
        <div class="flex gap-8">
          <select class="select input-sm" data-cp-elem aria-label="Pilih elemen CP"></select>
          <button type="button" class="btn btn-soft btn-sm" data-cp-apply>Isi CP</button>
        </div>
      </div>
      <div class="flex gap-8" style="width:100%">
        <select class="select input-sm" id="tpPresetItem" style="flex:1" aria-label="Pilih butir TP siap pakai">
          <option value="">-- Atau pilih Butir TP Siap Pakai (isi semua kolom otomatis) --</option>
        </select>
      </div>
    </div>

    <div class="grid-3">
      <div class="field">
        <label for="tpKode">Kode TP <span class="req">*</span></label>
        <input class="input" id="tpKode" value="${escapeHtml(draft.kodeTp)}" placeholder="10.1" />
      </div>
      <div class="field">
        <label for="tpJp">Alokasi JP <span class="req">*</span></label>
        <input class="input" id="tpJp" type="number" min="1" max="100" value="${escapeHtml(draft.alokasiJp)}" />
      </div>
      <div class="field">
        <label for="tpBab">Bab / Unit</label>
        <input class="input" id="tpBab" value="${escapeHtml(draft.bab)}" placeholder="Contoh: Bab 1: Nilai Pancasila / Al-Qur'an Hadis" />
      </div>
    </div>

    <div class="grid-2">
      <div class="field">
        <label for="tpElemen">Elemen Kurikulum <span class="req">*</span></label>
        <input class="input" id="tpElemen" list="elemenList" value="${escapeHtml(draft.elemen)}" placeholder="Pilih atau ketik nama elemen" />
      </div>
      <div class="field">
        <label for="tpMateri">Lingkup Materi <span class="req">*</span></label>
        <input class="input" id="tpMateri" value="${escapeHtml(draft.lingkupMateri)}" placeholder="Inti topik/materi pembelajaran" />
      </div>
    </div>

    <div class="field">
      <label for="tpCp">Rumusan Capaian Pembelajaran (CP) <span class="req">*</span></label>
      <textarea class="textarea" id="tpCp" rows="2" placeholder="Salin kalimat CP untuk elemen ini...">${escapeHtml(draft.rumusanCp)}</textarea>
    </div>

    <div class="field">
      <label>
        <span>Pilih KKO Taksonomi Bloom (Referensi SOLO tersedia di bawah)</span>
        <span class="badge badge-info" id="kkoSelectedLabel">Terpilih: ${escapeHtml(draft.kataKerjaOperasional)}</span>
      </label>
      <div class="kko-levels" id="kkoLevels"></div>
      <div class="chip-group" id="kkoVerbs"></div>
      <span class="field-hint">Tingkat SOLO: ${KKO_SOLO.map((s) => s.tingkat).join(' → ')}</span>
    </div>

    <div class="field">
      <label for="tpRumusan">
        <span>Rumusan Tujuan Pembelajaran (TP) <span class="req">*</span></span>
        <button type="button" class="btn btn-soft btn-xs" id="btnAutoTp">✨ Susun TP Otomatis</button>
      </label>
      <textarea class="textarea" id="tpRumusan" rows="3" placeholder="Peserta didik mampu ...">${escapeHtml(draft.rumusanTp)}</textarea>
    </div>

    <div class="field">
      <label>Dimensi Profil Lulusan (8 Dimensi)</label>
      <div id="tpDimensiHost"></div>
    </div>

    <div class="field">
      <label for="tpSumber">Sumber Referensi</label>
      <input class="input" id="tpSumber" value="${escapeHtml(draft.sumberReferensi)}" placeholder="Contoh: Buku Siswa Kemendikdasmen Bab 2" />
    </div>
  `;

  const renderKko = () => {
    const levelsEl = wrap.querySelector('#kkoLevels');
    const verbsEl = wrap.querySelector('#kkoVerbs');
    const selLabel = wrap.querySelector('#kkoSelectedLabel');
    if (selLabel) selLabel.textContent = `Terpilih: ${draft.kataKerjaOperasional || '-'}`;

    levelsEl.innerHTML = Object.entries(KKO_BLOOM)
      .map(
        ([lvl, info]) => `
          <button type="button" class="kko-level-btn ${activeKkoLevel === lvl ? 'active' : ''}" data-lvl="${lvl}">
            ${escapeHtml(info.label)} (${escapeHtml(info.kategori)})
          </button>
        `
      )
      .join('');

    levelsEl.querySelectorAll('[data-lvl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeKkoLevel = btn.dataset.lvl;
        renderKko();
      });
    });

    const verbs = KKO_BLOOM[activeKkoLevel]?.kata || [];
    verbsEl.innerHTML = verbs
      .map(
        (v) => `
          <button type="button" class="chip ${draft.kataKerjaOperasional === v ? 'selected' : ''}" data-verb="${escapeHtml(v)}">
            ${escapeHtml(v)}
          </button>
        `
      )
      .join('');

    verbsEl.querySelectorAll('[data-verb]').forEach((btn) => {
      btn.addEventListener('click', () => {
        draft.kataKerjaOperasional = btn.dataset.verb;
        renderKko();
      });
    });
  };
  renderKko();

  const renderDimensi = () => {
    const host = wrap.querySelector('#tpDimensiHost');
    if (!host) return;
    host.innerHTML = '';
    host.appendChild(
      createChipPicker({
        options: DIMENSI_PROFIL,
        selected: draft.dimensiProfil,
        onChange: (vals) => {
          draft.dimensiProfil = vals;
        }
      })
    );
  };
  renderDimensi();

  attachCpBankSelector(wrap, mapel, {
    onApply: (item) => {
      wrap.querySelector('#tpElemen').value = item.elemen;
      wrap.querySelector('#tpCp').value = item.rumusanCp;
      const matEl = wrap.querySelector('#tpMateri');
      if (matEl && !matEl.value.trim() && item.materiSaran?.[0]) {
        matEl.value = item.materiSaran[0];
      }
      toast(`Elemen & CP "${item.elemen}" diisikan dari Bank CP.`, 'success');
    }
  });

  // Isi opsi Butir TP Siap Pakai sesuai preset atau CP group yang dipilih
  const tpPresetSel = wrap.querySelector('#tpPresetItem');
  const groupSel = wrap.querySelector('[data-cp-group]');
  const populateTpPresets = () => {
    if (!tpPresetSel) return;
    const gId = groupSel?.value || guessCpRefIdFromMapel(mapel);
    const matchingPresets = PRESET_MAPEL.filter((p) => p.cpRefId === gId);
    const orderedPresets = [
      ...matchingPresets.filter((p) => p.key === defaultPresetKey),
      ...matchingPresets.filter((p) => p.key !== defaultPresetKey)
    ];
    let optsHtml = '<option value="">-- Atau pilih Butir TP Siap Pakai (isi semua kolom otomatis) --</option>';
    for (const pr of orderedPresets) {
      const items = (PAKET_TP_RESMI[pr.key] || []).filter((t) => String(t.semester) === String(semester));
      const allItems = items.length ? items : PAKET_TP_RESMI[pr.key] || [];
      optsHtml += `<optgroup label="${escapeHtml(pr.label)} (Sem ${escapeHtml(semester)})">`;
      allItems.forEach((it) => {
        const realIdx = (PAKET_TP_RESMI[pr.key] || []).indexOf(it);
        optsHtml += `<option value="${escapeHtml(pr.key)}::${realIdx}">[${escapeHtml(it.kodeTp)}] ${escapeHtml(it.elemen)} — ${escapeHtml(it.lingkupMateri)}</option>`;
      });
      optsHtml += '</optgroup>';
    }
    tpPresetSel.innerHTML = optsHtml;
  };
  populateTpPresets();
  groupSel?.addEventListener('change', populateTpPresets);

  tpPresetSel?.addEventListener('change', () => {
    const val = tpPresetSel.value;
    if (!val) return;
    const [pKey, idxStr] = val.split('::');
    const pr = PRESET_MAPEL.find((p) => p.key === pKey);
    const item = (PAKET_TP_RESMI[pKey] || [])[Number(idxStr)];
    if (!pr || !item) return;

    wrap.querySelector('#tpKode').value = item.kodeTp;
    wrap.querySelector('#tpJp').value = item.alokasiJp;
    wrap.querySelector('#tpBab').value = item.bab;
    wrap.querySelector('#tpElemen').value = item.elemen;
    wrap.querySelector('#tpMateri').value = item.lingkupMateri;
    wrap.querySelector('#tpCp').value = getCpTextByElemen(pr.cpRefId, item.elemen);
    wrap.querySelector('#tpRumusan').value = item.rumusanTp;
    wrap.querySelector('#tpSumber').value = item.sumberReferensi || '';

    draft.kataKerjaOperasional = item.kataKerjaOperasional;
    syncKkoLevel(item.kataKerjaOperasional);
    renderKko();

    draft.dimensiProfil = [...(item.dimensiProfil || [])];
    renderDimensi();
    toast(`Butir TP ${item.kodeTp} diisikan otomatis. Anda tetap bebas menyunting.`, 'success');
  });

  wrap.querySelector('#btnAutoTp')?.addEventListener('click', () => {
    const materi = wrap.querySelector('#tpMateri').value.trim();
    const hasil = generateRumusanTp({
      kko: draft.kataKerjaOperasional,
      lingkupMateri: materi,
      dimensi: draft.dimensiProfil
    });
    wrap.querySelector('#tpRumusan').value = hasil;
    toast('Kalimat TP disusun otomatis. Silakan sunting sesuai kebutuhan kelas.', 'success');
  });

  const btnSave = document.createElement('button');
  btnSave.type = 'button';
  btnSave.className = 'btn';
  btnSave.textContent = isEdit ? 'Simpan Perubahan' : 'Simpan TP';
  btnSave.addEventListener('click', () => {
    const kodeTp = wrap.querySelector('#tpKode').value.trim();
    const alokasiJp = Math.max(1, Number(wrap.querySelector('#tpJp').value) || 0);
    const bab = wrap.querySelector('#tpBab').value.trim();
    const elemen = wrap.querySelector('#tpElemen').value.trim();
    const lingkupMateri = wrap.querySelector('#tpMateri').value.trim();
    const rumusanCp = wrap.querySelector('#tpCp').value.trim();
    const rumusanTp = wrap.querySelector('#tpRumusan').value.trim();
    const sumberReferensi = wrap.querySelector('#tpSumber').value.trim();

    if (!kodeTp || !elemen || !lingkupMateri || !rumusanTp) {
      toast('Kode TP, elemen, lingkup materi, dan rumusan TP wajib diisi.', 'warn');
      return;
    }

    const payload = {
      mapelId: mapel.id,
      semester: String(semester),
      urutan: existing?.urutan || nextUrutan,
      bab,
      lingkupMateri,
      elemen,
      rumusanCp,
      kodeTp,
      rumusanTp,
      kataKerjaOperasional: draft.kataKerjaOperasional,
      alokasiJp,
      dimensiProfilJson: toJson(draft.dimensiProfil),
      sumberReferensi
    };

    if (isEdit) {
      update('cpTpAtp', existing.id, payload);
      toast(`TP ${kodeTp} diperbarui.`, 'success');
    } else {
      insert('cpTpAtp', payload);
      toast(`TP ${kodeTp} ditambahkan ke ATP.`, 'success');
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
    title: isEdit ? `Edit Tujuan Pembelajaran (${existing.kodeTp})` : `Tambah Tujuan Pembelajaran — Semester ${semester}`,
    content: wrap,
    large: true,
    footerButtons: [btnCancel, btnSave]
  });
}

function openSplitCpModal({ mapel, semester, existingCount, targetApeJp, currentSumJp, onSaved }) {
  const sisaApe = targetApeJp > currentSumJp ? targetApeJp - currentSumJp : targetApeJp || 12;
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <datalist id="elemenListSplit">
      ${ELEMEN_UMUM.map((e) => `<option value="${escapeHtml(e)}"></option>`).join('')}
    </datalist>
    <div class="alert alert-info" style="flex-direction:column;gap:8px">
      <div>
        <strong>Mode Template Pintar (Offline):</strong> Pilih dari Bank CP Terbaru (BSKAP No. 046/H/KR/2025) atau masukkan CP manual beserta daftar lingkup materi (satu per baris) untuk dipecah menjadi beberapa TP otomatis.
      </div>
      <div class="grid-2" style="width:100%">
        <select class="select input-sm" data-cp-group aria-label="Pilih mata pelajaran dan fase CP"></select>
        <div class="flex gap-8">
          <select class="select input-sm" data-cp-elem aria-label="Pilih elemen CP"></select>
          <button type="button" class="btn btn-soft btn-sm" data-cp-apply>Isi CP &amp; Materi</button>
        </div>
      </div>
    </div>
    <div class="grid-3">
      <div class="field">
        <label for="spElemen">Elemen <span class="req">*</span></label>
        <input class="input" id="spElemen" list="elemenListSplit" placeholder="Misal: Al-Qur'an dan Hadis / Pancasila" />
      </div>
      <div class="field">
        <label for="spBab">Bab / Unit</label>
        <input class="input" id="spBab" placeholder="Misal: Bab 1" />
      </div>
      <div class="field">
        <label for="spJp">Total JP untuk CP ini <span class="req">*</span></label>
        <input class="input" id="spJp" type="number" min="1" max="150" value="${escapeHtml(sisaApe)}" />
      </div>
    </div>
    <div class="field">
      <label for="spCp">Rumusan Capaian Pembelajaran (CP) <span class="req">*</span></label>
      <textarea class="textarea" id="spCp" rows="2" placeholder="Tuliskan kalimat lengkap Capaian Pembelajaran..."></textarea>
    </div>
    <div class="field">
      <label for="spMateri">Daftar Lingkup Materi (satu materi per baris) <span class="req">*</span></label>
      <textarea class="textarea" id="spMateri" rows="4" placeholder="Contoh:&#10;QS Al-Maidah/5:48 tentang kompetisi dalam kebaikan&#10;QS At-Taubah/9:105 tentang etos kerja Islami"></textarea>
    </div>
    <div class="field">
      <label>Dimensi Profil Lulusan Bawaan</label>
      <div id="spDimensiHost"></div>
    </div>
  `;

  let selectedDimensi = ['Penalaran Kritis', 'Kreativitas'];
  wrap.querySelector('#spDimensiHost')?.appendChild(
    createChipPicker({
      options: DIMENSI_PROFIL,
      selected: selectedDimensi,
      onChange: (vals) => {
        selectedDimensi = vals;
      }
    })
  );

  attachCpBankSelector(wrap, mapel, {
    onApply: (item) => {
      wrap.querySelector('#spElemen').value = item.elemen;
      wrap.querySelector('#spCp').value = item.rumusanCp;
      if (item.materiSaran?.length) {
        wrap.querySelector('#spMateri').value = item.materiSaran.join('\n');
      }
      toast(`Elemen, CP, dan saran materi "${item.elemen}" dimuat.`, 'success');
    }
  });

  const btnRun = document.createElement('button');
  btnRun.type = 'button';
  btnRun.className = 'btn';
  btnRun.textContent = 'Pecah & Tambahkan TP';
  btnRun.addEventListener('click', () => {
    const elemen = wrap.querySelector('#spElemen').value.trim();
    const bab = wrap.querySelector('#spBab').value.trim();
    const totalJp = Math.max(1, Number(wrap.querySelector('#spJp').value) || 0);
    const rumusanCp = wrap.querySelector('#spCp').value.trim();
    const lines = wrap
      .querySelector('#spMateri')
      .value.split(/\r?\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (!elemen || !rumusanCp || !lines.length) {
      toast('Elemen, rumusan CP, dan minimal satu baris lingkup materi wajib diisi.', 'warn');
      return;
    }

    const levelProgression = ['C2', 'C3', 'C4', 'C5', 'C6'];
    const kelasAngka = KELAS_TO_ANGKA[mapel.kelas] || mapel.kelas || '10';
    const effectiveTotalJp = Math.max(lines.length, totalJp);
    const baseJp = Math.floor(effectiveTotalJp / lines.length);
    const remainder = effectiveTotalJp % lines.length;

    lines.forEach((materi, idx) => {
      const lvl = levelProgression[Math.min(idx, levelProgression.length - 1)];
      const kko = KKO_BLOOM[lvl].kata[0];
      const jp = baseJp + (idx < remainder ? 1 : 0);
      const seq = existingCount + idx + 1;
      const kodeTp = `${kelasAngka}.${seq}`;
      const rumusanTp = generateRumusanTp({
        kko,
        lingkupMateri: materi,
        dimensi: selectedDimensi
      });

      insert('cpTpAtp', {
        mapelId: mapel.id,
        semester: String(semester),
        urutan: seq,
        bab,
        lingkupMateri: materi,
        elemen,
        rumusanCp,
        kodeTp,
        rumusanTp,
        kataKerjaOperasional: kko,
        alokasiJp: Math.max(1, jp),
        dimensiProfilJson: toJson(selectedDimensi),
        sumberReferensi: ''
      });
    });

    toast(`${lines.length} Tujuan Pembelajaran berhasil disusun dari CP.`, 'success');
    closeModal();
    onSaved?.();
  });

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn btn-light';
  btnCancel.textContent = 'Batal';
  btnCancel.addEventListener('click', () => closeModal());

  openModal({
    title: 'Pecah CP Menjadi Tujuan Pembelajaran (TP)',
    content: wrap,
    large: true,
    footerButtons: [btnCancel, btnRun]
  });
}

function openPresetTpModal({ mapel, semester, existingTps, targetApeJp, onSaved }) {
  let selectedPresetKey = guessPresetKeyFromMapel(mapel);
  let selectedSem = String(semester);

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info">
      <div>
        <strong>Paket CP-TP-ATP Siap Pakai (Kepka BKPDM 020/2026 &amp; BSKAP 046/2025):</strong>
        Tinggal pilih paket kelas dan centang TP yang ingin dimasukkan ke ATP Anda.
      </div>
    </div>
    <div class="grid-2 mb-12">
      <div class="field">
        <label for="ptPresetKey">Paket Mapel &amp; Kelas</label>
        <select class="select" id="ptPresetKey">
          ${RUMPUN_MAPEL.map((r) => {
            const items = PRESET_MAPEL.filter((p) => p.rumpun === r);
            if (!items.length) return '';
            return `<optgroup label="${escapeHtml(r)}">${items
              .map(
                (p) => `<option value="${escapeHtml(p.key)}" ${p.key === selectedPresetKey ? 'selected' : ''}>${escapeHtml(p.label)}</option>`
              )
              .join('')}</optgroup>`;
          }).join('')}
        </select>
      </div>
      <div class="field">
        <label for="ptSem">Semester Paket</label>
        <select class="select" id="ptSem">
          <option value="1" ${selectedSem === '1' ? 'selected' : ''}>Semester 1 (Ganjil)</option>
          <option value="2" ${selectedSem === '2' ? 'selected' : ''}>Semester 2 (Genap)</option>
        </select>
      </div>
    </div>
    <div class="flex-between mb-12">
      <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;cursor:pointer">
        <input type="checkbox" id="ptMatchApe" ${targetApeJp > 0 ? 'checked' : ''} />
        <span>Sesuaikan alokasi JP otomatis ke Target APE (${targetApeJp > 0 ? `${targetApeJp} JP` : 'APE belum dibuat'})</span>
      </label>
      <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;cursor:pointer">
        <input type="checkbox" id="ptReplaceExisting" ${existingTps.length === 0 ? 'checked' : ''} />
        <span>Ganti TP lama di semester ini</span>
      </label>
    </div>
    <div class="table-wrap" style="max-height:340px;overflow-y:auto">
      <table class="data-table">
        <thead>
          <tr>
            <th style="width:36px" class="text-center"><input type="checkbox" id="ptCheckAll" checked aria-label="Pilih semua TP" /></th>
            <th style="width:58px">Kode</th>
            <th>Elemen &amp; Bab</th>
            <th>Tujuan Pembelajaran</th>
            <th style="width:52px" class="text-center">JP</th>
          </tr>
        </thead>
        <tbody id="ptTableBody"></tbody>
      </table>
    </div>
  `;

  const tbody = wrap.querySelector('#ptTableBody');
  const checkAll = wrap.querySelector('#ptCheckAll');
  const renderRows = () => {
    const items = (PAKET_TP_RESMI[selectedPresetKey] || []).filter(
      (it) => String(it.semester) === selectedSem
    );
    tbody.innerHTML = items
      .map(
        (it, idx) => `
          <tr>
            <td class="text-center">
              <input type="checkbox" class="pt-row-check" value="${idx}" checked />
            </td>
            <td><strong>${escapeHtml(it.kodeTp)}</strong></td>
            <td>
              <div style="font-weight:600">${escapeHtml(it.elemen)}</div>
              <div class="muted" style="font-size:11.5px">${escapeHtml(it.bab)}</div>
            </td>
            <td>
              <div>${escapeHtml(it.rumusanTp)}</div>
              <div class="muted" style="font-size:11.5px">KKO: ${escapeHtml(it.kataKerjaOperasional)} · ${escapeHtml((it.dimensiProfil || []).join(', '))}</div>
            </td>
            <td class="text-center"><strong>${it.alokasiJp}</strong></td>
          </tr>
        `
      )
      .join('');
    if (checkAll) checkAll.checked = true;
    tbody.querySelectorAll('.pt-row-check').forEach((cb) => {
      cb.addEventListener('change', () => {
        if (!checkAll) return;
        const boxes = Array.from(tbody.querySelectorAll('.pt-row-check'));
        checkAll.checked = boxes.length > 0 && boxes.every((b) => b.checked);
      });
    });
  };
  renderRows();

  wrap.querySelector('#ptPresetKey')?.addEventListener('change', (e) => {
    selectedPresetKey = e.target.value;
    renderRows();
  });
  wrap.querySelector('#ptSem')?.addEventListener('change', (e) => {
    selectedSem = e.target.value;
    renderRows();
  });
  checkAll?.addEventListener('change', () => {
    wrap.querySelectorAll('.pt-row-check').forEach((cb) => {
      cb.checked = checkAll.checked;
    });
  });

  const btnApply = document.createElement('button');
  btnApply.type = 'button';
  btnApply.className = 'btn';
  btnApply.textContent = 'Masukkan ke ATP';
  btnApply.addEventListener('click', () => {
    const presetObj = PRESET_MAPEL.find((p) => p.key === selectedPresetKey);
    const items = (PAKET_TP_RESMI[selectedPresetKey] || []).filter(
      (it) => String(it.semester) === selectedSem
    );
    const selectedIndices = Array.from(wrap.querySelectorAll('.pt-row-check'))
      .filter((cb) => cb.checked)
      .map((cb) => Number(cb.value));

    if (!selectedIndices.length) {
      toast('Pilih minimal satu TP untuk dimasukkan.', 'warn');
      return;
    }

    const chosen = selectedIndices.map((i) => ({ ...items[i] }));
    const replaceOld = wrap.querySelector('#ptReplaceExisting')?.checked;
    const matchApe = wrap.querySelector('#ptMatchApe')?.checked;
    const semTargetApe = getApeTargetJp(mapel.id, activeSemester);

    if (replaceOld) {
      existingTps.forEach((old) => remove('cpTpAtp', old.id));
    }

    const maxExistingOrder = replaceOld
      ? 0
      : existingTps.reduce((m, t) => Math.max(m, Number(t.urutan) || 0), 0);
    const startOrder = maxExistingOrder + 1;
    const existingJpSum = replaceOld
      ? 0
      : existingTps.reduce((a, t) => a + (Number(t.alokasiJp) || 0), 0);
    const targetForChosen = Math.max(0, semTargetApe - existingJpSum);
    if (matchApe && targetForChosen >= chosen.length) {
      const alloc = matchExactJp(chosen, targetForChosen);
      if (alloc) {
        chosen.forEach((c, idx) => {
          c.alokasiJp = alloc[idx];
        });
      }
    }

    chosen.forEach((item, idx) => {
      insert('cpTpAtp', {
        mapelId: mapel.id,
        semester: String(activeSemester),
        urutan: startOrder + idx,
        bab: item.bab,
        lingkupMateri: item.lingkupMateri,
        elemen: item.elemen,
        rumusanCp: getCpTextByElemen(presetObj?.cpRefId || 'bind_e', item.elemen),
        kodeTp: item.kodeTp,
        rumusanTp: item.rumusanTp,
        kataKerjaOperasional: item.kataKerjaOperasional,
        alokasiJp: item.alokasiJp,
        dimensiProfilJson: toJson(item.dimensiProfil || []),
        sumberReferensi: item.sumberReferensi || ''
      });
    });

    toast(`${chosen.length} TP resmi berhasil dimuat ke ATP Semester ${activeSemester}.`, 'success');
    closeModal();
    onSaved?.();
  });

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn btn-light';
  btnCancel.textContent = 'Batal';
  btnCancel.addEventListener('click', () => closeModal());

  openModal({
    title: `Muat Paket CP-TP-ATP Resmi — ${mapel.namaMapel} (Kelas ${mapel.kelas})`,
    content: wrap,
    large: true,
    footerButtons: [btnCancel, btnApply]
  });
}

export default {
  id: 'cptpatp',
  title: 'CP - TP - ATP',
  orientasi: 'landscape',

  render(container, { navigate, rerender }) {
    const state = getState();
    const mapels = list('mapel');
    const activeMapel = mapels.find((m) => m.id === getActiveMapelId()) || null;

    if (!activeMapel) {
      container.innerHTML = `
        <div class="workspace-header">
          <div>
            <h1 class="workspace-title">CP, TP, dan Alur Tujuan Pembelajaran (ATP)</h1>
            <p class="workspace-subtitle">Pecah Capaian Pembelajaran menjadi TP dan atur alokasi JP sesuai APE.</p>
          </div>
        </div>
        <div class="empty-state">
          <h3>Belum Ada Mata Pelajaran Aktif</h3>
          <p>Hubungi Admin Sekolah untuk menugaskan mata pelajaran ke akun Anda, atau kembali ke Dashboard.</p>
          <button type="button" class="btn" id="atpGoIdentitas">Kembali ke Dashboard</button>
        </div>
      `;
      container.querySelector('#atpGoIdentitas')?.addEventListener('click', () => navigate('dashboard'));
      return;
    }

    const tps = getOrderedTps(activeMapel.id, activeSemester);
    const cekJp = cekJpAtp(activeMapel.id, activeSemester, state);
    const targetApe = getApeTargetJp(activeMapel.id, activeSemester);

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">CP - TP - ATP</h1>
          <p class="workspace-subtitle">
            Mapel: <strong>${escapeHtml(activeMapel.namaMapel)}</strong> (Kelas ${escapeHtml(activeMapel.kelas)})
            &nbsp;·&nbsp; ${badgeHtml(cekJp)}
          </p>
        </div>
        <div class="workspace-actions">
          ${tps.length ? `<button type="button" class="btn btn-soft btn-sm" id="btnExportAtpDocx">📄 Ekspor Word (.docx)</button>` : ''}
          <div class="tabs" role="tablist">
            <button type="button" class="tab-btn ${activeSemester === '1' ? 'active' : ''}" data-sem="1">Semester 1</button>
            <button type="button" class="tab-btn ${activeSemester === '2' ? 'active' : ''}" data-sem="2">Semester 2</button>
          </div>
        </div>
      </div>

      ${
        cekJp.status === 'kurang' || cekJp.status === 'lebih'
          ? `
            <div class="alert alert-warn">
              <div>
                <strong>Validasi JP Lintas Modul:</strong>
                Total alokasi JP pada ATP Semester ${escapeHtml(activeSemester)} adalah <strong>${cekJp.total} JP</strong>,
                sedangkan Jam Efektif Intrakurikuler pada APE adalah <strong>${cekJp.target} JP</strong>
                (${cekJp.status === 'kurang' ? `kurang ${cekJp.selisih} JP` : `lebih ${cekJp.selisih} JP`}).
              </div>
              ${
                tps.length && targetApe > 0
                  ? `<button type="button" class="btn btn-sm btn-soft" id="btnMatchApe">Sesuaikan ke ${targetApe} JP</button>`
                  : ''
              }
            </div>
          `
          : cekJp.status === 'na'
          ? `
            <div class="alert alert-info">
              <div>APE Semester ${escapeHtml(activeSemester)} belum diisi. Buat APE terlebih dahulu agar total JP otomatis tervalidasi.</div>
              <button type="button" class="btn btn-sm btn-soft" id="btnGoApe">Buka APE</button>
            </div>
          `
          : ''
      }

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Daftar Alur Tujuan Pembelajaran — Semester ${escapeHtml(activeSemester)}</h3>
            <p class="card-subtitle">Urutkan alur pembelajaran dari mudah ke kompleks atau sunting tiap TP secara bebas.</p>
          </div>
          <div class="flex gap-8" style="flex-wrap:wrap">
            <button type="button" class="btn btn-soft btn-sm" id="btnLoadPresetTp">⚡ Pilih Paket TP Resmi</button>
            <button type="button" class="btn btn-light btn-sm" id="btnSplitCp">✨ Pecah CP jadi TP</button>
            <button type="button" class="btn btn-sm" id="btnAddTp">+ Tambah TP</button>
          </div>
        </div>

        ${
          tps.length
            ? `
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th style="width:68px">Urutan</th>
                      <th style="width:70px">Kode</th>
                      <th>Elemen &amp; Lingkup Materi</th>
                      <th>Rumusan Tujuan Pembelajaran</th>
                      <th style="width:74px" class="text-center">JP</th>
                      <th style="width:176px" class="text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${tps
                      .map((tp, idx) => {
                        const dims = parseJson(tp.dimensiProfilJson, []);
                        return `
                          <tr>
                            <td>
                              <div class="row-actions">
                                <button type="button" class="icon-btn icon-btn-sm" data-move="up" data-id="${escapeHtml(tp.id)}" ${idx === 0 ? 'disabled' : ''} title="Geser naik">↑</button>
                                <button type="button" class="icon-btn icon-btn-sm" data-move="down" data-id="${escapeHtml(tp.id)}" ${idx === tps.length - 1 ? 'disabled' : ''} title="Geser turun">↓</button>
                              </div>
                            </td>
                            <td><strong>${escapeHtml(tp.kodeTp)}</strong></td>
                            <td>
                              <div style="font-weight:600">${escapeHtml(tp.elemen)}</div>
                              <div class="muted" style="font-size:12px">${escapeHtml(tp.lingkupMateri)}</div>
                            </td>
                            <td>
                              <div>${escapeHtml(tp.rumusanTp)}</div>
                              ${
                                dims.length
                                  ? `<div class="muted" style="font-size:11.5px;margin-top:3px">Dimensi: ${escapeHtml(dims.join(', '))}</div>`
                                  : ''
                              }
                            </td>
                            <td class="text-center"><strong>${escapeHtml(tp.alokasiJp)}</strong></td>
                            <td class="text-right">
                              <div class="row-actions">
                                <button type="button" class="btn btn-soft btn-xs" data-edit-tp="${escapeHtml(tp.id)}">Edit</button>
                                <button type="button" class="btn btn-light btn-xs" data-clone-tp="${escapeHtml(tp.id)}" title="Duplikasi TP">Salin</button>
                                <button type="button" class="btn btn-danger-outline btn-xs" data-del-tp="${escapeHtml(tp.id)}">Hapus</button>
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
                <h3>Belum Ada TP di Semester ${escapeHtml(activeSemester)}</h3>
                <p>Klik "⚡ Pilih Paket TP Resmi" untuk langsung mengisi Tujuan Pembelajaran sesuai CP Kurikulum Merdeka terbaru, atau susun manual.</p>
                <div class="flex gap-8" style="justify-content:center;flex-wrap:wrap">
                  <button type="button" class="btn" id="btnEmptyPresetTp">⚡ Pilih Paket TP Resmi</button>
                  <button type="button" class="btn btn-light" id="btnEmptyAddTp">+ Tambah TP Manual</button>
                </div>
              </div>
            `
        }
      </div>
    `;

    container.querySelectorAll('[data-sem]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeSemester = btn.dataset.sem;
        rerender();
      });
    });

    container.querySelector('#btnGoApe')?.addEventListener('click', () => navigate('ape'));
    container.querySelector('#btnExportAtpDocx')?.addEventListener('click', () => {
      runExportWithToast(() => exportCpTpAtpDocx(activeMapel, activeSemester), 'Menyiapkan berkas Word CP-TP-ATP (.docx)...');
    });

    const openPresetModal = () =>
      openPresetTpModal({
        mapel: activeMapel,
        semester: activeSemester,
        existingTps: tps,
        targetApeJp: targetApe,
        onSaved: rerender
      });
    container.querySelector('#btnLoadPresetTp')?.addEventListener('click', openPresetModal);
    container.querySelector('#btnEmptyPresetTp')?.addEventListener('click', openPresetModal);

    const nextUrutanVal = tps.reduce((m, t) => Math.max(m, Number(t.urutan) || 0), 0) + 1;

    const openAddModal = () =>
      openTpFormModal({
        mapel: activeMapel,
        semester: activeSemester,
        existing: null,
        nextUrutan: nextUrutanVal,
        onSaved: rerender
      });
    container.querySelector('#btnAddTp')?.addEventListener('click', openAddModal);
    container.querySelector('#btnEmptyAddTp')?.addEventListener('click', openAddModal);

    container.querySelector('#btnSplitCp')?.addEventListener('click', () => {
      openSplitCpModal({
        mapel: activeMapel,
        semester: activeSemester,
        existingCount: nextUrutanVal - 1,
        targetApeJp: targetApe,
        currentSumJp: cekJp.total,
        onSaved: rerender
      });
    });

    container.querySelector('#btnMatchApe')?.addEventListener('click', () => {
      const allocated = matchExactJp(tps, targetApe);
      if (!allocated) {
        toast('Target JP APE lebih kecil daripada jumlah TP atau APE belum diisi.', 'warn');
        return;
      }
      tps.forEach((tp, idx) => {
        update('cpTpAtp', tp.id, { alokasiJp: allocated[idx] });
      });
      toast(`Alokasi JP disesuaikan menjadi total ${targetApe} JP sesuai APE.`, 'success');
      rerender();
    });

    container.querySelectorAll('[data-move]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = tps.findIndex((t) => t.id === btn.dataset.id);
        if (idx === -1) return;
        const targetIdx = btn.dataset.move === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= tps.length) return;
        const swapped = [...tps];
        [swapped[idx], swapped[targetIdx]] = [swapped[targetIdx], swapped[idx]];
        swapped.forEach((tp, i) => update('cpTpAtp', tp.id, { urutan: i + 1 }));
        rerender();
      });
    });

    container.querySelectorAll('[data-edit-tp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = tps.find((t) => t.id === btn.dataset.editTp);
        if (row) {
          openTpFormModal({
            mapel: activeMapel,
            semester: activeSemester,
            existing: row,
            nextUrutan: tps.length + 1,
            onSaved: rerender
          });
        }
      });
    });

    container.querySelectorAll('[data-clone-tp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = tps.find((t) => t.id === btn.dataset.cloneTp);
        if (!row) return;
        cloneRecord('cpTpAtp', row.id, {
          urutan: nextUrutanVal,
          kodeTp: `${row.kodeTp}-b`
        });
        toast('Tujuan Pembelajaran berhasil disalin.', 'success');
        rerender();
      });
    });

    container.querySelectorAll('[data-del-tp]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = tps.find((t) => t.id === btn.dataset.delTp);
        if (!row) return;
        const ok = await confirmDialog({
          title: 'Hapus Tujuan Pembelajaran',
          message: `Hapus TP ${row.kodeTp} (${row.lingkupMateri})?`,
          confirmLabel: 'Hapus',
          danger: true
        });
        if (!ok) return;
        remove('cpTpAtp', row.id);
        toast('TP dihapus.', 'info');
        rerender();
      });
    });
  },

  renderDoc(state) {
    const meta = state._meta || {};
    const mapels = (state.mapel || []).filter((m) => !m.isDeleted);
    const activeMapel = mapels.find((m) => m.id === state._ui?.activeMapelId) || mapels[0];
    if (!activeMapel) return null;

    const semLabel = activeSemester === '1' ? '1 (Ganjil)' : '2 (Genap)';
    const tps = (state.cpTpAtp || [])
      .filter((r) => !r.isDeleted && r.mapelId === activeMapel.id && String(r.semester) === String(activeSemester))
      .sort((a, b) => Number(a.urutan || 0) - Number(b.urutan || 0));

    const totalJp = tps.reduce((a, b) => a + Number(b.alokasiJp || 0), 0);
    const apeTarget = getApeTargetJp(activeMapel.id, activeSemester);

    // Hitung rowspan untuk elemen & CP berurutan yang identik
    const spans = new Array(tps.length).fill(1);
    const skip = new Array(tps.length).fill(false);
    for (let i = 0; i < tps.length; i++) {
      if (skip[i]) continue;
      let count = 1;
      for (let j = i + 1; j < tps.length; j++) {
        if (tps[j].elemen === tps[i].elemen && tps[j].rumusanCp === tps[i].rumusanCp) {
          count += 1;
          skip[j] = true;
        } else {
          break;
        }
      }
      spans[i] = count;
    }

    return `
      <div class="doc-title">
        <h2>Capaian Pembelajaran, Tujuan Pembelajaran, dan Alur Tujuan Pembelajaran</h2>
        <p>${escapeHtml(activeMapel.namaMapel)} · Fase ${escapeHtml(activeMapel.fase)} / Kelas ${escapeHtml(activeMapel.kelas)} · Semester ${escapeHtml(semLabel)}</p>
      </div>

      <table class="doc-meta-table">
        <tr><td style="width:20%">Satuan Pendidikan</td><td style="width:10px">:</td><td>${escapeHtml(meta.namaSekolah || '-')}</td><td style="width:18%">Tahun Ajaran</td><td style="width:10px">:</td><td>${escapeHtml(meta.tahunAjaran || '-')}</td></tr>
        <tr><td>Mata Pelajaran</td><td>:</td><td><strong>${escapeHtml(activeMapel.namaMapel)}</strong></td><td>Acuan JP APE</td><td>:</td><td>${apeTarget > 0 ? `${apeTarget} JP Intrakurikuler` : 'Belum diatur'}</td></tr>
      </table>

      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:28px">No</th>
            <th style="width:14%">Elemen</th>
            <th style="width:22%">Capaian Pembelajaran (CP)</th>
            <th style="width:48px">Kode</th>
            <th>Tujuan Pembelajaran (TP)</th>
            <th style="width:15%">Lingkup Materi</th>
            <th style="width:42px">JP</th>
            <th style="width:13%">Dimensi Profil</th>
          </tr>
        </thead>
        <tbody>
          ${
            tps.length
              ? tps
                  .map((tp, idx) => {
                    const dims = parseJson(tp.dimensiProfilJson, []);
                    const mergedCells = !skip[idx]
                      ? `<td rowspan="${spans[idx]}"><strong>${escapeHtml(tp.elemen)}</strong></td>
                         <td rowspan="${spans[idx]}">${formatAcademicHtml(tp.rumusanCp || '-')}</td>`
                      : '';
                    return `
                      <tr>
                        <td class="num">${idx + 1}</td>
                        ${mergedCells}
                        <td class="num"><strong>${escapeHtml(tp.kodeTp)}</strong></td>
                        <td>${formatAcademicHtml(tp.rumusanTp)}</td>
                        <td>${escapeHtml(tp.lingkupMateri)}</td>
                        <td class="num">${escapeHtml(tp.alokasiJp)}</td>
                        <td>${escapeHtml(dims.join(', ') || '-')}</td>
                      </tr>
                    `;
                  })
                  .join('')
              : '<tr><td colspan="8" class="num">Belum ada Tujuan Pembelajaran pada semester ini.</td></tr>'
          }
        </tbody>
        <tfoot>
          <tr>
            <td colspan="6" class="text-right">TOTAL ALOKASI JAM PELAJARAN (SEMESTER ${escapeHtml(activeSemester)})</td>
            <td class="num">${totalJp} JP</td>
            <td>${apeTarget > 0 ? (totalJp === apeTarget ? 'Sesuai APE' : `Target APE: ${apeTarget} JP`) : '-'}</td>
          </tr>
        </tfoot>
      </table>
    `;
  }
};
