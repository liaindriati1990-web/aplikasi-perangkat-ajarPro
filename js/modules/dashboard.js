import { getSession, isAdmin } from '../auth.js';
import { APP, DIMENSI_PROFIL, KKO_BLOOM, NAV_PERANGKAT } from '../config.js';
import {
  exportBackup,
  getActiveMapelId,
  getEffectiveMeta,
  getState,
  getUi,
  list,
  parseJson,
  setActiveMapelId,
  setUi
} from '../store.js';
import { escapeHtml, toast } from '../ui.js';
import {
  auditConstructiveAlignment,
  badgeHtml,
  cekJpAtp,
  cekJpProta,
  cekPromes,
  hitungProgres,
  isTrueFlag,
  klasifikasiBloomTp
} from '../validators.js';

const STATUS_BADGE = {
  kosong: '<span class="badge badge-muted">Belum Diisi</span>',
  draf: '<span class="badge badge-warn">Draf</span>',
  selesai: '<span class="badge badge-ok">Lengkap</span>'
};

const DIMENSI_SHORT = {
  'Keimanan dan Ketakwaan terhadap Tuhan YME': 'Keimanan & Ketakwaan',
  Kewargaan: 'Kewargaan',
  'Penalaran Kritis': 'Penalaran Kritis',
  Kreativitas: 'Kreativitas',
  Kolaborasi: 'Kolaborasi',
  Kemandirian: 'Kemandirian',
  Kesehatan: 'Kesehatan',
  Komunikasi: 'Komunikasi'
};

function classifyTpBloom(tp) {
  const cls = klasifikasiBloomTp(tp);
  return { level: cls.level, kategori: cls.kategori };
}

function computePedagogicalAnalytics({ mapelIds }) {
  const idSet = new Set(mapelIds);
  const tps = list('cpTpAtp', { where: (r) => idSet.has(r.mapelId) });
  const protas = list('prota', { where: (r) => idSet.has(r.mapelId) });
  const apes = list('ape', { where: (r) => idSet.has(r.mapelId) });
  const moduls = list('modulAjar', { where: (r) => idSet.has(r.mapelId) });
  const lkpds = list('lkpd', { where: (r) => idSet.has(r.mapelId) });
  const asesmens = list('asesmen', { where: (r) => idSet.has(r.mapelId) });
  const activeAsesmenIds = new Set(asesmens.map((a) => a.id));
  const soals = list('asesmenSoal', {
    where: (r) => idSet.has(r.mapelId) && (!r.asesmenId || activeAsesmenIds.has(r.asesmenId))
  });

  // 1. Taksonomi Bloom pada TP
  const bloomCounts = { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0, C6: 0 };
  const orderCounts = { LOTS: 0, MOTS: 0, HOTS: 0 };

  // 2. 8 Dimensi Profil Lulusan
  const dimensiCounts = Object.fromEntries(DIMENSI_PROFIL.map((d) => [d, 0]));

  for (const tp of tps) {
    const cls = classifyTpBloom(tp);
    bloomCounts[cls.level] = (bloomCounts[cls.level] || 0) + 1;
    orderCounts[cls.kategori] = (orderCounts[cls.kategori] || 0) + 1;

    const dims = parseJson(tp.dimensiProfilJson, []);
    if (Array.isArray(dims)) {
      for (const d of dims) {
        if (dimensiCounts[d] !== undefined) dimensiCounts[d] += 1;
      }
    }
  }

  // 3. Level Kognitif & Variasi Bentuk Soal Asesmen
  const soalLevel = { L1: 0, L2: 0, L3: 0 };
  const bentukCounts = {};
  let hotsSoalCount = 0;
  for (const s of soals) {
    const lv = ['L1', 'L2', 'L3'].includes(s.levelKognitif) ? s.levelKognitif : 'L2';
    soalLevel[lv] += 1;
    if (isTrueFlag(s.isHots) || lv === 'L3') hotsSoalCount += 1;
    const b = s.bentukSoal || 'PG';
    bentukCounts[b] = (bentukCounts[b] || 0) + 1;
  }

  // 4. Struktur JP PROTA vs APE
  const jpProta = { intra: 0, asesmen: 0, kokurikuler: 0 };
  for (const p of protas) {
    const jp = Number(p.alokasiJp) || 0;
    if (p.jenisBaris === 'TP') jpProta.intra += jp;
    else if (p.jenisBaris === 'STS' || p.jenisBaris === 'SAS') jpProta.asesmen += jp;
    else jpProta.kokurikuler += jp;
  }
  const totalJpProta = jpProta.intra + jpProta.asesmen + jpProta.kokurikuler;
  const totalJpApe = apes.reduce((acc, a) => acc + (Number(a.totalJamEfektif) || 0), 0);

  // 5. Keterpenuhan Sintaks Pembelajaran Mendalam (Memahami - Mengaplikasi - Merefleksi)
  let dlStages = { memahami: 0, mengaplikasi: 0, merefleksi: 0, prinsip3M: 0 };
  for (const m of moduls) {
    const pb = parseJson(m.pengalamanBelajarJson, {});
    const memahamiTxt = pb?.memahami || pb?.inti?.memahami || '';
    const mengaplikasiTxt = pb?.mengaplikasi || pb?.inti?.mengaplikasi || '';
    const merefleksiTxt = pb?.merefleksi || pb?.inti?.merefleksi || '';
    if (String(memahamiTxt).trim().length > 10) dlStages.memahami += 1;
    if (String(mengaplikasiTxt).trim().length > 10) dlStages.mengaplikasi += 1;
    if (String(merefleksiTxt).trim().length > 10) dlStages.merefleksi += 1;
    const prinsip = Array.isArray(pb?.prinsipPembelajaran)
      ? pb.prinsipPembelajaran
      : Array.isArray(pb?.prinsip)
        ? pb.prinsip
        : [];
    if (prinsip.length >= 3) dlStages.prinsip3M += 1;

    const ident = parseJson(m.identifikasiJson, {});
    if (Array.isArray(ident?.dimensiProfil)) {
      for (const d of ident.dimensiProfil) {
        if (dimensiCounts[d] !== undefined && tps.length === 0) {
          dimensiCounts[d] += 1;
        }
      }
    }
  }

  let lkpdStages = { memahami: 0, mengaplikasi: 0, merefleksi: 0 };
  for (const l of lkpds) {
    const acts = parseJson(l.aktivitasJson, []);
    if (Array.isArray(acts)) {
      for (const a of acts) {
        const t = String(a.tahap || '').toLowerCase();
        if (t.includes('memahami')) lkpdStages.memahami += 1;
        else if (t.includes('mengaplikasi')) lkpdStages.mengaplikasi += 1;
        else if (t.includes('merefleksi')) lkpdStages.merefleksi += 1;
      }
    }
  }

  return {
    tpTotal: tps.length,
    bloomCounts,
    orderCounts,
    dimensiCounts,
    soalTotal: soals.length,
    soalLevel,
    hotsSoalCount,
    bentukCounts,
    jpProta,
    totalJpProta,
    totalJpApe,
    modulTotal: moduls.length,
    lkpdTotal: lkpds.length,
    dlStages,
    lkpdStages
  };
}

