import {
  BENTUK_SOAL,
  JENIS_ASESMEN,
  LEVEL_KOGNITIF,
  STATUS_DOKUMEN
} from '../config.js';
import { generateWithAi, hasAiKey } from '../aiHelper.js';
import {
  downloadGoogleFormsScript,
  exportAsesmenKisiDocx,
  exportAsesmenNaskahDocx,
  exportKisiKisiXlsx,
  generateGoogleFormsScript,
  runExportWithToast
} from '../exporter.js';
import {
  createAcademicToolbar,
  createStimulusImageControl,
  formatAcademicHtml,
  packStimulus,
  renderStimulusBlockHtml,
  unpackStimulus
} from '../richText.js';
import {
  cloneAsesmen,
  cloneRecord,
  getActiveMapelId,
  getMeta,
  insert,
  list,
  parseJson,
  remove,
  toJson,
  update
} from '../store.js';
import {
  buildAsesmenPaketDraft,
  buildSoalBatch,
  normalizeSkorSoal
} from '../tahap3Builder.js';
import {
  closeModal,
  confirmDialog,
  debounce,
  escapeHtml,
  openModal,
  toast
} from '../ui.js';
import {
  auditConstructiveAlignment,
  badgeHtml,
  cekKeselarasanSoal,
  cekSkorAsesmen,
  klasifikasiBloomTp
} from '../validators.js';

let editingAsesmenId = null;
let filterSemester = 'all';
let previewMode = 'naskah'; // 'naskah' | 'kisi' | 'kunci'

