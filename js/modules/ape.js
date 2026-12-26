import { BULAN_SEMESTER, HARI } from '../config.js';
import { exportApeXlsx, runExportWithToast } from '../exporter.js';
import { PRESET_KALENDER_SMA, guessPresetKeyFromMapel, PRESET_MAPEL } from '../cpReferensi.js';
import {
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
import {
  confirmDialog,
  createChipPicker,
  debounce,
  escapeHtml,
  toast
} from '../ui.js';
import { hitungApe } from '../validators.js';

let activeSemester = '1';

function getPresetCalendarData(mapel, semester, taKey = '2025/2026') {
  const cal = PRESET_KALENDER_SMA[taKey] || PRESET_KALENDER_SMA['2025/2026'];
  const isXII = String(mapel?.kelas || '').toUpperCase() === 'XII';
  const rows =
    String(semester) === '1'
      ? cal.sem1
      : isXII
      ? cal.sem2XII
      : cal.sem2;
  const presetMapel = PRESET_MAPEL.find((p) => p.key === guessPresetKeyFromMapel(mapel));
  const cadangan =
    String(semester) === '1'
      ? presetMapel?.cadanganSem1 ?? 4
      : presetMapel?.cadanganSem2 ?? 0;
  return { rows, cadangan };
}

function defaultBulanRows(semester) {
  const months = BULAN_SEMESTER[Number(semester)] || BULAN_SEMESTER[1];
  const defaultWeeks = semester === '1' ? [4, 5, 4, 5, 4, 4] : [4, 4, 4, 5, 4, 4];
  return months.map((bulan, i) => ({
    bulan,
    jumlahPekan: defaultWeeks[i] || 4,
    pekanTidakEfektif: 0,
    pekanEfektif: defaultWeeks[i] || 4,
    keterangan: ''
  }));
}

function getApeRecord(mapelId, semester, tahunAjaran) {
  const rows = list('ape', { where: { mapelId, semester: String(semester) } });
  return rows.find((r) => r.tahunAjaran === tahunAjaran) || rows[0] || null;
}

export default {
  id: 'ape',
  title: 'APE (Analisis Pekan Efektif)',
  orientasi: 'portrait',

  render(container, { navigate, rerender }) {
    const meta = getMeta();
    const mapels = list('mapel');
    const activeMapel = mapels.find((m) => m.id === getActiveMapelId()) || null;

    if (!activeMapel) {
      container.innerHTML = `
        <div class="workspace-header">
          <div>
            <h1 class="workspace-title">Analisis Pekan Efektif (APE)</h1>
            <p class="workspace-subtitle">Hitung pekan dan jam efektif per semester sebagai acuan ATP, PROTA, dan PROMES.</p>
          </div>
        </div>
        <div class="empty-state">
          <h3>Belum Ada Mata Pelajaran Aktif</h3>
          <p>Hubungi Admin Sekolah untuk menugaskan mata pelajaran ke akun Anda, atau kembali ke Dashboard.</p>
          <button type="button" class="btn" id="apeGoIdentitas">Kembali ke Dashboard</button>
        </div>
      `;
      container.querySelector('#apeGoIdentitas')?.addEventListener('click', () => navigate('dashboard'));
      return;
    }

    const tahunAjaran = meta.tahunAjaran || '2025/2026';
    const ape = getApeRecord(activeMapel.id, activeSemester, tahunAjaran);

    const headerHtml = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Analisis Pekan Efektif (APE)</h1>
          <p class="workspace-subtitle">
            Mapel: <strong>${escapeHtml(activeMapel.namaMapel)}</strong> (Kelas ${escapeHtml(activeMapel.kelas)}) · TA ${escapeHtml(tahunAjaran)}
          </p>
        </div>
        <div class="workspace-actions">
          ${ape ? `<button type="button" class="btn btn-soft btn-sm" id="btnExportApeXlsx">📊 Ekspor Excel (.xlsx)</button>` : ''}
          <div class="tabs" role="tablist">
            <button type="button" class="tab-btn ${activeSemester === '1' ? 'active' : ''}" data-sem="1">Semester 1 (Ganjil)</button>
            <button type="button" class="tab-btn ${activeSemester === '2' ? 'active' : ''}" data-sem="2">Semester 2 (Genap)</button>
          </div>
        </div>
      </div>
    `;

    if (!ape) {
      const taOptions = Object.entries(PRESET_KALENDER_SMA)
        .map(([k, v]) => `<option value="${escapeHtml(k)}" ${tahunAjaran === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>`)
        .join('');
      container.innerHTML = `
        ${headerHtml}
        <div class="empty-state">
          <h3>APE Semester ${escapeHtml(activeSemester)} Belum Dibuat</h3>
          <p>Pilih kalender pendidikan SMA untuk mengisi pekan efektif secara otomatis, atau buat tabel kosong.</p>
          <div class="flex gap-8" style="justify-content:center;flex-wrap:wrap;margin-bottom:14px">
            <select class="select" id="apeCalPresetSelect" style="max-width:300px" aria-label="Pilih kalender pendidikan SMA">${taOptions}</select>
          </div>
          <div class="flex gap-8" style="justify-content:center;flex-wrap:wrap">
            <button type="button" class="btn" id="btnCreateApePreset">⚡ Buat APE Otomatis (Kalender SMA)</button>
            <button type="button" class="btn btn-light" id="btnCreateApe">+ Buat APE Kosong</button>
          </div>
        </div>
      `;
      bindSemTabs(container, rerender);

      container.querySelector('#btnCreateApePreset')?.addEventListener('click', () => {
        const taKey = container.querySelector('#apeCalPresetSelect')?.value || tahunAjaran || '2025/2026';
        const { rows, cadangan } = getPresetCalendarData(activeMapel, activeSemester, taKey);
        const jp = Number(activeMapel.jpPerMinggu) || 2;
        const calc = hitungApe(rows, jp, cadangan);
        insert('ape', {
          mapelId: activeMapel.id,
          tahunAjaran: taKey,
          semester: activeSemester,
          hariMengajarJson: toJson(['Senin', 'Kamis']),
          jpPerMinggu: jp,
          rincianBulanJson: toJson(calc.rincian),
          totalPekan: calc.totalPekan,
          totalPekanTidakEfektif: calc.totalPekanTidakEfektif,
          totalPekanEfektif: calc.totalPekanEfektif,
          totalJamEfektif: calc.totalJamEfektif,
          cadanganJp: calc.cadanganJp,
          jamEfektifIntrakurikuler: calc.jamEfektifIntrakurikuler
        });
        toast(`APE Semester ${activeSemester} dibuat otomatis sesuai Kalender SMA (${taKey}).`, 'success');
        rerender();
      });
      container.querySelector('#btnCreateApe')?.addEventListener('click', () => {
        const rows = defaultBulanRows(activeSemester);
        const jp = Number(activeMapel.jpPerMinggu) || 2;
        const calc = hitungApe(rows, jp, 0);
        insert('ape', {
          mapelId: activeMapel.id,
          tahunAjaran,
          semester: activeSemester,
          hariMengajarJson: toJson(['Senin', 'Kamis']),
          jpPerMinggu: jp,
          rincianBulanJson: toJson(calc.rincian),
          totalPekan: calc.totalPekan,
          totalPekanTidakEfektif: calc.totalPekanTidakEfektif,
          totalPekanEfektif: calc.totalPekanEfektif,
          totalJamEfektif: calc.totalJamEfektif,
          cadanganJp: calc.cadanganJp,
          jamEfektifIntrakurikuler: calc.jamEfektifIntrakurikuler
        });
        toast(`APE Semester ${activeSemester} berhasil dibuat.`, 'success');
        rerender();
      });
      return;
    }

    const hariSelected = parseJson(ape.hariMengajarJson, []);
    const rincian = parseJson(ape.rincianBulanJson, defaultBulanRows(activeSemester));
    const jpVal = Number(ape.jpPerMinggu) || Number(activeMapel.jpPerMinggu) || 2;
    const cadanganVal = Number(ape.cadanganJp) || 0;
    const calc = hitungApe(rincian, jpVal, cadanganVal);

    container.innerHTML = `
      ${headerHtml}

      <div class="grid-4 mb-12">
        <div class="stat-box">
          <div class="stat-label">Total Pekan</div>
          <div class="stat-value" id="statTotalPekan">${calc.totalPekan}</div>
          <div class="stat-note">Dalam 6 bulan</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Pekan Efektif</div>
          <div class="stat-value" id="statPekanEfektif">${calc.totalPekanEfektif}</div>
          <div class="stat-note" id="statTidakEfektif">Tidak efektif: ${calc.totalPekanTidakEfektif} pekan</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Total Jam Efektif</div>
          <div class="stat-value" id="statJamEfektif">${calc.totalJamEfektif} <span style="font-size:13px;font-weight:500">JP</span></div>
          <div class="stat-note" id="statFormula">${calc.totalPekanEfektif} pekan × ${jpVal} JP</div>
        </div>
        <div class="stat-box" style="background:var(--primary-50);border-color:var(--primary-200)">
          <div class="stat-label" style="color:var(--primary)">Efektif Intrakurikuler</div>
          <div class="stat-value" id="statIntra" style="color:var(--primary-hover)">${calc.jamEfektifIntrakurikuler} <span style="font-size:13px;font-weight:500">JP</span></div>
          <div class="stat-note" id="statCadangan">Dikurangi cadangan ${calc.cadanganJp} JP</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Pengaturan Jadwal &amp; Beban Mengajar</h3>
            <p class="card-subtitle">Hari mengajar dan alokasi JP menjadi acuan perhitungan jam efektif.</p>
          </div>
          <button type="button" class="btn btn-danger-outline btn-xs" id="btnDelApe">Hapus APE</button>
        </div>

        <div class="field">
          <label>Hari Mengajar</label>
          <div id="apeHariHost"></div>
        </div>

        <div class="grid-2 mt-12">
          <div class="field">
            <label for="apeJpMinggu">JP per Minggu</label>
            <input class="input" id="apeJpMinggu" type="number" min="1" max="30" value="${escapeHtml(jpVal)}" />
            <span class="field-hint">Bawaan mapel: ${escapeHtml(activeMapel.jpPerMinggu)} JP/minggu.</span>
          </div>
          <div class="field">
            <label for="apeCadangan">Cadangan / Pengayaan / Kokurikuler (JP)</label>
            <input class="input" id="apeCadangan" type="number" min="0" max="100" value="${escapeHtml(cadanganVal)}" />
            <span class="field-hint">Dialokasikan di luar tatap muka materi inti pada ATP.</span>
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Rincian Pekan per Bulan — Semester ${escapeHtml(activeSemester)}</h3>
            <p class="card-subtitle">Isi jumlah pekan kalender pendidikan, pekan tidak efektif, dan keterangannya.</p>
          </div>
          <div class="flex gap-8" style="flex-wrap:wrap">
            <select class="select input-sm" id="apePresetSwitch" aria-label="Pilih preset kalender SMA">
              ${Object.entries(PRESET_KALENDER_SMA)
                .map(([k, v]) => `<option value="${escapeHtml(k)}" ${tahunAjaran === k ? 'selected' : ''}>${escapeHtml(v.label)}</option>`)
                .join('')}
            </select>
            <button type="button" class="btn btn-soft btn-sm" id="btnApplyApePreset">⚡ Terapkan Kalender</button>
          </div>
        </div>

        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Bulan</th>
                <th style="width:96px" class="text-center">Jml Pekan</th>
                <th style="width:110px" class="text-center">Tdk Efektif</th>
                <th style="width:96px" class="text-center">Efektif</th>
                <th>Keterangan Libur / Kegiatan Non-KBM</th>
              </tr>
            </thead>
            <tbody id="apeBulanBody">
              ${calc.rincian
                .map(
                  (row, idx) => `
                    <tr data-idx="${idx}">
                      <td><strong>${escapeHtml(row.bulan)}</strong></td>
                      <td class="text-center">
                        <input type="number" min="0" max="6" class="input input-sm input-num ape-in-total" value="${row.jumlahPekan}" aria-label="Jumlah pekan ${escapeHtml(row.bulan)}" />
                      </td>
                      <td class="text-center">
                        <input type="number" min="0" max="6" class="input input-sm input-num ape-in-non" value="${row.pekanTidakEfektif}" aria-label="Pekan tidak efektif ${escapeHtml(row.bulan)}" />
                      </td>
                      <td class="text-center"><strong class="ape-cell-eff">${row.pekanEfektif}</strong></td>
                      <td>
                        <input type="text" class="input input-sm ape-in-ket" value="${escapeHtml(row.keterangan)}" placeholder="Contoh: Libur semester / STS / SAS" />
                      </td>
                    </tr>
                  `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    bindSemTabs(container, rerender);

    container.querySelector('#btnExportApeXlsx')?.addEventListener('click', () => {
      runExportWithToast(() => exportApeXlsx(activeMapel, activeSemester), 'Mengekspor APE ke Excel (.xlsx)...');
    });

    // Chip picker hari mengajar
    container.querySelector('#apeHariHost')?.appendChild(
      createChipPicker({
        options: HARI,
        selected: hariSelected,
        onChange: (vals) => {
          update('ape', ape.id, { hariMengajarJson: toJson(vals) });
        }
      })
    );

    const bulanBodyEl = container.querySelector('#apeBulanBody');
    const jpInputEl = container.querySelector('#apeJpMinggu');
    const cadInputEl = container.querySelector('#apeCadangan');

    const readAndSave = () => {
      // Cegah pembacaan DOM yang sudah dilepas saat pengguna berpindah menu atau ganti tab semester
      if (!bulanBodyEl || !bulanBodyEl.isConnected) return;

      const rawJp = Number(jpInputEl?.value);
      const jpInput = Number.isFinite(rawJp) && rawJp >= 1 ? Math.min(30, Math.round(rawJp)) : jpVal;
      const cadInput = Math.max(0, Math.round(Number(cadInputEl?.value) || 0));
      const trs = Array.from(bulanBodyEl.querySelectorAll('tr'));
      if (!trs.length) return;

      const rows = [];
      trs.forEach((tr, idx) => {
        const bulan = calc.rincian[idx]?.bulan || '';
        const jumlahPekan = Math.min(6, Math.max(0, Math.round(Number(tr.querySelector('.ape-in-total')?.value) || 0)));
        const pekanTidakEfektif = Math.min(
          jumlahPekan,
          Math.max(0, Math.round(Number(tr.querySelector('.ape-in-non')?.value) || 0))
        );
        const keterangan = tr.querySelector('.ape-in-ket')?.value || '';
        rows.push({ bulan, jumlahPekan, pekanTidakEfektif, keterangan });
      });

      const nextCalc = hitungApe(rows, jpInput, cadInput);

      // Update cell read-only dan sinkronkan batas nilai tanpa mereset fokus input aktif
      trs.forEach((tr, idx) => {
        const r = nextCalc.rincian[idx];
        if (!r) return;
        const effCell = tr.querySelector('.ape-cell-eff');
        if (effCell) effCell.textContent = String(r.pekanEfektif);
        const nonEl = tr.querySelector('.ape-in-non');
        if (nonEl && document.activeElement !== nonEl && Number(nonEl.value) !== r.pekanTidakEfektif) {
          nonEl.value = String(r.pekanTidakEfektif);
        }
      });

      const setTxt = (id, text) => {
        const el = container.querySelector(id);
        if (el) el.textContent = text;
      };
      setTxt('#statTotalPekan', String(nextCalc.totalPekan));
      setTxt('#statPekanEfektif', String(nextCalc.totalPekanEfektif));
      setTxt('#statTidakEfektif', `Tidak efektif: ${nextCalc.totalPekanTidakEfektif} pekan`);
      const jamEl = container.querySelector('#statJamEfektif');
      if (jamEl) jamEl.innerHTML = `${nextCalc.totalJamEfektif} <span style="font-size:13px;font-weight:500">JP</span>`;
      setTxt('#statFormula', `${nextCalc.totalPekanEfektif} pekan × ${jpInput} JP`);
      const intraEl = container.querySelector('#statIntra');
      if (intraEl) intraEl.innerHTML = `${nextCalc.jamEfektifIntrakurikuler} <span style="font-size:13px;font-weight:500">JP</span>`;
      setTxt('#statCadangan', `Dikurangi cadangan ${nextCalc.cadanganJp} JP`);

      update('ape', ape.id, {
        jpPerMinggu: jpInput,
        cadanganJp: nextCalc.cadanganJp,
        rincianBulanJson: toJson(nextCalc.rincian),
        totalPekan: nextCalc.totalPekan,
        totalPekanTidakEfektif: nextCalc.totalPekanTidakEfektif,
        totalPekanEfektif: nextCalc.totalPekanEfektif,
        totalJamEfektif: nextCalc.totalJamEfektif,
        jamEfektifIntrakurikuler: nextCalc.jamEfektifIntrakurikuler
      });
    };

    const debouncedSave = debounce(readAndSave, 200);
    jpInputEl?.addEventListener('input', debouncedSave);
    cadInputEl?.addEventListener('input', debouncedSave);
    bulanBodyEl?.querySelectorAll('input').forEach((inp) => {
      inp.addEventListener('input', debouncedSave);
    });

    container.querySelector('#btnApplyApePreset')?.addEventListener('click', () => {
      debouncedSave.cancel();
      const taKey = container.querySelector('#apePresetSwitch')?.value || tahunAjaran || '2025/2026';
      const curJp = Math.max(1, Math.min(30, Math.round(Number(jpInputEl?.value) || jpVal)));
      const { rows, cadangan } = getPresetCalendarData(activeMapel, activeSemester, taKey);
      const nextCalc = hitungApe(rows, curJp, cadangan);
      update('ape', ape.id, {
        tahunAjaran: taKey,
        jpPerMinggu: curJp,
        cadanganJp: nextCalc.cadanganJp,
        rincianBulanJson: toJson(nextCalc.rincian),
        totalPekan: nextCalc.totalPekan,
        totalPekanTidakEfektif: nextCalc.totalPekanTidakEfektif,
        totalPekanEfektif: nextCalc.totalPekanEfektif,
        totalJamEfektif: nextCalc.totalJamEfektif,
        jamEfektifIntrakurikuler: nextCalc.jamEfektifIntrakurikuler
      });
      toast(`Kalender SMA (${taKey}) diterapkan otomatis.`, 'success');
      rerender();
    });

    container.querySelector('#btnDelApe')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Hapus APE Semester ' + activeSemester,
        message: 'Data rincian pekan efektif pada semester ini akan dihapus. Lanjutkan?',
        confirmLabel: 'Hapus',
        danger: true
      });
      if (!ok) return;
      debouncedSave.cancel();
      remove('ape', ape.id);
      toast('Data APE dihapus.', 'info');
      rerender();
    });
  },

  renderDoc(state) {
    const meta = state._meta || {};
    const mapels = (state.mapel || []).filter((m) => !m.isDeleted);
    const activeMapel = mapels.find((m) => m.id === state._ui?.activeMapelId) || mapels[0];
    if (!activeMapel) return null;

    const tahunAjaran = meta.tahunAjaran || '2025/2026';
    const apeRows = (state.ape || []).filter(
      (r) => !r.isDeleted && r.mapelId === activeMapel.id && String(r.semester) === String(activeSemester)
    );
    const ape = apeRows.find((r) => r.tahunAjaran === tahunAjaran) || apeRows[0];
    const semLabel = activeSemester === '1' ? '1 (Ganjil)' : '2 (Genap)';

    if (!ape) {
      return `
        <div class="doc-title">
          <h2>Analisis Pekan Efektif (APE)</h2>
          <p>Semester ${escapeHtml(semLabel)} · Tahun Ajaran ${escapeHtml(tahunAjaran)}</p>
        </div>
        <p style="text-align:center;margin:24px 0">Data APE untuk mata pelajaran <strong>${escapeHtml(activeMapel.namaMapel)}</strong> semester ini belum dibuat.</p>
      `;
    }

    const rincian = parseJson(ape.rincianBulanJson, []);
    const hari = parseJson(ape.hariMengajarJson, []);
    const rombel = parseJson(activeMapel.daftarRombelJson, []);
    const calc = hitungApe(rincian, ape.jpPerMinggu, ape.cadanganJp);

    return `
      <div class="doc-title">
        <h2>Analisis Pekan Efektif (APE)</h2>
        <p>Semester ${escapeHtml(semLabel)} · Tahun Ajaran ${escapeHtml(ape.tahunAjaran || tahunAjaran)}</p>
      </div>

      <table class="doc-meta-table">
        <tr><td style="width:26%">Mata Pelajaran</td><td style="width:12px">:</td><td><strong>${escapeHtml(activeMapel.namaMapel)}</strong></td><td style="width:22%">Fase / Kelas</td><td style="width:12px">:</td><td>Fase ${escapeHtml(activeMapel.fase)} / ${escapeHtml(activeMapel.kelas)}</td></tr>
        <tr><td>Satuan Pendidikan</td><td>:</td><td>${escapeHtml(meta.namaSekolah || '-')}</td><td>Alokasi Waktu</td><td>:</td><td>${escapeHtml(ape.jpPerMinggu)} JP/minggu (@${escapeHtml(activeMapel.menitPerJp || 40)}&apos;)</td></tr>
        <tr><td>Rombongan Belajar</td><td>:</td><td>${escapeHtml(rombel.join(', ') || '-')}</td><td>Hari Mengajar</td><td>:</td><td>${escapeHtml(hari.join(', ') || '-')}</td></tr>
      </table>

      <h3 class="doc-section-title">A. Rincian Pekan Efektif per Bulan</h3>
      <table class="doc-table">
        <thead>
          <tr>
            <th style="width:34px">No</th>
            <th style="width:110px">Bulan</th>
            <th style="width:78px">Jumlah Pekan</th>
            <th style="width:92px">Pekan Tidak Efektif</th>
            <th style="width:78px">Pekan Efektif</th>
            <th>Keterangan</th>
          </tr>
        </thead>
        <tbody>
          ${calc.rincian
            .map(
              (r, i) => `
                <tr>
                  <td class="num">${i + 1}</td>
                  <td>${escapeHtml(r.bulan)}</td>
                  <td class="num">${r.jumlahPekan}</td>
                  <td class="num">${r.pekanTidakEfektif}</td>
                  <td class="num"><strong>${r.pekanEfektif}</strong></td>
                  <td>${escapeHtml(r.keterangan || '-')}</td>
                </tr>
              `
            )
            .join('')}
        </tbody>
        <tfoot>
          <tr>
            <td colspan="2" class="num">JUMLAH</td>
            <td class="num">${calc.totalPekan}</td>
            <td class="num">${calc.totalPekanTidakEfektif}</td>
            <td class="num">${calc.totalPekanEfektif}</td>
            <td></td>
          </tr>
        </tfoot>
      </table>

      <h3 class="doc-section-title">B. Perhitungan Jam Efektif Pembelajaran</h3>
      <div class="doc-rekap-box">
        <table>
          <tr><td style="width:58%">1. Jumlah Pekan dalam Semester ${escapeHtml(semLabel)}</td><td style="width:14px">=</td><td>${calc.totalPekan} pekan</td></tr>
          <tr><td>2. Jumlah Pekan Tidak Efektif</td><td>=</td><td>${calc.totalPekanTidakEfektif} pekan</td></tr>
          <tr><td>3. Jumlah Pekan Efektif</td><td>=</td><td>${calc.totalPekan} − ${calc.totalPekanTidakEfektif} = <strong>${calc.totalPekanEfektif} pekan</strong></td></tr>
          <tr><td>4. Jumlah Jam Efektif (JP/minggu = ${escapeHtml(ape.jpPerMinggu)} JP)</td><td>=</td><td>${calc.totalPekanEfektif} × ${escapeHtml(ape.jpPerMinggu)} = <strong>${calc.totalJamEfektif} JP</strong></td></tr>
          <tr><td>5. Cadangan / Asesmen / Pengayaan</td><td>=</td><td>${calc.cadanganJp} JP</td></tr>
          <tr><td><strong>6. Jam Efektif Intrakurikuler (Acuan ATP)</strong></td><td>=</td><td><strong>${calc.jamEfektifIntrakurikuler} JP</strong></td></tr>
        </table>
      </div>
    `;
  }
};

function bindSemTabs(container, rerender) {
  container.querySelectorAll('[data-sem]').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeSemester = btn.dataset.sem;
      rerender();
    });
  });
}