function renderDonutSvg({ lots, mots, hots, total }) {
  const r = 46;
  const c = 2 * Math.PI * r; // ~289.0265
  if (!total) {
    return `
      <svg class="donut-svg" viewBox="0 0 120 120" aria-hidden="true">
        <circle cx="60" cy="60" r="${r}" fill="none" stroke="#e2e8f0" stroke-width="15" />
      </svg>
    `;
  }
  const segs = [
    { val: hots, color: '#2563eb' },
    { val: mots, color: '#0ea5e9' },
    { val: lots, color: '#94a3b8' }
  ];
  let offset = 0;
  const circles = segs
    .filter((s) => s.val > 0)
    .map((s) => {
      const len = (s.val / total) * c;
      const svg = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${s.color}" stroke-width="15" stroke-dasharray="${len.toFixed(2)} ${(c - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" />`;
      offset += len;
      return svg;
    })
    .join('');

  return `
    <svg class="donut-svg" viewBox="0 0 120 120" role="img" aria-label="Grafik proporsi kognitif TP">
      <circle cx="60" cy="60" r="${r}" fill="none" stroke="#e2e8f0" stroke-width="15" />
      ${circles}
    </svg>
  `;
}

function renderAnalyticsSection({ activeMapel, mapels }) {
  const scope = getUi()?.analyticsScope === 'all' && mapels.length > 1 ? 'all' : 'active';
  const targetIds = scope === 'all' ? mapels.map((m) => m.id) : activeMapel ? [activeMapel.id] : [];
  const data = computePedagogicalAnalytics({ mapelIds: targetIds });

  const hotsTpPct = data.tpTotal ? Math.round((data.orderCounts.HOTS / data.tpTotal) * 100) : 0;
  const motsTpPct = data.tpTotal ? Math.round((data.orderCounts.MOTS / data.tpTotal) * 100) : 0;
  const lotsTpPct = data.tpTotal ? Math.max(0, 100 - hotsTpPct - motsTpPct) : 0;

  const hotsSoalPct = data.soalTotal ? Math.round((data.hotsSoalCount / data.soalTotal) * 100) : 0;
  const l1Pct = data.soalTotal ? Math.round((data.soalLevel.L1 / data.soalTotal) * 100) : 0;
  const l2Pct = data.soalTotal ? Math.round((data.soalLevel.L2 / data.soalTotal) * 100) : 0;
  const l3Pct = data.soalTotal ? Math.max(0, 100 - l1Pct - l2Pct) : 0;

  const maxDim = Math.max(1, ...Object.values(data.dimensiCounts));
  const coveredDimCount = Object.values(data.dimensiCounts).filter((v) => v > 0).length;
  const missingDims = DIMENSI_PROFIL.filter((d) => data.dimensiCounts[d] === 0).map(
    (d) => DIMENSI_SHORT[d] || d
  );

  const intraPct = data.totalJpProta ? Math.round((data.jpProta.intra / data.totalJpProta) * 100) : 0;
  const asesPct = data.totalJpProta ? Math.round((data.jpProta.asesmen / data.totalJpProta) * 100) : 0;
  const kokuPct = data.totalJpProta ? Math.max(0, 100 - intraPct - asesPct) : 0;

  const bentukList = Object.entries(data.bentukCounts)
    .map(([k, v]) => `${escapeHtml(k)}: <strong>${v}</strong>`)
    .join(' · ');

  const isHotsIdeal = hotsTpPct >= 35 && (data.soalTotal === 0 || hotsSoalPct >= 25);
  const alignAudit = activeMapel ? auditConstructiveAlignment(activeMapel.id) : null;

  return `
    <div class="card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Analitik Kualitas Pedagogis &amp; Kurikulum</h3>
          <p class="card-subtitle">
            Visualisasi keseimbangan level kognitif Taksonomi Bloom, 8 Dimensi Profil Lulusan, dan struktur Pembelajaran Mendalam
            (${scope === 'all' ? `Gabungan ${mapels.length} Mapel Aktif` : escapeHtml(activeMapel?.namaMapel || '-')}).
          </p>
        </div>
        ${
          mapels.length > 1
            ? `
              <div class="tabs" role="group" aria-label="Cakupan analitik">
                <button type="button" class="tab-btn ${scope === 'active' ? 'active' : ''}" data-analytics-scope="active">Mapel Ini</button>
                <button type="button" class="tab-btn ${scope === 'all' ? 'active' : ''}" data-analytics-scope="all">Semua Mapel (${mapels.length})</button>
              </div>
            `
            : ''
        }
      </div>

      <div class="analytics-grid">
        <!-- Panel 1: Donut Kognitif TP & Soal -->
        <div class="analytics-panel">
          <div class="analytics-head">
            <div>
              <div class="analytics-title">Proporsi Kognitif TP &amp; Bank Soal</div>
              <div class="analytics-sub">Pemetaan KKO Bloom (C1–C6) &amp; Level Soal (L1–L3)</div>
            </div>
            <span class="badge ${isHotsIdeal ? 'badge-ok' : 'badge-warn'}">
              ${isHotsIdeal ? '✓ HOTS Proporsional' : '⚡ Tingkatkan HOTS'}
            </span>
          </div>

          <div class="donut-layout">
            <div class="donut-wrap">
              ${renderDonutSvg({
                lots: data.orderCounts.LOTS,
                mots: data.orderCounts.MOTS,
                hots: data.orderCounts.HOTS,
                total: data.tpTotal
              })}
              <div class="donut-center">
                <strong>${hotsTpPct}%</strong>
                <span>TP HOTS</span>
              </div>
            </div>

            <div class="donut-legend">
              <div class="legend-item">
                <span style="display:flex;align-items:center;gap:7px">
                  <span class="legend-dot" style="background:#2563eb"></span>
                  <span><strong>HOTS</strong> (C4–C6)</span>
                </span>
                <span><strong>${data.orderCounts.HOTS}</strong> TP (${hotsTpPct}%)</span>
              </div>
              <div class="legend-item">
                <span style="display:flex;align-items:center;gap:7px">
                  <span class="legend-dot" style="background:#0ea5e9"></span>
                  <span><strong>MOTS</strong> (C3)</span>
                </span>
                <span><strong>${data.orderCounts.MOTS}</strong> TP (${motsTpPct}%)</span>
              </div>
              <div class="legend-item">
                <span style="display:flex;align-items:center;gap:7px">
                  <span class="legend-dot" style="background:#94a3b8"></span>
                  <span><strong>LOTS</strong> (C1–C2)</span>
                </span>
                <span><strong>${data.orderCounts.LOTS}</strong> TP (${lotsTpPct}%)</span>
              </div>
            </div>
          </div>

          <div class="bloom-pills">
            ${['C1', 'C2', 'C3', 'C4', 'C5', 'C6']
              .map(
                (lvl) => `
                  <div class="bloom-pill" title="${escapeHtml(KKO_BLOOM[lvl].label)}">
                    <small>${lvl}</small>
                    <strong>${data.bloomCounts[lvl] || 0}</strong>
                  </div>
                `
              )
              .join('')}
          </div>

          <div style="border-top:1px solid var(--border);padding-top:10px">
            <div class="flex-between" style="font-size:12px;margin-bottom:5px">
              <span class="muted">Distribusi Soal Asesmen (<strong>${data.soalTotal}</strong> butir)</span>
              <span><strong>${hotsSoalPct}%</strong> Soal HOTS</span>
            </div>
            <div class="stacked-bar" title="L1: ${data.soalLevel.L1}, L2: ${data.soalLevel.L2}, L3: ${data.soalLevel.L3}">
              <div class="stacked-seg" style="width:${l1Pct}%;background:#94a3b8"></div>
              <div class="stacked-seg" style="width:${l2Pct}%;background:#0ea5e9"></div>
              <div class="stacked-seg" style="width:${l3Pct}%;background:#2563eb"></div>
            </div>
            <div class="flex-between muted" style="font-size:11px;margin-top:5px">
              <span>L1 Pemahaman: ${data.soalLevel.L1}</span>
              <span>L2 Penerapan: ${data.soalLevel.L2}</span>
              <span>L3 Penalaran: ${data.soalLevel.L3}</span>
            </div>
            ${
              bentukList
                ? `<div class="muted" style="font-size:11px;margin-top:4px">Ragam soal: ${bentukList}</div>`
                : ''
            }
          </div>
        </div>

        <!-- Panel 2: Peta 8 Dimensi Profil Lulusan -->
        <div class="analytics-panel">
          <div class="analytics-head">
            <div>
              <div class="analytics-title">Peta Sebaran 8 Dimensi Profil Lulusan</div>
              <div class="analytics-sub">Frekuensi penguatan karakter di seluruh Tujuan Pembelajaran</div>
            </div>
            <span class="badge ${coveredDimCount >= 7 ? 'badge-ok' : coveredDimCount >= 5 ? 'badge-info' : 'badge-warn'}">
              ${coveredDimCount}/8 Dimensi
            </span>
          </div>

          <div class="dimensi-bars">
            ${DIMENSI_PROFIL.map((dim) => {
              const count = data.dimensiCounts[dim] || 0;
              const widthPct = count > 0 ? Math.max(8, Math.round((count / maxDim) * 100)) : 0;
              return `
                <div class="dimensi-row" title="${escapeHtml(dim)}: ${count} TP">
                  <span class="dimensi-name">${escapeHtml(DIMENSI_SHORT[dim] || dim)}</span>
                  <div class="dimensi-track">
                    <div class="dimensi-fill ${count === 0 ? 'zero' : ''}" style="width:${widthPct}%"></div>
                  </div>
                  <span class="dimensi-val">${count} TP</span>
                </div>
              `;
            }).join('')}
          </div>

          <div class="insight-callout">
            <span>
              ${
                missingDims.length === 0
                  ? '✓ Seluruh 8 Dimensi Profil Lulusan telah terintegrasi secara merata.'
                  : `Dimensi yang dapat diperkaya pada TP berikutnya: <strong>${escapeHtml(missingDims.join(', '))}</strong>.`
              }
            </span>
            <button type="button" class="btn btn-soft btn-xs" data-go="cptpatp">Atur di ATP</button>
          </div>
        </div>

        <!-- Panel 3 (Full Width): Struktur JP Tahunan & Pengalaman Pembelajaran Mendalam -->
        <div class="analytics-panel span-2">
          <div class="analytics-head">
            <div>
              <div class="analytics-title">Keterpaduan Alokasi JP Tahunan &amp; Sintaks Pembelajaran Mendalam</div>
              <div class="analytics-sub">
                Perbandingan distribusi PROTA (${data.totalJpProta} JP) terhadap Jam Efektif APE (${data.totalJpApe} JP) serta kelengkapan alur Memahami — Mengaplikasi — Merefleksi
              </div>
            </div>
            <span class="badge ${data.totalJpProta > 0 && data.totalJpProta === data.totalJpApe ? 'badge-ok' : 'badge-info'}">
              PROTA ${data.totalJpProta} / APE ${data.totalJpApe} JP
            </span>
          </div>

          <div>
            <div class="stacked-bar" style="height:14px">
              <div class="stacked-seg" style="width:${intraPct}%;background:#2563eb" title="Intrakurikuler TP: ${data.jpProta.intra} JP"></div>
              <div class="stacked-seg" style="width:${asesPct}%;background:#f59e0b" title="Asesmen STS/SAS: ${data.jpProta.asesmen} JP"></div>
              <div class="stacked-seg" style="width:${kokuPct}%;background:#10b981" title="Kokurikuler & Cadangan: ${data.jpProta.kokurikuler} JP"></div>
            </div>
            <div class="flex-between" style="font-size:12px;margin-top:6px">
              <span style="display:inline-flex;align-items:center;gap:6px">
                <span class="legend-dot" style="background:#2563eb"></span>
                Intrakurikuler (TP): <strong>${data.jpProta.intra} JP</strong> (${intraPct}%)
              </span>
              <span style="display:inline-flex;align-items:center;gap:6px">
                <span class="legend-dot" style="background:#f59e0b"></span>
                Evaluasi STS &amp; SAS: <strong>${data.jpProta.asesmen} JP</strong> (${asesPct}%)
              </span>
              <span style="display:inline-flex;align-items:center;gap:6px">
                <span class="legend-dot" style="background:#10b981"></span>
                Kokurikuler &amp; Cadangan: <strong>${data.jpProta.kokurikuler} JP</strong> (${kokuPct}%)
              </span>
            </div>
          </div>

          <div class="dl-stages">
            <div class="dl-stage-card">
              <h4>1. Tahap Memahami</h4>
              <p>Eksplorasi konsep &amp; konstruksi makna berkesadaran</p>
              <div style="margin-top:6px;font-size:12.5px">
                <strong>${data.dlStages.memahami}/${data.modulTotal}</strong> Modul · <strong>${data.lkpdStages.memahami}</strong> Aktivitas LKPD
              </div>
            </div>
            <div class="dl-stage-card">
              <h4>2. Tahap Mengaplikasi</h4>
              <p>Kontekstualisasi pemecahan masalah nyata (bermakna)</p>
              <div style="margin-top:6px;font-size:12.5px">
                <strong>${data.dlStages.mengaplikasi}/${data.modulTotal}</strong> Modul · <strong>${data.lkpdStages.mengaplikasi}</strong> Aktivitas LKPD
              </div>
            </div>
            <div class="dl-stage-card">
              <h4>3. Tahap Merefleksi</h4>
              <p>Metakognisi, evaluasi diri &amp; tindak lanjut menggembirakan</p>
              <div style="margin-top:6px;font-size:12.5px">
                <strong>${data.dlStages.merefleksi}/${data.modulTotal}</strong> Modul · <strong>${data.lkpdStages.merefleksi}</strong> Aktivitas LKPD
              </div>
            </div>
          </div>

          ${
            alignAudit
              ? `
                <div class="insight-callout" style="margin-top:2px">
                  <div>
                    <strong>Indeks Constructive Alignment (${escapeHtml(activeMapel.namaMapel)}): ${alignAudit.score}%</strong>
                    <span class="muted"> — KKTP ${alignAudit.tpCoveredKktp}/${alignAudit.tpTotal} TP · Modul ${alignAudit.tpCoveredModul}/${alignAudit.tpTotal} TP · TP Teruji ${alignAudit.tpCoveredSoal}/${alignAudit.tpTotal} · Soal Selaras KKO ${alignAudit.alignedSoalCount}/${alignAudit.soalTotal}</span>
                  </div>
                  <div class="flex gap-8">
                    <button type="button" class="btn btn-light btn-xs" data-go="asesmen">Audit Soal</button>
                    <button type="button" class="btn btn-xs" data-go="supervisi">📑 Bundel Supervisi 1-Klik</button>
                  </div>
                </div>
              `
              : ''
          }
        </div>
      </div>
    </div>
  `;
}

export default {
  id: 'dashboard',
  title: 'Dashboard',
  renderDoc: null,
  emptyPreviewTitle: 'Ringkasan Alur Perangkat Pembelajaran',
  emptyPreviewText: 'Pilih modul perangkat (Identitas, APE, CP-TP-ATP, PROTA, PROMES, KKTP, Modul Ajar, LKPD, atau Asesmen) untuk melihat pratinjau dokumen cetak A4/F4 lengkap dengan kop surat dan tanda tangan.',

  render(container, { navigate, rerender }) {
    const state = getState();
    const ses = getSession();
    const adminMode = isAdmin();
    const allMapels = list('mapel');
    const activeMapels = allMapels.filter((m) => m.status !== 'Arsip');
    const mapels = activeMapels.length ? activeMapels : allMapels;
    const activeMapelId = getActiveMapelId();
    const activeMapel = mapels.find((m) => m.id === activeMapelId) || null;
    const meta = getEffectiveMeta(activeMapel, state);
    const progres = hitungProgres(state);

    const apeSem1 = activeMapel
      ? list('ape', { where: { mapelId: activeMapel.id, semester: '1' } })[0]
      : null;
    const apeSem2 = activeMapel
      ? list('ape', { where: { mapelId: activeMapel.id, semester: '2' } })[0]
      : null;
    const tpSem1 = activeMapel
      ? list('cpTpAtp', { where: { mapelId: activeMapel.id, semester: '1' } })
      : [];
    const tpSem2 = activeMapel
      ? list('cpTpAtp', { where: { mapelId: activeMapel.id, semester: '2' } })
      : [];

    const cek1 = activeMapel ? cekJpAtp(activeMapel.id, '1', state) : null;
    const cek2 = activeMapel ? cekJpAtp(activeMapel.id, '2', state) : null;
    const pCek1 = activeMapel ? cekJpProta(activeMapel.id, '1', state) : null;
    const pCek2 = activeMapel ? cekJpProta(activeMapel.id, '2', state) : null;
    const promesRows = activeMapel
      ? list('promes', { where: { mapelId: activeMapel.id } })
      : [];
    const promesOkCount = promesRows.filter((r) => cekPromes(r).status === 'ok').length;
    const activeTpIds = new Set([...tpSem1, ...tpSem2].map((t) => t.id));
    const kktpCount = activeMapel
      ? list('kktp', { where: (k) => k.mapelId === activeMapel.id && activeTpIds.has(k.tpId) }).length
      : 0;
    const modulCount = activeMapel
      ? list('modulAjar', { where: { mapelId: activeMapel.id } }).length
      : 0;
    const lkpdCount = activeMapel
      ? list('lkpd', { where: { mapelId: activeMapel.id } }).length
      : 0;
    const asesmenRows = activeMapel
      ? list('asesmen', { where: { mapelId: activeMapel.id } })
      : [];
    const activePaketIds = new Set(asesmenRows.map((a) => a.id));
    const soalCount = activeMapel
      ? list('asesmenSoal', {
          where: (s) => s.mapelId === activeMapel.id && (!s.asesmenId || activePaketIds.has(s.asesmenId))
        }).length
      : 0;
    const rombel = activeMapel ? parseJson(activeMapel.daftarRombelJson, []) : [];
    const hour = new Date().getHours();
    const sapaan =
      hour < 11 ? 'Selamat pagi' : hour < 15 ? 'Selamat siang' : hour < 18 ? 'Selamat sore' : 'Selamat malam';
    const trackMods = NAV_PERANGKAT.filter((n) => n.tahap <= APP.activeTahap);
    const doneMods = trackMods.filter((n) => progres[n.id] === 'selesai').length;
    const pctComplete = trackMods.length ? Math.round((doneMods / trackMods.length) * 100) : 0;
    const guruDisplayName = ses?.role === 'guru' ? (ses.nama || meta.namaGuru) : (meta.namaGuru || 'Bapak/Ibu Guru');
    const nextMod = trackMods.find((n) => progres[n.id] !== 'selesai') || trackMods[0] || null;
    const schoolName = String(meta.namaSekolah || '').trim();
    const schoolInitial = schoolName
      ? schoolName.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toUpperCase()
      : 'PA';
    const schoolLogo = /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);/i.test(String(meta.logoSekolah || ''))
      ? `<img src="${escapeHtml(meta.logoSekolah)}" alt="Logo ${escapeHtml(schoolName || 'Sekolah')}" />`
      : `<span class="school-logo-fallback">${escapeHtml(schoolInitial)}</span>`;

    container.innerHTML = `
      <div class="card card-hero dashboard-hero">
        <div class="dashboard-hero-grid">
          <div style="min-width:240px">
            <div class="school-identity">
              <div class="school-logo">${schoolLogo}</div>
              <div class="school-name">
                <strong>${escapeHtml(schoolName || 'Nama Sekolah belum diatur')}</strong>
                <span>Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')} · Kurikulum Merdeka</span>
              </div>
            </div>
            <h2 class="dashboard-greeting">${sapaan}, ${escapeHtml(guruDisplayName)}</h2>
            <p class="muted" style="font-size:13px">Penyusunan perangkat pembelajaran mendalam dan asesmen.</p>
            <div class="hero-pills">
              <span class="hero-pill">📚 ${mapels.length} Mapel Diampu</span>
              <span class="hero-pill">✓ ${doneMods}/${trackMods.length} Modul Lengkap (${pctComplete}%)</span>
              <span class="hero-pill">📲 PWA 100% Offline-First</span>
            </div>
            <div class="dashboard-progress">
              <div class="dashboard-progress-meta">
                <span>Kelengkapan perangkat</span>
                <strong>${pctComplete}%</strong>
              </div>
              <div class="progress-track">
                <div class="progress-fill" style="width:${Math.max(4, pctComplete)}%"></div>
              </div>
            </div>
          </div>
          <div class="dashboard-actions">
            ${
              nextMod
                ? `<button type="button" class="btn dashboard-primary-action" data-go="${nextMod.id}">
                    Lanjutkan ${escapeHtml(nextMod.label)}
                  </button>`
                : `<button type="button" class="btn dashboard-primary-action" data-go="supervisi">
                    📑 Siapkan Supervisi
                  </button>`
            }
            <div class="dashboard-secondary-actions">
              <button type="button" class="btn btn-light btn-sm" data-go="supervisi">Supervisi</button>
              <button type="button" class="btn btn-light btn-sm" id="dashBackup">Cadangan</button>
              <button type="button" class="btn btn-light btn-sm" id="dashAkun">${adminMode ? 'Panel Admin' : 'Profil'}</button>
            </div>
          </div>
        </div>
      </div>

      ${
        activeMapel
          ? `
            <div class="card">
              <div class="card-header">
                <div class="dashboard-section-heading">
                  <span class="dashboard-section-marker" aria-hidden="true"></span>
                  <div>
                    <h3 class="card-title">Ringkasan Mapel Aktif: ${escapeHtml(activeMapel.namaMapel)}</h3>
                    <p class="card-subtitle">
                      Fase ${escapeHtml(activeMapel.fase)} · Kelas ${escapeHtml(activeMapel.kelas)}
                      ${rombel.length ? `· Rombel: ${escapeHtml(rombel.join(', '))}` : ''}
                      · ${escapeHtml(activeMapel.jpPerMinggu)} JP/minggu (${escapeHtml(activeMapel.menitPerJp || 40)} menit)
                    </p>
                  </div>
                </div>
                <div class="flex gap-8">
                  <button type="button" class="btn btn-soft btn-sm" data-go="ape">Atur APE</button>
                  <button type="button" class="btn btn-sm" data-go="cptpatp">Kelola CP-TP-ATP</button>
                </div>
              </div>

              <div class="chip-group mb-12" aria-label="Pilih cepat mapel aktif">
                ${mapels
                  .map(
                    (m) => `
                      <button
                        type="button"
                        class="chip ${m.id === activeMapel.id ? 'selected' : ''}"
                        data-switch-mapel="${escapeHtml(m.id)}"
                      >
                        ${escapeHtml(m.kodeMapel || m.namaMapel)} (Kls ${escapeHtml(m.kelas)})
                      </button>
                    `
                  )
                  .join('')}
              </div>

              <div class="grid-4">
                <div class="stat-box accent-blue">
                  <div class="stat-label">Jam Efektif Sem 1</div>
                  <div class="stat-value">${apeSem1 ? escapeHtml(apeSem1.jamEfektifIntrakurikuler) : '-'} <span style="font-size:13px;font-weight:500">JP</span></div>
                  <div class="stat-note">${apeSem1 ? `${escapeHtml(apeSem1.totalPekanEfektif)} pekan efektif` : 'APE belum dibuat'}</div>
                </div>
                <div class="stat-box accent-sky">
                  <div class="stat-label">Jam Efektif Sem 2</div>
                  <div class="stat-value">${apeSem2 ? escapeHtml(apeSem2.jamEfektifIntrakurikuler) : '-'} <span style="font-size:13px;font-weight:500">JP</span></div>
                  <div class="stat-note">${apeSem2 ? `${escapeHtml(apeSem2.totalPekanEfektif)} pekan efektif` : 'APE belum dibuat'}</div>
                </div>
                <div class="stat-box accent-green">
                  <div class="stat-label">TP Semester 1</div>
                  <div class="stat-value">${tpSem1.length} <span style="font-size:13px;font-weight:500">TP</span></div>
                  <div class="stat-note" style="margin-top:4px">${badgeHtml(cek1)}</div>
                </div>
                <div class="stat-box accent-indigo">
                  <div class="stat-label">TP Semester 2</div>
                  <div class="stat-value">${tpSem2.length} <span style="font-size:13px;font-weight:500">TP</span></div>
                  <div class="stat-note" style="margin-top:4px">${badgeHtml(cek2)}</div>
                </div>
              </div>

              <div class="grid-3 mt-12">
                <div class="stat-box">
                  <div class="stat-label">PROTA (Sem 1 / Sem 2)</div>
                  <div class="stat-note" style="margin-top:6px;display:flex;flex-direction:column;gap:4px">
                    <span>S1: ${badgeHtml(pCek1)}</span>
                    <span>S2: ${badgeHtml(pCek2)}</span>
                  </div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">PROMES Terdistribusi</div>
                  <div class="stat-value">${promesOkCount}/${promesRows.length} <span style="font-size:13px;font-weight:500">baris</span></div>
                  <div class="stat-note">Baris sesuai target JP</div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">KKTP Tersusun</div>
                  <div class="stat-value">${kktpCount}/${tpSem1.length + tpSem2.length} <span style="font-size:13px;font-weight:500">TP</span></div>
                  <div class="stat-note">Rubrik / Interval / Deskripsi</div>
                </div>
              </div>

              <div class="grid-3 mt-12">
                <div class="stat-box">
                  <div class="stat-label">Modul Ajar / RPM</div>
                  <div class="stat-value">${modulCount} <span style="font-size:13px;font-weight:500">modul</span></div>
                  <div class="stat-note"><button type="button" class="btn btn-soft btn-xs" data-go="modul">Kelola Modul</button></div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">LKPD Siswa</div>
                  <div class="stat-value">${lkpdCount} <span style="font-size:13px;font-weight:500">lembar</span></div>
                  <div class="stat-note"><button type="button" class="btn btn-soft btn-xs" data-go="lkpd">Kelola LKPD</button></div>
                </div>
                <div class="stat-box">
                  <div class="stat-label">Bank Soal &amp; Asesmen</div>
                  <div class="stat-value">${asesmenRows.length} <span style="font-size:13px;font-weight:500">paket (${soalCount} soal)</span></div>
                  <div class="stat-note"><button type="button" class="btn btn-soft btn-xs" data-go="asesmen">Kelola Soal</button></div>
                </div>
              </div>
            </div>

            ${renderAnalyticsSection({ activeMapel, mapels })}
          `
          : `
            <div class="empty-state empty-state-featured mb-12">
              <div class="empty-state-icon" aria-hidden="true">📚</div>
              <h3>Belum Ada Mata Pelajaran Ditugaskan</h3>
              <p>${adminMode ? 'Tambahkan atau tugaskan mata pelajaran melalui menu Kelola Mapel di Panel Admin.' : 'Belum ada mata pelajaran yang ditugaskan ke akun Anda. Hubungi Admin Sekolah untuk menugaskan mata pelajaran, atau sinkronkan data dari Cloud jika memakai perangkat baru.'}</p>
              <button type="button" class="btn" id="dashEmptyAction">${adminMode ? 'Buka Kelola Mapel' : 'Buka Pengaturan & Sinkron Cloud'}</button>
            </div>
          `
      }

      <div class="card">
        <div class="card-header">
          <div class="dashboard-section-heading">
            <span class="dashboard-section-marker" aria-hidden="true"></span>
            <div>
              <h3 class="card-title">Alur Kerja Penyusunan Perangkat</h3>
              <p class="card-subtitle">Ikuti langkah berurutan dari perencanaan hingga instrumen evaluasi.</p>
            </div>
          </div>
        </div>
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th style="width:48px">No</th>
                <th>Tahap / Modul</th>
                <th>Status</th>
                <th style="width:140px" class="text-right">Aksi</th>
              </tr>
            </thead>
            <tbody>
              ${NAV_PERANGKAT
                .map((item, idx) => {
                  const locked = item.tahap > APP.activeTahap;
                  const status = progres[item.id] || 'kosong';
                  const statusHtml = locked
                    ? `<span class="badge badge-info">Tahap ${item.tahap}</span>`
                    : STATUS_BADGE[status];
                  return `
                    <tr>
                      <td>${idx + 1}</td>
                      <td><strong>${escapeHtml(item.label)}</strong></td>
                      <td>${statusHtml}</td>
                      <td class="text-right">
                        ${
                          locked
                            ? `<button type="button" class="btn btn-light btn-xs" disabled>Segera</button>`
                            : `<button type="button" class="btn btn-soft btn-xs" data-go="${item.id}">Lanjutkan</button>`
                        }
                      </td>
                    </tr>
                  `;
                })
                .join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;

    container.querySelector('#dashBackup')?.addEventListener('click', () => {
      const name = exportBackup();
      toast(`Cadangan disimpan: ${name}`, 'success');
    });

    container.querySelector('#dashAkun')?.addEventListener('click', () =>
      navigate(adminMode ? 'admin-dashboard' : 'pengaturan')
    );
    container.querySelector('#dashEmptyAction')?.addEventListener('click', () =>
      navigate(adminMode ? 'admin-mapel' : 'pengaturan')
    );

    container.querySelectorAll('[data-switch-mapel]').forEach((btn) => {
      btn.addEventListener('click', () => setActiveMapelId(btn.dataset.switchMapel));
    });

    container.querySelectorAll('[data-analytics-scope]').forEach((btn) => {
      btn.addEventListener('click', () => {
        setUi({ analyticsScope: btn.dataset.analyticsScope });
        rerender();
      });
    });

    container.querySelectorAll('[data-go]').forEach((btn) => {
      btn.addEventListener('click', () => navigate(btn.dataset.go));
    });
  }
};
