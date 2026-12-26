import { KKO_BLOOM } from './config.js';
import { getAuthSession, getEffectiveMeta, getMapelsForSession, getState, parseJson } from './store.js';

const KKO_INDEX = (() => {
  const map = new Map();
  const ranks = { C1: 1, C2: 2, C3: 3, C4: 4, C5: 5, C6: 6 };
  for (const [lvl, spec] of Object.entries(KKO_BLOOM)) {
    const soalLevel = spec.kategori === 'HOTS' ? 'L3' : spec.kategori === 'MOTS' ? 'L2' : 'L1';
    const soalRank = soalLevel === 'L3' ? 3 : soalLevel === 'L2' ? 2 : 1;
    for (const kata of spec.kata) {
      map.set(kata.toLowerCase(), {
        level: lvl,
        label: spec.label,
        bloomRank: ranks[lvl] || 3,
        kategori: spec.kategori,
        expectedSoalLevel: soalLevel,
        expectedSoalRank: soalRank
      });
    }
  }
  return map;
})();

function hasWholePhrase(text, phrase) {
  const esc = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(?:^|[^a-zA-Z0-9])${esc}(?:$|[^a-zA-Z0-9])`, 'i').test(text);
}

export function klasifikasiBloomTp(tp) {
  if (!tp) {
    return {
      level: 'C3',
      label: 'C3 Menerapkan',
      bloomRank: 3,
      kategori: 'MOTS',
      expectedSoalLevel: 'L2',
      expectedSoalRank: 2
    };
  }
  const rawKko = String(tp.kataKerjaOperasional || '').trim().toLowerCase();
  if (rawKko && KKO_INDEX.has(rawKko)) {
    return KKO_INDEX.get(rawKko);
  }
  // Cek kecocokan kata utuh pada kolom KKO terlebih dahulu sebelum memindai rumusan TP penuh
  if (rawKko) {
    for (const lvl of ['C6', 'C5', 'C4', 'C3', 'C2', 'C1']) {
      const spec = KKO_BLOOM[lvl];
      const hit = spec.kata.find((w) => hasWholePhrase(rawKko, w.toLowerCase()));
      if (hit && KKO_INDEX.has(hit.toLowerCase())) {
        return KKO_INDEX.get(hit.toLowerCase());
      }
    }
  }
  const rumusan = String(tp.rumusanTp || '').toLowerCase();
  if (rumusan) {
    for (const lvl of ['C6', 'C5', 'C4', 'C3', 'C2', 'C1']) {
      const spec = KKO_BLOOM[lvl];
      const hit = spec.kata.find((w) => hasWholePhrase(rumusan, w.toLowerCase()));
      if (hit && KKO_INDEX.has(hit.toLowerCase())) {
        return KKO_INDEX.get(hit.toLowerCase());
      }
    }
  }
  return {
    level: 'C3',
    label: 'C3 Menerapkan',
    bloomRank: 3,
    kategori: 'MOTS',
    expectedSoalLevel: 'L2',
    expectedSoalRank: 2
  };
}

export function isTrueFlag(val) {
  if (val === true || val === 1) return true;
  if (typeof val === 'string') {
    const c = val.trim().toLowerCase();
    return c === 'true' || c === '1';
  }
  return false;
}

export function cekKeselarasanSoal(soal, tp) {
  if (!soal) {
    return { status: 'na', label: '-', detail: '' };
  }
  const soalLevel = ['L1', 'L2', 'L3'].includes(soal.levelKognitif) ? soal.levelKognitif : 'L2';
  const soalRank = soalLevel === 'L3' ? 3 : soalLevel === 'L1' ? 1 : 2;
  const isHots = isTrueFlag(soal.isHots);

  if (!tp) {
    return {
      status: 'tanpa_tp',
      soalLevel,
      soalRank,
      isHots,
      label: '⚠ Belum Tertaut TP',
      badgeClass: 'badge-warn',
      detail: 'Butir soal belum ditautkan ke Tujuan Pembelajaran (TP).'
    };
  }

  const tpBloom = klasifikasiBloomTp(tp);

  if ((soalLevel === 'L1' || soalLevel === 'L2') && isHots) {
    const recLvl = Math.max(soalRank, tpBloom.expectedSoalRank) === 3 ? 'L3' : tpBloom.expectedSoalLevel;
    return {
      status: 'inkonsisten_hots',
      tpBloom,
      soalLevel,
      soalRank,
      isHots,
      recommendedLevel: recLvl,
      recommendedHots: recLvl === 'L3',
      label: `⚠ ${soalLevel} ditandai HOTS`,
      badgeClass: 'badge-warn',
      detail:
        tpBloom.expectedSoalLevel === 'L3'
          ? `Soal level ${soalLevel} belum masuk kategori HOTS (L3). Naikkan level kognitif soal ke L3 agar selaras dengan TP.`
          : `Soal level ${soalLevel} bukan kategori HOTS (L3). Matikan penanda HOTS atau naikkan soal ke L3.`
    };
  }

  if (soalLevel === 'L3' && !isHots) {
    return {
      status: 'inkonsisten_hots',
      tpBloom,
      soalLevel,
      soalRank,
      isHots,
      recommendedLevel: 'L3',
      recommendedHots: true,
      label: '⚠ L3 belum ditandai HOTS',
      badgeClass: 'badge-warn',
      detail: 'Soal level L3 (penalaran) merupakan kategori HOTS. Aktifkan penanda HOTS agar konsisten.'
    };
  }

  if (soalRank < tpBloom.expectedSoalRank) {
    return {
      status: 'under',
      tpBloom,
      soalLevel,
      soalRank,
      isHots,
      recommendedLevel: tpBloom.expectedSoalLevel,
      recommendedHots: tpBloom.expectedSoalLevel === 'L3',
      label: `⚠ Turun (${tpBloom.level}→${soalLevel})`,
      badgeClass: 'badge-warn',
      detail: `TP ${tp.kodeTp} menuntut ${tpBloom.level} (${tpBloom.kategori}), tetapi soal baru menguji ${soalLevel}. Disarankan minimal ${tpBloom.expectedSoalLevel}.`
    };
  }

  if (soalRank > tpBloom.expectedSoalRank) {
    return {
      status: 'over',
      tpBloom,
      soalLevel,
      soalRank,
      isHots,
      recommendedLevel: soalLevel,
      recommendedHots: soalLevel === 'L3',
      label: `↗ Pengayaan (${tpBloom.level}→${soalLevel})`,
      badgeClass: 'badge-info',
      detail: `Soal menguji ${soalLevel} di atas tuntutan dasar TP ${tp.kodeTp} (${tpBloom.level}) sebagai pengayaan penalaran.`
    };
  }

  return {
    status: 'selaras',
    tpBloom,
    soalLevel,
    soalRank,
    isHots,
    recommendedLevel: tpBloom.expectedSoalLevel,
    recommendedHots: tpBloom.expectedSoalLevel === 'L3',
    label: `✓ Selaras (${tpBloom.level}↔${soalLevel})`,
    badgeClass: 'badge-ok',
    detail: `Tuntutan KKO TP (${tpBloom.level} · ${tpBloom.kategori}) selaras dengan level kognitif soal (${soalLevel}).`
  };
}

export function auditConstructiveAlignment(mapelId, stateInput) {
  const state = stateInput || getState();
  const tps = activeRows(state, 'cpTpAtp')
    .filter((r) => r.mapelId === mapelId)
    .sort((a, b) => Number(a.semester) - Number(b.semester) || Number(a.urutan) - Number(b.urutan));
  const kktps = activeRows(state, 'kktp').filter((r) => r.mapelId === mapelId);
  const moduls = activeRows(state, 'modulAjar').filter((r) => r.mapelId === mapelId);
  const lkpds = activeRows(state, 'lkpd').filter((r) => r.mapelId === mapelId);
  const asesmens = activeRows(state, 'asesmen').filter((r) => r.mapelId === mapelId);
  const activeAsesmenIds = new Set(asesmens.map((a) => a.id));
  const soals = activeRows(state, 'asesmenSoal').filter(
    (r) => r.mapelId === mapelId && (!r.asesmenId || activeAsesmenIds.has(r.asesmenId))
  );

  const tpMap = new Map(tps.map((t) => [t.id, t]));
  const kktpTpSet = new Set(kktps.filter((k) => tpMap.has(k.tpId)).map((k) => k.tpId));
  const modulTpSet = new Set();
  for (const m of moduls) {
    const ids = parseJson(m.tpIdsJson, []);
    if (Array.isArray(ids)) ids.forEach((id) => modulTpSet.add(id));
  }
  const lkpdTpSet = new Set(lkpds.map((l) => l.tpId).filter(Boolean));
  const soalTpSet = new Set(soals.map((s) => s.tpId).filter(Boolean));

  const counts = {
    selaras: 0,
    over: 0,
    under: 0,
    tanpa_tp: 0,
    inkonsisten_hots: 0
  };

  const mismatchedSoals = [];
  for (const s of soals) {
    const tp = tpMap.get(s.tpId) || null;
    const res = cekKeselarasanSoal(s, tp);
    counts[res.status] = (counts[res.status] || 0) + 1;
    if (res.status === 'under' || res.status === 'tanpa_tp' || res.status === 'inkonsisten_hots') {
      mismatchedSoals.push({ soal: s, tp, check: res });
    }
  }

  const tpCoveredKktp = tps.filter((t) => kktpTpSet.has(t.id)).length;
  const tpCoveredModul = tps.filter((t) => modulTpSet.has(t.id)).length;
  const tpCoveredSoal = tps.filter((t) => soalTpSet.has(t.id)).length;
  const unassessedTps = tps.filter((t) => !soalTpSet.has(t.id));
  const untaughtTps = tps.filter((t) => !modulTpSet.has(t.id));

  const tpTotal = tps.length;
  const soalTotal = soals.length;
  const alignedSoalCount = counts.selaras + counts.over;

  // Skor Constructive Alignment komposit (0-100):
  // 25% TP->KKTP, 25% TP->Modul, 20% TP->Asesmen, 30% Keselarasan Kognitif KKO<->Soal
  const pctKktp = tpTotal ? (tpCoveredKktp / tpTotal) * 100 : 0;
  const pctModul = tpTotal ? (tpCoveredModul / tpTotal) * 100 : 0;
  const pctTpSoal = tpTotal ? (tpCoveredSoal / tpTotal) * 100 : 0;
  const pctCognitive = soalTotal ? (alignedSoalCount / soalTotal) * 100 : 0;

  const score = tpTotal
    ? Math.round(pctKktp * 0.25 + pctModul * 0.25 + pctTpSoal * 0.2 + pctCognitive * 0.3)
    : 0;

  return {
    tpTotal,
    soalTotal,
    asesmenTotal: asesmens.length,
    modulTotal: moduls.length,
    lkpdTotal: lkpds.length,
    tpCoveredKktp,
    tpCoveredModul,
    tpCoveredLkpd: tps.filter((t) => lkpdTpSet.has(t.id)).length,
    tpCoveredSoal,
    unassessedTps,
    untaughtTps,
    counts,
    alignedSoalCount,
    mismatchedSoals,
    pctKktp: Math.round(pctKktp),
    pctModul: Math.round(pctModul),
    pctTpSoal: Math.round(pctTpSoal),
    pctCognitive: Math.round(pctCognitive),
    score
  };
}

function num(val, fallback = 0) {
  if (val === null || val === undefined) return fallback;
  if (typeof val === 'string' && val.trim() === '') return fallback;
  const n = Number(val);
  return Number.isFinite(n) ? n : fallback;
}

export function hitungApe(rincianBulan = [], jpPerMinggu = 0, cadanganJp = 0) {
  const jp = Math.max(0, Math.round(num(jpPerMinggu) * 100) / 100);
  const cadangan = Math.max(0, Math.round(num(cadanganJp) * 100) / 100);

  let totalPekan = 0;
  let totalPekanTidakEfektif = 0;
  let totalPekanEfektif = 0;

  const rincian = (Array.isArray(rincianBulan) ? rincianBulan : []).map((row) => {
    const jumlahPekan = Math.min(6, Math.max(0, Math.round(num(row.jumlahPekan))));
    const pekanTidakEfektif = Math.min(jumlahPekan, Math.max(0, Math.round(num(row.pekanTidakEfektif))));
    const pekanEfektif = Math.max(0, jumlahPekan - pekanTidakEfektif);

    totalPekan += jumlahPekan;
    totalPekanTidakEfektif += pekanTidakEfektif;
    totalPekanEfektif += pekanEfektif;

    return {
      bulan: String(row.bulan || ''),
      jumlahPekan,
      pekanTidakEfektif,
      pekanEfektif,
      keterangan: String(row.keterangan || '')
    };
  });

  const totalJamEfektif = Math.round(totalPekanEfektif * jp);
  const clampedCadangan = Math.min(totalJamEfektif, Math.round(cadangan));
  const jamEfektifIntrakurikuler = Math.max(0, totalJamEfektif - clampedCadangan);

  return {
    rincian,
    jpPerMinggu: jp,
    totalPekan,
    totalPekanTidakEfektif,
    totalPekanEfektif,
    totalJamEfektif,
    cadanganJp: clampedCadangan,
    jamEfektifIntrakurikuler
  };
}

function activeRows(state, table) {
  return (state?.[table] || []).filter((r) => !isTrueFlag(r?.isDeleted));
}

function findApeForSemester(state, mapelId, sem) {
  const listApe = activeRows(state, 'ape').filter(
    (r) => r.mapelId === mapelId && String(r.semester) === String(sem)
  );
  if (!listApe.length) return null;
  const ta = String(state?._meta?.tahunAjaran || '').trim();
  if (ta) {
    const matched = listApe.find((r) => String(r.tahunAjaran || '').trim() === ta);
    if (matched) return matched;
  }
  return listApe[0];
}

export function cekJpAtp(mapelId, semester, stateInput) {
  const state = stateInput || getState();
  const sem = String(semester);
  const tps = activeRows(state, 'cpTpAtp').filter(
    (r) => r.mapelId === mapelId && String(r.semester) === sem
  );
  const ape = findApeForSemester(state, mapelId, sem);

  const total = tps.reduce((acc, r) => acc + num(r.alokasiJp), 0);
  if (!ape || num(ape.totalPekanEfektif) <= 0) {
    return { status: 'na', selisih: 0, total, target: 0 };
  }

  const target = num(ape.jamEfektifIntrakurikuler);
  const selisih = total - target;
  if (selisih === 0 && target > 0) return { status: 'ok', selisih: 0, total, target };
  if (selisih <= 0) return { status: 'kurang', selisih: Math.abs(selisih), total, target };
  return { status: 'lebih', selisih, total, target };
}

export function cekJpProta(mapelId, semester, stateInput) {
  const state = stateInput || getState();
  const sem = String(semester);
  const rows = activeRows(state, 'prota').filter(
    (r) => r.mapelId === mapelId && String(r.semester) === sem
  );
  const ape = findApeForSemester(state, mapelId, sem);
  const total = rows.reduce((acc, r) => acc + num(r.alokasiJp), 0);
  if (!ape || num(ape.totalPekanEfektif) <= 0) {
    return { status: 'na', selisih: 0, total, target: 0 };
  }
  const target = num(ape.totalJamEfektif);
  const selisih = total - target;
  if (selisih === 0 && target > 0) return { status: 'ok', selisih: 0, total, target };
  if (selisih <= 0) return { status: 'kurang', selisih: Math.abs(selisih), total, target };
  return { status: 'lebih', selisih, total, target };
}

export function cekPromes(promesRow) {
  if (!promesRow) return { status: 'na', selisih: 0, total: 0, target: 0 };
  const target = num(promesRow.totalJpTarget);
  const dist = parseJson(promesRow.distribusiPekanJson, {});
  let total = 0;
  for (const weeks of Object.values(dist)) {
    if (Array.isArray(weeks)) {
      total += weeks.reduce((a, w) => a + num(w), 0);
    }
  }
  const selisih = total - target;
  if (selisih === 0) return { status: 'ok', selisih: 0, total, target };
  if (selisih < 0) return { status: 'kurang', selisih: Math.abs(selisih), total, target };
  return { status: 'lebih', selisih, total, target };
}

export function cekSkorAsesmen(asesmenId, stateInput) {
  const state = stateInput || getState();
  const paket = activeRows(state, 'asesmen').find((a) => a.id === asesmenId);
  if (!paket) return { status: 'na', selisih: 0, total: 0, target: 0 };
  const soal = activeRows(state, 'asesmenSoal').filter((s) => s.asesmenId === asesmenId);
  const total = soal.reduce((acc, s) => acc + num(s.skorMaks), 0);
  const target = num(paket.totalSkorTarget, 100);
  const selisih = total - target;
  if (selisih === 0) return { status: 'ok', selisih: 0, total, target };
  if (selisih < 0) return { status: 'kurang', selisih: Math.abs(selisih), total, target };
  return { status: 'lebih', selisih, total, target };
}

export function cekJpModul(mapelId, semester, stateInput) {
  const state = stateInput || getState();
  const sem = String(semester);
  const mods = activeRows(state, 'modulAjar').filter(
    (r) => r.mapelId === mapelId && String(r.semester) === sem
  );
  const ape = findApeForSemester(state, mapelId, sem);
  const total = mods.reduce((acc, r) => acc + num(r.alokasiJp), 0);
  if (!ape || num(ape.totalPekanEfektif) <= 0) return { status: 'na', selisih: 0, total, target: 0 };
  const target = num(ape.jamEfektifIntrakurikuler);
  const selisih = total - target;
  if (selisih === 0 && target > 0) return { status: 'ok', selisih: 0, total, target };
  if (selisih <= 0) return { status: 'kurang', selisih: Math.abs(selisih), total, target };
  return { status: 'lebih', selisih, total, target };
}

export function validasiNikNip(str) {
  const clean = String(str || '').replace(/[\s-]/g, '');
  if (!clean) {
    return { valid: false, value: '', message: 'NIK / NIP wajib diisi (16–18 digit angka).' };
  }
  if (!/^\d{16,18}$/.test(clean)) {
    return { valid: false, value: clean, message: 'NIK / NIP harus berupa 16–18 digit angka (tanpa huruf/spasi).' };
  }
  return { valid: true, value: clean, message: '' };
}

export function validasiNip(str) {
  const clean = String(str || '').replace(/[\s-]/g, '');
  if (!clean) return { valid: true, message: '' };
  if (/^\d{18}$/.test(clean)) return { valid: true, message: '' };
  return { valid: false, message: 'NIP harus terdiri dari 18 digit angka (atau kosongkan jika belum ada).' };
}

export function validasiNpsn(str) {
  const clean = String(str || '').trim();
  if (!clean) return { valid: true, message: '' };
  if (/^\d{8}$/.test(clean)) return { valid: true, message: '' };
  return { valid: false, message: 'NPSN harus terdiri dari 8 digit angka.' };
}

export function required(obj, fields) {
  const missing = [];
  for (const field of fields) {
    const val = obj?.[field];
    if (val === undefined || val === null || String(val).trim() === '') {
      missing.push(field);
    }
  }
  return { valid: missing.length === 0, missing };
}

export function hitungProgres(stateInput) {
  const state = stateInput || getState();
  const ses = getAuthSession();
  const allMapels = activeRows(state, 'mapel');
  const mapels = !stateInput && ses?.role === 'guru' ? getMapelsForSession(state) : allMapels;
  const nonArchivedMapels = mapels.filter((m) => m.status !== 'Arsip');
  const activeMapelId = state._ui?.activeMapelId || nonArchivedMapels[0]?.id || mapels[0]?.id || '';
  const meta = getEffectiveMeta(activeMapelId, state);

  // Identitas & Mapel
  const identitasFilled = [meta.namaSekolah, meta.namaKepsek, meta.namaGuru].filter(
    (v) => String(v || '').trim() !== ''
  ).length;
  let identitas = 'kosong';
  if (identitasFilled === 3 && mapels.length > 0) identitas = 'selesai';
  else if (identitasFilled > 0 || mapels.length > 0) identitas = 'draf';

  // APE
  const apeRows = activeRows(state, 'ape').filter((r) => r.mapelId === activeMapelId);
  const apeSem1 = apeRows.find((r) => String(r.semester) === '1' && num(r.totalPekanEfektif) > 0);
  const apeSem2 = apeRows.find((r) => String(r.semester) === '2' && num(r.totalPekanEfektif) > 0);
  let ape = 'kosong';
  if (apeSem1 && apeSem2) ape = 'selesai';
  else if (apeRows.length > 0) ape = 'draf';

  // CP-TP-ATP
  const tpRows = activeRows(state, 'cpTpAtp').filter((r) => r.mapelId === activeMapelId);
  const hasSem1 = tpRows.some((r) => String(r.semester) === '1');
  const hasSem2 = tpRows.some((r) => String(r.semester) === '2');
  const cek1 = cekJpAtp(activeMapelId, '1', state);
  const cek2 = cekJpAtp(activeMapelId, '2', state);
  let cptpatp = 'kosong';
  if (tpRows.length > 0) {
    const sem1Valid = hasSem1 && cek1.status === 'ok';
    const sem2Valid = hasSem2 && cek2.status === 'ok';
    cptpatp = sem1Valid && sem2Valid ? 'selesai' : 'draf';
  }

  // PROTA
  const protaRows = activeRows(state, 'prota').filter((r) => r.mapelId === activeMapelId);
  const protaSem1 = protaRows.some((r) => String(r.semester) === '1');
  const protaSem2 = protaRows.some((r) => String(r.semester) === '2');
  const pCek1 = cekJpProta(activeMapelId, '1', state);
  const pCek2 = cekJpProta(activeMapelId, '2', state);
  let prota = 'kosong';
  if (protaRows.length > 0) {
    const ok1 = !protaSem1 || pCek1.status === 'ok';
    const ok2 = !protaSem2 || pCek2.status === 'ok';
    prota = protaSem1 && protaSem2 && ok1 && ok2 ? 'selesai' : 'draf';
  }

  // PROMES
  const promesRows = activeRows(state, 'promes').filter((r) => r.mapelId === activeMapelId);
  const promesSem1 = promesRows.filter((r) => String(r.semester) === '1');
  const promesSem2 = promesRows.filter((r) => String(r.semester) === '2');
  let promes = 'kosong';
  if (promesRows.length > 0) {
    const allOk = promesRows.every((r) => cekPromes(r).status === 'ok');
    promes = promesSem1.length > 0 && promesSem2.length > 0 && allOk ? 'selesai' : 'draf';
  }

  // KKTP
  const kktpRows = activeRows(state, 'kktp').filter((r) => r.mapelId === activeMapelId);
  const coveredTpIds = new Set(kktpRows.map((k) => k.tpId));
  let kktp = 'kosong';
  if (kktpRows.length > 0) {
    const allCovered = tpRows.length > 0 && tpRows.every((t) => coveredTpIds.has(t.id));
    kktp = allCovered ? 'selesai' : 'draf';
  }

  // Modul Ajar / RPM
  const modulRows = activeRows(state, 'modulAjar').filter((r) => r.mapelId === activeMapelId);
  let modul = 'kosong';
  if (modulRows.length > 0) {
    const allComplete = modulRows.every((m) => {
      const tps = parseJson(m.tpIdsJson, []);
      const peng = parseJson(m.pengalamanBelajarJson, {});
      return (
        String(m.judulModul || '').trim() !== '' &&
        Array.isArray(tps) &&
        tps.length > 0 &&
        String(peng.memahami || '').trim() !== '' &&
        String(peng.mengaplikasi || '').trim() !== '' &&
        String(peng.merefleksi || '').trim() !== ''
      );
    });
    modul = allComplete ? 'selesai' : 'draf';
  }

  // LKPD
  const lkpdRows = activeRows(state, 'lkpd').filter((r) => r.mapelId === activeMapelId);
  let lkpd = 'kosong';
  if (lkpdRows.length > 0) {
    const allComplete = lkpdRows.every((l) => {
      const acts = parseJson(l.aktivitasJson, []);
      return String(l.judulLkpd || '').trim() !== '' && Array.isArray(acts) && acts.length > 0;
    });
    lkpd = allComplete ? 'selesai' : 'draf';
  }

  // Asesmen & Bank Soal
  const asesmenRows = activeRows(state, 'asesmen').filter((r) => r.mapelId === activeMapelId);
  let asesmen = 'kosong';
  if (asesmenRows.length > 0) {
    const allOk = asesmenRows.every((a) => {
      const soal = activeRows(state, 'asesmenSoal').filter((s) => s.asesmenId === a.id);
      return soal.length > 0 && cekSkorAsesmen(a.id, state).status === 'ok';
    });
    asesmen = allOk ? 'selesai' : 'draf';
  }

  const coreDocs = [identitas, ape, cptpatp, prota, promes, kktp, modul, lkpd, asesmen];
  let supervisi = 'kosong';
  if (coreDocs.every((s) => s === 'selesai')) supervisi = 'selesai';
  else if (coreDocs.some((s) => s !== 'kosong')) supervisi = 'draf';

  const gurus = activeRows(state, 'guru');
  const adminMapelStatus = allMapels.length ? 'selesai' : 'kosong';
  const adminGuruStatus = gurus.length ? 'selesai' : 'kosong';
  const adminPengaturanStatus = meta.namaSekolah && meta.namaKepsek ? 'selesai' : 'draf';

  return {
    dashboard: 'selesai',
    'admin-dashboard': 'selesai',
    'admin-guru': adminGuruStatus,
    'admin-mapel': adminMapelStatus,
    'admin-pengaturan': adminPengaturanStatus,
    identitas,
    ape,
    cptpatp,
    prota,
    promes,
    kktp,
    modul,
    lkpd,
    asesmen,
    supervisi,
    pengaturan: 'selesai'
  };
}

export function badgeHtml(result, unit = 'JP') {
  if (!result || result.status === 'na') {
    const msg = unit === 'JP' ? 'APE belum diisi' : 'Belum tersedia';
    return `<span class="badge badge-muted">${msg}</span>`;
  }
  if (result.status === 'ok') {
    return `<span class="badge badge-ok">✓ ${unit} Sesuai (${result.total}/${result.target} ${unit})</span>`;
  }
  if (result.status === 'kurang') {
    return `<span class="badge badge-warn">⚠ Kurang ${result.selisih} ${unit} (${result.total}/${result.target})</span>`;
  }
  return `<span class="badge badge-err">✕ Lebih ${result.selisih} ${unit} (${result.total}/${result.target})</span>`;
}
