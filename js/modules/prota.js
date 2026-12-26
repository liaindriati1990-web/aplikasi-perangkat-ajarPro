import { JENIS_BARIS_PROTA } from '../config.js';
import { exportProtaXlsx, runExportWithToast } from '../exporter.js';
import {
  cloneRecord,
  getActiveMapelId,
  getMeta,
  getState,
  insert,
  list,
  parseJson,
  remove,
  update
} from '../store.js';
import {
  closeModal,
  confirmDialog,
  escapeHtml,
  openModal,
  toast
} from '../ui.js';
import { buildProtaDrafts } from '../tahap2Builder.js';
import { badgeHtml, cekJpProta } from '../validators.js';

let activeSemester = '1';

const JENIS_BADGE = {
  TP: 'badge-info',
  STS: 'badge-warn',
  SAS: 'badge-err',
  Kokurikuler: 'badge-ok',
  Cadangan: 'badge-muted'
};

function getApeRecord(mapelId, semester, tahunAjaran) {
  const rows = list('ape', { where: { mapelId, semester: String(semester) } });
  return rows.find((r) => r.tahunAjaran === tahunAjaran) || rows[0] || null;
}

function getOrderedProta(mapelId, semester) {
  return list('prota', { where: { mapelId, semester: String(semester) } }).sort(
    (a, b) => Number(a.urutan || 0) - Number(b.urutan || 0)
  );
}

