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
  debounce,
  escapeHtml,
  toast
} from '../ui.js';
import {
  distributePromesAuto,
  getSemesterMonths,
  normalizeDistribusiMap
} from '../tahap2Builder.js';
import { badgeHtml, cekPromes } from '../validators.js';
import { exportPromesXlsx, runExportWithToast } from '../exporter.js';

let activeSemester = '1';

function getApeRecord(mapelId, semester, tahunAjaran) {
  const rows = list('ape', { where: { mapelId, semester: String(semester) } });
  return rows.find((r) => r.tahunAjaran === tahunAjaran) || rows[0] || null;
}

function getOrderedPromes(mapelId, semester) {
  return list('promes', { where: { mapelId, semester: String(semester) } }).sort(
    (a, b) => Number(a.urutan || 0) - Number(b.urutan || 0)
  );
}

function getOrderedProta(mapelId, semester) {
  return list('prota', { where: { mapelId, semester: String(semester) } }).sort(
    (a, b) => Number(a.urutan || 0) - Number(b.urutan || 0)
  );
}

function calcDistSum(distMap) {
  let sum = 0;
  for (const weeks of Object.values(distMap || {})) {
    if (Array.isArray(weeks)) {
      sum += weeks.reduce((a, w) => a + (Number(w) || 0), 0);
    }
  }
  return sum;
}

