import { SCHEMA } from './config.js';
import {
  PAKET_TP_RESMI,
  PRESET_KALENDER_SMA,
  getCpTextByElemen
} from './cpReferensi.js';
import {
  buildDefaultKktpForTp,
  buildProtaDrafts,
  distributePromesAuto
} from './tahap2Builder.js';
import {
  buildAsesmenPaketDraft,
  buildLkpdDraft,
  buildModulAjarDraft,
  buildSoalBatch
} from './tahap3Builder.js';
import { hitungApe } from './validators.js';

export function padRow(table, obj) {
  const row = {};
  for (const col of SCHEMA[table]) {
    if (col === 'isDeleted' || col === 'isHots') {
      const v = obj[col];
      row[col] = v === true || v === 1 || String(v || '').trim().toLowerCase() === 'true';
    } else if (obj[col] !== undefined) row[col] = obj[col];
    else row[col] = '';
  }
  return row;
}

function scaleTpAllocationsToTarget(items, targetJp) {
  const target = Math.round(Number(targetJp) || 0);
  if (!items.length || target <= 0) return items.map((t) => Math.max(1, Math.round(Number(t.alokasiJp) || 1)));
  if (target < items.length) return items.map((_, i) => (i < target ? 1 : 0));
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

function defaultUid(prefix) {
  const ts = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}-${ts}-${rand}`;
}

export function buildPresetBundle(
  preset,
  {
    mapelRecord = null,
    tahunAjaran = '2025/2026',
    deterministicIds = false,
    uidFn = defaultUid,
    now = new Date().toISOString(),
    kktpVaried = false
  } = {}
) {
  const ta = tahunAjaran || '2025/2026';
  const cal = PRESET_KALENDER_SMA[ta] || PRESET_KALENDER_SMA['2025/2026'];
  const mapelId = mapelRecord?.id || (deterministicIds ? `map-${preset.key}-demo` : uidFn('map'));
  const jpMinggu = Number(mapelRecord?.jpPerMinggu) || preset.jpPerMinggu;

  const mapelObj = mapelRecord
    ? padRow('mapel', { ...mapelRecord, id: mapelId, updatedAt: now, isDeleted: false })
    : padRow('mapel', {
        id: mapelId,
        kodeMapel: preset.kodeMapel,
        namaMapel: preset.namaMapel,
        fase: preset.fase,
        kelas: preset.kelas,
        daftarRombelJson: JSON.stringify(preset.rombel),
        jpPerMinggu: preset.jpPerMinggu,
        menitPerJp: preset.menitPerJp,
        kurikulum: preset.kurikulum,
        status: 'Aktif',
        updatedAt: now,
        isDeleted: false
      });

  const ape = [];
  const apeBySem = {};
  const isFinalGrade = ['6', 'IX', 'XII'].includes(String(preset.kelas || '').toUpperCase());
  const sem2Rows = isFinalGrade ? cal.sem2XII : cal.sem2;

  const scaleRatio = preset.jpPerMinggu > 0 ? jpMinggu / preset.jpPerMinggu : 1;
  for (const [sem, rows, rawCadangan] of [
    ['1', cal.sem1, preset.cadanganSem1],
    ['2', sem2Rows, preset.cadanganSem2]
  ]) {
    const cadangan = Math.round((Number(rawCadangan) || 0) * scaleRatio);
    const calc = hitungApe(rows, jpMinggu, cadangan);
    const apeRow = padRow('ape', {
      id: deterministicIds ? `ape-${preset.key}-s${sem}` : uidFn('ape'),
      mapelId,
      tahunAjaran: ta,
      semester: sem,
      hariMengajarJson: JSON.stringify(['Senin', 'Kamis']),
      jpPerMinggu: jpMinggu,
      rincianBulanJson: JSON.stringify(calc.rincian),
      totalPekan: calc.totalPekan,
      totalPekanTidakEfektif: calc.totalPekanTidakEfektif,
      totalPekanEfektif: calc.totalPekanEfektif,
      totalJamEfektif: calc.totalJamEfektif,
      cadanganJp: calc.cadanganJp,
      jamEfektifIntrakurikuler: calc.jamEfektifIntrakurikuler,
      updatedAt: now,
      isDeleted: false
    });
    ape.push(apeRow);
    apeBySem[sem] = apeRow;
  }

  const paketTp = PAKET_TP_RESMI[preset.key] || [];
  const cpTpAtp = [];
  const kktp = [];

  paketTp.forEach((item, idx) => {
    const tpRow = padRow('cpTpAtp', {
      id: deterministicIds ? `tp-${preset.key}-${idx + 1}` : uidFn('cpT'),
      mapelId,
      semester: item.semester,
      urutan: item.urutan,
      bab: item.bab,
      lingkupMateri: item.lingkupMateri,
      elemen: item.elemen,
      rumusanCp: getCpTextByElemen(preset.cpRefId, item.elemen),
      kodeTp: item.kodeTp,
      rumusanTp: item.rumusanTp,
      kataKerjaOperasional: item.kataKerjaOperasional,
      alokasiJp: item.alokasiJp,
      dimensiProfilJson: JSON.stringify(item.dimensiProfil),
      sumberReferensi: item.sumberReferensi,
      updatedAt: now,
      isDeleted: false
    });
    cpTpAtp.push(tpRow);

    const pend = kktpVaried
      ? idx % 5 === 3
        ? 'interval'
        : idx % 5 === 4
        ? 'deskripsi'
        : 'rubrik'
      : 'rubrik';
    kktp.push(
      padRow('kktp', {
        id: deterministicIds ? `kktp-${preset.key}-${idx + 1}` : uidFn('kkt'),
        ...buildDefaultKktpForTp(tpRow, { pendekatan: pend, batasTuntas: 75 }),
        updatedAt: now,
        isDeleted: false
      })
    );
  });

  // Sesuaikan alokasi JP TP ke target jam efektif intrakurikuler bila jpPerMinggu dikustomisasi
  for (const sem of ['1', '2']) {
    const semRows = cpTpAtp.filter((t) => String(t.semester) === sem);
    const targetIntra = Number(apeBySem[sem]?.jamEfektifIntrakurikuler) || 0;
    const sumTp = semRows.reduce((a, t) => a + (Number(t.alokasiJp) || 0), 0);
    if (semRows.length && targetIntra >= semRows.length && sumTp !== targetIntra) {
      const scaled = scaleTpAllocationsToTarget(semRows, targetIntra);
      semRows.forEach((row, i) => {
        row.alokasiJp = scaled[i];
      });
    }
  }

  const prota = [];
  const promes = [];
  const modulAjar = [];
  const lkpd = [];
  const asesmen = [];
  const asesmenSoal = [];

  for (const sem of ['1', '2']) {
    const semTps = cpTpAtp.filter((t) => String(t.semester) === sem);
    const apeRow = apeBySem[sem];

    const protaDrafts = buildProtaDrafts({
      mapelId,
      tahunAjaran: ta,
      semester: sem,
      tps: semTps,
      ape: apeRow,
      includeCadangan: true
    });
    const semProtaRows = protaDrafts.map((d, i) =>
      padRow('prota', {
        id: deterministicIds ? `prota-${preset.key}-s${sem}-${i + 1}` : uidFn('pro'),
        ...d,
        updatedAt: now,
        isDeleted: false
      })
    );
    prota.push(...semProtaRows);

    const promesDrafts = distributePromesAuto({
      protaRows: semProtaRows,
      ape: apeRow,
      semester: sem,
      tahunAjaran: ta,
      jpPerMinggu: jpMinggu
    });
    promesDrafts.forEach((pd, i) => {
      promes.push(
        padRow('promes', {
          id: deterministicIds ? `promes-${preset.key}-s${sem}-${i + 1}` : uidFn('prm'),
          ...pd,
          updatedAt: now,
          isDeleted: false
        })
      );
    });

    const babMap = new Map();
    semTps.forEach((t) => {
      const key = (t.bab || t.elemen || t.id).trim();
      if (!babMap.has(key)) babMap.set(key, []);
      babMap.get(key).push(t);
    });

    let meetCursor = 1;
    let modIdx = 0;
    const semMods = [];
    for (const grpTps of babMap.values()) {
      modIdx += 1;
      const grpSet = new Set(grpTps.map((t) => t.id));
      const grpKktps = kktp.filter((k) => grpSet.has(k.tpId));
      const mDraft = buildModulAjarDraft({
        mapel: mapelObj,
        tpList: grpTps,
        kktpList: grpKktps,
        semester: sem,
        startMeetingNum: meetCursor
      });
      const modRow = padRow('modulAjar', {
        id: deterministicIds ? `mod-${preset.key}-s${sem}-${modIdx}` : uidFn('mod'),
        ...mDraft,
        updatedAt: now,
        isDeleted: false
      });
      modulAjar.push(modRow);
      semMods.push(modRow);
      meetCursor += Math.max(1, Math.round(mDraft.alokasiJp / jpMinggu));
    }

    if (semMods[0] && semTps[0]) {
      lkpd.push(
        padRow('lkpd', {
          id: deterministicIds ? `lkpd-${preset.key}-s${sem}-1` : uidFn('lkp'),
          ...buildLkpdDraft({ mapel: mapelObj, modul: semMods[0], tp: semTps[0] }),
          updatedAt: now,
          isDeleted: false
        })
      );
    }

    const asesmenId = deterministicIds ? `ase-${preset.key}-s${sem}-1` : uidFn('ase');
    const asDraft = buildAsesmenPaketDraft({
      mapel: mapelObj,
      modul: null,
      semester: sem,
      jenisAsesmen: 'SAS',
      judulPaket:
        sem === '1'
          ? `Sumatif Akhir Semester Ganjil ${mapelObj.namaMapel} (${mapelObj.kelas})`
          : `Sumatif Akhir Semester Genap ${mapelObj.namaMapel} (${mapelObj.kelas})`,
      durasiMenit: 90,
      totalSkorTarget: 100
    });
    asesmen.push(
      padRow('asesmen', {
        id: asesmenId,
        ...asDraft,
        updatedAt: now,
        isDeleted: false
      })
    );

    const batchSoal = buildSoalBatch({
      mapel: mapelObj,
      asesmenId,
      tpList: semTps,
      targetSkor: 100
    });
    batchSoal.forEach((s, idx) => {
      asesmenSoal.push(
        padRow('asesmenSoal', {
          id: deterministicIds ? `soa-${preset.key}-s${sem}-${idx + 1}` : uidFn('soa'),
          ...s,
          updatedAt: now,
          isDeleted: false
        })
      );
    });
  }

  return {
    mapel: mapelObj,
    ape,
    cpTpAtp,
    prota,
    promes,
    kktp,
    modulAjar,
    lkpd,
    asesmen,
    asesmenSoal
  };
}
