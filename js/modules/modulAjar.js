import {
  DIMENSI_PROFIL,
  MODEL_PEMBELAJARAN,
  PRAKTIK_PEDAGOGIS,
  PRINSIP_PM,
  STATUS_DOKUMEN
} from '../config.js';
import { generateWithAi, hasAiKey } from '../aiHelper.js';
import { exportModulAjarDocx, runExportWithToast } from '../exporter.js';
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
import {
  buildAsesmenPaketDraft,
  buildLkpdDraft,
  buildModulAjarDraft,
  buildSumberAjarDraft,
  buildSoalBatch
} from '../tahap3Builder.js';
import { formatAcademicHtml } from '../richText.js';
import {
  closeModal,
  confirmDialog,
  createChipPicker,
  debounce,
  escapeHtml,
  openModal,
  toast
} from '../ui.js';
import { badgeHtml, cekJpModul } from '../validators.js';

let activeSemester = '1';
let editingModulId = null;
let wizardStep = 1;

const WIZARD_STEPS = [
  { num: 1, label: 'Identitas & Identifikasi' },
  { num: 2, label: 'Desain Pembelajaran' },
  { num: 3, label: 'Pengalaman Belajar' },
  { num: 4, label: 'Asesmen & Refleksi' }
];

const STATUS_BADGE = {
  Draf: 'badge-warn',
  'Siap Cetak': 'badge-info',
  Final: 'badge-ok'
};

function getOrderedTps(mapelId, semester) {
  return list('cpTpAtp', { where: { mapelId, semester: String(semester) } }).sort(
    (a, b) => Number(a.urutan || 0) - Number(b.urutan || 0)
  );
}

function getOrderedModuls(mapelId, semester) {
  return list('modulAjar', { where: { mapelId, semester: String(semester) } });
}

function formatMultilineHtml(text) {
  return formatAcademicHtml(text || '-');
}