export default {
  id: 'promes',
  title: 'PROMES (Program Semester)',
  orientasi: 'landscape',

  render(container, { navigate, rerender }) {
    const meta = getMeta();
    const mapels = list('mapel');
    const activeMapel = mapels.find((m) => m.id === getActiveMapelId()) || null;

    if (!activeMapel) {
      container.innerHTML = `
        <div class="workspace-header">
          <div>
            <h1 class="workspace-title">Program Semester (PROMES)</h1>
            <p class="workspace-subtitle">Distribusi mingguan interaktif JP dari PROTA ke kalender pekan efektif APE.</p>
          </div>
        </div>
        <div class="empty-state">
          <h3>Belum Ada Mata Pelajaran Aktif</h3>
          <p>Hubungi Admin Sekolah untuk menugaskan mata pelajaran ke akun Anda, atau kembali ke Dashboard.</p>
          <button type="button" class="btn" id="promesGoId">Kembali ke Dashboard</button>
        </div>
      `;
      container.querySelector('#promesGoId')?.addEventListener('click', () => navigate('dashboard'));
      return;
    }

    const tahunAjaran = meta.tahunAjaran || '2025/2026';
    const ape = getApeRecord(activeMapel.id, activeSemester, tahunAjaran);
    const protaRows = getOrderedProta(activeMapel.id, activeSemester);
    const protaMap = new Map(protaRows.map((p) => [p.id, p]));
    const promesRows = getOrderedPromes(activeMapel.id, activeSemester);
    const months = getSemesterMonths(ape, activeSemester, tahunAjaran);
    const jpPerMinggu = Number(ape?.jpPerMinggu) || Number(activeMapel.jpPerMinggu) || 2;

    const totalTargetAll = promesRows.reduce((a, r) => a + (Number(r.totalJpTarget) || 0), 0);

    // Hitung total awal per pekan berdasarkan bulan aktif (mendukung migrasi tahun ajaran transparan)
    const weekColumns = [];
    for (const m of months) {
      for (let w = 0; w < m.jumlahPekan; w++) {
        weekColumns.push({
          ym: m.ym,
          weekIdx: w,
          effective: m.efektifMask[w],
          label: `M${w + 1}`,
          bulan: m.namaBulan,
          ket: m.keterangan
        });
      }
    }

    const distMaps = promesRows.map((r) => normalizeDistribusiMap(months, r.distribusiPekanJson));
    const rowChecks = promesRows.map((r, idx) => {
      const target = Number(r.totalJpTarget) || 0;
      const total = calcDistSum(distMaps[idx]);
      const selisih = total - target;
      return {
        status: selisih === 0 ? 'ok' : selisih < 0 ? 'kurang' : 'lebih',
        selisih: Math.abs(selisih),
        total,
        target
      };
    });
    const totalDistAll = rowChecks.reduce((a, c) => a + c.total, 0);
    const mismatchCount = rowChecks.filter((c) => c.status !== 'ok').length;
    const maxCellJp = Math.max(12, jpPerMinggu);

    const summaryBadge =
      promesRows.length === 0
        ? '<span class="badge badge-muted">Belum disinkronkan</span>'
        : mismatchCount === 0
        ? `<span class="badge badge-ok">✓ Semua Baris Sesuai (${totalDistAll}/${totalTargetAll} JP)</span>`
        : `<span class="badge badge-warn">⚠ ${mismatchCount} baris belum cocok (${totalDistAll}/${totalTargetAll} JP)</span>`;

    const computeWeekTotals = () =>
      weekColumns.map((col) =>
        distMaps.reduce((sum, dMap) => sum + (Number(dMap[col.ym]?.[col.weekIdx]) || 0), 0)
      );
    const initWeekTotals = computeWeekTotals();
    const overWeeksCount = initWeekTotals.filter((tot, i) =>
      weekColumns[i].effective ? tot > jpPerMinggu : tot > 0
    ).length;

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Program Semester (PROMES)</h1>
          <p class="workspace-subtitle">
            Mapel: <strong>${escapeHtml(activeMapel.namaMapel)}</strong> (Kelas ${escapeHtml(activeMapel.kelas)})
            &nbsp;·&nbsp; <span id="promesHeaderBadge">${summaryBadge}</span>
          </p>
        </div>
        <div class="workspace-actions">
          ${promesRows.length ? `<button type="button" class="btn btn-soft btn-sm" id="btnExportPromesXlsx">📊 Ekspor Excel (.xlsx)</button>` : ''}
          <div class="tabs" role="tablist">
            <button type="button" class="tab-btn ${activeSemester === '1' ? 'active' : ''}" data-sem="1">Semester 1</button>
            <button type="button" class="tab-btn ${activeSemester === '2' ? 'active' : ''}" data-sem="2">Semester 2</button>
          </div>
        </div>
      </div>

      ${
        !ape
          ? `
            <div class="alert alert-info">
              <div>APE Semester ${escapeHtml(activeSemester)} belum dibuat. Pekan efektif menggunakan bawaan sementara; buat APE agar tanda pekan libur akurat.</div>
              <button type="button" class="btn btn-soft btn-sm" id="btnGoApe">Buka APE</button>
            </div>
          `
          : ''
      }

      ${
        promesRows.length
          ? `
            <div class="alert alert-warn" id="promesWarnBox" style="${mismatchCount > 0 || overWeeksCount > 0 ? '' : 'display:none'}">
              <div id="promesWarnText">
                <strong>Validasi Distribusi PROMES:</strong>
                ${mismatchCount > 0 ? `${mismatchCount} baris belum sama dengan target JP PROTA.` : ''}
                ${overWeeksCount > 0 ? ` ${overWeeksCount} pekan melebihi batas beban ${jpPerMinggu} JP/minggu atau terisi di pekan tidak efektif.` : ''}
              </div>
              <button type="button" class="btn btn-soft btn-sm" id="btnWarnAutoDist">⚡ Distribusikan Otomatis</button>
            </div>
          `
          : ''
      }

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Matriks Distribusi Mingguan — Semester ${escapeHtml(activeSemester)}</h3>
            <p class="card-subtitle">
              Ketik angka JP langsung pada sel pekan efektif (maks. <strong>${jpPerMinggu} JP/pekan</strong>). Klik ganda sel kosong untuk mengisi otomatis.
            </p>
          </div>
          <div class="flex gap-8" style="flex-wrap:wrap">
            <button type="button" class="btn btn-soft btn-sm" id="btnSyncProta">🔄 Sinkronkan PROTA</button>
            <button type="button" class="btn btn-sm" id="btnAutoDist" ${promesRows.length ? '' : 'disabled'}>⚡ Distribusi Otomatis</button>
            <button type="button" class="btn btn-danger-outline btn-sm" id="btnClearMatrix" ${promesRows.length ? '' : 'disabled'}>Kosongkan</button>
          </div>
        </div>

        ${
          promesRows.length
            ? `
              <div class="flex gap-8 mb-12" style="flex-wrap:wrap;font-size:12px">
                <span class="badge badge-info">Biru = JP terjadwal</span>
                <span class="badge badge-muted">Arsir abu = Pekan tidak efektif (APE)</span>
                <span class="badge badge-ok">Total pekan hijau = Pas ${jpPerMinggu} JP</span>
                <span class="badge badge-err">Merah = Melebihi ${jpPerMinggu} JP</span>
              </div>

              <div class="table-wrap">
                <table class="promes-table">
                  <thead>
                    <tr>
                      <th rowspan="2" class="sticky-col">Kegiatan / Lingkup Materi</th>
                      <th rowspan="2" style="width:46px">Tgt</th>
                      <th rowspan="2" style="width:72px">Status</th>
                      ${months
                        .map(
                          (m) =>
                            `<th colspan="${m.jumlahPekan}" title="${escapeHtml(m.keterangan || `Efektif: ${m.pekanEfektif} pekan`)}">${escapeHtml(m.shortName)} ${escapeHtml(m.ym.slice(2, 4))}</th>`
                        )
                        .join('')}
                    </tr>
                    <tr>
                      ${weekColumns
                        .map(
                          (col) =>
                            `<th class="${col.effective ? '' : 'wk-off'}" title="${escapeHtml(col.effective ? `${col.bulan} ${col.label} (Efektif)` : `${col.bulan} ${col.label} (Tidak Efektif: ${col.ket || 'Libur/Asesmen'})`)}">${col.weekIdx + 1}</th>`
                        )
                        .join('')}
                    </tr>
                  </thead>
                  <tbody id="promesBody">
                    ${promesRows
                      .map((row, rIdx) => {
                        const pRow = protaMap.get(row.protaId);
                        const label = pRow ? pRow.labelKegiatan : row.catatan || `Baris ${rIdx + 1}`;
                        const jenis = String(pRow?.jenisBaris || 'TP');
                        const safeJenis = jenis.toLowerCase().replace(/[^a-z0-9_-]/g, '');
                        const rowCls = safeJenis !== 'tp' ? `row-${safeJenis}` : '';
                        const dMap = distMaps[rIdx];
                        const chk = rowChecks[rIdx];
                        const rowBadge =
                          chk.status === 'ok'
                            ? `<span class="badge badge-ok">${chk.total} ✓</span>`
                            : chk.status === 'kurang'
                            ? `<span class="badge badge-warn">${chk.total} (-${chk.selisih})</span>`
                            : `<span class="badge badge-err">${chk.total} (+${chk.selisih})</span>`;

                        return `
                          <tr class="${rowCls}" data-ridx="${rIdx}" data-id="${escapeHtml(row.id)}">
                            <td class="sticky-col" title="${escapeHtml(label)}">
                              <div style="font-weight:600;font-size:12px;line-height:1.25">${escapeHtml(label)}</div>
                              ${jenis !== 'TP' ? `<span class="badge badge-muted" style="margin-top:2px;font-size:10px;padding:1px 6px">${escapeHtml(jenis)}</span>` : ''}
                            </td>
                            <td class="text-center"><strong>${escapeHtml(row.totalJpTarget)}</strong></td>
                            <td class="text-center promes-row-status">${rowBadge}</td>
                            ${weekColumns
                              .map((col, cIdx) => {
                                const val = Number(dMap[col.ym]?.[col.weekIdx]) || 0;
                                return `
                                  <td class="wk-cell ${col.effective ? '' : 'wk-off'}">
                                    <input
                                      type="number"
                                      min="0"
                                      max="${maxCellJp}"
                                      class="promes-input ${val > 0 ? 'has-val' : ''}"
                                      value="${val > 0 ? val : ''}"
                                      data-ridx="${rIdx}"
                                      data-cidx="${cIdx}"
                                      data-eff="${col.effective ? '1' : '0'}"
                                      data-ym="${escapeHtml(col.ym)}"
                                      data-widx="${col.weekIdx}"
                                      aria-label="${escapeHtml(label)} ${escapeHtml(col.bulan)} pekan ${col.weekIdx + 1}"
                                    />
                                  </td>
                                `;
                              })
                              .join('')}
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                  <tfoot>
                    <tr id="promesFootRow">
                      <td class="sticky-col text-right">JUMLAH JP / PEKAN</td>
                      <td class="text-center">${totalTargetAll}</td>
                      <td class="text-center" id="promesFootSum">${totalDistAll}</td>
                      ${initWeekTotals
                        .map((tot, i) => {
                          const eff = weekColumns[i].effective;
                          const cls = !eff
                            ? tot > 0
                              ? 'wk-over'
                              : 'wk-off'
                            : tot > jpPerMinggu
                            ? 'wk-over'
                            : tot === jpPerMinggu
                            ? 'wk-ok'
                            : '';
                          return `<td class="promes-wk-tot ${cls}" data-cidx="${i}">${tot || '-'}</td>`;
                        })
                        .join('')}
                    </tr>
                  </tfoot>
                </table>
              </div>
            `
            : `
              <div class="empty-state">
                <h3>Matriks PROMES Semester ${escapeHtml(activeSemester)} Belum Disinkronkan</h3>
                <p>
                  ${
                    protaRows.length
                      ? `Ditemukan ${protaRows.length} baris PROTA siap ditarik ke matriks mingguan PROMES.`
                      : 'Susun PROTA terlebih dahulu, lalu klik "🔄 Sinkronkan PROTA" untuk memetakan JP ke pekan efektif.'
                  }
                </p>
                ${
                  protaRows.length
                    ? `<button type="button" class="btn" id="btnEmptySync">🔄 Sinkronkan &amp; Distribusikan Otomatis</button>`
                    : `<button type="button" class="btn" id="btnGoProta">Buka PROTA</button>`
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

    container.querySelector('#btnGoApe')?.addEventListener('click', () => navigate('ape'));
    container.querySelector('#btnGoProta')?.addEventListener('click', () => navigate('prota'));
    container.querySelector('#btnExportPromesXlsx')?.addEventListener('click', () => {
      runExportWithToast(() => exportPromesXlsx(activeMapel, activeSemester), 'Mengekspor Matriks PROMES ke Excel (.xlsx)...');
    });

    const promesBodyEl = container.querySelector('#promesBody');
    const saveRowDebouncers = new Map();
    const cancelAllRowDebouncers = () => {
      for (const d of saveRowDebouncers.values()) {
        d.cancel?.();
      }
      saveRowDebouncers.clear();
    };

    const doSyncProta = ({ autoDistAfter = false } = {}) => {
      cancelAllRowDebouncers();
      if (!protaRows.length) {
        toast('PROTA semester ini masih kosong. Tarik TP di menu PROTA terlebih dahulu.', 'warn');
        return;
      }
      const existingByProta = new Map(promesRows.map((r) => [r.protaId, r]));
      const activeProtaIds = new Set(protaRows.map((p) => p.id));

      // Soft delete baris promes yang sudah tidak ada di PROTA
      promesRows.forEach((r) => {
        if (!activeProtaIds.has(r.protaId)) {
          remove('promes', r.id);
        }
      });

      const autoDrafts = autoDistAfter
        ? distributePromesAuto({ protaRows, ape, semester: activeSemester, tahunAjaran, jpPerMinggu })
        : null;
      const draftByProta = autoDrafts ? new Map(autoDrafts.map((d) => [d.protaId, d])) : null;

      protaRows.forEach((pRow, idx) => {
        const exist = existingByProta.get(pRow.id);
        const target = Math.max(0, Number(pRow.alokasiJp) || 0);
        const matchedDraft = draftByProta?.get(pRow.id) || autoDrafts?.[idx];
        if (exist && !autoDistAfter) {
          const normalized = normalizeDistribusiMap(months, exist.distribusiPekanJson);
          update('promes', exist.id, {
            urutan: idx + 1,
            tpId: pRow.tpId || '',
            totalJpTarget: target,
            distribusiPekanJson: toJson(normalized)
          });
        } else if (exist && autoDistAfter && matchedDraft) {
          update('promes', exist.id, {
            urutan: idx + 1,
            tpId: pRow.tpId || '',
            totalJpTarget: target,
            distribusiPekanJson: matchedDraft.distribusiPekanJson
          });
        } else if (matchedDraft) {
          insert('promes', { ...matchedDraft, urutan: idx + 1 });
        } else {
          const emptyDist = normalizeDistribusiMap(months, {});
          insert('promes', {
            mapelId: activeMapel.id,
            semester: activeSemester,
            protaId: pRow.id,
            tpId: pRow.tpId || '',
            urutan: idx + 1,
            totalJpTarget: target,
            distribusiPekanJson: toJson(emptyDist),
            catatan: pRow.jenisBaris !== 'TP' ? pRow.labelKegiatan : ''
          });
        }
      });

      toast(
        autoDistAfter
          ? 'PROTA disinkronkan & JP didistribusikan otomatis ke pekan efektif.'
          : 'PROMES berhasil disinkronkan dengan PROTA.',
        'success'
      );
      rerender();
    };

    container.querySelector('#btnSyncProta')?.addEventListener('click', () => doSyncProta({ autoDistAfter: false }));
    container.querySelector('#btnEmptySync')?.addEventListener('click', () => doSyncProta({ autoDistAfter: true }));

    const doAutoDist = async () => {
      cancelAllRowDebouncers();
      if (!promesRows.length) return;
      const syncedProta = promesRows.map((r, idx) => {
        const linked = protaMap.get(r.protaId);
        return linked
          ? { ...linked }
          : {
              id: r.protaId || `fallback-${rowIdOrIdx(r, idx)}`,
              mapelId: r.mapelId,
              tpId: r.tpId,
              alokasiJp: r.totalJpTarget,
              jenisBaris: 'TP',
              labelKegiatan: r.catatan || '',
              urutan: r.urutan || idx + 1
            };
      });
      function rowIdOrIdx(r, i) {
        return r?.id || i;
      }
      const drafts = distributePromesAuto({
        protaRows: syncedProta,
        ape,
        semester: activeSemester,
        tahunAjaran,
        jpPerMinggu
      });
      const draftByProtaId = new Map(drafts.map((d) => [d.protaId, d]));
      let totalScheduled = 0;
      let totalNeeded = 0;
      promesRows.forEach((row, idx) => {
        const key = row.protaId || `fallback-${rowIdOrIdx(row, idx)}`;
        const matched = draftByProtaId.get(key) || drafts[idx];
        if (!matched) return;
        totalNeeded += Number(matched.totalJpTarget) || 0;
        totalScheduled += calcDistSum(parseJson(matched.distribusiPekanJson, {}));
        update('promes', row.id, {
          urutan: matched.urutan || row.urutan,
          totalJpTarget: matched.totalJpTarget,
          distribusiPekanJson: matched.distribusiPekanJson
        });
      });
      if (totalScheduled < totalNeeded) {
        toast(
          `Terjadwal ${totalScheduled}/${totalNeeded} JP karena kapasitas pekan efektif APE terbatas.`,
          'warn'
        );
      } else {
        toast('Seluruh JP berhasil didistribusikan otomatis ke pekan efektif APE.', 'success');
      }
      rerender();
    };

    container.querySelector('#btnAutoDist')?.addEventListener('click', doAutoDist);
    container.querySelector('#btnWarnAutoDist')?.addEventListener('click', doAutoDist);

    container.querySelector('#btnClearMatrix')?.addEventListener('click', async () => {
      const ok = await confirmDialog({
        title: 'Kosongkan Matriks PROMES',
        message: 'Seluruh angka JP pada matriks Semester ' + activeSemester + ' akan direset ke 0. Baris tetap tersinkron dengan PROTA.',
        confirmLabel: 'Kosongkan',
        danger: true
      });
      if (!ok) return;
      cancelAllRowDebouncers();
      const emptyDist = toJson(normalizeDistribusiMap(months, {}));
      promesRows.forEach((row) => update('promes', row.id, { distribusiPekanJson: emptyDist }));
      toast('Matriks PROMES dikosongkan.', 'info');
      rerender();
    });

    // Live cell updates tanpa mereset fokus
    const saveRowDist = (rIdx) => {
      if (!saveRowDebouncers.has(rIdx)) {
        saveRowDebouncers.set(
          rIdx,
          debounce(() => {
            if (!promesBodyEl || !promesBodyEl.isConnected) return;
            const row = promesRows[rIdx];
            if (!row) return;
            update('promes', row.id, {
              distribusiPekanJson: toJson(distMaps[rIdx])
            });
          }, 220)
        );
      }
      saveRowDebouncers.get(rIdx)();
    };

    const updateMatrixSummaryDom = (rIdx) => {
      const row = promesRows[rIdx];
      const tr = container.querySelector(`tr[data-ridx="${rIdx}"]`);
      const rowSum = calcDistSum(distMaps[rIdx]);
      const target = Number(row.totalJpTarget) || 0;
      const diff = rowSum - target;
      const statusCell = tr?.querySelector('.promes-row-status');
      if (statusCell) {
        statusCell.innerHTML =
          diff === 0
            ? `<span class="badge badge-ok">${rowSum} ✓</span>`
            : diff < 0
            ? `<span class="badge badge-warn">${rowSum} (-${Math.abs(diff)})</span>`
            : `<span class="badge badge-err">${rowSum} (+${diff})</span>`;
      }

      const totals = computeWeekTotals();
      totals.forEach((tot, i) => {
        const td = container.querySelector(`.promes-wk-tot[data-cidx="${i}"]`);
        if (!td) return;
        const eff = weekColumns[i].effective;
        td.textContent = tot ? String(tot) : '-';
        td.classList.remove('wk-ok', 'wk-over', 'wk-off');
        if (!eff) td.classList.add(tot > 0 ? 'wk-over' : 'wk-off');
        else if (tot > jpPerMinggu) td.classList.add('wk-over');
        else if (tot === jpPerMinggu) td.classList.add('wk-ok');
      });

      const grandSum = distMaps.reduce((a, d) => a + calcDistSum(d), 0);
      const footSumEl = container.querySelector('#promesFootSum');
      if (footSumEl) footSumEl.textContent = String(grandSum);

      const mismatchNow = promesRows.filter(
        (r, i) => calcDistSum(distMaps[i]) !== (Number(r.totalJpTarget) || 0)
      ).length;
      const overWeeksNow = totals.filter((tot, i) =>
        weekColumns[i].effective ? tot > jpPerMinggu : tot > 0
      ).length;
      const headerBadgeEl = container.querySelector('#promesHeaderBadge');
      if (headerBadgeEl) {
        headerBadgeEl.innerHTML =
          mismatchNow === 0
            ? `<span class="badge badge-ok">✓ Semua Baris Sesuai (${grandSum}/${totalTargetAll} JP)</span>`
            : `<span class="badge badge-warn">⚠ ${mismatchNow} baris belum cocok (${grandSum}/${totalTargetAll} JP)</span>`;
      }

      const warnBoxEl = container.querySelector('#promesWarnBox');
      const warnTextEl = container.querySelector('#promesWarnText');
      if (warnBoxEl) {
        if (mismatchNow === 0 && overWeeksNow === 0) {
          warnBoxEl.style.display = 'none';
        } else {
          warnBoxEl.style.display = '';
          if (warnTextEl) {
            warnTextEl.innerHTML = `<strong>Validasi Distribusi PROMES:</strong> ${
              mismatchNow > 0 ? `${mismatchNow} baris belum sama dengan target JP PROTA.` : ''
            }${
              overWeeksNow > 0
                ? ` ${overWeeksNow} pekan melebihi batas beban ${jpPerMinggu} JP/minggu atau terisi di pekan tidak efektif.`
                : ''
            }`;
          }
        }
      }
    };

    container.querySelectorAll('.promes-input').forEach((inp) => {
      const applyVal = (rawVal, syncInput = false) => {
        const rIdx = Number(inp.dataset.ridx);
        const ym = inp.dataset.ym;
        const wIdx = Number(inp.dataset.widx);
        const numRaw = Number(rawVal);
        const val = Number.isFinite(numRaw) && rawVal !== '' ? Math.max(0, Math.min(maxCellJp, Math.round(numRaw))) : 0;
        if (syncInput || (rawVal !== '' && String(val) !== String(rawVal))) {
          inp.value = val > 0 ? String(val) : '';
        }
        if (!distMaps[rIdx][ym]) distMaps[rIdx][ym] = new Array(Math.max(5, wIdx + 1)).fill(0);
        distMaps[rIdx][ym][wIdx] = val;
        inp.classList.toggle('has-val', val > 0);
        updateMatrixSummaryDom(rIdx);
        saveRowDist(rIdx);
      };

      inp.addEventListener('input', () => applyVal(inp.value, false));

      // Klik ganda sel pekan efektif mengisi otomatis sisa target JP (maksimal jpPerMinggu)
      inp.addEventListener('dblclick', () => {
        const rIdx = Number(inp.dataset.ridx);
        const cur = Number(inp.value) || 0;
        if (cur > 0) {
          applyVal(0, true);
          return;
        }
        if (inp.dataset.eff === '0') {
          toast('Pekan ini ditandai tidak efektif / libur pada APE.', 'info');
          return;
        }
        const rowTarget = Number(promesRows[rIdx]?.totalJpTarget) || 0;
        const curSum = calcDistSum(distMaps[rIdx]);
        const need = Math.max(0, rowTarget - curSum);
        if (need <= 0) {
          toast('Alokasi JP baris ini sudah terpenuhi.', 'info');
          return;
        }
        const fill = Math.min(need, jpPerMinggu);
        applyVal(fill, true);
      });
    });
  },

  renderDoc(state) {
    const meta = state._meta || {};
    const mapels = (state.mapel || []).filter((m) => !m.isDeleted);
    const activeMapel = mapels.find((m) => m.id === state._ui?.activeMapelId) || mapels[0];
    if (!activeMapel) return null;

    const ta = meta.tahunAjaran || '2025/2026';
    const semLabel = activeSemester === '1' ? '1 (Ganjil)' : '2 (Genap)';
    const ape = (state.ape || []).find(
      (r) => !r.isDeleted && r.mapelId === activeMapel.id && String(r.semester) === String(activeSemester)
    );
    const protaMap = new Map(
      (state.prota || [])
        .filter((p) => !p.isDeleted && p.mapelId === activeMapel.id)
        .map((p) => [p.id, p])
    );
    const promesRows = (state.promes || [])
      .filter((r) => !r.isDeleted && r.mapelId === activeMapel.id && String(r.semester) === String(activeSemester))
      .sort((a, b) => Number(a.urutan || 0) - Number(b.urutan || 0));

    const months = getSemesterMonths(ape, activeSemester, ta);
    const jpPerMinggu = Number(ape?.jpPerMinggu) || Number(activeMapel.jpPerMinggu) || 2;
    const weekCols = [];
    for (const m of months) {
      for (let w = 0; w < m.jumlahPekan; w++) {
        weekCols.push({ ym: m.ym, wIdx: w, eff: m.efektifMask[w] });
      }
    }

    const totalTarget = promesRows.reduce((a, r) => a + Number(r.totalJpTarget || 0), 0);
    const distMaps = promesRows.map((r) => normalizeDistribusiMap(months, r.distribusiPekanJson));
    const weekTotals = weekCols.map((col) =>
      distMaps.reduce((s, d) => s + (Number(d[col.ym]?.[col.wIdx]) || 0), 0)
    );
    const grandDist = distMaps.reduce((a, d) => a + calcDistSum(d), 0);

    return `
      <div class="doc-title">
        <h2>Program Semester (PROMES)</h2>
        <p>${escapeHtml(activeMapel.namaMapel)} · Kelas ${escapeHtml(activeMapel.kelas)} · Semester ${escapeHtml(semLabel)} · Tahun Ajaran ${escapeHtml(ta)}</p>
      </div>

      <table class="doc-meta-table">
        <tr><td style="width:20%">Satuan Pendidikan</td><td style="width:10px">:</td><td>${escapeHtml(meta.namaSekolah || '-')}</td><td style="width:18%">Alokasi Waktu</td><td style="width:10px">:</td><td>${jpPerMinggu} JP/minggu (@${escapeHtml(activeMapel.menitPerJp || 45)}&apos;)</td></tr>
        <tr><td>Mata Pelajaran</td><td>:</td><td><strong>${escapeHtml(activeMapel.namaMapel)}</strong></td><td>Fase / Kelas</td><td>:</td><td>Fase ${escapeHtml(activeMapel.fase)} / ${escapeHtml(activeMapel.kelas)}</td></tr>
      </table>

      <table class="doc-table promes-print">
        <thead>
          <tr>
            <th rowspan="2" style="width:24px">No</th>
            <th rowspan="2" style="width:26%">Tujuan Pembelajaran / Kegiatan</th>
            <th rowspan="2" style="width:30px">JP</th>
            ${months.map((m) => `<th colspan="${m.jumlahPekan}">${escapeHtml(m.namaBulan)}</th>`).join('')}
            <th rowspan="2" style="width:32px">Jml</th>
          </tr>
          <tr>
            ${weekCols.map((c) => `<th class="${c.eff ? '' : 'wk-off-print'}">${c.wIdx + 1}</th>`).join('')}
          </tr>
        </thead>
        <tbody>
          ${
            promesRows.length
              ? promesRows
                  .map((r, rIdx) => {
                    const pRow = protaMap.get(r.protaId);
                    const label = pRow ? pRow.labelKegiatan : r.catatan || `Baris ${rIdx + 1}`;
                    const isKeg = pRow && pRow.jenisBaris !== 'TP';
                    const dMap = distMaps[rIdx];
                    const rowSum = calcDistSum(dMap);
                    return `
                      <tr class="${isKeg ? 'row-keg-print' : ''}">
                        <td class="num">${rIdx + 1}</td>
                        <td>${escapeHtml(label)}</td>
                        <td class="num"><strong>${escapeHtml(r.totalJpTarget)}</strong></td>
                        ${weekCols
                          .map((c) => {
                            const val = Number(dMap[c.ym]?.[c.wIdx]) || 0;
                            if (!c.eff) {
                              return `<td class="wk-off-print num">${val > 0 ? val : ''}</td>`;
                            }
                            return `<td class="${val > 0 ? 'wk-filled-print' : 'num'}">${val > 0 ? val : ''}</td>`;
                          })
                          .join('')}
                        <td class="num"><strong>${rowSum}</strong></td>
                      </tr>
                    `;
                  })
                  .join('')
              : `<tr><td colspan="${4 + weekCols.length}" class="num">Data PROMES belum tersedia.</td></tr>`
          }
        </tbody>
        <tfoot>
          <tr>
            <td colspan="2" class="text-right">JUMLAH JP / PEKAN</td>
            <td class="num">${totalTarget}</td>
            ${weekTotals.map((t, i) => `<td class="num ${weekCols[i].eff ? '' : 'wk-off-print'}">${t || ''}</td>`).join('')}
            <td class="num">${grandDist}</td>
          </tr>
        </tfoot>
      </table>

      <div style="font-size:8.8pt;margin-top:6px">
        <strong>Keterangan pekan tidak efektif (arsir abu-abu):</strong>
        ${months
          .filter((m) => m.pekanTidakEfektif > 0)
          .map((m) => `${escapeHtml(m.namaBulan)} (${m.pekanTidakEfektif} pekan${m.keterangan ? `: ${escapeHtml(m.keterangan)}` : ''})`)
          .join('; ') || 'Tidak ada pekan tidak efektif.'}
      </div>
    `;
  }
};