function openGoogleFormsModal(asesmenId) {
  let result;
  try {
    result = generateGoogleFormsScript(asesmenId);
  } catch (err) {
    toast(err.message || 'Gagal menyiapkan skrip Google Forms.', 'error');
    return;
  }

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info">
      <div>
        <strong>Generator Kuis Google Forms Otomatis (${result.totalPoints} Poin):</strong>
        Buka <a href="https://script.new" target="_blank" rel="noopener">script.new</a>, tempel skrip di bawah ini, lalu jalankan fungsi <code>buatKuisPerangkatAjar()</code>.
      </div>
    </div>
    <div class="field">
      <label for="gfScriptArea">
        <span>Kode Google Apps Script (<code>${escapeHtml(result.filename)}</code>)</span>
        <span class="badge badge-ok">Total: ${result.totalPoints} Poin</span>
      </label>
      <textarea class="textarea" id="gfScriptArea" rows="12" readonly style="font-family:Consolas,monospace;font-size:12px">${escapeHtml(result.script)}</textarea>
    </div>
  `;

  const btnCopy = document.createElement('button');
  btnCopy.type = 'button';
  btnCopy.className = 'btn btn-soft';
  btnCopy.textContent = '📋 Salin Skrip';
  btnCopy.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(result.script);
      toast('Skrip Google Forms berhasil disalin ke papan klip.', 'success');
    } catch {
      wrap.querySelector('#gfScriptArea')?.select();
      document.execCommand('copy');
      toast('Skrip disalin.', 'success');
    }
  });

  const btnDl = document.createElement('button');
  btnDl.type = 'button';
  btnDl.className = 'btn';
  btnDl.textContent = '⬇ Unduh Berkas .gs';
  btnDl.addEventListener('click', () => {
    downloadGoogleFormsScript(asesmenId);
    toast(`Berkas ${result.filename} diunduh.`, 'success');
  });

  const btnClose = document.createElement('button');
  btnClose.type = 'button';
  btnClose.className = 'btn btn-light';
  btnClose.textContent = 'Tutup';
  btnClose.addEventListener('click', () => closeModal());

  openModal({
    title: 'Generator Skrip Kuis Google Forms (.gs)',
    content: wrap,
    large: true,
    footerButtons: [btnClose, btnCopy, btnDl]
  });
}

const LETTERS = [
  'A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M',
  'N', 'O', 'P', 'Q', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'
];

function letterAt(idx) {
  let n = Math.max(0, Math.floor(Number(idx) || 0));
  if (n < LETTERS.length) return LETTERS[n];
  let out = '';
  do {
    out = LETTERS[n % 26] + out;
    n = Math.floor(n / 26) - 1;
  } while (n >= 0);
  return out;
}

function getOrderedTps(mapelId, semester = null) {
  return list('cpTpAtp', { where: { mapelId } })
    .filter((t) => !semester || String(t.semester) === String(semester))
    .sort((a, b) => {
      const s = Number(a.semester || 0) - Number(b.semester || 0);
      return s !== 0 ? s : Number(a.urutan || 0) - Number(b.urutan || 0);
    });
}

function getOrderedSoal(asesmenId) {
  return list('asesmenSoal', { where: { asesmenId } }).sort(
    (a, b) => Number(a.nomorUrut || 0) - Number(b.nomorUrut || 0)
  );
}

function openBatchAsesmenModal({ mapel, moduls, existingPaket = null, onSaved }) {
  const isNewPaket = !existingPaket;
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info">
      <div>
        <strong>Generator Paket &amp; Bank Soal Otomatis:</strong>
        Sistem merakit soal kontekstual sesuai mata pelajaran lengkap dengan stimulus HOTS, kunci jawaban bervariasi, pembahasan, pedoman penskoran, dan pembagian skor tepat <strong>${escapeHtml(existingPaket ? existingPaket.totalSkorTarget : 100)} poin</strong>.
      </div>
    </div>
    ${
      isNewPaket
        ? `
          <div class="grid-3">
            <div class="field">
              <label for="baJenis">Jenis Asesmen</label>
              <select class="select" id="baJenis">
                ${JENIS_ASESMEN.map((j) => `<option value="${escapeHtml(j)}" ${j === 'Sumatif Bab' ? 'selected' : ''}>${escapeHtml(j)}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="baSem">Semester</label>
              <select class="select" id="baSem">
                <option value="1">Semester 1</option>
                <option value="2">Semester 2</option>
              </select>
            </div>
            <div class="field">
              <label for="baDurasi">Durasi (Menit)</label>
              <input class="input" id="baDurasi" type="number" min="15" max="180" value="60" />
            </div>
          </div>
          <div class="field">
            <label for="baModul">Tautkan ke Modul Ajar (Opsional)</label>
            <select class="select" id="baModul">
              <option value="">-- Cakup semua TP pada semester terpilih --</option>
              ${moduls.map((m) => `<option value="${escapeHtml(m.id)}">[Smt ${escapeHtml(m.semester)}] ${escapeHtml(m.judulModul)}</option>`).join('')}
            </select>
          </div>
        `
        : ''
    }
    <div class="grid-4">
      <div class="field">
        <label for="baPg">Jml PG</label>
        <input class="input" id="baPg" type="number" min="0" max="40" value="5" />
      </div>
      <div class="field">
        <label for="baPgk">PG Kompleks</label>
        <input class="input" id="baPgk" type="number" min="0" max="20" value="2" />
      </div>
      <div class="field">
        <label for="baBs">Benar-Salah</label>
        <input class="input" id="baBs" type="number" min="0" max="20" value="1" />
      </div>
      <div class="field">
        <label for="baJodoh">Menjodohkan</label>
        <input class="input" id="baJodoh" type="number" min="0" max="20" value="1" />
      </div>
    </div>
    <div class="grid-2">
      <div class="field">
        <label for="baUraian">Jml Uraian (HOTS)</label>
        <input class="input" id="baUraian" type="number" min="0" max="20" value="2" />
      </div>
      <div class="field">
        <label for="baHotsPct">Proporsi Soal HOTS (%)</label>
        <input class="input" id="baHotsPct" type="number" min="0" max="100" value="60" />
      </div>
    </div>
  `;

  const btnRun = document.createElement('button');
  btnRun.type = 'button';
  btnRun.className = 'btn';
  btnRun.textContent = isNewPaket ? 'Buat Paket & Soal (100 Poin)' : 'Tambahkan Butir Soal';
  btnRun.addEventListener('click', () => {
    const bentukCounts = {
      PG: Math.max(0, Number(wrap.querySelector('#baPg').value) || 0),
      'PG Kompleks': Math.max(0, Number(wrap.querySelector('#baPgk').value) || 0),
      'Benar-Salah': Math.max(0, Number(wrap.querySelector('#baBs').value) || 0),
      Menjodohkan: Math.max(0, Number(wrap.querySelector('#baJodoh').value) || 0),
      Uraian: Math.max(0, Number(wrap.querySelector('#baUraian').value) || 0)
    };
    const totalCount = Object.values(bentukCounts).reduce((a, b) => a + b, 0);
    if (totalCount < 1) {
      toast('Masukkan minimal 1 butir soal.', 'warn');
      return;
    }
    const rawHotsVal = wrap.querySelector('#baHotsPct').value.trim();
    const parsedHots = rawHotsVal === '' ? 60 : Number(rawHotsVal);
    const proporsiHots = Math.min(1, Math.max(0, (Number.isFinite(parsedHots) ? parsedHots : 60) / 100));

    let paket = existingPaket;
    let tpsForSoal = [];
    if (isNewPaket) {
      const jenisAsesmen = wrap.querySelector('#baJenis').value;
      const modId = wrap.querySelector('#baModul').value;
      const mod = moduls.find((m) => m.id === modId) || null;
      const sem = mod ? String(mod.semester) : wrap.querySelector('#baSem').value;
      const durasiMenit = Number(wrap.querySelector('#baDurasi').value) || 60;
      const semTps = getOrderedTps(mapel.id, sem);
      if (mod) {
        const modTpIds = parseJson(mod.tpIdsJson, []);
        tpsForSoal = semTps.filter((t) => modTpIds.includes(t.id));
      }
      if (!tpsForSoal.length) tpsForSoal = semTps;

      paket = insert(
        'asesmen',
        buildAsesmenPaketDraft({
          mapel,
          modul: mod,
          semester: sem,
          jenisAsesmen,
          durasiMenit,
          totalSkorTarget: 100
        })
      );
      editingAsesmenId = paket.id;
    } else {
      const semTps = getOrderedTps(mapel.id, paket.semester);
      const mod = moduls.find((m) => m.id === paket.modulId) || null;
      if (mod) {
        const modTpIds = parseJson(mod.tpIdsJson, []);
        tpsForSoal = semTps.filter((t) => modTpIds.includes(t.id));
      }
      if (!tpsForSoal.length) tpsForSoal = semTps;
    }

    const existingSoal = getOrderedSoal(paket.id);
    const maxExistingNomor = existingSoal.reduce((m, s) => Math.max(m, Math.round(Number(s.nomorUrut) || 0)), 0);
    const batch = buildSoalBatch({
      mapel,
      asesmenId: paket.id,
      tpList: tpsForSoal,
      bentukCounts,
      targetSkor: paket.totalSkorTarget || 100,
      startNomor: maxExistingNomor + 1,
      proporsiHots
    });

    if (!existingSoal.length) {
      batch.forEach((s) => insert('asesmenSoal', s));
    } else {
      // Tambahkan lalu normalkan seluruh soal agar total tetap tepat target
      const inserted = batch.map((s) => insert('asesmenSoal', s));
      const combined = [...existingSoal, ...inserted];
      const normalized = normalizeSkorSoal(combined, paket.totalSkorTarget || 100);
      normalized.forEach((s) => update('asesmenSoal', s.id, { skorMaks: s.skorMaks }));
    }

    toast(`${batch.length} butir soal berhasil dibuat (total ${paket.totalSkorTarget || 100} poin).`, 'success');
    closeModal();
    onSaved?.();
  });

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn btn-light';
  btnCancel.textContent = 'Batal';
  btnCancel.addEventListener('click', () => closeModal());

  openModal({
    title: isNewPaket ? 'Buat Paket Soal Otomatis (100 Poin)' : 'Generate Tambahan Butir Soal',
    content: wrap,
    footerButtons: [btnCancel, btnRun]
  });
}

function openSoalModal({ mapel, paket, tps, existing, nextNomor, onSaved }) {
  const isEdit = Boolean(existing);
  const unpackedStim = unpackStimulus(existing?.stimulus || '');
  let stimImgState = {
    imageDataUrl: unpackedStim.imageDataUrl,
    imageCaption: unpackedStim.imageCaption
  };
  const draft = {
    tpId: existing?.tpId || tps[0]?.id || '',
    nomorUrut: existing?.nomorUrut || nextNomor,
    bentukSoal: existing?.bentukSoal || 'PG',
    levelKognitif: existing?.levelKognitif || 'L2',
    isHots: existing ? String(existing.isHots) === 'true' || existing.isHots === true : false,
    indikatorSoal: existing?.indikatorSoal || '',
    stimulus: unpackedStim.text,
    pertanyaan: existing?.pertanyaan || '',
    opsi: parseJson(existing?.opsiJson, ['Opsi A', 'Opsi B', 'Opsi C', 'Opsi D', 'Opsi E']),
    kunciJawaban: existing?.kunciJawaban || 'A',
    pembahasan: existing?.pembahasan || '',
    pedomanPenskoran: existing?.pedomanPenskoran || 'Skor penuh bila jawaban benar.',
    skorMaks: Number(existing?.skorMaks) || 10
  };

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="grid-4">
      <div class="field">
        <label for="slNo">Nomor</label>
        <input class="input" id="slNo" type="number" min="1" value="${escapeHtml(draft.nomorUrut)}" />
      </div>
      <div class="field">
        <label for="slBentuk">Bentuk Soal</label>
        <select class="select" id="slBentuk">
          ${BENTUK_SOAL.map((b) => `<option value="${escapeHtml(b.value)}" ${draft.bentukSoal === b.value ? 'selected' : ''}>${escapeHtml(b.label)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="slLevel">Level Kognitif</label>
        <select class="select" id="slLevel">
          ${LEVEL_KOGNITIF.map((l) => `<option value="${escapeHtml(l.value)}" ${draft.levelKognitif === l.value ? 'selected' : ''}>${escapeHtml(l.value)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="slSkor">Skor Maks</label>
        <input class="input" id="slSkor" type="number" min="1" max="100" value="${escapeHtml(draft.skorMaks)}" />
      </div>
    </div>

    <div class="grid-2">
      <div class="field">
        <label for="slTp">TP Tertaut (Acuan KKO Bloom)</label>
        <select class="select" id="slTp">
          <option value="">-- Tidak ditautkan --</option>
          ${tps
            .map((t) => {
              const bl = klasifikasiBloomTp(t);
              return `<option value="${escapeHtml(t.id)}" ${draft.tpId === t.id ? 'selected' : ''}>[${escapeHtml(t.kodeTp)} · ${bl.level} ${bl.kategori}] ${escapeHtml(t.lingkupMateri)}</option>`;
            })
            .join('')}
        </select>
      </div>
      <div class="field" style="justify-content:center">
        <label style="justify-content:flex-start;cursor:pointer;margin-top:18px">
          <input type="checkbox" id="slHots" ${draft.isHots ? 'checked' : ''} />
          <span>Tandai sebagai Soal <strong>HOTS</strong> (Higher Order Thinking Skills)</span>
        </label>
      </div>
    </div>

    <div id="slAlignHint" class="mb-12"></div>

    <div class="field">
      <label for="slIndikator">
        <span>Indikator Soal (untuk Kisi-Kisi)</span>
        <button type="button" class="btn btn-soft btn-xs" id="btnGenIndikator">↻ Buat dari TP</button>
      </label>
      <input class="input" id="slIndikator" value="${escapeHtml(draft.indikatorSoal)}" placeholder="Disajikan kasus ..., peserta didik dapat ..." />
    </div>

    <div id="slStimImgHost"></div>
    <div id="slAcadToolbarHost"></div>

    <div class="field">
      <label for="slStimulus">Stimulus / Wacana / Kasus (Opsional — Mendukung Simbol MIPA &amp; Arab RTL)</label>
      <textarea class="textarea" id="slStimulus" rows="2" placeholder="Teks kutipan ayat, rumus reaksi, kasus sosial, atau data tabel...">${escapeHtml(draft.stimulus)}</textarea>
    </div>

    <div class="field">
      <label for="slPertanyaan">Pertanyaan / Pokok Soal <span class="req">*</span></label>
      <textarea class="textarea" id="slPertanyaan" rows="2">${escapeHtml(draft.pertanyaan)}</textarea>
    </div>

    <div id="slOpsiHost" class="mb-12"></div>

    <div class="grid-2">
      <div class="field">
        <label for="slPembahasan">Pembahasan Singkat</label>
        <textarea class="textarea" id="slPembahasan" rows="2">${escapeHtml(draft.pembahasan)}</textarea>
      </div>
      <div class="field">
        <label for="slPedoman">Pedoman Penskoran</label>
        <textarea class="textarea" id="slPedoman" rows="2">${escapeHtml(draft.pedomanPenskoran)}</textarea>
      </div>
    </div>
  `;

  const bentukSel = wrap.querySelector('#slBentuk');
  const levelSel = wrap.querySelector('#slLevel');
  const tpSel = wrap.querySelector('#slTp');
  const hotsChk = wrap.querySelector('#slHots');
  const alignHost = wrap.querySelector('#slAlignHint');
  const opsiHost = wrap.querySelector('#slOpsiHost');

  const refreshAlignHint = () => {
    if (!alignHost) return;
    const tp = tps.find((t) => t.id === tpSel?.value) || null;
    const res = cekKeselarasanSoal(
      { levelKognitif: levelSel?.value || 'L2', isHots: Boolean(hotsChk?.checked) },
      tp
    );
    const isWarn = res.status === 'under' || res.status === 'tanpa_tp' || res.status === 'inkonsisten_hots';
    alignHost.innerHTML = `
      <div class="alert ${isWarn ? 'alert-warn' : 'alert-info'}" style="margin-bottom:0;padding:8px 12px;align-items:center">
        <div style="font-size:12px">
          <strong>Constructive Alignment:</strong> <span class="badge ${res.badgeClass}">${escapeHtml(res.label)}</span>
          &nbsp;${escapeHtml(res.detail)}
        </div>
        ${
          tp && (res.status === 'under' || res.status === 'inkonsisten_hots')
            ? `<button type="button" class="btn btn-soft btn-xs" id="btnAutoAlignModal">⚡ Sesuaikan ke ${escapeHtml(res.recommendedLevel)}</button>`
            : ''
        }
      </div>
    `;
    alignHost.querySelector('#btnAutoAlignModal')?.addEventListener('click', () => {
      if (res.recommendedLevel) levelSel.value = res.recommendedLevel;
      hotsChk.checked = Boolean(res.recommendedHots);
      refreshAlignHint();
    });
  };

  levelSel?.addEventListener('change', () => {
    if (levelSel.value === 'L3') hotsChk.checked = true;
    else if (levelSel.value === 'L1') hotsChk.checked = false;
    refreshAlignHint();
  });
  tpSel?.addEventListener('change', refreshAlignHint);
  hotsChk?.addEventListener('change', refreshAlignHint);
  refreshAlignHint();

  let lastFocusedModalEl = wrap.querySelector('#slPertanyaan');
  wrap.addEventListener('focusin', (e) => {
    if (e.target && (e.target.tagName === 'TEXTAREA' || (e.target.tagName === 'INPUT' && e.target.type === 'text'))) {
      lastFocusedModalEl = e.target;
    }
  });

  wrap.querySelector('#slStimImgHost')?.appendChild(
    createStimulusImageControl({
      initialDataUrl: stimImgState.imageDataUrl,
      initialCaption: stimImgState.imageCaption,
      pasteTarget: wrap.querySelector('#slStimulus'),
      onChange: (next) => {
        stimImgState = next;
      }
    })
  );

  wrap.querySelector('#slAcadToolbarHost')?.appendChild(
    createAcademicToolbar({
      getTarget: () =>
        lastFocusedModalEl && lastFocusedModalEl.isConnected
          ? lastFocusedModalEl
          : wrap.querySelector('#slPertanyaan'),
      compact: true
    })
  );

  wrap.querySelector('#btnGenIndikator')?.addEventListener('click', () => {
    const tp = tps.find((t) => t.id === wrap.querySelector('#slTp').value);
    if (!tp) {
      toast('Pilih TP terlebih dahulu.', 'warn');
      return;
    }
    const modeCtx = hotsChk.checked ? 'studi kasus kontekstual' : 'pernyataan konsep';
    wrap.querySelector('#slIndikator').value = `Disajikan ${modeCtx} tentang ${tp.lingkupMateri}, peserta didik mampu ${tp.kataKerjaOperasional || 'menganalisis'} pokok persoalan secara tepat.`;
  });

  const renderOpsiEditor = () => {
    const b = bentukSel.value;
    if (b === 'PG' || b === 'PG Kompleks') {
      const arr = Array.isArray(draft.opsi) && typeof draft.opsi[0] === 'string'
        ? draft.opsi
        : ['Pilihan A', 'Pilihan B', 'Pilihan C', 'Pilihan D', 'Pilihan E'];
      while (arr.length < (b === 'PG' ? 5 : 4)) arr.push('');
      const kunciParts = String(draft.kunciJawaban || 'A')
        .split(/[,\s]+/)
        .map((s) => s.trim().toUpperCase())
        .filter(Boolean);

      opsiHost.innerHTML = `
        <div class="field">
          <label>Pilihan Jawaban (${b === 'PG' ? 'Pilih 1 Kunci' : 'Centang Multi Kunci'})</label>
          ${arr
            .map(
              (opt, idx) => `
                <div class="flex gap-8 mb-12" style="align-items:center;margin-bottom:6px">
                  <span class="badge badge-info" style="width:28px;justify-content:center">${letterAt(idx)}</span>
                  <input class="input input-sm sl-opt-str" value="${escapeHtml(opt)}" style="flex:1" />
                  <label style="display:flex;align-items:center;gap:4px;font-size:12px;cursor:pointer">
                    <input type="${b === 'PG' ? 'radio' : 'checkbox'}" name="slKunciChoice" class="sl-kunci-chk" value="${letterAt(idx)}" ${kunciParts.includes(letterAt(idx)) ? 'checked' : ''} />
                    Kunci
                  </label>
                </div>
              `
            )
            .join('')}
        </div>
      `;
    } else if (b === 'Benar-Salah') {
      const rows = Array.isArray(draft.opsi) && draft.opsi[0] && typeof draft.opsi[0] === 'object' && 'pernyataan' in draft.opsi[0]
        ? draft.opsi
        : [
            { pernyataan: 'Pernyataan 1...', kunci: 'Benar' },
            { pernyataan: 'Pernyataan 2...', kunci: 'Salah' }
          ];
      opsiHost.innerHTML = `
        <div class="flex-between mb-12">
          <strong style="font-size:12.5px">Daftar Pernyataan Benar / Salah</strong>
          <button type="button" class="btn btn-soft btn-xs" id="slAddBs">+ Pernyataan</button>
        </div>
        <div id="slBsWrap">
          ${rows
            .map(
              (r, idx) => `
                <div class="flex gap-8 sl-bs-row" style="align-items:center;margin-bottom:6px">
                  <span class="badge badge-muted">${idx + 1}</span>
                  <input class="input input-sm bs-text" value="${escapeHtml(r.pernyataan || '')}" style="flex:1" />
                  <select class="select input-sm bs-val" style="width:105px">
                    <option value="Benar" ${r.kunci === 'Benar' ? 'selected' : ''}>Benar</option>
                    <option value="Salah" ${r.kunci === 'Salah' ? 'selected' : ''}>Salah</option>
                  </select>
                  <button type="button" class="btn btn-danger-outline btn-xs" data-del-bs="${idx}">×</button>
                </div>
              `
            )
            .join('')}
        </div>
      `;
      opsiHost.querySelector('#slAddBs')?.addEventListener('click', () => {
        draft.opsi = readOpsiState().opsi;
        draft.opsi.push({ pernyataan: '', kunci: 'Benar' });
        renderOpsiEditor();
      });
      opsiHost.querySelectorAll('[data-del-bs]').forEach((btn) => {
        btn.addEventListener('click', () => {
          draft.opsi = readOpsiState().opsi;
          draft.opsi.splice(Number(btn.dataset.delBs), 1);
          renderOpsiEditor();
        });
      });
    } else if (b === 'Menjodohkan') {
      const rows = Array.isArray(draft.opsi) && draft.opsi[0] && typeof draft.opsi[0] === 'object' && 'kiri' in draft.opsi[0]
        ? draft.opsi
        : [
            { kiri: 'Premis 1', kanan: 'Pasangan A' },
            { kiri: 'Premis 2', kanan: 'Pasangan B' },
            { kiri: 'Premis 3', kanan: 'Pasangan C' }
          ];
      opsiHost.innerHTML = `
        <div class="flex-between mb-12">
          <strong style="font-size:12.5px">Pasangan Premis (Kiri) ↔ Respon Benar (Kanan)</strong>
          <button type="button" class="btn btn-soft btn-xs" id="slAddJod">+ Pasangan</button>
        </div>
        <div id="slJodWrap">
          ${rows
            .map(
              (r, idx) => `
                <div class="flex gap-8 sl-jod-row" style="align-items:center;margin-bottom:6px">
                  <span class="badge badge-muted">${idx + 1}</span>
                  <input class="input input-sm jod-kiri" value="${escapeHtml(r.kiri || '')}" placeholder="Premis kiri" style="flex:1" />
                  <span>↔</span>
                  <input class="input input-sm jod-kanan" value="${escapeHtml(r.kanan || '')}" placeholder="Pasangan kanan" style="flex:1" />
                  <button type="button" class="btn btn-danger-outline btn-xs" data-del-jod="${idx}">×</button>
                </div>
              `
            )
            .join('')}
        </div>
      `;
      opsiHost.querySelector('#slAddJod')?.addEventListener('click', () => {
        draft.opsi = readOpsiState().opsi;
        draft.opsi.push({ kiri: '', kanan: '' });
        renderOpsiEditor();
      });
      opsiHost.querySelectorAll('[data-del-jod]').forEach((btn) => {
        btn.addEventListener('click', () => {
          draft.opsi = readOpsiState().opsi;
          draft.opsi.splice(Number(btn.dataset.delJod), 1);
          renderOpsiEditor();
        });
      });
    } else {
      opsiHost.innerHTML = `
        <div class="field">
          <label for="slKunciUraian">Kunci Jawaban Uraian <span class="req">*</span></label>
          <textarea class="textarea" id="slKunciUraian" rows="3">${escapeHtml(draft.kunciJawaban || '')}</textarea>
        </div>
      `;
    }
  };

  const readOpsiState = () => {
    const b = bentukSel.value;
    if (b === 'PG' || b === 'PG Kompleks') {
      const opsi = Array.from(opsiHost.querySelectorAll('.sl-opt-str')).map((i) => i.value.trim());
      const keys = Array.from(opsiHost.querySelectorAll('.sl-kunci-chk'))
        .filter((c) => c.checked)
        .map((c) => c.value);
      return { opsi, kunciJawaban: keys.join(', ') || 'A' };
    }
    if (b === 'Benar-Salah') {
      const opsi = Array.from(opsiHost.querySelectorAll('.sl-bs-row')).map((r) => ({
        pernyataan: r.querySelector('.bs-text').value.trim(),
        kunci: r.querySelector('.bs-val').value
      }));
      const kunciJawaban = opsi.map((r, i) => `${i + 1}:${r.kunci}`).join(', ');
      return { opsi, kunciJawaban };
    }
    if (b === 'Menjodohkan') {
      const opsi = Array.from(opsiHost.querySelectorAll('.sl-jod-row')).map((r) => ({
        kiri: r.querySelector('.jod-kiri').value.trim(),
        kanan: r.querySelector('.jod-kanan').value.trim()
      }));
      const n = opsi.length;
      const kunciJawaban = opsi
        .map((_, i) => {
          const rightIdx = n > 1 ? (i - 1 + n) % n : 0;
          return `${i + 1}-${letterAt(rightIdx)}`;
        })
        .join(', ');
      return { opsi, kunciJawaban };
    }
    return {
      opsi: [],
      kunciJawaban: opsiHost.querySelector('#slKunciUraian')?.value.trim() || ''
    };
  };

  renderOpsiEditor();
  bentukSel?.addEventListener('change', () => {
    if (bentukSel.value === 'Uraian') draft.kunciJawaban = '';
    else if (bentukSel.value === 'PG') draft.kunciJawaban = 'A';
    else if (bentukSel.value === 'PG Kompleks') draft.kunciJawaban = 'A, C';
    renderOpsiEditor();
  });

  const btnSave = document.createElement('button');
  btnSave.type = 'button';
  btnSave.className = 'btn';
  btnSave.textContent = isEdit ? 'Simpan Soal' : 'Tambahkan Soal';
  btnSave.addEventListener('click', () => {
    const pertanyaan = wrap.querySelector('#slPertanyaan').value.trim();
    if (!pertanyaan) {
      toast('Pertanyaan soal wajib diisi.', 'warn');
      return;
    }
    const { opsi, kunciJawaban } = readOpsiState();
    const payload = {
      asesmenId: paket.id,
      mapelId: mapel.id,
      tpId: wrap.querySelector('#slTp').value,
      nomorUrut: Math.max(1, Math.round(Number(wrap.querySelector('#slNo').value) || 1)),
      bentukSoal: bentukSel.value,
      levelKognitif: levelSel.value,
      isHots: Boolean(hotsChk.checked),
      indikatorSoal: wrap.querySelector('#slIndikator').value.trim(),
      stimulus: packStimulus({
        text: wrap.querySelector('#slStimulus').value.trim(),
        imageDataUrl: stimImgState.imageDataUrl,
        imageCaption: stimImgState.imageCaption
      }),
      pertanyaan,
      opsiJson: toJson(opsi),
      kunciJawaban,
      pembahasan: wrap.querySelector('#slPembahasan').value.trim(),
      pedomanPenskoran: wrap.querySelector('#slPedoman').value.trim(),
      skorMaks: Math.max(1, Number(wrap.querySelector('#slSkor').value) || 5)
    };

    if (isEdit) {
      update('asesmenSoal', existing.id, payload);
      toast(`Soal nomor ${payload.nomorUrut} diperbarui.`, 'success');
    } else {
      insert('asesmenSoal', payload);
      toast(`Soal nomor ${payload.nomorUrut} ditambahkan.`, 'success');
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
    title: isEdit ? `Edit Butir Soal No. ${existing.nomorUrut}` : 'Tambah Butir Soal Baru',
    content: wrap,
    large: true,
    footerButtons: [btnCancel, btnSave]
  });
}

function autoFixSoalAlignment(soals, tpMap, fallbackTp = null) {
  let fixed = 0;
  for (const s of soals) {
    let tp = tpMap.get(s.tpId) || null;
    const patch = {};
    if (!tp && fallbackTp) {
      tp = fallbackTp;
      patch.tpId = fallbackTp.id;
    }
    const res = cekKeselarasanSoal(s, tp);
    let nextLvl = null;
    let nextHots = null;
    if (res.status === 'under' || res.status === 'inkonsisten_hots') {
      nextLvl = res.recommendedLevel || 'L2';
      nextHots = Boolean(res.recommendedHots);
      patch.levelKognitif = nextLvl;
      patch.isHots = nextHots;
    } else if (Object.keys(patch).length > 0 && tp) {
      const bl = klasifikasiBloomTp(tp);
      if ((s.levelKognitif === 'L1' ? 1 : s.levelKognitif === 'L3' ? 3 : 2) < bl.expectedSoalRank) {
        nextLvl = bl.expectedSoalLevel;
        nextHots = bl.expectedSoalLevel === 'L3';
        patch.levelKognitif = nextLvl;
        patch.isHots = nextHots;
      }
    }
    // Perkaya pula stimulus & indikator soal bila dinaikkan ke level HOTS (L3) dan stimulus masih kosong
    if (nextLvl === 'L3' && tp) {
      const unpacked = unpackStimulus(s.stimulus);
      if (!unpacked.text.trim() && !unpacked.imageDataUrl) {
        patch.stimulus = `Perhatikan studi kasus berikut: Pada penerapan materi ${tp.lingkupMateri || 'pembelajaran'}, ditemukan permasalahan kontekstual yang menuntut analisis konsep ${tp.elemen || 'utama'} secara kritis dan berbasis bukti.`;
      }
      if (!String(s.indikatorSoal || '').trim() || /pernyataan konsep/i.test(String(s.indikatorSoal || ''))) {
        patch.indikatorSoal = `Disajikan studi kasus kontekstual tentang ${tp.lingkupMateri || 'materi'}, peserta didik dapat ${tp.kataKerjaOperasional || 'menganalisis'} pokok permasalahan dan solusi secara tepat.`;
      }
    }
    if (Object.keys(patch).length > 0) {
      update('asesmenSoal', s.id, patch);
      fixed += 1;
    }
  }
  return fixed;
}

function renderPaketEditor(container, { mapel, paket, moduls, tps, rerender, refreshPreview }) {
  const soals = getOrderedSoal(paket.id);
  const skorCek = cekSkorAsesmen(paket.id);
  const tpMap = new Map(tps.map((t) => [t.id, t]));
  const paketChecks = soals.map((s) => ({ soal: s, check: cekKeselarasanSoal(s, tpMap.get(s.tpId) || null) }));
  const misalignedInPaket = paketChecks.filter(
    (x) => x.check.status === 'under' || x.check.status === 'tanpa_tp' || x.check.status === 'inkonsisten_hots'
  );

  container.innerHTML = `
    <div class="workspace-header">
      <div>
        <div class="flex gap-8" style="align-items:center;margin-bottom:4px">
          <button type="button" class="btn btn-light btn-sm" id="asBack">← Kembali ke Daftar Paket</button>
          <span id="asSkorBadge">${badgeHtml(skorCek, 'Poin')}</span>
        </div>
        <h1 class="workspace-title" style="font-size:18px">${escapeHtml(paket.judulPaket)}</h1>
      </div>
      <div class="workspace-actions" style="flex-wrap:wrap">
        <button type="button" class="btn btn-sm" id="asExpNaskahDocx" ${soals.length ? '' : 'disabled'}>📄 Naskah (.docx)</button>
        <button type="button" class="btn btn-soft btn-sm" id="asExpKisiXlsx" ${soals.length ? '' : 'disabled'}>📊 Kisi &amp; Skor (.xlsx)</button>
        <button type="button" class="btn btn-light btn-sm" id="asExpKisiDocx" ${soals.length ? '' : 'disabled'}>📑 Kisi (.docx)</button>
        <button type="button" class="btn btn-light btn-sm" id="asExpGForms" ${soals.length ? '' : 'disabled'}>📝 Google Forms (.gs)</button>
        <div class="tabs" role="tablist" title="Pilih dokumen yang ditampilkan di pratinjau cetak">
          <button type="button" class="tab-btn ${previewMode === 'naskah' ? 'active' : ''}" data-pmode="naskah">Naskah Soal</button>
          <button type="button" class="tab-btn ${previewMode === 'kisi' ? 'active' : ''}" data-pmode="kisi">Kisi-Kisi</button>
          <button type="button" class="tab-btn ${previewMode === 'kunci' ? 'active' : ''}" data-pmode="kunci">Kunci &amp; Skor</button>
        </div>
      </div>
    </div>

    ${
      soals.length && skorCek.status !== 'ok'
        ? `
          <div class="alert alert-warn">
            <div>
              <strong>Validasi Skor Asesmen:</strong> Total skor seluruh butir soal saat ini <strong>${skorCek.total} poin</strong>, sedangkan target paket adalah <strong>${skorCek.target} poin</strong>.
            </div>
            <button type="button" class="btn btn-soft btn-sm" id="btnNormalizeSkor">⚖️ Sesuaikan Skor Jadi ${skorCek.target}</button>
          </div>
        `
        : ''
    }

    ${
      soals.length
        ? misalignedInPaket.length > 0
          ? `
            <div class="alert alert-warn">
              <div>
                <strong>Validator Constructive Alignment (KKO TP ↔ Level Soal):</strong>
                Ditemukan <strong>${misalignedInPaket.length} dari ${soals.length} soal</strong> yang level kognitifnya berada di bawah tuntutan KKO TP atau belum tertaut TP.
              </div>
              <button type="button" class="btn btn-soft btn-sm" id="btnFixPaketAlign">✨ Selaraskan Level Soal Otomatis</button>
            </div>
          `
          : `
            <div class="alert alert-info">
              <div>
                <strong>✓ Constructive Alignment Valid:</strong>
                Seluruh <strong>${soals.length} butir soal</strong> pada paket ini telah selaras atau melampaui tuntutan level kognitif KKO Tujuan Pembelajaran.
              </div>
            </div>
          `
        : ''
    }

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Identitas Paket Asesmen</h3>
          <p class="card-subtitle">Atur jenis asesmen, durasi pengerjaan, target skor (default 100), dan petunjuk umum.</p>
        </div>
      </div>

      <div class="field">
        <label for="asJudul">Judul Paket Asesmen <span class="req">*</span></label>
        <input class="input" id="asJudul" value="${escapeHtml(paket.judulPaket)}" />
      </div>

      <div class="grid-4">
        <div class="field">
          <label for="asJenis">Jenis Asesmen</label>
          <select class="select" id="asJenis">
            ${JENIS_ASESMEN.map((j) => `<option value="${escapeHtml(j)}" ${paket.jenisAsesmen === j ? 'selected' : ''}>${escapeHtml(j)}</option>`).join('')}
          </select>
        </div>
        <div class="field">
          <label for="asSem">Semester</label>
          <select class="select" id="asSem">
            <option value="1" ${String(paket.semester) === '1' ? 'selected' : ''}>Semester 1</option>
            <option value="2" ${String(paket.semester) === '2' ? 'selected' : ''}>Semester 2</option>
          </select>
        </div>
        <div class="field">
          <label for="asDurasi">Durasi (Menit)</label>
          <input class="input" id="asDurasi" type="number" min="10" max="240" value="${escapeHtml(paket.durasiMenit || 60)}" />
        </div>
        <div class="field">
          <label for="asTarget">Target Total Skor</label>
          <input class="input" id="asTarget" type="number" min="10" max="1000" value="${escapeHtml(paket.totalSkorTarget || 100)}" />
        </div>
      </div>

      <div class="grid-2">
        <div class="field">
          <label for="asModul">Tautkan Modul Ajar (Opsional)</label>
          <select class="select" id="asModul">
            <option value="">-- Tidak menautkan modul --</option>
            ${moduls
              .map(
                (m) => `<option value="${escapeHtml(m.id)}" ${paket.modulId === m.id ? 'selected' : ''}>[Smt ${escapeHtml(m.semester)}] ${escapeHtml(m.judulModul)}</option>`
              )
              .join('')}
          </select>
        </div>
        <div class="field">
          <label for="asStatus">Status Paket</label>
          <select class="select" id="asStatus">
            ${STATUS_DOKUMEN.map((s) => `<option value="${escapeHtml(s)}" ${paket.status === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
          </select>
        </div>
      </div>

      <div class="field">
        <label for="asPetunjuk">Petunjuk Umum Ujian</label>
        <textarea class="textarea" id="asPetunjuk" rows="2">${escapeHtml(paket.petunjukUmum || '')}</textarea>
      </div>
    </div>

    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Daftar Butir Soal (${soals.length} soal)</h3>
          <p class="card-subtitle">Susun soal PG, PG Kompleks, Benar-Salah, Menjodohkan, dan Uraian HOTS.</p>
        </div>
        <div class="flex gap-8" style="flex-wrap:wrap">
          <button type="button" class="btn btn-soft btn-sm" id="btnGenBatchSoal">✨ Tambah Soal Template Pintar</button>
          <button type="button" class="btn btn-light btn-sm" id="btnGenAiSoal">🤖 Buat 1 Soal HOTS (AI)</button>
          <button type="button" class="btn btn-sm" id="btnAddSoal">+ Tambah Soal</button>
        </div>
      </div>

      ${
        soals.length
          ? `
            <div class="table-wrap">
              <table class="data-table">
                <thead>
                  <tr>
                    <th style="width:66px">No</th>
                    <th style="width:110px">Bentuk &amp; Level</th>
                    <th>Pokok Soal &amp; TP</th>
                    <th style="width:80px">Kunci</th>
                    <th style="width:60px" class="text-center">Skor</th>
                    <th style="width:168px" class="text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  ${soals
                    .map((s, idx) => {
                      const tp = tpMap.get(s.tpId);
                      const isHots = String(s.isHots) === 'true' || s.isHots === true;
                      const align = cekKeselarasanSoal(s, tp || null);
                      return `
                        <tr>
                          <td>
                            <div class="row-actions">
                              <strong>${escapeHtml(s.nomorUrut)}</strong>
                              <button type="button" class="icon-btn icon-btn-sm" data-move="up" data-id="${escapeHtml(s.id)}" ${idx === 0 ? 'disabled' : ''} title="Naik">↑</button>
                              <button type="button" class="icon-btn icon-btn-sm" data-move="down" data-id="${escapeHtml(s.id)}" ${idx === soals.length - 1 ? 'disabled' : ''} title="Turun">↓</button>
                            </div>
                          </td>
                          <td>
                            <span class="badge badge-info">${escapeHtml(s.bentukSoal)}</span>
                            <div style="margin-top:3px;display:flex;gap:3px;flex-wrap:wrap">
                              <span class="badge badge-muted">${escapeHtml(s.levelKognitif || 'L2')}</span>
                              ${isHots ? '<span class="badge badge-warn">HOTS</span>' : ''}
                            </div>
                            <div style="margin-top:3px">
                              <span class="badge ${align.badgeClass}" title="${escapeHtml(align.detail)}">${escapeHtml(align.label)}</span>
                            </div>
                          </td>
                          <td>
                            <div style="font-size:12.5px">
                              ${unpackStimulus(s.stimulus).imageDataUrl ? '<span class="badge badge-info" style="margin-right:4px">🖼 Gambar</span>' : ''}
                              ${escapeHtml(s.pertanyaan.slice(0, 130))}${s.pertanyaan.length > 130 ? '...' : ''}
                            </div>
                            ${
                              tp
                                ? `<div class="muted" style="font-size:11.5px">TP ${escapeHtml(tp.kodeTp)} (${klasifikasiBloomTp(tp).level}): ${escapeHtml(tp.lingkupMateri)}</div>`
                                : `<div style="font-size:11.5px;color:var(--warning)">Belum dikaitkan ke TP</div>`
                            }
                          </td>
                          <td><span style="font-size:12px;font-weight:600">${escapeHtml(String(s.kunciJawaban || '').slice(0, 22))}</span></td>
                          <td class="text-center"><strong>${escapeHtml(s.skorMaks)}</strong></td>
                          <td class="text-right">
                            <div class="row-actions">
                              <button type="button" class="btn btn-soft btn-xs" data-edit="${escapeHtml(s.id)}">Edit</button>
                              <button type="button" class="btn btn-light btn-xs" data-clone="${escapeHtml(s.id)}">Salin</button>
                              <button type="button" class="btn btn-danger-outline btn-xs" data-del="${escapeHtml(s.id)}">Hapus</button>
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
              <h3>Belum Ada Butir Soal di Paket Ini</h3>
              <p>Gunakan "✨ Tambah Soal Template Pintar" untuk menghasilkan paket soal 100 poin dalam sekali klik.</p>
            </div>
          `
      }
    </div>
  `;

  container.querySelector('#asBack')?.addEventListener('click', () => {
    editingAsesmenId = null;
    rerender();
  });

  container.querySelector('#asExpNaskahDocx')?.addEventListener('click', () => {
    runExportWithToast(() => exportAsesmenNaskahDocx(paket.id), 'Menyiapkan Naskah Soal Word (.docx)...');
  });
  container.querySelector('#asExpKisiXlsx')?.addEventListener('click', () => {
    runExportWithToast(() => exportKisiKisiXlsx(paket.id), 'Menyiapkan Kisi-Kisi & Penskoran Excel (.xlsx)...');
  });
  container.querySelector('#asExpKisiDocx')?.addEventListener('click', () => {
    runExportWithToast(() => exportAsesmenKisiDocx(paket.id), 'Menyiapkan Kisi-Kisi & Kunci Word (.docx)...');
  });
  container.querySelector('#asExpGForms')?.addEventListener('click', () => {
    openGoogleFormsModal(paket.id);
  });

  container.querySelectorAll('[data-pmode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      previewMode = btn.dataset.pmode;
      container.querySelectorAll('[data-pmode]').forEach((b) => b.classList.toggle('active', b === btn));
      refreshPreview();
    });
  });

  container.querySelector('#btnNormalizeSkor')?.addEventListener('click', () => {
    const freshPaket = list('asesmen', { where: { id: paket.id } })[0] || paket;
    const target = Number(freshPaket.totalSkorTarget) || 100;
    const normalized = normalizeSkorSoal(soals, target);
    normalized.forEach((s) => update('asesmenSoal', s.id, { skorMaks: s.skorMaks }));
    const actualSum = normalized.reduce((a, s) => a + (Number(s.skorMaks) || 0), 0);
    if (actualSum !== target) {
      toast(`Skor disesuaikan menjadi ${actualSum} poin (minimal 1 poin per soal untuk ${soals.length} butir).`, 'warn');
    } else {
      toast(`Skor seluruh soal disesuaikan menjadi tepat ${target} poin.`, 'success');
    }
    rerender();
  });

  container.querySelector('#btnFixPaketAlign')?.addEventListener('click', () => {
    const freshPaket = list('asesmen', { where: { id: paket.id } })[0] || paket;
    const semTpsForFix = getOrderedTps(mapel.id, freshPaket.semester);
    const fixed = autoFixSoalAlignment(soals, tpMap, semTpsForFix[0] || tps[0] || null);
    toast(`${fixed} butir soal berhasil diselaraskan dengan tuntutan KKO TP.`, 'success');
    rerender();
  });

  const bindField = (sel, fn) => {
    const el = container.querySelector(sel);
    if (el) {
      el.addEventListener(
        'input',
        debounce(() => {
          if (!el.isConnected) return;
          fn(el.value);
        }, 250)
      );
    }
  };
  bindField('#asJudul', (v) => update('asesmen', paket.id, { judulPaket: v }));
  bindField('#asDurasi', (v) => update('asesmen', paket.id, { durasiMenit: Math.max(10, Number(v) || 60) }));
  bindField('#asTarget', (v) => {
    const nextTarget = Math.max(10, Number(v) || 100);
    update('asesmen', paket.id, { totalSkorTarget: nextTarget });
    const badgeHost = container.querySelector('#asSkorBadge');
    if (badgeHost) badgeHost.innerHTML = badgeHtml(cekSkorAsesmen(paket.id), 'Poin');
  });
  bindField('#asPetunjuk', (v) => update('asesmen', paket.id, { petunjukUmum: v }));

  container.querySelector('#asJenis')?.addEventListener('change', (e) => {
    update('asesmen', paket.id, { jenisAsesmen: e.target.value });
  });
  container.querySelector('#asSem')?.addEventListener('change', (e) => {
    update('asesmen', paket.id, { semester: e.target.value });
    rerender();
  });
  container.querySelector('#asModul')?.addEventListener('change', (e) => {
    update('asesmen', paket.id, { modulId: e.target.value });
  });
  container.querySelector('#asStatus')?.addEventListener('change', (e) => {
    update('asesmen', paket.id, { status: e.target.value });
  });

  const semTps = getOrderedTps(mapel.id, paket.semester);
  const availableTps = semTps.length ? semTps : tps;
  const nextNomorVal = soals.reduce((m, s) => Math.max(m, Math.round(Number(s.nomorUrut) || 0)), 0) + 1;

  container.querySelector('#btnAddSoal')?.addEventListener('click', () =>
    openSoalModal({
      mapel,
      paket,
      tps: availableTps,
      existing: null,
      nextNomor: nextNomorVal,
      onSaved: rerender
    })
  );

  container.querySelector('#btnGenBatchSoal')?.addEventListener('click', () =>
    openBatchAsesmenModal({
      mapel,
      moduls,
      existingPaket: paket,
      onSaved: rerender
    })
  );

  container.querySelector('#btnGenAiSoal')?.addEventListener('click', async () => {
    if (!hasAiKey()) {
      toast('Isi API Key AI di menu Pengaturan untuk fitur ini, atau gunakan "✨ Tambah Soal Template Pintar" gratis.', 'warn', 4500);
      return;
    }
    const targetTp = availableTps[0] || tps[0];
    const btn = container.querySelector('#btnGenAiSoal');
    btn.disabled = true;
    btn.textContent = 'Menyusun Soal...';
    try {
      const res = await generateWithAi({
        expectJson: true,
        systemInstruction: 'Anda adalah guru pembuat soal HOTS Kurikulum Merdeka SMA Indonesia. Balas hanya JSON valid.',
        prompt: `Buatkan 1 soal Pilihan Ganda HOTS (L3) berbahasa Indonesia untuk mapel ${mapel.namaMapel} Kelas ${mapel.kelas}, topik "${targetTp?.lingkupMateri || paket.judulPaket}".
Kembalikan JSON persis dengan key: indikatorSoal, stimulus, pertanyaan, opsi (array 5 string tanpa huruf A-E), kunciJawaban (satu huruf A/B/C/D/E), pembahasan.`
      });
      const rawOpsi = Array.isArray(res?.opsi)
        ? res.opsi.slice(0, 5).map((o) => String(o ?? '').replace(/^[A-Ea-e][.)]\s*/, '').trim())
        : ['Opsi A', 'Opsi B', 'Opsi C', 'Opsi D', 'Opsi E'];
      const keyHit =
        String(res?.kunciJawaban || 'A').toUpperCase().match(/\b([A-E])\b/) ||
        String(res?.kunciJawaban || 'A').toUpperCase().match(/[A-E]/);
      const cleanKey = keyHit ? keyHit[1] || keyHit[0] : 'A';
      const curSoals = getOrderedSoal(paket.id);
      const aiNomor = curSoals.reduce((m, s) => Math.max(m, Math.round(Number(s.nomorUrut) || 0)), 0) + 1;
      insert('asesmenSoal', {
        asesmenId: paket.id,
        mapelId: mapel.id,
        tpId: targetTp?.id || '',
        nomorUrut: aiNomor,
        bentukSoal: 'PG',
        levelKognitif: 'L3',
        isHots: true,
        indikatorSoal: String(res?.indikatorSoal || ''),
        stimulus: String(res?.stimulus || ''),
        pertanyaan: String(res?.pertanyaan || 'Pertanyaan HOTS'),
        opsiJson: toJson(rawOpsi),
        kunciJawaban: cleanKey,
        pembahasan: String(res?.pembahasan || ''),
        pedomanPenskoran: 'Skor penuh bila jawaban benar.',
        skorMaks: 10
      });
      toast('1 Soal HOTS AI ditambahkan ke daftar. Sesuaikan skor atau sunting bebas.', 'success');
      if (btn.isConnected && editingAsesmenId === paket.id) rerender();
    } catch (err) {
      toast(err.message || 'Gagal menghubungi AI.', 'error', 5000);
      if (btn.isConnected) {
        btn.disabled = false;
        btn.textContent = '🤖 Buat 1 Soal HOTS (AI)';
      }
    }
  });

  container.querySelectorAll('[data-move]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const idx = soals.findIndex((s) => s.id === btn.dataset.id);
      if (idx === -1) return;
      const targetIdx = btn.dataset.move === 'up' ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= soals.length) return;
      const swapped = [...soals];
      [swapped[idx], swapped[targetIdx]] = [swapped[targetIdx], swapped[idx]];
      swapped.forEach((s, i) => update('asesmenSoal', s.id, { nomorUrut: i + 1 }));
      rerender();
    });
  });

  container.querySelectorAll('[data-edit]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const row = soals.find((s) => s.id === btn.dataset.edit);
      if (row) {
        openSoalModal({
          mapel,
          paket,
          tps: availableTps,
          existing: row,
          nextNomor: nextNomorVal,
          onSaved: rerender
        });
      }
    });
  });

  container.querySelectorAll('[data-clone]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const row = soals.find((s) => s.id === btn.dataset.clone);
      if (!row) return;
      cloneRecord('asesmenSoal', row.id, { nomorUrut: nextNomorVal });
      toast('Butir soal disalin.', 'success');
      rerender();
    });
  });

  container.querySelectorAll('[data-del]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const row = soals.find((s) => s.id === btn.dataset.del);
      if (!row) return;
      const ok = await confirmDialog({
        title: 'Hapus Butir Soal',
        message: `Hapus soal nomor ${row.nomorUrut}?`,
        confirmLabel: 'Hapus',
        danger: true
      });
      if (!ok) return;
      remove('asesmenSoal', row.id);
      // Urutkan kembali nomor soal yang tersisa agar tetap berurutan rapi 1..N
      const remaining = getOrderedSoal(paket.id);
      remaining.forEach((s, idx) => {
        if (Number(s.nomorUrut) !== idx + 1) {
          update('asesmenSoal', s.id, { nomorUrut: idx + 1 });
        }
      });
      toast('Butir soal dihapus.', 'info');
      rerender();
    });
  });
}