function openBatchModulModal({ mapel, semester, tps, allKktps, existingModuls, onSaved }) {
  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info">
      <div>
        <strong>Generator Modul Ajar / RPM Pembelajaran Mendalam (Offline):</strong>
        Pilih TP dan model pembelajaran. Sistem menyusun otomatis Identifikasi, Desain, Pengalaman Belajar (<strong>Memahami — Mengaplikasi — Merefleksi</strong>), Asesmen, dan Diferensiasi.
      </div>
    </div>
    <div class="grid-2">
      <div class="field">
        <label for="bmModel">Model Pembelajaran</label>
        <select class="select" id="bmModel">
          ${MODEL_PEMBELAJARAN.map((m) => `<option value="${escapeHtml(m)}">${escapeHtml(m)}</option>`).join('')}
        </select>
      </div>
      <div class="field">
        <label for="bmPraktik">Praktik Pedagogis</label>
        <select class="select" id="bmPraktik">
          ${PRAKTIK_PEDAGOGIS.map((p) => `<option value="${escapeHtml(p)}">${escapeHtml(p)}</option>`).join('')}
        </select>
      </div>
    </div>
    <div class="grid-2 mb-12">
      <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;cursor:pointer">
        <input type="radio" name="bmMode" value="per_bab" checked />
        <span>Kelompokkan 1 Modul per Bab (disarankan)</span>
      </label>
      <label style="display:flex;align-items:center;gap:7px;font-size:12.5px;font-weight:600;cursor:pointer">
        <input type="radio" name="bmMode" value="satu_modul" />
        <span>Gabung TP terpilih menjadi 1 Modul</span>
      </label>
    </div>
    <div class="field mb-12">
      <label style="justify-content:flex-start;cursor:pointer">
        <input type="checkbox" id="bmReplace" ${existingModuls.length === 0 ? 'checked' : ''} />
        <span>Hapus daftar modul lama pada Semester ${escapeHtml(semester)} sebelum membuat baru</span>
      </label>
    </div>
    <div class="table-wrap" style="max-height:260px;overflow-y:auto">
      <table class="data-table">
        <thead>
          <tr>
            <th style="width:36px" class="text-center"><input type="checkbox" id="bmCheckAll" checked aria-label="Pilih semua TP" /></th>
            <th style="width:60px">Kode</th>
            <th>Bab &amp; Lingkup Materi</th>
            <th style="width:54px" class="text-center">JP</th>
          </tr>
        </thead>
        <tbody>
          ${tps
            .map(
              (t) => `
                <tr>
                  <td class="text-center"><input type="checkbox" class="bm-tp-check" value="${escapeHtml(t.id)}" checked /></td>
                  <td><strong>${escapeHtml(t.kodeTp)}</strong></td>
                  <td>
                    <div style="font-weight:600">${escapeHtml(t.bab || t.elemen)}</div>
                    <div class="muted" style="font-size:11.5px">${escapeHtml(t.lingkupMateri)}</div>
                  </td>
                  <td class="text-center">${escapeHtml(t.alokasiJp)}</td>
                </tr>
              `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;

  const checkAll = wrap.querySelector('#bmCheckAll');
  checkAll?.addEventListener('change', () => {
    wrap.querySelectorAll('.bm-tp-check').forEach((cb) => {
      cb.checked = checkAll.checked;
    });
  });

  const btnRun = document.createElement('button');
  btnRun.type = 'button';
  btnRun.className = 'btn';
  btnRun.textContent = 'Buat Modul Ajar';
  btnRun.addEventListener('click', () => {
    const selectedIds = Array.from(wrap.querySelectorAll('.bm-tp-check'))
      .filter((cb) => cb.checked)
      .map((cb) => cb.value);
    if (!selectedIds.length) {
      toast('Pilih minimal satu TP.', 'warn');
      return;
    }

    const chosenTps = tps.filter((t) => selectedIds.includes(t.id));
    const mode = wrap.querySelector('input[name="bmMode"]:checked')?.value || 'per_bab';
    const modelPembelajaran = wrap.querySelector('#bmModel').value;
    const praktikPedagogis = wrap.querySelector('#bmPraktik').value;
    const replace = Boolean(wrap.querySelector('#bmReplace')?.checked);

    if (replace) {
      existingModuls.forEach((m) => remove('modulAjar', m.id));
    }

    let groups = [];
    if (mode === 'satu_modul') {
      groups = [chosenTps];
    } else {
      const mapBab = new Map();
      chosenTps.forEach((t) => {
        const key = (t.bab || t.elemen || t.id).trim();
        if (!mapBab.has(key)) mapBab.set(key, []);
        mapBab.get(key).push(t);
      });
      groups = Array.from(mapBab.values());
    }

    const jpPerMinggu = Math.max(1, Number(mapel.jpPerMinggu) || 2);
    let meetingCursor = 1;
    let firstCreated = null;

    groups.forEach((grpTps) => {
      const grpTpIds = new Set(grpTps.map((t) => t.id));
      const grpKktps = allKktps.filter((k) => grpTpIds.has(k.tpId));
      const draft = buildModulAjarDraft({
        mapel,
        tpList: grpTps,
        kktpList: grpKktps,
        modelPembelajaran,
        praktikPedagogis,
        semester,
        startMeetingNum: meetingCursor
      });
      const created = insert('modulAjar', draft);
      if (!firstCreated) firstCreated = created;
      meetingCursor += Math.max(1, Math.round(draft.alokasiJp / jpPerMinggu));
    });

    if (firstCreated) editingModulId = firstCreated.id;
    toast(`${groups.length} Modul Ajar Pembelajaran Mendalam berhasil disusun.`, 'success');
    closeModal();
    onSaved?.();
  });

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn btn-light';
  btnCancel.textContent = 'Batal';
  btnCancel.addEventListener('click', () => closeModal());

  openModal({
    title: `Buat Modul Ajar Otomatis — Semester ${semester}`,
    content: wrap,
    large: true,
    footerButtons: [btnCancel, btnRun]
  });
}

function renderWizardEditor(container, { mapel, modul, tps, allKktps, rerender }) {
  const tpIds = parseJson(modul.tpIdsJson, []);
  const identifikasi = parseJson(modul.identifikasiJson, {});
  const desain = parseJson(modul.desainJson, {});
  const pengalaman = parseJson(modul.pengalamanBelajarJson, {});
  const asesmen = parseJson(modul.asesmenJson, {});
  const diferensiasi = parseJson(modul.diferensiasiJson, {});

  const linkedTps = tps.filter((t) => tpIds.includes(t.id));

  const patchJsonField = (col, currentObj, patchObj) => {
    const merged = { ...currentObj, ...patchObj };
    Object.assign(currentObj, patchObj);
    update('modulAjar', modul.id, { [col]: toJson(merged) });
  };

  let bodyHtml = '';

  if (wizardStep === 1) {
    bodyHtml = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">1. Informasi Umum, TP Tertaut &amp; Identifikasi</h3>
            <p class="card-subtitle">Tarik TP &amp; KKTP dari ATP atau sesuaikan komponen identifikasi peserta didik.</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="btnAutoPullTp">🔄 Sinkronkan TP &amp; KKTP</button>
        </div>

        <div class="field">
          <label for="mJudul">Judul Modul / RPM <span class="req">*</span></label>
          <input class="input" id="mJudul" value="${escapeHtml(modul.judulModul)}" />
        </div>

        <div class="grid-4">
          <div class="field">
            <label for="mSemester">Semester</label>
            <select class="select" id="mSemester">
              <option value="1" ${String(modul.semester) === '1' ? 'selected' : ''}>Semester 1</option>
              <option value="2" ${String(modul.semester) === '2' ? 'selected' : ''}>Semester 2</option>
            </select>
          </div>
          <div class="field">
            <label for="mPertemuan">Pertemuan Ke-</label>
            <input class="input" id="mPertemuan" value="${escapeHtml(modul.pertemuanKe)}" placeholder="Contoh: 1–2" />
          </div>
          <div class="field">
            <label for="mJp">Alokasi JP</label>
            <input class="input" id="mJp" type="number" min="1" max="100" value="${escapeHtml(modul.alokasiJp || 2)}" />
          </div>
          <div class="field">
            <label for="mStatusDoc">Status Dokumen</label>
            <select class="select" id="mStatusDoc">
              ${STATUS_DOKUMEN.map((s) => `<option value="${escapeHtml(s)}" ${modul.statusDokumen === s ? 'selected' : ''}>${escapeHtml(s)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="field">
          <label id="mTpSelectedLabel">Tujuan Pembelajaran (TP) dari ATP (${linkedTps.length} terpilih)</label>
          <div class="table-wrap" style="max-height:190px;overflow-y:auto">
            <table class="data-table">
              <tbody>
                ${
                  tps.length
                    ? tps
                        .map(
                          (t) => `
                            <tr>
                              <td style="width:34px" class="text-center">
                                <input type="checkbox" class="m-tp-chk" value="${escapeHtml(t.id)}" ${tpIds.includes(t.id) ? 'checked' : ''} />
                              </td>
                              <td style="width:54px"><strong>${escapeHtml(t.kodeTp)}</strong></td>
                              <td>
                                <div style="font-weight:600;font-size:12.5px">${escapeHtml(t.lingkupMateri)}</div>
                                <div class="muted" style="font-size:11.5px">${escapeHtml(t.rumusanTp)}</div>
                              </td>
                              <td style="width:54px" class="text-center">${escapeHtml(t.alokasiJp)} JP</td>
                            </tr>
                          `
                        )
                        .join('')
                    : '<tr><td colspan="4" class="text-center muted">Belum ada TP pada semester ini.</td></tr>'
                }
              </tbody>
            </table>
          </div>
        </div>

        <div class="grid-2 mt-12">
          <div class="field">
            <label for="idKesiapan">Kesiapan Peserta Didik</label>
            <textarea class="textarea" id="idKesiapan" rows="3">${escapeHtml(identifikasi.kesiapanPesertaDidik || '')}</textarea>
          </div>
          <div class="field">
            <label for="idKarakter">Karakteristik Materi Pelajaran</label>
            <textarea class="textarea" id="idKarakter" rows="3">${escapeHtml(identifikasi.karakteristikMateri || '')}</textarea>
          </div>
        </div>

        <div class="field">
          <label>8 Dimensi Profil Lulusan</label>
          <div id="mDimensiHost"></div>
        </div>
      </div>
    `;
  } else if (wizardStep === 2) {
    bodyHtml = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">2. Desain Pembelajaran Mendalam</h3>
            <p class="card-subtitle">Tentukan lintas disiplin, praktik pedagogis, kemitraan, dan pemanfaatan digital.</p>
          </div>
        </div>

        <div class="field">
          <label for="dsTopik">Topik Pembelajaran</label>
          <input class="input" id="dsTopik" value="${escapeHtml(desain.topikPembelajaran || '')}" />
        </div>

        <div class="grid-2">
          <div class="field">
            <label for="dsModel">Model Pembelajaran</label>
            <select class="select" id="dsModel">
              ${MODEL_PEMBELAJARAN.map((m) => `<option value="${escapeHtml(m)}" ${desain.modelPembelajaran === m ? 'selected' : ''}>${escapeHtml(m)}</option>`).join('')}
            </select>
          </div>
          <div class="field">
            <label for="dsPraktik">Praktik Pedagogis</label>
            <select class="select" id="dsPraktik">
              ${PRAKTIK_PEDAGOGIS.map((p) => `<option value="${escapeHtml(p)}" ${desain.praktikPedagogis === p ? 'selected' : ''}>${escapeHtml(p)}</option>`).join('')}
            </select>
          </div>
        </div>

        <div class="field">
          <label for="dsLintas">Lintas Disiplin Ilmu</label>
          <input class="input" id="dsLintas" value="${escapeHtml(desain.lintasDisiplin || '')}" />
        </div>

        <div class="grid-2">
          <div class="field">
            <label for="dsKemitraan">Kemitraan Pembelajaran</label>
            <textarea class="textarea" id="dsKemitraan" rows="2">${escapeHtml(desain.kemitraan || '')}</textarea>
          </div>
          <div class="field">
            <label for="dsLingkungan">Lingkungan Pembelajaran</label>
            <textarea class="textarea" id="dsLingkungan" rows="2">${escapeHtml(desain.lingkunganBelajar || '')}</textarea>
          </div>
        </div>

        <div class="field">
          <label for="dsDigital">Pemanfaatan Perangkat Digital</label>
          <textarea class="textarea" id="dsDigital" rows="2">${escapeHtml(desain.pemanfaatanDigital || '')}</textarea>
        </div>

        <div class="source-builder">
          <div class="source-builder-head">
            <div>
              <h4>Sumber Ajar &amp; Bahan Eksplorasi</h4>
              <p class="card-subtitle">Rancangan mengikuti TP yang ditautkan. Periksa isi dan lengkapi rujukan sebelum dibagikan.</p>
            </div>
            <div class="flex gap-8" style="flex-wrap:wrap">
              <button type="button" class="btn btn-soft btn-sm" id="btnBuildSources">✨ Susun dari TP (Offline)</button>
              <button type="button" class="btn btn-light btn-sm" id="btnAiSources">🤖 Buat bahan ajar dengan AI</button>
            </div>
          </div>
          <div class="source-builder-note">
            ${
              linkedTps.length
                ? `${linkedTps.length} TP tertaut. Rujukan yang sudah dicatat di ATP akan disertakan; rujukan yang belum ada tidak akan dikarang.`
                : 'Tautkan TP pada langkah 1 agar rancangan dapat disesuaikan dengan tujuan pembelajaran.'
            }
          </div>
          <textarea class="textarea source-builder-editor" id="dsSumberAjar" rows="12">${escapeHtml(
            desain.sumberAjar || buildSumberAjarDraft({ mapel, tpList: linkedTps })
          )}</textarea>
        </div>
      </div>
    `;
  } else if (wizardStep === 3) {
    bodyHtml = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">3. Pengalaman Belajar (Memahami — Mengaplikasi — Merefleksi)</h3>
            <p class="card-subtitle">Semua hasil generator langsung masuk editor dan bebas disunting sesuai kondisi nyata kelas.</p>
          </div>
          <div class="flex gap-8" style="flex-wrap:wrap">
            <button type="button" class="btn btn-soft btn-sm" id="btnAutoSyntax">✨ Susun Sintaks Otomatis</button>
            <button type="button" class="btn btn-light btn-sm" id="btnAiSyntax">🤖 Perkaya dengan AI</button>
          </div>
        </div>

        <div class="field">
          <label>Prinsip Pembelajaran Mendalam</label>
          <div id="mPrinsipHost"></div>
        </div>

        <div class="field">
          <label for="pbAwal">Kegiatan Awal / Apersepsi</label>
          <textarea class="textarea" id="pbAwal" rows="3">${escapeHtml(pengalaman.kegiatanAwal || '')}</textarea>
        </div>

        <div class="field">
          <label for="pbMemahami">Inti 1 — Tahap Memahami</label>
          <textarea class="textarea" id="pbMemahami" rows="3">${escapeHtml(pengalaman.memahami || '')}</textarea>
        </div>

        <div class="field">
          <label for="pbMengaplikasi">Inti 2 — Tahap Mengaplikasi</label>
          <textarea class="textarea" id="pbMengaplikasi" rows="3">${escapeHtml(pengalaman.mengaplikasi || '')}</textarea>
        </div>

        <div class="field">
          <label for="pbMerefleksi">Inti 3 — Tahap Merefleksi</label>
          <textarea class="textarea" id="pbMerefleksi" rows="3">${escapeHtml(pengalaman.merefleksi || '')}</textarea>
        </div>

        <div class="field">
          <label for="pbPenutup">Kegiatan Penutup</label>
          <textarea class="textarea" id="pbPenutup" rows="3">${escapeHtml(pengalaman.kegiatanPenutup || '')}</textarea>
        </div>
      </div>
    `;
  } else {
    bodyHtml = `
      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">4. Asesmen, Pembelajaran Berdiferensiasi &amp; Refleksi Guru</h3>
            <p class="card-subtitle">Tautkan kriteria ketercapaian dari KKTP dan lengkapi rencana tindak lanjut.</p>
          </div>
          <button type="button" class="btn btn-soft btn-sm" id="btnPullKktpAsesmen">↓ Tarik Ringkasan KKTP</button>
        </div>

        <div class="field">
          <label for="asAwal">Asesmen Awal (Diagnostik)</label>
          <textarea class="textarea" id="asAwal" rows="2">${escapeHtml(asesmen.awal || '')}</textarea>
        </div>
        <div class="field">
          <label for="asProses">Asesmen Proses (Formatif)</label>
          <textarea class="textarea" id="asProses" rows="2">${escapeHtml(asesmen.proses || '')}</textarea>
        </div>
        <div class="field">
          <label for="asAkhir">Asesmen Akhir (Sumatif)</label>
          <textarea class="textarea" id="asAkhir" rows="2">${escapeHtml(asesmen.akhir || '')}</textarea>
        </div>

        <div class="grid-2 mt-12">
          <div class="field">
            <label for="difRem">Diferensiasi Remedial</label>
            <textarea class="textarea" id="difRem" rows="3">${escapeHtml(diferensiasi.remedial || '')}</textarea>
          </div>
          <div class="field">
            <label for="difPeng">Diferensiasi Pengayaan</label>
            <textarea class="textarea" id="difPeng" rows="3">${escapeHtml(diferensiasi.pengayaan || '')}</textarea>
          </div>
        </div>

        <div class="field">
          <label for="mRefleksi">Refleksi Guru</label>
          <textarea class="textarea" id="mRefleksi" rows="3">${escapeHtml(modul.refleksiGuru || '')}</textarea>
        </div>
      </div>
    `;
  }

  container.innerHTML = `
    <div class="workspace-header">
      <div>
        <div class="flex gap-8" style="align-items:center;margin-bottom:4px">
          <button type="button" class="btn btn-light btn-sm" id="btnBackList">← Kembali ke Daftar</button>
          <span class="badge ${STATUS_BADGE[modul.statusDokumen] || 'badge-info'}">${escapeHtml(modul.statusDokumen || 'Draf')}</span>
        </div>
        <h1 class="workspace-title" style="font-size:18px">${escapeHtml(modul.judulModul)}</h1>
      </div>
      <div class="workspace-actions">
        <button type="button" class="btn btn-sm" id="btnEditExportDocx">📄 Ekspor Word (.docx)</button>
        <button type="button" class="btn btn-soft btn-sm" id="btnEditMakeLkpd">📄 Buat LKPD</button>
        <button type="button" class="btn btn-soft btn-sm" id="btnEditMakeAsesmen">📝 Buat Asesmen</button>
      </div>
    </div>

    <div class="wizard-steps">
      ${WIZARD_STEPS.map(
        (s) => `
          <button type="button" class="wizard-step ${wizardStep === s.num ? 'active' : ''}" data-step="${s.num}">
            <span class="wizard-step-num">${s.num}</span>
            <span>${escapeHtml(s.label)}</span>
          </button>
        `
      ).join('')}
    </div>

    ${bodyHtml}

    <div class="wizard-footer">
      <button type="button" class="btn btn-light" id="btnWPrev" ${wizardStep === 1 ? 'disabled' : ''}>← Sebelumnya</button>
      <span class="muted" style="font-size:12.5px">Langkah ${wizardStep} dari ${WIZARD_STEPS.length}</span>
      <button type="button" class="btn" id="btnWNext" ${wizardStep === WIZARD_STEPS.length ? 'disabled' : ''}>Berikutnya →</button>
    </div>
  `;

  container.querySelector('#btnBackList')?.addEventListener('click', () => {
    editingModulId = null;
    rerender();
  });

  container.querySelectorAll('.wizard-step').forEach((b) => {
    b.addEventListener('click', () => {
      wizardStep = Number(b.dataset.step);
      rerender();
    });
  });
  container.querySelector('#btnWPrev')?.addEventListener('click', () => {
    if (wizardStep > 1) {
      wizardStep -= 1;
      rerender();
    }
  });
  container.querySelector('#btnWNext')?.addEventListener('click', () => {
    if (wizardStep < WIZARD_STEPS.length) {
      wizardStep += 1;
      rerender();
    }
  });

  container.querySelector('#btnEditExportDocx')?.addEventListener('click', () => {
    runExportWithToast(() => exportModulAjarDocx(modul.id), 'Menyiapkan Modul Ajar Word (.docx)...');
  });

  container.querySelector('#btnEditMakeLkpd')?.addEventListener('click', () => {
    const freshMod = list('modulAjar', { where: { id: modul.id } })[0] || modul;
    const curTpIds = parseJson(freshMod.tpIdsJson, []);
    const curLinked = tps.filter((t) => curTpIds.includes(t.id));
    const firstTp = curLinked[0] || tps[0] || null;
    const created = insert('lkpd', buildLkpdDraft({ mapel, modul: freshMod, tp: firstTp }));
    toast(`LKPD "${created.judulLkpd}" berhasil dibuat dari modul ini.`, 'success');
    window.location.hash = '#/lkpd';
  });

  container.querySelector('#btnEditMakeAsesmen')?.addEventListener('click', () => {
    const freshMod = list('modulAjar', { where: { id: modul.id } })[0] || modul;
    const curTpIds = parseJson(freshMod.tpIdsJson, []);
    const curLinked = tps.filter((t) => curTpIds.includes(t.id));
    const paket = insert(
      'asesmen',
      buildAsesmenPaketDraft({ mapel, modul: freshMod, semester: freshMod.semester, jenisAsesmen: 'Sumatif Bab' })
    );
    const soalBatch = buildSoalBatch({
      mapel,
      asesmenId: paket.id,
      tpList: curLinked.length ? curLinked : tps,
      targetSkor: paket.totalSkorTarget
    });
    soalBatch.forEach((s) => insert('asesmenSoal', s));
    toast(`Paket Asesmen & ${soalBatch.length} soal (100 poin) dibuat dari modul ini.`, 'success');
    window.location.hash = '#/asesmen';
  });

  const editorDebouncers = [];
  const cancelEditorDebouncers = () => {
    editorDebouncers.forEach((d) => d.cancel?.());
  };

  const bindVal = (sel, handler) => {
    const el = container.querySelector(sel);
    if (!el) return;
    const d = debounce(() => {
      if (!el.isConnected) return;
      handler(el.value);
    }, 250);
    editorDebouncers.push(d);
    el.addEventListener('input', d);
  };

  if (wizardStep === 1) {
    bindVal('#mJudul', (v) => update('modulAjar', modul.id, { judulModul: v }));
    bindVal('#mPertemuan', (v) => update('modulAjar', modul.id, { pertemuanKe: v }));
    bindVal('#mJp', (v) => update('modulAjar', modul.id, { alokasiJp: Math.max(1, Number(v) || 1) }));
    container.querySelector('#mSemester')?.addEventListener('change', (e) => {
      cancelEditorDebouncers();
      const nextSem = e.target.value;
      activeSemester = nextSem;
      const nextSemTps = list('cpTpAtp', { where: { mapelId: mapel.id, semester: nextSem } }).sort(
        (a, b) => Number(a.urutan || 0) - Number(b.urutan || 0)
      );
      const nextSemTpIdSet = new Set(nextSemTps.map((t) => t.id));
      let validIds = tpIds.filter((id) => nextSemTpIdSet.has(id));
      if (!validIds.length && nextSemTps[0]) {
        validIds = [nextSemTps[0].id];
      }
      const validSet = new Set(validIds);
      const nextKktpIds = allKktps.filter((k) => validSet.has(k.tpId)).map((k) => k.id);
      update('modulAjar', modul.id, {
        semester: nextSem,
        tpIdsJson: toJson(validIds),
        kktpIdsJson: toJson(nextKktpIds)
      });
      rerender();
    });
    container.querySelector('#mStatusDoc')?.addEventListener('change', (e) => {
      update('modulAjar', modul.id, { statusDokumen: e.target.value });
      rerender();
    });

    container.querySelectorAll('.m-tp-chk').forEach((cb) => {
      cb.addEventListener('change', () => {
        const chosenIds = Array.from(container.querySelectorAll('.m-tp-chk'))
          .filter((x) => x.checked)
          .map((x) => x.value);
        const chosenSet = new Set(chosenIds);
        const chosenTps = tps.filter((t) => chosenSet.has(t.id));
        const linkedKktpIds = allKktps.filter((k) => chosenSet.has(k.tpId)).map((k) => k.id);
        const sumJp = chosenTps.reduce((a, t) => a + Math.max(1, Number(t.alokasiJp) || 2), 0);
        const nextJp = sumJp || modul.alokasiJp;
        const lbl = container.querySelector('#mTpSelectedLabel');
        if (lbl) lbl.textContent = `Tujuan Pembelajaran (TP) dari ATP (${chosenIds.length} terpilih)`;
        const jpIn = container.querySelector('#mJp');
        if (jpIn && sumJp > 0) jpIn.value = String(nextJp);
        update('modulAjar', modul.id, {
          tpIdsJson: toJson(chosenIds),
          kktpIdsJson: toJson(linkedKktpIds),
          alokasiJp: nextJp
        });
      });
    });

    container.querySelector('#btnAutoPullTp')?.addEventListener('click', () => {
      cancelEditorDebouncers();
      const chosenIds = Array.from(container.querySelectorAll('.m-tp-chk'))
        .filter((x) => x.checked)
        .map((x) => x.value);
      const chosenTps = tps.filter((t) => chosenIds.includes(t.id));
      if (!chosenTps.length) {
        toast('Centang minimal satu TP terlebih dahulu.', 'warn');
        return;
      }
      const chosenSet = new Set(chosenIds);
      const kktpIds = allKktps.filter((k) => chosenSet.has(k.tpId)).map((k) => k.id);
      const sumJp = chosenTps.reduce((a, t) => a + Math.max(1, Number(t.alokasiJp) || 2), 0);
      const dimSet = new Set();
      chosenTps.forEach((t) => parseJson(t.dimensiProfilJson, []).forEach((d) => dimSet.add(d)));
      update('modulAjar', modul.id, {
        tpIdsJson: toJson(chosenIds),
        kktpIdsJson: toJson(kktpIds),
        alokasiJp: sumJp,
        identifikasiJson: toJson({
          ...identifikasi,
          kesiapanPesertaDidik: container.querySelector('#idKesiapan')?.value ?? identifikasi.kesiapanPesertaDidik,
          karakteristikMateri: container.querySelector('#idKarakter')?.value ?? identifikasi.karakteristikMateri,
          dimensiProfil: dimSet.size ? Array.from(dimSet) : identifikasi.dimensiProfil || []
        })
      });
      toast('TP, KKTP, alokasi JP, dan dimensi profil tersinkron.', 'success');
      rerender();
    });

    bindVal('#idKesiapan', (v) => patchJsonField('identifikasiJson', identifikasi, { kesiapanPesertaDidik: v }));
    bindVal('#idKarakter', (v) => patchJsonField('identifikasiJson', identifikasi, { karakteristikMateri: v }));

    container.querySelector('#mDimensiHost')?.appendChild(
      createChipPicker({
        options: DIMENSI_PROFIL,
        selected: identifikasi.dimensiProfil || [],
        onChange: (vals) => patchJsonField('identifikasiJson', identifikasi, { dimensiProfil: vals })
      })
    );
  } else if (wizardStep === 2) {
    const saveDesainEditor = () => {
      cancelEditorDebouncers();
      Object.assign(desain, {
        topikPembelajaran: container.querySelector('#dsTopik')?.value ?? desain.topikPembelajaran ?? '',
        modelPembelajaran: container.querySelector('#dsModel')?.value ?? desain.modelPembelajaran ?? '',
        praktikPedagogis: container.querySelector('#dsPraktik')?.value ?? desain.praktikPedagogis ?? '',
        lintasDisiplin: container.querySelector('#dsLintas')?.value ?? desain.lintasDisiplin ?? '',
        kemitraan: container.querySelector('#dsKemitraan')?.value ?? desain.kemitraan ?? '',
        lingkunganBelajar: container.querySelector('#dsLingkungan')?.value ?? desain.lingkunganBelajar ?? '',
        pemanfaatanDigital: container.querySelector('#dsDigital')?.value ?? desain.pemanfaatanDigital ?? '',
        sumberAjar: container.querySelector('#dsSumberAjar')?.value ?? desain.sumberAjar ?? ''
      });
      update('modulAjar', modul.id, { desainJson: toJson(desain) });
    };

    bindVal('#dsTopik', (v) => patchJsonField('desainJson', desain, { topikPembelajaran: v }));
    container.querySelector('#dsModel')?.addEventListener('change', (e) => {
      patchJsonField('desainJson', desain, { modelPembelajaran: e.target.value });
    });
    container.querySelector('#dsPraktik')?.addEventListener('change', (e) => {
      patchJsonField('desainJson', desain, { praktikPedagogis: e.target.value });
    });
    bindVal('#dsLintas', (v) => patchJsonField('desainJson', desain, { lintasDisiplin: v }));
    bindVal('#dsKemitraan', (v) => patchJsonField('desainJson', desain, { kemitraan: v }));
    bindVal('#dsLingkungan', (v) => patchJsonField('desainJson', desain, { lingkunganBelajar: v }));
    bindVal('#dsDigital', (v) => patchJsonField('desainJson', desain, { pemanfaatanDigital: v }));
    bindVal('#dsSumberAjar', (v) => patchJsonField('desainJson', desain, { sumberAjar: v }));
    container.querySelector('#btnBuildSources')?.addEventListener('click', () => {
      if (!linkedTps.length) {
        toast('Tautkan minimal satu TP pada langkah 1 terlebih dahulu.', 'warn');
        return;
      }
      saveDesainEditor();
      const draft = buildSumberAjarDraft({ mapel, tpList: linkedTps });
      patchJsonField('desainJson', desain, { sumberAjar: draft });
      toast('Rancangan sumber ajar disusun dari TP tertaut. Silakan tinjau dan sunting.', 'success');
      rerender();
    });
    container.querySelector('#btnAiSources')?.addEventListener('click', async (event) => {
      if (!hasAiKey()) {
        toast('Isi API Key AI di menu Pengaturan untuk membuat bahan ajar dengan AI.', 'warn', 4500);
        return;
      }
      if (!linkedTps.length) {
        toast('Tautkan minimal satu TP pada langkah 1 terlebih dahulu.', 'warn');
        return;
      }
      saveDesainEditor();
      const button = event.currentTarget;
      const currentDraft = desain.sumberAjar || '';
      button.disabled = true;
      button.textContent = 'Menyusun bahan ajar...';
      try {
        const tpData = linkedTps.map((tp) => ({
          kode: tp.kodeTp,
          elemen: tp.elemen,
          materi: tp.lingkupMateri || tp.bab,
          tujuan: tp.rumusanTp,
          rujukanTercatat: tp.sumberReferensi || ''
        }));
        const result = await generateWithAi({
          systemInstruction: 'Anda adalah perancang bahan ajar Indonesia. Susun bahan yang akurat, sesuai fase/kelas dan TP. Jangan mengarang fakta, kutipan, judul buku, halaman, URL, atau identitas referensi. Jika informasi sumber tidak tersedia, tandai jelas agar guru melengkapinya. Gunakan Bahasa Indonesia yang menarik, inklusif, dan dapat diperiksa guru.',
          prompt: `Buat satu draf bahan ajar siap ditinjau guru untuk mata pelajaran ${mapel.namaMapel}, fase ${mapel.fase}, kelas ${mapel.kelas}. Topik: ${desain.topikPembelajaran || modul.judulModul}. Model: ${desain.modelPembelajaran || 'diskusi kontekstual'}.
Tujuan CP-TP-ATP yang harus benar-benar dicapai:
${JSON.stringify(tpData, null, 2)}

Rancangan awal guru (boleh diperkaya, jangan mengubah tujuan):
${currentDraft}

Sajikan dalam Bahasa Indonesia dengan judul, tujuan, bacaan/penjelasan inti yang sesuai TP, contoh atau studi kasus kontekstual, aktivitas siswa, pertanyaan pemantik dan refleksi, serta bagian sumber/referensi. Gunakan hanya referensi yang tercantum pada data TP. Jika rujukan kosong, jangan mencantumkan bibliografi atau tautan palsu; tulis jenis sumber yang perlu dicari dan beri label "perlu dilengkapi guru". Jangan mengklaim hasil ini sudah tervalidasi.`
        });
        const generated = typeof result === 'string' ? result.trim() : '';
        if (!generated) throw new Error('AI tidak menghasilkan bahan ajar yang dapat digunakan.');
        patchJsonField('desainJson', desain, { sumberAjar: generated });
        toast('Draf bahan ajar dibuat. Periksa fakta dan referensinya sebelum digunakan.', 'success', 5000);
        if (button.isConnected && editingModulId === modul.id) rerender();
      } catch (err) {
        toast(err.message || 'Gagal membuat bahan ajar dengan AI.', 'error', 5000);
        if (button.isConnected) {
          button.disabled = false;
          button.textContent = '🤖 Buat bahan ajar dengan AI';
        }
      }
    });
  } else if (wizardStep === 3) {
    container.querySelector('#mPrinsipHost')?.appendChild(
      createChipPicker({
        options: PRINSIP_PM,
        selected: pengalaman.prinsipPembelajaran || PRINSIP_PM,
        onChange: (vals) => patchJsonField('pengalamanBelajarJson', pengalaman, { prinsipPembelajaran: vals })
      })
    );

    bindVal('#pbAwal', (v) => patchJsonField('pengalamanBelajarJson', pengalaman, { kegiatanAwal: v }));
    bindVal('#pbMemahami', (v) => patchJsonField('pengalamanBelajarJson', pengalaman, { memahami: v }));
    bindVal('#pbMengaplikasi', (v) => patchJsonField('pengalamanBelajarJson', pengalaman, { mengaplikasi: v }));
    bindVal('#pbMerefleksi', (v) => patchJsonField('pengalamanBelajarJson', pengalaman, { merefleksi: v }));
    bindVal('#pbPenutup', (v) => patchJsonField('pengalamanBelajarJson', pengalaman, { kegiatanPenutup: v }));

    container.querySelector('#btnAutoSyntax')?.addEventListener('click', () => {
      cancelEditorDebouncers();
      const fresh = buildModulAjarDraft({
        mapel,
        tpList: linkedTps.length ? linkedTps : tps.slice(0, 1),
        kktpList: allKktps,
        modelPembelajaran: desain.modelPembelajaran || MODEL_PEMBELAJARAN[0],
        praktikPedagogis: desain.praktikPedagogis || PRAKTIK_PEDAGOGIS[0],
        semester: modul.semester
      });
      update('modulAjar', modul.id, { pengalamanBelajarJson: fresh.pengalamanBelajarJson });
      toast('Sintaks Pembelajaran Mendalam disusun otomatis.', 'success');
      rerender();
    });

    const coerceAiText = (val, fallback = '') => {
      if (Array.isArray(val)) return val.map((v) => String(v ?? '').trim()).filter(Boolean).join('\n');
      if (typeof val === 'string' && val.trim()) return val.trim();
      return fallback;
    };

    container.querySelector('#btnAiSyntax')?.addEventListener('click', async () => {
      if (!hasAiKey()) {
        toast('Isi API Key AI di menu Pengaturan untuk fitur ini, atau gunakan "✨ Susun Sintaks Otomatis" gratis.', 'warn', 4500);
        return;
      }
      cancelEditorDebouncers();
      const btn = container.querySelector('#btnAiSyntax');
      btn.disabled = true;
      btn.textContent = 'Menyusun...';
      try {
        const result = await generateWithAi({
          expectJson: true,
          systemInstruction: 'Anda adalah arsitek kurikulum SMA Indonesia ahli Pembelajaran Mendalam (Deep Learning). Jawab hanya JSON valid.',
          prompt: `Buatkan langkah Pembelajaran Mendalam dalam Bahasa Indonesia untuk mapel ${mapel.namaMapel} Kelas ${mapel.kelas}, model ${desain.modelPembelajaran || 'PBL'}, topik "${desain.topikPembelajaran || modul.judulModul}".
Kembalikan JSON persis dengan key: kegiatanAwal, memahami, mengaplikasi, merefleksi, kegiatanPenutup (tiap nilai berupa string bernomor yang konkret dan aplikatif).`
        });
        patchJsonField('pengalamanBelajarJson', pengalaman, {
          kegiatanAwal: coerceAiText(result?.kegiatanAwal, pengalaman.kegiatanAwal),
          memahami: coerceAiText(result?.memahami, pengalaman.memahami),
          mengaplikasi: coerceAiText(result?.mengaplikasi, pengalaman.mengaplikasi),
          merefleksi: coerceAiText(result?.merefleksi, pengalaman.merefleksi),
          kegiatanPenutup: coerceAiText(result?.kegiatanPenutup, pengalaman.kegiatanPenutup)
        });
        toast('Pengalaman belajar diperkaya oleh AI. Silakan tinjau & sunting seperlunya.', 'success');
        if (btn.isConnected && editingModulId === modul.id) {
          rerender();
        }
      } catch (err) {
        toast(err.message || 'Gagal menghubungi AI.', 'error', 5000);
        if (btn.isConnected) {
          btn.disabled = false;
          btn.textContent = '🤖 Perkaya dengan AI';
        }
      }
    });
  } else {
    bindVal('#asAwal', (v) => patchJsonField('asesmenJson', asesmen, { awal: v }));
    bindVal('#asProses', (v) => patchJsonField('asesmenJson', asesmen, { proses: v }));
    bindVal('#asAkhir', (v) => patchJsonField('asesmenJson', asesmen, { akhir: v }));
    bindVal('#difRem', (v) => patchJsonField('diferensiasiJson', diferensiasi, { remedial: v }));
    bindVal('#difPeng', (v) => patchJsonField('diferensiasiJson', diferensiasi, { pengayaan: v }));
    bindVal('#mRefleksi', (v) => update('modulAjar', modul.id, { refleksiGuru: v }));

    container.querySelector('#btnPullKktpAsesmen')?.addEventListener('click', () => {
      cancelEditorDebouncers();
      const allMapelTps = list('cpTpAtp', { where: { mapelId: mapel.id } });
      const kktpLinked = allKktps.filter((k) => tpIds.includes(k.tpId));
      if (!kktpLinked.length) {
        toast('Belum ada KKTP yang tertaut dengan TP pada modul ini.', 'warn');
        return;
      }
      const summary = kktpLinked
        .map((k) => {
          const tp = allMapelTps.find((t) => t.id === k.tpId);
          return `TP ${tp?.kodeTp || '-'} (${k.pendekatan}, tuntas ≥ ${k.batasTuntas || 75})`;
        })
        .join('; ');
      patchJsonField('asesmenJson', asesmen, {
        awal: container.querySelector('#asAwal')?.value ?? asesmen.awal,
        proses: container.querySelector('#asProses')?.value ?? asesmen.proses,
        akhir: `Asesmen sumatif & unjuk kerja mengacu pada KKTP: ${summary}.`
      });
      toast('Ringkasan KKTP ditarik ke bagian Asesmen Akhir.', 'success');
      rerender();
    });
  }
}

export default {
  id: 'modul',
  title: 'Modul Ajar / RPM Pembelajaran Mendalam',
  orientasi: 'portrait',

  render(container, { navigate, rerender }) {
    const mapels = list('mapel');
    const activeMapel = mapels.find((m) => m.id === getActiveMapelId()) || null;

    if (!activeMapel) {
      container.innerHTML = `
        <div class="workspace-header">
          <div>
            <h1 class="workspace-title">Modul Ajar / RPM Pembelajaran Mendalam</h1>
            <p class="workspace-subtitle">Rencana pembelajaran terstruktur: Memahami, Mengaplikasi, Merefleksi.</p>
          </div>
        </div>
        <div class="empty-state">
          <h3>Belum Ada Mata Pelajaran Aktif</h3>
          <p>Hubungi Admin Sekolah untuk menugaskan mata pelajaran ke akun Anda, atau kembali ke Dashboard.</p>
          <button type="button" class="btn" id="modGoId">Kembali ke Dashboard</button>
        </div>
      `;
      container.querySelector('#modGoId')?.addEventListener('click', () => navigate('dashboard'));
      return;
    }

    const tps = getOrderedTps(activeMapel.id, activeSemester);
    const allKktps = list('kktp', { where: { mapelId: activeMapel.id } });
    const moduls = getOrderedModuls(activeMapel.id, activeSemester);

    if (editingModulId) {
      const targetModul = list('modulAjar', { where: { mapelId: activeMapel.id } }).find(
        (m) => m.id === editingModulId
      );
      if (targetModul) {
        const semTps = getOrderedTps(activeMapel.id, targetModul.semester);
        renderWizardEditor(container, {
          mapel: activeMapel,
          modul: targetModul,
          tps: semTps,
          allKktps,
          rerender
        });
        return;
      }
      editingModulId = null;
    }

    const cekJp = cekJpModul(activeMapel.id, activeSemester);
    const tpMap = new Map(tps.map((t) => [t.id, t]));

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Modul Ajar / RPM Pembelajaran Mendalam</h1>
          <p class="workspace-subtitle">
            Mapel: <strong>${escapeHtml(activeMapel.namaMapel)}</strong> (Kelas ${escapeHtml(activeMapel.kelas)})
            &nbsp;·&nbsp; ${badgeHtml(cekJp)}
          </p>
        </div>
        <div class="workspace-actions">
          <div class="tabs" role="tablist">
            <button type="button" class="tab-btn ${activeSemester === '1' ? 'active' : ''}" data-sem="1">Semester 1</button>
            <button type="button" class="tab-btn ${activeSemester === '2' ? 'active' : ''}" data-sem="2">Semester 2</button>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Daftar Modul Ajar / RPM — Semester ${escapeHtml(activeSemester)}</h3>
            <p class="card-subtitle">Klik Edit untuk menyunting 4 langkah wizard lengkap dengan pratinjau cetak real-time.</p>
          </div>
          <div class="flex gap-8" style="flex-wrap:wrap">
            <button type="button" class="btn btn-soft btn-sm" id="btnBatchModul" ${tps.length ? '' : 'disabled'}>⚡ Buat Modul Otomatis dari TP</button>
            <button type="button" class="btn btn-sm" id="btnAddModul">+ Tambah Modul Baru</button>
          </div>
        </div>

        ${
          moduls.length
            ? moduls
                .map((m) => {
                  const mTpIds = parseJson(m.tpIdsJson, []);
                  const codes = mTpIds.map((id) => tpMap.get(id)?.kodeTp).filter(Boolean);
                  const ds = parseJson(m.desainJson, {});
                  return `
                    <div class="kktp-grid-item">
                      <div class="flex-between">
                        <div class="flex gap-8" style="flex-wrap:wrap;align-items:center">
                          <span class="badge ${STATUS_BADGE[m.statusDokumen] || 'badge-info'}">${escapeHtml(m.statusDokumen || 'Draf')}</span>
                          <span class="badge badge-muted">Pertemuan ${escapeHtml(m.pertemuanKe || '-')} · ${escapeHtml(m.alokasiJp || 0)} JP</span>
                          ${codes.length ? `<span class="badge badge-info">TP: ${escapeHtml(codes.join(', '))}</span>` : ''}
                        </div>
                        <div class="row-actions" style="flex-wrap:wrap">
                          <button type="button" class="btn btn-soft btn-xs" data-edit="${escapeHtml(m.id)}">Edit Wizard</button>
                          <button type="button" class="btn btn-light btn-xs" data-docx="${escapeHtml(m.id)}" title="Unduh Modul Ajar Word (.docx)">.docx</button>
                          <button type="button" class="btn btn-light btn-xs" data-lkpd="${escapeHtml(m.id)}" title="Buat LKPD dari modul ini">+ LKPD</button>
                          <button type="button" class="btn btn-light btn-xs" data-asesmen="${escapeHtml(m.id)}" title="Buat Paket Asesmen dari modul ini">+ Asesmen</button>
                          <button type="button" class="btn btn-light btn-xs" data-clone="${escapeHtml(m.id)}">Salin</button>
                          <button type="button" class="btn btn-danger-outline btn-xs" data-del="${escapeHtml(m.id)}">Hapus</button>
                        </div>
                      </div>
                      <div style="font-weight:700;font-size:14.5px;margin-top:8px">${escapeHtml(m.judulModul)}</div>
                      <div class="muted" style="font-size:12px;margin-top:2px">
                        Model: ${escapeHtml(ds.modelPembelajaran || '-')} · Topik: ${escapeHtml(ds.topikPembelajaran || '-')}
                      </div>
                    </div>
                  `;
                })
                .join('')
            : `
              <div class="empty-state">
                <h3>Belum Ada Modul Ajar di Semester ${escapeHtml(activeSemester)}</h3>
                <p>Klik "⚡ Buat Modul Otomatis dari TP" untuk menyusun perangkat RPM Pembelajaran Mendalam lengkap dari ATP Anda.</p>
                ${
                  tps.length
                    ? `<button type="button" class="btn" id="btnEmptyBatchModul">⚡ Buat Modul Otomatis dari TP</button>`
                    : `<button type="button" class="btn" id="btnGoTp">Buka CP-TP-ATP</button>`
                }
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

    const openBatch = () =>
      openBatchModulModal({
        mapel: activeMapel,
        semester: activeSemester,
        tps,
        allKktps,
        existingModuls: moduls,
        onSaved: rerender
      });
    container.querySelector('#btnBatchModul')?.addEventListener('click', openBatch);
    container.querySelector('#btnEmptyBatchModul')?.addEventListener('click', openBatch);
    container.querySelector('#btnGoTp')?.addEventListener('click', () => navigate('cptpatp'));
    container.querySelectorAll('[data-docx]').forEach((btn) => {
      btn.addEventListener('click', () => {
        runExportWithToast(() => exportModulAjarDocx(btn.dataset.docx), 'Menyiapkan Modul Ajar Word (.docx)...');
      });
    });

    container.querySelector('#btnAddModul')?.addEventListener('click', () => {
      const firstTp = tps[0] ? [tps[0]] : [];
      const draft = buildModulAjarDraft({
        mapel: activeMapel,
        tpList: firstTp,
        kktpList: allKktps.filter((k) => firstTp.some((t) => t.id === k.tpId)),
        semester: activeSemester
      });
      const created = insert('modulAjar', draft);
      editingModulId = created.id;
      wizardStep = 1;
      toast('Modul Ajar baru dibuat. Silakan sunting melalui 4 langkah wizard.', 'success');
      rerender();
    });

    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        editingModulId = btn.dataset.edit;
        wizardStep = 1;
        rerender();
      });
    });

    container.querySelectorAll('[data-lkpd]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mod = moduls.find((m) => m.id === btn.dataset.lkpd);
        if (!mod) return;
        const mTpIds = parseJson(mod.tpIdsJson, []);
        const firstTp = tpMap.get(mTpIds[0]) || tps[0] || null;
        const created = insert('lkpd', buildLkpdDraft({ mapel: activeMapel, modul: mod, tp: firstTp }));
        toast(`LKPD "${created.judulLkpd}" dibuat dari modul.`, 'success');
        navigate('lkpd');
      });
    });

    container.querySelectorAll('[data-asesmen]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mod = moduls.find((m) => m.id === btn.dataset.asesmen);
        if (!mod) return;
        const mTpIds = parseJson(mod.tpIdsJson, []);
        const linked = tps.filter((t) => mTpIds.includes(t.id));
        const paket = insert(
          'asesmen',
          buildAsesmenPaketDraft({
            mapel: activeMapel,
            modul: mod,
            semester: mod.semester,
            jenisAsesmen: 'Sumatif Bab'
          })
        );
        const batch = buildSoalBatch({
          mapel: activeMapel,
          asesmenId: paket.id,
          tpList: linked.length ? linked : tps,
          targetSkor: paket.totalSkorTarget
        });
        batch.forEach((s) => insert('asesmenSoal', s));
        toast(`Paket Asesmen & ${batch.length} butir soal (100 poin) dibuat.`, 'success');
        navigate('asesmen');
      });
    });

    container.querySelectorAll('[data-clone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const mod = moduls.find((m) => m.id === btn.dataset.clone);
        if (!mod) return;
        cloneRecord('modulAjar', mod.id, { judulModul: `${mod.judulModul} (Salinan)` });
        toast('Modul Ajar berhasil disalin.', 'success');
        rerender();
      });
    });

    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const mod = moduls.find((m) => m.id === btn.dataset.del);
        if (!mod) return;
        const ok = await confirmDialog({
          title: 'Hapus Modul Ajar',
          message: `Hapus "${mod.judulModul}"?`,
          confirmLabel: 'Hapus',
          danger: true
        });
        if (!ok) return;
        remove('modulAjar', mod.id);
        toast('Modul Ajar dihapus.', 'info');
        rerender();
      });
    });
  },

  renderDoc(state) {
    const meta = state._meta || {};
    const mapels = (state.mapel || []).filter((m) => !m.isDeleted);
    const activeMapel = mapels.find((m) => m.id === state._ui?.activeMapelId) || mapels[0];
    if (!activeMapel) return null;

    const mapelModuls = (state.modulAjar || []).filter(
      (m) => !m.isDeleted && m.mapelId === activeMapel.id
    );
    const modul =
      (editingModulId && mapelModuls.find((m) => m.id === editingModulId)) ||
      mapelModuls.find((m) => String(m.semester) === String(activeSemester)) ||
      mapelModuls[0];

    if (!modul) {
      return `
        <div class="doc-title">
          <h2>Rencana Pembelajaran Mendalam (RPM / Modul Ajar)</h2>
          <p>${escapeHtml(activeMapel.namaMapel)} · Kelas ${escapeHtml(activeMapel.kelas)}</p>
        </div>
        <p style="text-align:center;margin:24px 0">Belum ada Modul Ajar untuk mata pelajaran ini.</p>
      `;
    }

    const tpIds = parseJson(modul.tpIdsJson, []);
    const allTps = (state.cpTpAtp || []).filter((t) => !t.isDeleted && t.mapelId === activeMapel.id);
    const linkedTps = allTps.filter((t) => tpIds.includes(t.id));

    const ident = parseJson(modul.identifikasiJson, {});
    const desain = parseJson(modul.desainJson, {});
    const peng = parseJson(modul.pengalamanBelajarJson, {});
    const as = parseJson(modul.asesmenJson, {});
    const dif = parseJson(modul.diferensiasiJson, {});
    const semLabel = String(modul.semester) === '2' ? '2 (Genap)' : '1 (Ganjil)';

    return `
      <div class="doc-title">
        <h2>Rencana Pembelajaran Mendalam (Modul Ajar / RPM)</h2>
        <p>${escapeHtml(modul.judulModul)}</p>
      </div>

      <table class="doc-meta-table">
        <tr><td style="width:22%">Satuan Pendidikan</td><td style="width:10px">:</td><td>${escapeHtml(meta.namaSekolah || '-')}</td><td style="width:20%">Fase / Kelas</td><td style="width:10px">:</td><td>Fase ${escapeHtml(activeMapel.fase)} / ${escapeHtml(activeMapel.kelas)}</td></tr>
        <tr><td>Mata Pelajaran</td><td>:</td><td><strong>${escapeHtml(activeMapel.namaMapel)}</strong></td><td>Semester / TA</td><td>:</td><td>${escapeHtml(semLabel)} · ${escapeHtml(meta.tahunAjaran || '-')}</td></tr>
        <tr><td>Guru Penyusun</td><td>:</td><td>${escapeHtml(meta.namaGuru || '-')}</td><td>Pertemuan / Alokasi</td><td>:</td><td>Ke-${escapeHtml(modul.pertemuanKe || '-')} (${escapeHtml(modul.alokasiJp || 0)} JP @${escapeHtml(activeMapel.menitPerJp || 45)}&apos;)</td></tr>
      </table>

      <h3 class="doc-section-title">I. Identifikasi</h3>
      <table class="doc-table doc-table-compact">
        <tr><td style="width:28%"><strong>Kesiapan Peserta Didik</strong></td><td>${formatMultilineHtml(ident.kesiapanPesertaDidik)}</td></tr>
        <tr><td><strong>Karakteristik Materi</strong></td><td>${formatMultilineHtml(ident.karakteristikMateri)}</td></tr>
        <tr><td><strong>Dimensi Profil Lulusan</strong></td><td>${escapeHtml((ident.dimensiProfil || []).join(', ') || '-')}</td></tr>
      </table>

      <h3 class="doc-section-title">II. Desain Pembelajaran</h3>
      <table class="doc-table doc-table-compact">
        <tr><td style="width:28%"><strong>Tujuan Pembelajaran (TP)</strong></td><td>${
          linkedTps.length
            ? linkedTps.map((t) => `<div><strong>[${escapeHtml(t.kodeTp)}]</strong> ${escapeHtml(t.rumusanTp)}</div>`).join('')
            : '-'
        }</td></tr>
        <tr><td><strong>Topik Pembelajaran</strong></td><td>${escapeHtml(desain.topikPembelajaran || '-')}</td></tr>
        <tr><td><strong>Lintas Disiplin Ilmu</strong></td><td>${escapeHtml(desain.lintasDisiplin || '-')}</td></tr>
        <tr><td><strong>Model &amp; Praktik Pedagogis</strong></td><td>${escapeHtml(desain.modelPembelajaran || '-')} · ${escapeHtml(desain.praktikPedagogis || '-')}</td></tr>
        <tr><td><strong>Kemitraan Pembelajaran</strong></td><td>${escapeHtml(desain.kemitraan || '-')}</td></tr>
        <tr><td><strong>Lingkungan Pembelajaran</strong></td><td>${escapeHtml(desain.lingkunganBelajar || '-')}</td></tr>
        <tr><td><strong>Pemanfaatan Digital</strong></td><td>${escapeHtml(desain.pemanfaatanDigital || '-')}</td></tr>
      </table>

      <h3 class="doc-section-title">III. Sumber Ajar &amp; Bahan Eksplorasi</h3>
      ${formatMultilineHtml(desain.sumberAjar || 'Sumber ajar belum disusun. Lengkapi dari langkah Desain Pembelajaran.')}

      <h3 class="doc-section-title">IV. Pengalaman Belajar (Pembelajaran Mendalam)</h3>
      <p style="font-size:9.5pt;margin:0 0 6px"><strong>Prinsip Pembelajaran:</strong> ${escapeHtml((peng.prinsipPembelajaran || []).join(' · ') || '-')}</p>
      <table class="doc-table doc-table-compact">
        <thead>
          <tr><th style="width:24%">Tahap Pembelajaran</th><th>Deskripsi Aktivitas Guru dan Peserta Didik</th></tr>
        </thead>
        <tbody>
          <tr><td><strong>Kegiatan Awal</strong></td><td>${formatMultilineHtml(peng.kegiatanAwal)}</td></tr>
          <tr><td><strong>Inti 1: Memahami</strong></td><td>${formatMultilineHtml(peng.memahami)}</td></tr>
          <tr><td><strong>Inti 2: Mengaplikasi</strong></td><td>${formatMultilineHtml(peng.mengaplikasi)}</td></tr>
          <tr><td><strong>Inti 3: Merefleksi</strong></td><td>${formatMultilineHtml(peng.merefleksi)}</td></tr>
          <tr><td><strong>Kegiatan Penutup</strong></td><td>${formatMultilineHtml(peng.kegiatanPenutup)}</td></tr>
        </tbody>
      </table>

      <h3 class="doc-section-title">V. Asesmen, Diferensiasi &amp; Refleksi Guru</h3>
      <table class="doc-table doc-table-compact">
        <tr><td style="width:28%"><strong>Asesmen Awal</strong></td><td>${formatMultilineHtml(as.awal)}</td></tr>
        <tr><td><strong>Asesmen Proses</strong></td><td>${formatMultilineHtml(as.proses)}</td></tr>
        <tr><td><strong>Asesmen Akhir</strong></td><td>${formatMultilineHtml(as.akhir)}</td></tr>
        <tr><td><strong>Remedial</strong></td><td>${formatMultilineHtml(dif.remedial)}</td></tr>
        <tr><td><strong>Pengayaan</strong></td><td>${formatMultilineHtml(dif.pengayaan)}</td></tr>
        <tr><td><strong>Refleksi Guru</strong></td><td>${formatMultilineHtml(modul.refleksiGuru)}</td></tr>
      </table>
    `;
  }
};