function openPullTpModal({ mapel, semester, tahunAjaran, tps, ape, existingProta, onSaved }) {
  const sumTp = tps.reduce((a, t) => a + Math.max(0, Number(t.alokasiJp) || 0), 0);
  const apeTotal = ape ? Number(ape.totalJamEfektif) || 0 : 0;
  const selisih = ape ? apeTotal - sumTp : 0;

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="alert alert-info">
      <div>
        <strong>Tarik Otomatis TP → PROTA Semester ${escapeHtml(semester)}:</strong>
        Ditemukan <strong>${tps.length} TP</strong> dengan total <strong>${sumTp} JP</strong>.
        ${ape ? `Target Total Jam Efektif APE adalah <strong>${apeTotal} JP</strong> (selisih cadangan/asesmen: <strong>${selisih} JP</strong>).` : 'APE semester ini belum dibuat.'}
      </div>
    </div>
    <div class="field">
      <label style="justify-content:flex-start;cursor:pointer">
        <input type="checkbox" id="pullIncludeCadangan" ${ape && selisih > 0 ? 'checked' : ''} ${ape ? '' : 'disabled'} />
        <span>Otomatis sisipkan baris STS, SAS, Kokurikuler / Cadangan (${Math.max(0, selisih)} JP) agar pas dengan APE</span>
      </label>
    </div>
    <div class="field">
      <label style="justify-content:flex-start;cursor:pointer">
        <input type="checkbox" id="pullReplace" checked />
        <span>Ganti seluruh baris PROTA lama pada Semester ${escapeHtml(semester)}</span>
      </label>
      <span class="field-hint">Hilangkan centang jika ingin menambahkan ke bawah baris yang sudah ada.</span>
    </div>
  `;

  const btnRun = document.createElement('button');
  btnRun.type = 'button';
  btnRun.className = 'btn';
  btnRun.textContent = 'Tarik ke PROTA';
  btnRun.addEventListener('click', () => {
    if (!tps.length) {
      toast('Belum ada Tujuan Pembelajaran pada semester ini.', 'warn');
      return;
    }
    const includeCadangan = Boolean(wrap.querySelector('#pullIncludeCadangan')?.checked);
    const replace = Boolean(wrap.querySelector('#pullReplace')?.checked);

    if (replace) {
      existingProta.forEach((row) => remove('prota', row.id));
    }

    const drafts = buildProtaDrafts({
      mapelId: mapel.id,
      tahunAjaran,
      semester,
      tps,
      ape,
      includeCadangan
    });

    const startOrder = replace
      ? 0
      : existingProta.reduce((m, r) => Math.max(m, Number(r.urutan) || 0), 0);
    drafts.forEach((d, idx) => {
      insert('prota', { ...d, urutan: startOrder + idx + 1 });
    });

    toast(`${drafts.length} baris PROTA Semester ${semester} berhasil disusun.`, 'success');
    closeModal();
    onSaved?.();
  });

  const btnCancel = document.createElement('button');
  btnCancel.type = 'button';
  btnCancel.className = 'btn btn-light';
  btnCancel.textContent = 'Batal';
  btnCancel.addEventListener('click', () => closeModal());

  openModal({
    title: `Tarik TP ke PROTA — Semester ${semester}`,
    content: wrap,
    footerButtons: [btnCancel, btnRun]
  });
}

function openProtaRowModal({ mapel, semester, tahunAjaran, tps, existing, nextUrutan, onSaved }) {
  const isEdit = Boolean(existing);
  const draft = {
    jenisBaris: existing?.jenisBaris || 'TP',
    tpId: existing?.tpId || '',
    labelKegiatan: existing?.labelKegiatan || '',
    alokasiJp: existing?.alokasiJp || 2,
    keterangan: existing?.keterangan || ''
  };

  const wrap = document.createElement('div');
  wrap.innerHTML = `
    <div class="grid-2">
      <div class="field">
        <label for="prJenis">Jenis Baris <span class="req">*</span></label>
        <select class="select" id="prJenis">
          ${JENIS_BARIS_PROTA.map(
            (j) => `<option value="${escapeHtml(j.value)}" ${draft.jenisBaris === j.value ? 'selected' : ''}>${escapeHtml(j.label)}</option>`
          ).join('')}
        </select>
      </div>
      <div class="field">
        <label for="prJp">Alokasi JP <span class="req">*</span></label>
        <input class="input" id="prJp" type="number" min="1" max="100" value="${escapeHtml(draft.alokasiJp)}" />
      </div>
    </div>

    <div class="field" id="prTpWrap">
      <label for="prTpId">Ambil dari TP (Opsional, isi otomatis)</label>
      <select class="select" id="prTpId">
        <option value="">-- Pilih Tujuan Pembelajaran dari ATP --</option>
        ${tps
          .map(
            (t) => `<option value="${escapeHtml(t.id)}" ${draft.tpId === t.id ? 'selected' : ''}>[${escapeHtml(t.kodeTp)}] ${escapeHtml(t.lingkupMateri)} (${escapeHtml(t.alokasiJp)} JP)</option>`
          )
          .join('')}
      </select>
    </div>

    <div class="field">
      <label for="prLabel">Label Kegiatan / Materi <span class="req">*</span></label>
      <input class="input" id="prLabel" value="${escapeHtml(draft.labelKegiatan)}" placeholder="Contoh: 10.1 — QS Al-Maidah/5:48 atau Sumatif Tengah Semester" />
    </div>

    <div class="field">
      <label for="prKet">Keterangan / Bab</label>
      <textarea class="textarea" id="prKet" rows="2" placeholder="Catatan bab, waktu pelaksanaan, atau keterangan asesmen...">${escapeHtml(draft.keterangan)}</textarea>
    </div>
  `;

  const jenisSel = wrap.querySelector('#prJenis');
  const tpWrap = wrap.querySelector('#prTpWrap');
  const tpSel = wrap.querySelector('#prTpId');

  const syncTpVisibility = () => {
    const isTp = jenisSel.value === 'TP';
    if (tpWrap) tpWrap.style.display = isTp ? '' : 'none';
  };
  syncTpVisibility();

  jenisSel?.addEventListener('change', () => {
    syncTpVisibility();
    const labelEl = wrap.querySelector('#prLabel');
    if (jenisSel.value === 'STS' && !labelEl.value.trim()) {
      labelEl.value = `Sumatif Tengah Semester (STS) ${semester === '1' ? 'Ganjil' : 'Genap'}`;
    } else if (jenisSel.value === 'SAS' && !labelEl.value.trim()) {
      labelEl.value = `Sumatif Akhir Semester (SAS) ${semester === '1' ? 'Ganjil' : 'Genap'}`;
    } else if (jenisSel.value === 'Kokurikuler' && !labelEl.value.trim()) {
      labelEl.value = 'Penguatan Profil Lulusan / Kokurikuler';
    } else if (jenisSel.value === 'Cadangan' && !labelEl.value.trim()) {
      labelEl.value = 'Cadangan / Pengayaan / Remedial';
    }
  });

  tpSel?.addEventListener('change', () => {
    const tp = tps.find((t) => t.id === tpSel.value);
    if (!tp) return;
    wrap.querySelector('#prLabel').value = `${tp.kodeTp} — ${tp.lingkupMateri}`;
    wrap.querySelector('#prJp').value = tp.alokasiJp;
    wrap.querySelector('#prKet').value = tp.bab || tp.elemen || '';
  });

  const btnSave = document.createElement('button');
  btnSave.type = 'button';
  btnSave.className = 'btn';
  btnSave.textContent = isEdit ? 'Simpan Perubahan' : 'Tambah Baris';
  btnSave.addEventListener('click', () => {
    const jenisBaris = jenisSel.value;
    const rawJp = Number(wrap.querySelector('#prJp').value);
    const alokasiJp = Number.isFinite(rawJp) ? Math.round(rawJp) : 0;
    const tpId = jenisBaris === 'TP' ? tpSel.value : '';
    const labelKegiatan = wrap.querySelector('#prLabel').value.trim();
    const keterangan = wrap.querySelector('#prKet').value.trim();

    if (!labelKegiatan || alokasiJp < 1) {
      toast('Label kegiatan dan alokasi JP (minimal 1 JP) wajib diisi.', 'warn');
      return;
    }

    const payload = {
      mapelId: mapel.id,
      tahunAjaran,
      semester: String(semester),
      urutan: existing?.urutan || nextUrutan,
      jenisBaris,
      tpId,
      labelKegiatan,
      alokasiJp,
      keterangan
    };

    if (isEdit) {
      update('prota', existing.id, payload);
      toast('Baris PROTA diperbarui.', 'success');
    } else {
      insert('prota', payload);
      toast('Baris PROTA ditambahkan.', 'success');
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
    title: isEdit ? 'Edit Baris PROTA' : `Tambah Baris PROTA — Semester ${semester}`,
    content: wrap,
    footerButtons: [btnCancel, btnSave]
  });
}

export default {
  id: 'prota',
  title: 'PROTA (Program Tahunan)',
  orientasi: 'portrait',

  render(container, { navigate, rerender }) {
    const state = getState();
    const meta = getMeta();
    const mapels = list('mapel');
    const activeMapel = mapels.find((m) => m.id === getActiveMapelId()) || null;

    if (!activeMapel) {
      container.innerHTML = `
        <div class="workspace-header">
          <div>
            <h1 class="workspace-title">Program Tahunan (PROTA)</h1>
            <p class="workspace-subtitle">Alokasi JP per TP, STS, SAS, Kokurikuler, dan Cadangan selama satu tahun ajaran.</p>
          </div>
        </div>
        <div class="empty-state">
          <h3>Belum Ada Mata Pelajaran Aktif</h3>
          <p>Hubungi Admin Sekolah untuk menugaskan mata pelajaran ke akun Anda, atau kembali ke Dashboard.</p>
          <button type="button" class="btn" id="protaGoId">Kembali ke Dashboard</button>
        </div>
      `;
      container.querySelector('#protaGoId')?.addEventListener('click', () => navigate('dashboard'));
      return;
    }

    const tahunAjaran = meta.tahunAjaran || '2025/2026';
    const apeSem = getApeRecord(activeMapel.id, activeSemester, tahunAjaran);
    const tpsSem = list('cpTpAtp', { where: { mapelId: activeMapel.id, semester: activeSemester } }).sort(
      (a, b) => Number(a.urutan || 0) - Number(b.urutan || 0)
    );
    const rows = getOrderedProta(activeMapel.id, activeSemester);
    const cekSem = cekJpProta(activeMapel.id, activeSemester, state);
    const cek1 = cekJpProta(activeMapel.id, '1', state);
    const cek2 = cekJpProta(activeMapel.id, '2', state);

    const totalTahun = cek1.total + cek2.total;
    const targetTahun = cek1.target + cek2.target;

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Program Tahunan (PROTA)</h1>
          <p class="workspace-subtitle">
            Mapel: <strong>${escapeHtml(activeMapel.namaMapel)}</strong> (Kelas ${escapeHtml(activeMapel.kelas)})
            &nbsp;·&nbsp; ${badgeHtml(cekSem)}
          </p>
        </div>
        <div class="workspace-actions">
          ${rows.length ? `<button type="button" class="btn btn-soft btn-sm" id="btnExportProtaXlsx">📊 Ekspor Excel (.xlsx)</button>` : ''}
          <div class="tabs" role="tablist">
            <button type="button" class="tab-btn ${activeSemester === '1' ? 'active' : ''}" data-sem="1">Semester 1</button>
            <button type="button" class="tab-btn ${activeSemester === '2' ? 'active' : ''}" data-sem="2">Semester 2</button>
          </div>
        </div>
      </div>

      <div class="grid-3 mb-12">
        <div class="stat-box">
          <div class="stat-label">Semester 1 (Ganjil)</div>
          <div class="stat-value">${cek1.total} <span style="font-size:13px;font-weight:500">/ ${cek1.target || '-'} JP</span></div>
          <div class="stat-note" style="margin-top:4px">${badgeHtml(cek1)}</div>
        </div>
        <div class="stat-box">
          <div class="stat-label">Semester 2 (Genap)</div>
          <div class="stat-value">${cek2.total} <span style="font-size:13px;font-weight:500">/ ${cek2.target || '-'} JP</span></div>
          <div class="stat-note" style="margin-top:4px">${badgeHtml(cek2)}</div>
        </div>
        <div class="stat-box" style="background:var(--primary-50);border-color:var(--primary-200)">
          <div class="stat-label" style="color:var(--primary)">Total 1 Tahun Ajaran</div>
          <div class="stat-value" style="color:var(--primary-hover)">${totalTahun} <span style="font-size:13px;font-weight:500">/ ${targetTahun || '-'} JP</span></div>
          <div class="stat-note">${totalTahun === targetTahun && targetTahun > 0 ? 'Cocok dengan APE setahun' : 'Sesuaikan agar pas dengan APE'}</div>
        </div>
      </div>

      ${
        cekSem.status === 'kurang' || cekSem.status === 'lebih'
          ? `
            <div class="alert alert-warn">
              <div>
                <strong>Peringatan JP PROTA Semester ${escapeHtml(activeSemester)}:</strong>
                Total PROTA saat ini <strong>${cekSem.total} JP</strong>, sedangkan <code>totalJamEfektif</code> pada APE adalah <strong>${cekSem.target} JP</strong>
                (${cekSem.status === 'kurang' ? `kurang ${cekSem.selisih} JP` : `lebih ${cekSem.selisih} JP`}).
              </div>
              ${
                cekSem.status === 'kurang'
                  ? `<button type="button" class="btn btn-soft btn-sm" id="btnAddGapRow">+ Tambah Cadangan ${cekSem.selisih} JP</button>`
                  : `<button type="button" class="btn btn-soft btn-sm" id="btnTrimGapRow">Sesuaikan ke ${cekSem.target} JP</button>`
              }
            </div>
          `
          : ''
      }

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Rincian Kegiatan PROTA — Semester ${escapeHtml(activeSemester)}</h3>
            <p class="card-subtitle">Tarik otomatis TP dari ATP atau kelola baris STS, SAS, Kokurikuler, dan Cadangan.</p>
          </div>
          <div class="flex gap-8" style="flex-wrap:wrap">
            <button type="button" class="btn btn-soft btn-sm" id="btnPullTp">⚡ Tarik TP ke PROTA</button>
            <button type="button" class="btn btn-sm" id="btnAddProta">+ Tambah Baris</button>
            <button type="button" class="btn btn-light btn-sm" id="btnGoPromes">Lanjut ke PROMES →</button>
          </div>
        </div>

        ${
          rows.length
            ? `
              <div class="table-wrap">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th style="width:68px">Urutan</th>
                      <th style="width:105px">Jenis</th>
                      <th>Kegiatan / Lingkup Materi</th>
                      <th style="width:74px" class="text-center">JP</th>
                      <th>Keterangan</th>
                      <th style="width:172px" class="text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rows
                      .map((r, idx) => {
                        const safeJenis = String(r.jenisBaris || 'TP').toLowerCase().replace(/[^a-z0-9_-]/g, '');
                        const rowCls = safeJenis !== 'tp' ? `row-${safeJenis}` : '';
                        return `
                          <tr class="${rowCls}">
                            <td>
                              <div class="row-actions">
                                <button type="button" class="icon-btn icon-btn-sm" data-move="up" data-id="${escapeHtml(r.id)}" ${idx === 0 ? 'disabled' : ''} title="Geser naik">↑</button>
                                <button type="button" class="icon-btn icon-btn-sm" data-move="down" data-id="${escapeHtml(r.id)}" ${idx === rows.length - 1 ? 'disabled' : ''} title="Geser turun">↓</button>
                              </div>
                            </td>
                            <td><span class="badge ${JENIS_BADGE[r.jenisBaris] || 'badge-muted'}">${escapeHtml(r.jenisBaris)}</span></td>
                            <td><strong>${escapeHtml(r.labelKegiatan)}</strong></td>
                            <td class="text-center"><strong>${escapeHtml(r.alokasiJp)}</strong></td>
                            <td><span class="muted" style="font-size:12px">${escapeHtml(r.keterangan || '-')}</span></td>
                            <td class="text-right">
                              <div class="row-actions">
                                <button type="button" class="btn btn-soft btn-xs" data-edit="${escapeHtml(r.id)}">Edit</button>
                                <button type="button" class="btn btn-light btn-xs" data-clone="${escapeHtml(r.id)}">Salin</button>
                                <button type="button" class="btn btn-danger-outline btn-xs" data-del="${escapeHtml(r.id)}">Hapus</button>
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
                <h3>Belum Ada Baris PROTA di Semester ${escapeHtml(activeSemester)}</h3>
                <p>Klik "⚡ Tarik TP ke PROTA" untuk mengambil seluruh Tujuan Pembelajaran dari ATP sekaligus menghitung STS, SAS, dan Cadangan otomatis.</p>
                <button type="button" class="btn" id="btnEmptyPullTp">⚡ Tarik TP ke PROTA</button>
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

    const openPull = () =>
      openPullTpModal({
        mapel: activeMapel,
        semester: activeSemester,
        tahunAjaran,
        tps: tpsSem,
        ape: apeSem,
        existingProta: rows,
        onSaved: rerender
      });
    container.querySelector('#btnPullTp')?.addEventListener('click', openPull);
    container.querySelector('#btnEmptyPullTp')?.addEventListener('click', openPull);

    const nextUrutanVal = rows.reduce((m, r) => Math.max(m, Number(r.urutan) || 0), 0) + 1;

    container.querySelector('#btnAddProta')?.addEventListener('click', () =>
      openProtaRowModal({
        mapel: activeMapel,
        semester: activeSemester,
        tahunAjaran,
        tps: tpsSem,
        existing: null,
        nextUrutan: nextUrutanVal,
        onSaved: rerender
      })
    );

    container.querySelector('#btnGoPromes')?.addEventListener('click', () => navigate('promes'));
    container.querySelector('#btnExportProtaXlsx')?.addEventListener('click', () => {
      runExportWithToast(() => exportProtaXlsx(activeMapel, activeSemester), 'Mengekspor PROTA ke Excel (.xlsx)...');
    });

    container.querySelector('#btnAddGapRow')?.addEventListener('click', () => {
      insert('prota', {
        mapelId: activeMapel.id,
        tahunAjaran,
        semester: activeSemester,
        urutan: nextUrutanVal,
        jenisBaris: 'Cadangan',
        tpId: '',
        labelKegiatan: 'Cadangan / Pengayaan / Remedial',
        alokasiJp: cekSem.selisih,
        keterangan: 'Penyesuaian agar total PROTA sesuai APE'
      });
      toast(`Baris Cadangan (${cekSem.selisih} JP) ditambahkan.`, 'success');
      rerender();
    });

    container.querySelector('#btnTrimGapRow')?.addEventListener('click', () => {
      let remaining = Number(cekSem.selisih) || 0;
      if (remaining <= 0) return;
      const candidates = [
        ...rows.filter((r) => r.jenisBaris === 'Cadangan'),
        ...rows.filter((r) => r.jenisBaris === 'Kokurikuler'),
        ...[...rows].reverse().filter((r) => r.jenisBaris !== 'Cadangan' && r.jenisBaris !== 'Kokurikuler')
      ];
      let trimmedAny = false;
      for (const row of candidates) {
        if (remaining <= 0) break;
        const curJp = Math.max(0, Number(row.alokasiJp) || 0);
        if (row.jenisBaris === 'Cadangan' && curJp <= remaining) {
          remove('prota', row.id);
          remaining -= curJp;
          trimmedAny = true;
        } else if (curJp > 1) {
          const cut = Math.min(remaining, curJp - 1);
          if (cut > 0) {
            update('prota', row.id, { alokasiJp: curJp - cut });
            remaining -= cut;
            trimmedAny = true;
          }
        }
      }
      if (!trimmedAny) {
        toast('Selisih terlalu besar untuk dikurangi otomatis; sesuaikan beberapa baris secara manual.', 'warn');
        return;
      }
      if (remaining > 0) {
        toast(`Sebagian JP telah dikurangi, tersisa kelebihan ${remaining} JP yang perlu disesuaikan manual.`, 'warn');
      } else {
        toast('Alokasi JP PROTA berhasil disesuaikan dengan APE.', 'success');
      }
      rerender();
    });

    container.querySelectorAll('[data-move]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = rows.findIndex((r) => r.id === btn.dataset.id);
        if (idx === -1) return;
        const targetIdx = btn.dataset.move === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= rows.length) return;
        const swapped = [...rows];
        [swapped[idx], swapped[targetIdx]] = [swapped[targetIdx], swapped[idx]];
        swapped.forEach((r, i) => update('prota', r.id, { urutan: i + 1 }));
        rerender();
      });
    });

    container.querySelectorAll('[data-edit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = rows.find((r) => r.id === btn.dataset.edit);
        if (row) {
          openProtaRowModal({
            mapel: activeMapel,
            semester: activeSemester,
            tahunAjaran,
            tps: tpsSem,
            existing: row,
            nextUrutan: rows.length + 1,
            onSaved: rerender
          });
        }
      });
    });

    container.querySelectorAll('[data-clone]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = rows.find((r) => r.id === btn.dataset.clone);
        if (!row) return;
        cloneRecord('prota', row.id, { urutan: nextUrutanVal });
        toast('Baris PROTA disalin.', 'success');
        rerender();
      });
    });

    container.querySelectorAll('[data-del]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const row = rows.find((r) => r.id === btn.dataset.del);
        if (!row) return;
        const ok = await confirmDialog({
          title: 'Hapus Baris PROTA',
          message: `Hapus "${row.labelKegiatan}" dari PROTA?`,
          confirmLabel: 'Hapus',
          danger: true
        });
        if (!ok) return;
        remove('prota', row.id);
        toast('Baris PROTA dihapus.', 'info');
        rerender();
      });
    });
  },

  renderDoc(state) {
    const meta = state._meta || {};
    const mapels = (state.mapel || []).filter((m) => !m.isDeleted);
    const activeMapel = mapels.find((m) => m.id === state._ui?.activeMapelId) || mapels[0];
    if (!activeMapel) return null;

    const ta = meta.tahunAjaran || '2025/2026';
    const rombel = parseJson(activeMapel.daftarRombelJson, []);
    const allTps = (state.cpTpAtp || []).filter((t) => !t.isDeleted && t.mapelId === activeMapel.id);
    const tpMap = new Map(allTps.map((t) => [t.id, t]));

    const buildSemSection = (sem) => {
      const semRows = (state.prota || [])
        .filter((r) => !r.isDeleted && r.mapelId === activeMapel.id && String(r.semester) === String(sem))
        .sort((a, b) => Number(a.urutan || 0) - Number(b.urutan || 0));
      const sumJp = semRows.reduce((a, r) => a + Number(r.alokasiJp || 0), 0);
      const ape = (state.ape || []).find(
        (r) => !r.isDeleted && r.mapelId === activeMapel.id && String(r.semester) === String(sem)
      );
      const target = ape ? Number(ape.totalJamEfektif || 0) : 0;

      const body = semRows.length
        ? semRows
            .map((r, i) => {
              const tp = r.tpId ? tpMap.get(r.tpId) : null;
              const desc = tp ? tp.rumusanTp : r.labelKegiatan;
              return `
                <tr>
                  <td class="num">${i + 1}</td>
                  <td class="num">${sem === '1' ? 'Ganjil' : 'Genap'}</td>
                  <td class="num">${escapeHtml(r.jenisBaris)}</td>
                  <td>
                    <strong>${escapeHtml(r.labelKegiatan)}</strong>
                    ${tp ? `<div style="font-size:9pt;margin-top:2px">${escapeHtml(desc)}</div>` : ''}
                  </td>
                  <td class="num"><strong>${escapeHtml(r.alokasiJp)}</strong></td>
                  <td>${escapeHtml(r.keterangan || '-')}</td>
                </tr>
              `;
            })
            .join('')
        : `<tr><td colspan="6" class="num">Belum ada data PROTA Semester ${sem}.</td></tr>`;

      return { body, sumJp, target };
    };

    const s1 = buildSemSection('1');
    const s2 = buildSemSection('2');
    const grandTotal = s1.sumJp + s2.sumJp;
    const grandTarget = s1.target + s2.target;

    return `
      <div class="doc-title">
        <h2>Program Tahunan (PROTA)</h2>
        <p>Mata Pelajaran ${escapeHtml(activeMapel.namaMapel)} · Tahun Ajaran ${escapeHtml(ta)}</p>
      </div>

      <table class="doc-meta-table">
        <tr><td style="width:22%">Satuan Pendidikan</td><td style="width:10px">:</td><td>${escapeHtml(meta.namaSekolah || '-')}</td><td style="width:20%">Fase / Kelas</td><td style="width:10px">:</td><td>Fase ${escapeHtml(activeMapel.fase)} / ${escapeHtml(activeMapel.kelas)}</td></tr>
        <tr><td>Mata Pelajaran</td><td>:</td><td><strong>${escapeHtml(activeMapel.namaMapel)}</strong></td><td>Alokasi Waktu</td><td>:</td><td>${escapeHtml(activeMapel.jpPerMinggu)} JP/minggu (@${escapeHtml(activeMapel.menitPerJp || 45)}&apos;)</td></tr>
        <tr><td>Rombongan Belajar</td><td>:</td><td>${escapeHtml(rombel.join(', ') || '-')}</td><td>Total APE Setahun</td><td>:</td><td>${grandTarget > 0 ? `${grandTarget} JP` : '-'}</td></tr>
      </table>

      <table class="doc-table doc-table-compact">
        <thead>
          <tr>
            <th style="width:28px">No</th>
            <th style="width:58px">Smt</th>
            <th style="width:74px">Jenis</th>
            <th>Tujuan Pembelajaran / Kegiatan Pembelajaran</th>
            <th style="width:52px">JP</th>
            <th style="width:18%">Keterangan</th>
          </tr>
        </thead>
        <tbody>
          ${s1.body}
          <tr>
            <td colspan="4" class="text-right"><strong>SUBTOTAL SEMESTER 1 (GANJIL)</strong></td>
            <td class="num"><strong>${s1.sumJp}</strong></td>
            <td>${s1.target > 0 ? `APE: ${s1.target} JP` : ''}</td>
          </tr>
          ${s2.body}
          <tr>
            <td colspan="4" class="text-right"><strong>SUBTOTAL SEMESTER 2 (GENAP)</strong></td>
            <td class="num"><strong>${s2.sumJp}</strong></td>
            <td>${s2.target > 0 ? `APE: ${s2.target} JP` : ''}</td>
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td colspan="4" class="text-right">JUMLAH TOTAL PROGRAM TAHUNAN (1 TAHUN)</td>
            <td class="num">${grandTotal} JP</td>
            <td>${grandTarget > 0 ? (grandTotal === grandTarget ? 'Sesuai APE' : `Target: ${grandTarget} JP`) : ''}</td>
          </tr>
        </tfoot>
      </table>
    `;
  }
};