export default {
  id: 'asesmen',
  title: 'Bank Soal & Asesmen',
  orientasi: 'portrait',

  render(container, { navigate, rerender, refreshPreview }) {
    const mapels = list('mapel');
    const activeMapel = mapels.find((m) => m.id === getActiveMapelId()) || null;

    if (!activeMapel) {
      container.innerHTML = `
        <div class="workspace-header">
          <div>
            <h1 class="workspace-title">Bank Soal &amp; Asesmen</h1>
            <p class="workspace-subtitle">Susun paket soal multi-bentuk, kisi-kisi HOTS, dan pedoman penskoran 100 poin.</p>
          </div>
        </div>
        <div class="empty-state">
          <h3>Belum Ada Mata Pelajaran Aktif</h3>
          <p>Hubungi Admin Sekolah untuk menugaskan mata pelajaran ke akun Anda, atau kembali ke Dashboard.</p>
          <button type="button" class="btn" id="asGoId">Kembali ke Dashboard</button>
        </div>
      `;
      container.querySelector('#asGoId')?.addEventListener('click', () => navigate('dashboard'));
      return;
    }

    const tps = getOrderedTps(activeMapel.id);
    const moduls = list('modulAjar', { where: { mapelId: activeMapel.id } });
    const allPakets = list('asesmen', { where: { mapelId: activeMapel.id } });

    if (editingAsesmenId) {
      const target = allPakets.find((a) => a.id === editingAsesmenId);
      if (target) {
        renderPaketEditor(container, {
          mapel: activeMapel,
          paket: target,
          moduls,
          tps,
          rerender,
          refreshPreview
        });
        return;
      }
      editingAsesmenId = null;
    }

    const filtered = allPakets.filter(
      (a) => filterSemester === 'all' || String(a.semester) === filterSemester
    );
    const audit = auditConstructiveAlignment(activeMapel.id);
    const tpMapAll = new Map(tps.map((t) => [t.id, t]));

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Bank Soal &amp; Asesmen</h1>
          <p class="workspace-subtitle">
            Mapel: <strong>${escapeHtml(activeMapel.namaMapel)}</strong> (Kelas ${escapeHtml(activeMapel.kelas)})
            &nbsp;·&nbsp; <span class="badge badge-info">${allPakets.length} Paket Asesmen</span>
            &nbsp;·&nbsp; <span class="badge ${audit.score >= 85 ? 'badge-ok' : 'badge-warn'}">Constructive Alignment: ${audit.score}%</span>
          </p>
        </div>
        <div class="workspace-actions" style="flex-wrap:wrap">
          <div class="tabs" role="tablist" title="Pilih jenis dokumen pratinjau">
            <button type="button" class="tab-btn ${previewMode === 'naskah' ? 'active' : ''}" data-pmode="naskah">Naskah Soal</button>
            <button type="button" class="tab-btn ${previewMode === 'kisi' ? 'active' : ''}" data-pmode="kisi">Kisi-Kisi</button>
            <button type="button" class="tab-btn ${previewMode === 'kunci' ? 'active' : ''}" data-pmode="kunci">Kunci &amp; Skor</button>
          </div>
          <div class="tabs" role="tablist">
            <button type="button" class="tab-btn ${filterSemester === 'all' ? 'active' : ''}" data-fsem="all">Semua</button>
            <button type="button" class="tab-btn ${filterSemester === '1' ? 'active' : ''}" data-fsem="1">Sem 1</button>
            <button type="button" class="tab-btn ${filterSemester === '2' ? 'active' : ''}" data-fsem="2">Sem 2</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Audit Keselarasan KKO TP ↔ Instrumen Soal (Constructive Alignment)</h3>
            <p class="card-subtitle">Memastikan setiap Tujuan Pembelajaran terukur oleh butir soal dengan level kognitif yang sepadan.</p>
          </div>
          ${
            audit.mismatchedSoals.length > 0
              ? `<button type="button" class="btn btn-soft btn-sm" id="btnFixAllAlign">✨ Selaraskan ${audit.mismatchedSoals.length} Soal Otomatis</button>`
              : `<span class="badge badge-ok">✓ KKO &amp; Soal Selaras</span>`
          }
        </div>
        <div class="grid-4">
          <div class="stat-box accent-blue">
            <div class="stat-label">Skor Alignment</div>
            <div class="stat-value">${audit.score}%</div>
            <div class="stat-note">Indeks keselarasan utuh</div>
          </div>
          <div class="stat-box accent-green">
            <div class="stat-label">Soal Selaras Level TP</div>
            <div class="stat-value">${audit.alignedSoalCount}/${audit.soalTotal}</div>
            <div class="stat-note">${audit.counts.selaras} tepat · ${audit.counts.over} pengayaan</div>
          </div>
          <div class="stat-box accent-indigo">
            <div class="stat-label">Cakupan TP Teruji</div>
            <div class="stat-value">${audit.tpCoveredSoal}/${audit.tpTotal} <span style="font-size:13px;font-weight:500">TP</span></div>
            <div class="stat-note">${audit.unassessedTps.length === 0 ? 'Seluruh TP telah diujikan' : `${audit.unassessedTps.length} TP belum ada soal`}</div>
          </div>
          <div class="stat-box accent-sky">
            <div class="stat-label">Soal Turun Level</div>
            <div class="stat-value">${audit.counts.under} <span style="font-size:13px;font-weight:500">butir</span></div>
            <div class="stat-note">${audit.counts.under === 0 ? '0 soal di bawah level TP' : 'Perlu dinaikkan ke L2/L3'}</div>
          </div>
        </div>
        ${
          audit.unassessedTps.length > 0
            ? `
              <div class="insight-callout mt-12">
                <span>
                  <strong>TP yang belum memiliki butir soal asesmen:</strong>
                  ${audit.unassessedTps.map((t) => `<span class="badge badge-warn" style="margin-right:4px">${escapeHtml(t.kodeTp)} (${klasifikasiBloomTp(t).level})</span>`).join('')}
                </span>
              </div>
            `
            : ''
        }
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Daftar Paket Asesmen (Diagnostik, Formatif, Sumatif, STS, SAS)</h3>
            <p class="card-subtitle">Setiap paket divalidasi agar jumlah skor maksimal butir soal tepat mencapai target 100 poin.</p>
          </div>
          <div class="flex gap-8" style="flex-wrap:wrap">
            <button type="button" class="btn btn-soft btn-sm" id="btnNewBatchAsesmen">⚡ Buat Paket Soal (100 Poin)</button>
            <button type="button" class="btn btn-sm" id="btnNewEmptyAsesmen">+ Paket Kosong</button>
          </div>
        </div>

        ${
          filtered.length
            ? filtered
                .map((p) => {
                  const soals = getOrderedSoal(p.id);
                  const skor = cekSkorAsesmen(p.id);
                  const hotsCount = soals.filter((s) => String(s.isHots) === 'true' || s.isHots === true).length;
                  return `
                    <div class="kktp-grid-item">
                      <div class="flex-between">
                        <div class="flex gap-8" style="flex-wrap:wrap">
                          <span class="badge badge-info">${escapeHtml(p.jenisAsesmen)}</span>
                          <span class="badge badge-muted">Smt ${escapeHtml(p.semester)} · ${escapeHtml(p.durasiMenit || 60)} menit</span>
                          <span class="badge badge-muted">${soals.length} soal (${hotsCount} HOTS)</span>
                          ${badgeHtml(skor, 'Poin')}
                        </div>
                        <div class="row-actions" style="flex-wrap:wrap">
                          <button type="button" class="btn btn-soft btn-xs" data-edit="${escapeHtml(p.id)}">Kelola Soal</button>
                          <button type="button" class="btn btn-light btn-xs" data-naskah-docx="${escapeHtml(p.id)}" ${soals.length ? '' : 'disabled'} title="Ekspor Naskah Soal (.docx)">Naskah .docx</button>
                          <button type="button" class="btn btn-light btn-xs" data-kisi-xlsx="${escapeHtml(p.id)}" ${soals.length ? '' : 'disabled'} title="Ekspor Kisi-Kisi & Skor (.xlsx)">Kisi .xlsx</button>
                          <button type="button" class="btn btn-light btn-xs" data-kisi-docx="${escapeHtml(p.id)}" ${soals.length ? '' : 'disabled'} title="Ekspor Kisi-Kisi & Kunci (.docx)">Kisi .docx</button>
                          <button type="button" class="btn btn-light btn-xs" data-gforms="${escapeHtml(p.id)}" ${soals.length ? '' : 'disabled'} title="Generator Google Forms (.gs)">GForms .gs</button>
                          <button type="button" class="btn btn-light btn-xs" data-clone="${escapeHtml(p.id)}">Salin</button>
                          <button type="button" class="btn btn-danger-outline btn-xs" data-del="${escapeHtml(p.id)}">Hapus</button>
                        </div>
                      </div>
                      <div style="font-weight:700;font-size:14px;margin-top:7px">${escapeHtml(p.judulPaket)}</div>
                    </div>
                  `;
                })
                .join('')
            : `
              <div class="empty-state">
                <h3>Belum Ada Paket Asesmen</h3>
                <p>Klik "⚡ Buat Paket Soal (100 Poin)" untuk menghasilkan naskah soal, kisi-kisi, dan kunci jawaban secara instan.</p>
                <button type="button" class="btn" id="btnEmptyBatchAsesmen">⚡ Buat Paket Soal (100 Poin)</button>
              </div>
            `
        }
      </div>
    `;

    container.querySelectorAll('[data-pmode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        previewMode = btn.dataset.pmode;
        container.querySelectorAll('[data-pmode]').forEach((b) => b.classList.toggle('active', b === btn));
        refreshPreview();
      });
    });

    container.querySelectorAll('[data-fsem]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterSemester = btn.dataset.fsem;
        rerender();
      });
    });

    const openBatch = () =>
      openBatchAsesmenModal({
        mapel: activeMapel,
        moduls,
        existingPaket: null,
        onSaved: rerender
      });
    container.querySelector('#btnNewBatchAsesmen')?.addEventListener('click', openBatch);
    container.querySelector('#btnEmptyBatchAsesmen')?.addEventListener('click', openBatch);

    container.querySelector('#btnFixAllAlign')?.addEventListener('click', () => {
      const allMapelSoals = list('asesmenSoal', { where: { mapelId: activeMapel.id } });
      const fixed = autoFixSoalAlignment(allMapelSoals, tpMapAll, tps[0] || null);
      toast(`${fixed} butir soal lintas paket berhasil diselaraskan dengan level KKO TP.`, 'success');
      rerender();
    });

    container.querySelector('#btnNewEmptyAsesmen')?.addEventListener('click', () => {
      const sem = filterSemester === '2' ? '2' : '1';
      const created = insert(
        'asesmen',
        buildAsesmenPaketDraft({ mapel: activeMapel, semester: sem, jenisAsesmen: 'Formatif' })
      );
      editingAsesmenId = created.id;
      toast('Paket asesmen baru dibuat.', 'success');
      rerender();
    });

    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingAsesmenId = btn.dataset.edit;
        rerender();
      });
    });

    container.querySelectorAll('[data-naskah-docx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        runExportWithToast(() => exportAsesmenNaskahDocx(btn.dataset.naskahDocx), 'Menyiapkan Naskah Soal (.docx)...');
      });
    });
    container.querySelectorAll('[data-kisi-xlsx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        runExportWithToast(() => exportKisiKisiXlsx(btn.dataset.kisiXlsx), 'Menyiapkan Kisi-Kisi (.xlsx)...');
      });
    });
    container.querySelectorAll('[data-kisi-docx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        runExportWithToast(() => exportAsesmenKisiDocx(btn.dataset.kisiDocx), 'Menyiapkan Kisi-Kisi (.docx)...');
      });
    });
    container.querySelectorAll('[data-gforms]').forEach((btn) => {
      btn.addEventListener('click', () => openGoogleFormsModal(btn.dataset.gforms));
    });

    container.querySelectorAll('[data-clone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        cloneAsesmen(btn.dataset.clone);
        toast('Paket asesmen beserta seluruh butir soalnya berhasil disalin.', 'success');
        rerender();
      });
    });

    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pkt = allPakets.find((a) => a.id === btn.dataset.del);
        if (!pkt) return;
        const ok = await confirmDialog({
          title: 'Hapus Paket Asesmen',
          message: `Hapus "${pkt.judulPaket}" beserta seluruh butir soalnya?`,
          confirmLabel: 'Hapus',
          danger: true
        });
        if (!ok) return;
        getOrderedSoal(pkt.id).forEach((s) => remove('asesmenSoal', s.id));
        remove('asesmen', pkt.id);
        toast('Paket asesmen dihapus.', 'info');
        rerender();
      });
    });
  },

  renderDoc(state) {
    const meta = state._meta || {};
    const mapels = (state.mapel || []).filter((m) => !m.isDeleted);
    const activeMapel = mapels.find((m) => m.id === state._ui?.activeMapelId) || mapels[0];
    if (!activeMapel) return null;

    const pakets = (state.asesmen || []).filter(
      (a) => !a.isDeleted && a.mapelId === activeMapel.id
    );
    const paket =
      (editingAsesmenId && pakets.find((a) => a.id === editingAsesmenId)) ||
      (filterSemester !== 'all' && pakets.find((a) => String(a.semester) === filterSemester)) ||
      pakets[0];

    if (!paket) {
      return `
        <div class="doc-title">
          <h2>Naskah Soal &amp; Perangkat Asesmen</h2>
          <p>${escapeHtml(activeMapel.namaMapel)} · Kelas ${escapeHtml(activeMapel.kelas)}</p>
        </div>
        <p style="text-align:center;margin:24px 0">Belum ada paket asesmen untuk mata pelajaran ini.</p>
      `;
    }

    const soals = (state.asesmenSoal || [])
      .filter((s) => !s.isDeleted && s.asesmenId === paket.id)
      .sort((a, b) => Number(a.nomorUrut || 0) - Number(b.nomorUrut || 0));
    const tpMap = new Map(
      (state.cpTpAtp || [])
        .filter((t) => !t.isDeleted && t.mapelId === activeMapel.id)
        .map((t) => [t.id, t])
    );

    const modeTabsHtml = '';
    const headerMeta = `
      <table class="doc-meta-table">
        <tr><td style="width:22%">Mata Pelajaran</td><td style="width:10px">:</td><td><strong>${escapeHtml(activeMapel.namaMapel)}</strong></td><td style="width:18%">Jenis / Smt</td><td style="width:10px">:</td><td>${escapeHtml(paket.jenisAsesmen)} / Smt ${escapeHtml(paket.semester)}</td></tr>
        <tr><td>Fase / Kelas</td><td>:</td><td>Fase ${escapeHtml(activeMapel.fase)} / ${escapeHtml(activeMapel.kelas)}</td><td>Alokasi Waktu</td><td>:</td><td>${escapeHtml(paket.durasiMenit || 60)} menit (Skor ${escapeHtml(paket.totalSkorTarget || 100)})</td></tr>
      </table>
    `;

    if (previewMode === 'kisi') {
      const totalSkor = soals.reduce((a, s) => a + Number(s.skorMaks || 0), 0);
      return `
        ${modeTabsHtml}
        <div class="doc-title">
          <h2>Kisi-Kisi Penulisan Soal Asesmen</h2>
          <p>${escapeHtml(paket.judulPaket)} · Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')}</p>
        </div>
        ${headerMeta}
        <table class="doc-table doc-table-compact">
          <thead>
            <tr>
              <th style="width:28px">No</th>
              <th style="width:14%">Elemen &amp; TP</th>
              <th style="width:16%">Lingkup Materi</th>
              <th>Indikator Soal</th>
              <th style="width:46px">Level</th>
              <th style="width:44px">HOTS</th>
              <th style="width:74px">Bentuk</th>
              <th style="width:40px">Skor</th>
            </tr>
          </thead>
          <tbody>
            ${
              soals.length
                ? soals
                    .map((s) => {
                      const tp = tpMap.get(s.tpId);
                      const isHots = String(s.isHots) === 'true' || s.isHots === true;
                      return `
                        <tr>
                          <td class="num">${escapeHtml(s.nomorUrut)}</td>
                          <td><strong>${escapeHtml(tp?.kodeTp || '-')}</strong><br/>${escapeHtml(tp?.elemen || '-')}</td>
                          <td>${escapeHtml(tp?.lingkupMateri || '-')}</td>
                          <td>${escapeHtml(s.indikatorSoal || s.pertanyaan.slice(0, 90))}</td>
                          <td class="num">${escapeHtml(s.levelKognitif || 'L2')}</td>
                          <td class="num">${isHots ? 'Ya' : 'Tidak'}</td>
                          <td class="num">${escapeHtml(s.bentukSoal)}</td>
                          <td class="num">${escapeHtml(s.skorMaks)}</td>
                        </tr>
                      `;
                    })
                    .join('')
                : '<tr><td colspan="8" class="num">Belum ada butir soal.</td></tr>'
            }
          </tbody>
          <tfoot>
            <tr>
              <td colspan="7" class="text-right">TOTAL SKOR MAKSIMAL</td>
              <td class="num">${totalSkor}</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    if (previewMode === 'kunci') {
      const totalSkor = soals.reduce((a, s) => a + Number(s.skorMaks || 0), 0);
      return `
        <div class="doc-title">
          <h2>Kunci Jawaban, Pembahasan &amp; Pedoman Penskoran</h2>
          <p>${escapeHtml(paket.judulPaket)} · Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')}</p>
        </div>
        ${headerMeta}
        <table class="doc-table doc-table-compact">
          <thead>
            <tr>
              <th style="width:32px">No</th>
              <th style="width:78px">Bentuk</th>
              <th style="width:24%">Kunci Jawaban</th>
              <th>Pembahasan &amp; Pedoman Penskoran</th>
              <th style="width:48px">Skor</th>
            </tr>
          </thead>
          <tbody>
            ${
              soals.length
                ? soals
                    .map(
                      (s) => `
                        <tr>
                          <td class="num"><strong>${escapeHtml(s.nomorUrut)}</strong></td>
                          <td class="num">${escapeHtml(s.bentukSoal)}</td>
                          <td>${escapeHtml(s.kunciJawaban || '-').replace(/\r?\n/g, '<br/>')}</td>
                          <td>
                            ${s.pembahasan ? `<div><strong>Pembahasan:</strong> ${formatAcademicHtml(s.pembahasan)}</div>` : ''}
                            ${s.pedomanPenskoran ? `<div style="margin-top:2px"><strong>Penskoran:</strong> ${escapeHtml(s.pedomanPenskoran)}</div>` : ''}
                          </td>
                          <td class="num"><strong>${escapeHtml(s.skorMaks)}</strong></td>
                        </tr>
                      `
                    )
                    .join('')
                : '<tr><td colspan="5" class="num">Belum ada butir soal.</td></tr>'
            }
          </tbody>
          <tfoot>
            <tr>
              <td colspan="4" class="text-right">TOTAL SKOR MAKSIMAL (NILAI AKHIR = PEROLEHAN / ${totalSkor} × 100)</td>
              <td class="num">${totalSkor}</td>
            </tr>
          </tfoot>
        </table>
      `;
    }

    // Mode Naskah Soal Siap Cetak
    const soalBlocks = soals
      .map((s) => {
        const opsi = parseJson(s.opsiJson, []);
        let bodyOpsi = '';

        if (s.bentukSoal === 'PG' && Array.isArray(opsi)) {
          bodyOpsi = `<ol type="A" class="doc-opsi-list">${opsi.map((o) => `<li>${formatAcademicHtml(o)}</li>`).join('')}</ol>`;
        } else if (s.bentukSoal === 'PG Kompleks' && Array.isArray(opsi)) {
          bodyOpsi = `<div class="doc-opsi-check">${opsi
            .map((o, i) => `<div><span class="doc-check-box"></span> <strong>${letterAt(i)}.</strong> ${formatAcademicHtml(o)}</div>`)
            .join('')}</div>`;
        } else if (s.bentukSoal === 'Benar-Salah' && Array.isArray(opsi)) {
          bodyOpsi = `
            <table class="doc-table doc-table-compact" style="margin:4px 0">
              <thead><tr><th>Pernyataan</th><th style="width:54px">Benar</th><th style="width:54px">Salah</th></tr></thead>
              <tbody>
                ${opsi.map((r) => `<tr><td>${formatAcademicHtml(r?.pernyataan || '')}</td><td class="num">○</td><td class="num">○</td></tr>`).join('')}
              </tbody>
            </table>
          `;
        } else if (s.bentukSoal === 'Menjodohkan' && Array.isArray(opsi)) {
          // Acak deterministik urutan kanan pada lembar cetak agar tidak sejajar persis
          const kananList = opsi.map((r, i) => ({ letter: letterAt(i), text: r?.kanan || '' }));
          const rotated = kananList.length > 1 ? [...kananList.slice(1), kananList[0]] : kananList;
          bodyOpsi = `
            <table class="doc-table doc-table-compact" style="margin:4px 0">
              <thead><tr><th style="width:48%">Premis</th><th style="width:42px">Jwb</th><th>Pilihan Jawaban</th></tr></thead>
              <tbody>
                ${opsi
                  .map(
                    (r, i) => `
                      <tr>
                        <td>${i + 1}. ${formatAcademicHtml(r?.kiri || '')}</td>
                        <td class="num">( ... )</td>
                        <td><strong>${letterAt(i)}.</strong> ${formatAcademicHtml(rotated[i]?.text || '')}</td>
                      </tr>
                    `
                  )
                  .join('')}
              </tbody>
            </table>
          `;
        } else if (s.bentukSoal === 'Uraian') {
          bodyOpsi = `<div class="doc-answer-space" style="min-height:46px"></div>`;
        }

        const stimHtml = renderStimulusBlockHtml(s.stimulus);

        return `
          <div class="doc-soal-item">
            ${stimHtml}
            <div><strong>${escapeHtml(s.nomorUrut)}.</strong> ${formatAcademicHtml(s.pertanyaan)} <span style="font-size:8.5pt;color:#475569"><em>[Skor: ${escapeHtml(s.skorMaks)}]</em></span></div>
            ${bodyOpsi}
          </div>
        `;
      })
      .join('');

    return `
      <div class="doc-title">
        <h2>${escapeHtml(paket.judulPaket)}</h2>
        <p>Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')}</p>
      </div>
      ${headerMeta}
      <div class="doc-rekap-box" style="padding:6px 10px">
        <strong>Petunjuk Umum:</strong><br/>
        <span style="font-size:9.5pt">${escapeHtml(paket.petunjukUmum || '').replace(/\r?\n/g, '<br/>')}</span>
      </div>
      <div class="mt-12">${soalBlocks || '<p style="text-align:center">Belum ada butir soal pada paket ini.</p>'}</div>
    `;
  }
};
