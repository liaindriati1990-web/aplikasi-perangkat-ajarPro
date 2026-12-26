import { isAdmin } from '../auth.js';
import { PAPER_SIZES } from '../config.js';
import { exportBundelSupervisiDocx, runExportWithToast } from '../exporter.js';
import { applyPageStyle, blokTtd, kopSurat } from '../preview.js';
import { formatAcademicHtml, renderStimulusBlockHtml, unpackStimulus } from '../richText.js';
import {
  getActiveMapelId,
  getEffectiveMeta,
  getMeta,
  getState,
  getUi,
  list,
  parseJson,
  setUi
} from '../store.js';
import { getSemesterMonths, normalizeDistribusiMap } from '../tahap2Builder.js';
import { debounce, escapeHtml, formatTanggal } from '../ui.js';
import {
  auditConstructiveAlignment,
  badgeHtml,
  cekJpAtp,
  cekJpProta,
  cekKeselarasanSoal,
  cekPromes,
  cekSkorAsesmen,
  hitungApe,
  hitungProgres,
  klasifikasiBloomTp
} from '../validators.js';

export const DEFAULT_SUPERVISI_CONFIG = {
  semesterScope: 'all', // 'all' | '1' | '2'
  modulMode: 'sample', // 'sample' (1 modul per semester) | 'all' (seluruh modul)
  namaPengawas: '',
  nipPengawas: '',
  tanggalPengesahan: '',
  sections: {
    cover: true,
    pengesahan: true,
    daftarIsi: true,
    ape: true,
    cptpatp: true,
    prota: true,
    promes: true,
    kktp: true,
    modul: true,
    lkpd: true,
    asesmen: true
  }
};

export function getSupervisiConfig(stateInput = null) {
  const ui = stateInput ? stateInput._ui || {} : getUi() || {};
  const saved = ui.supervisiConfig || {};
  return {
    ...DEFAULT_SUPERVISI_CONFIG,
    ...saved,
    sections: {
      ...DEFAULT_SUPERVISI_CONFIG.sections,
      ...(saved.sections || {})
    }
  };
}

const SECTION_ITEMS = [
  { key: 'cover', label: '1. Sampul Resmi (Cover Portofolio Perangkat)', desc: 'Bingkai resmi sekolah, identitas guru, mapel, fase/kelas, & tahun ajaran' },
  { key: 'pengesahan', label: '2. Lembar Pengesahan Resmi', desc: 'Pernyataan pengesahan Kepala Sekolah, Guru Mapel, & Pengawas Pembina (opsional)' },
  { key: 'daftarIsi', label: '3. Daftar Isi & Audit Kelengkapan Supervisi', desc: 'Rekapitulasi kesesuaian JP APE-PROTA-PROMES & Skor Constructive Alignment' },
  { key: 'ape', label: '4. Analisis Pekan Efektif (APE)', desc: 'Perhitungan minggu efektif, libur kalender pendidikan, & jam intrakurikuler' },
  { key: 'cptpatp', label: '5. Capaian, Tujuan & Alur Tujuan Pembelajaran (CP-TP-ATP)', desc: 'Pemetaan elemen CP, KKO Taksonomi Bloom, alokasi JP, & 8 Dimensi Profil Lulusan' },
  { key: 'prota', label: '6. Program Tahunan (PROTA)', desc: 'Distribusi alokasi waktu tahunan TP, STS, SAS, Kokurikuler, & Cadangan' },
  { key: 'promes', label: '7. Program Semester (PROMES)', desc: 'Matriks distribusi JP mingguan pada pekan efektif semester' },
  { key: 'kktp', label: '8. Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)', desc: 'Rubrik 4 tingkat, interval ketuntasan, atau deskripsi kriteria ketercapaian' },
  { key: 'modul', label: '9. Modul Ajar / RPM Pembelajaran Mendalam', desc: 'Sintaks Berkesadaran, Bermakna, Menggembirakan (Memahami — Mengaplikasi — Merefleksi)' },
  { key: 'lkpd', label: '10. Lembar Kerja Peserta Didik (LKPD)', desc: 'Stimulus kontekstual, aktivitas bertahap siswa, & rubrik penilaian' },
  { key: 'asesmen', label: '11. Kisi-Kisi, Naskah Soal & Kunci Jawaban (100 Poin)', desc: 'Kisi-kisi tervalidasi Constructive Alignment, naskah soal HOTS, & pedoman skor' }
];

function multilineHtml(txt) {
  return escapeHtml(txt || '-').replace(/\r?\n/g, '<br/>');
}

function getSemesters(scope) {
  if (scope === '1') return ['1'];
  if (scope === '2') return ['2'];
  return ['1', '2'];
}

function renderPengawasBlock(cfg) {
  if (!String(cfg.namaPengawas || '').trim()) return '';
  const nip = cfg.nipPengawas ? `NIP. ${escapeHtml(cfg.nipPengawas)}` : 'NIP. .................................';
  return `
    <div class="ttd-pengawas">
      <div>Mengetahui / Mengesahkan,</div>
      <div>Pengawas Sekolah Pembina</div>
      <div class="ttd-space"></div>
      <div class="ttd-name">${escapeHtml(cfg.namaPengawas)}</div>
      <div>${nip}</div>
    </div>
  `;
}

export default {
  id: 'supervisi',
  title: 'Bundel Cetak Supervisi Lengkap',
  rawPaper: true,
  orientasi: 'portrait',
  emptyPreviewTitle: 'Bundel Portofolio Supervisi Akademik',
  emptyPreviewText: 'Pilih mata pelajaran aktif untuk merakit Sampul Resmi, Lembar Pengesahan, Daftar Isi, dan seluruh perangkat pembelajaran dalam 1 kali klik.',

  render(container, { navigate, rerender, refreshPreview }) {
    const state = getState();
    const meta = getMeta();
    const mapels = list('mapel');
    const activeMapel = mapels.find((m) => m.id === getActiveMapelId()) || null;

    if (!activeMapel) {
      const adminMode = isAdmin();
      container.innerHTML = `
        <div class="workspace-header">
          <div>
            <h1 class="workspace-title">Bundel Cetak Supervisi Lengkap</h1>
            <p class="workspace-subtitle">Rakit portofolio supervisi akademik siap cetak A4/F4 dan MS Word (.docx) dalam 1 klik.</p>
          </div>
        </div>
        <div class="empty-state">
          <h3>Belum Ada Mata Pelajaran Aktif</h3>
          <p>${adminMode ? 'Tambahkan mata pelajaran terlebih dahulu di menu Kelola Mapel.' : 'Belum ada mata pelajaran yang ditugaskan kepada akun Anda. Hubungi Admin Sekolah.'}</p>
          ${adminMode ? '<button type="button" class="btn" id="supGoId">Buka Kelola Mapel</button>' : '<button type="button" class="btn" id="supGoDash">Kembali ke Dashboard</button>'}
        </div>
      `;
      container.querySelector('#supGoId')?.addEventListener('click', () => navigate('admin-mapel'));
      container.querySelector('#supGoDash')?.addEventListener('click', () => navigate('dashboard'));
      return;
    }

    const cfg = getSupervisiConfig(state);
    const audit = auditConstructiveAlignment(activeMapel.id, state);
    const progres = hitungProgres(state);
    const checkedCount = Object.values(cfg.sections).filter(Boolean).length;
    const ui = getUi();
    const paperKey = ui.paperByModule?.supervisi || meta.ukuranKertas || 'A4';

    const saveCfg = (patch) => {
      const cur = getSupervisiConfig();
      const next = {
        ...cur,
        ...patch,
        sections: {
          ...cur.sections,
          ...(patch.sections || {})
        }
      };
      setUi({ supervisiConfig: next });
    };

    container.innerHTML = `
      <div class="workspace-header">
        <div>
          <h1 class="workspace-title">Bundel Cetak Supervisi Lengkap (1-Klik)</h1>
          <p class="workspace-subtitle">
            Mapel: <strong>${escapeHtml(activeMapel.namaMapel)}</strong> (Fase ${escapeHtml(activeMapel.fase)} · Kelas ${escapeHtml(activeMapel.kelas)})
            &nbsp;·&nbsp; <span class="badge badge-ok">${checkedCount} Bagian Terpilih</span>
            &nbsp;·&nbsp; <span class="badge ${audit.score >= 85 ? 'badge-ok' : 'badge-info'}">Alignment ${audit.score}%</span>
          </p>
        </div>
        <div class="workspace-actions" style="flex-wrap:wrap">
          <button type="button" class="btn btn-soft btn-sm" id="btnSupDocx" ${checkedCount ? '' : 'disabled'}>
            📘 Ekspor Bundel Word (.docx)
          </button>
          <button type="button" class="btn btn-sm" id="btnSupPrint" ${checkedCount ? '' : 'disabled'}>
            🖨 Cetak / Simpan PDF (${escapeHtml(paperKey)})
          </button>
        </div>
      </div>

      <div class="alert alert-info">
        <div>
          <strong>Portofolio Siap Supervisi Kepala Sekolah &amp; Pengawas:</strong>
          Dokumen dirakit otomatis dari <em>Single Source of Truth</em> lengkap dengan <strong>Sampul Resmi</strong>, <strong>Lembar Pengesahan</strong>, <strong>Daftar Isi &amp; Audit Validasi</strong>, serta pemisah halaman otomatis tanpa memotong blok tanda tangan.
        </div>
      </div>

      <div class="grid-4 mb-12">
        <div class="stat-box accent-blue">
          <div class="stat-label">Kesiapan Modul</div>
          <div class="stat-value">${['identitas', 'ape', 'cptpatp', 'prota', 'promes', 'kktp', 'modul', 'lkpd', 'asesmen'].filter((k) => progres[k] === 'selesai').length}/9</div>
          <div class="stat-note">Dokumen berstatus lengkap</div>
        </div>
        <div class="stat-box accent-green">
          <div class="stat-label">Constructive Alignment</div>
          <div class="stat-value">${audit.score}%</div>
          <div class="stat-note">KKO TP ↔ KKTP ↔ Modul ↔ Soal</div>
        </div>
        <div class="stat-box accent-indigo">
          <div class="stat-label">Kesesuaian PROTA</div>
          <div class="stat-note" style="margin-top:6px;display:flex;flex-direction:column;gap:3px">
            <span>S1: ${badgeHtml(cekJpProta(activeMapel.id, '1', state))}</span>
            <span>S2: ${badgeHtml(cekJpProta(activeMapel.id, '2', state))}</span>
          </div>
        </div>
        <div class="stat-box accent-sky">
          <div class="stat-label">Ukuran Kertas Bundel</div>
          <div class="stat-value">${escapeHtml(paperKey)}</div>
          <div class="stat-note">${escapeHtml(PAPER_SIZES[paperKey]?.label || 'A4')}</div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Pengaturan Pengesahan &amp; Cakupan Semester</h3>
            <p class="card-subtitle">Sesuaikan cakupan semester serta data Pengawas Sekolah Pembina (opsional untuk tanda tangan 3 pihak).</p>
          </div>
        </div>

        <div class="grid-2">
          <div class="field">
            <label for="supSemScope">Cakupan Semester Bundel</label>
            <select class="select" id="supSemScope">
              <option value="all" ${cfg.semesterScope === 'all' ? 'selected' : ''}>1 Tahun Penuh (Semester 1 &amp; Semester 2)</option>
              <option value="1" ${cfg.semesterScope === '1' ? 'selected' : ''}>Semester 1 (Ganjil) Saja</option>
              <option value="2" ${cfg.semesterScope === '2' ? 'selected' : ''}>Semester 2 (Genap) Saja</option>
            </select>
          </div>
          <div class="field">
            <label for="supModMode">Lampiran Modul Ajar / RPM</label>
            <select class="select" id="supModMode">
              <option value="sample" ${cfg.modulMode === 'sample' ? 'selected' : ''}>Ringkas Supervisi (1 Modul Utama per Semester)</option>
              <option value="all" ${cfg.modulMode === 'all' ? 'selected' : ''}>Lengkap (Seluruh Modul Ajar Mapel Ini)</option>
            </select>
          </div>
        </div>

        <div class="grid-3">
          <div class="field">
            <label for="supPengawas">Nama Pengawas Pembina (Opsional)</label>
            <input class="input" id="supPengawas" value="${escapeHtml(cfg.namaPengawas)}" placeholder="Kosongkan jika cukup Kepsek & Guru" />
          </div>
          <div class="field">
            <label for="supNipPengawas">NIP Pengawas Pembina (Opsional)</label>
            <input class="input" id="supNipPengawas" value="${escapeHtml(cfg.nipPengawas)}" placeholder="18 digit NIP Pengawas" />
          </div>
          <div class="field">
            <label for="supTanggal">Tanggal Pengesahan (Opsional)</label>
            <input class="input" id="supTanggal" value="${escapeHtml(cfg.tanggalPengesahan)}" placeholder="Contoh: ${escapeHtml(formatTanggal(new Date()))}" />
          </div>
        </div>
      </div>

      <div class="card">
        <div class="card-header">
          <div>
            <h3 class="card-title">Komponen Dokumen dalam Bundel (${checkedCount}/${SECTION_ITEMS.length})</h3>
            <p class="card-subtitle">Centang dokumen yang ingin dimasukkan ke dalam pratinjau cetak PDF dan ekspor Word (.docx).</p>
          </div>
          <div class="flex gap-8">
            <button type="button" class="btn btn-soft btn-xs" id="btnSupAll">☑ Pilih Semua</button>
            <button type="button" class="btn btn-light btn-xs" id="btnSupCore">⚡ Paket Inti Administrasi</button>
          </div>
        </div>

        <div style="display:flex;flex-direction:column;gap:8px">
          ${SECTION_ITEMS.map((item) => {
            const checked = Boolean(cfg.sections[item.key]);
            return `
              <label style="display:flex;align-items:flex-start;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:var(--radius-sm);background:${checked ? 'var(--primary-50)' : 'var(--surface)'};cursor:pointer">
                <input type="checkbox" data-sup-sec="${escapeHtml(item.key)}" ${checked ? 'checked' : ''} style="margin-top:3px" />
                <div style="flex:1">
                  <div style="font-weight:600;font-size:13px;color:var(--heading)">${escapeHtml(item.label)}</div>
                  <div class="muted" style="font-size:12px">${escapeHtml(item.desc)}</div>
                </div>
              </label>
            `;
          }).join('')}
        </div>
      </div>
    `;

    container.querySelector('#supSemScope')?.addEventListener('change', (e) => {
      saveCfg({ semesterScope: e.target.value });
      rerender();
    });

    container.querySelector('#supModMode')?.addEventListener('change', (e) => {
      saveCfg({ modulMode: e.target.value });
      rerender();
    });

    const bindText = (sel, key) => {
      const el = container.querySelector(sel);
      el?.addEventListener(
        'input',
        debounce(() => {
          saveCfg({ [key]: el.value.trim() });
          refreshPreview();
        }, 250)
      );
    };
    bindText('#supPengawas', 'namaPengawas');
    bindText('#supNipPengawas', 'nipPengawas');
    bindText('#supTanggal', 'tanggalPengesahan');

    container.querySelectorAll('[data-sup-sec]').forEach((chk) => {
      chk.addEventListener('change', () => {
        saveCfg({ sections: { [chk.dataset.supSec]: chk.checked } });
        rerender();
      });
    });

    container.querySelector('#btnSupAll')?.addEventListener('click', () => {
      const allTrue = Object.fromEntries(SECTION_ITEMS.map((i) => [i.key, true]));
      saveCfg({ sections: allTrue });
      rerender();
    });

    container.querySelector('#btnSupCore')?.addEventListener('click', () => {
      saveCfg({
        sections: {
          cover: true,
          pengesahan: true,
          daftarIsi: true,
          ape: true,
          cptpatp: true,
          prota: true,
          promes: true,
          kktp: true,
          modul: true,
          lkpd: false,
          asesmen: false
        }
      });
      rerender();
    });

    container.querySelector('#btnSupPrint')?.addEventListener('click', () => {
      const liveUi = getUi();
      const liveMeta = getMeta();
      const livePaper = liveUi.paperByModule?.supervisi || liveMeta.ukuranKertas || 'A4';
      const liveOrient = liveUi.orientasiByModule?.supervisi || liveMeta.orientasi || 'portrait';
      applyPageStyle(livePaper, liveOrient);
      window.print();
    });

    container.querySelector('#btnSupDocx')?.addEventListener('click', () => {
      runExportWithToast(
        () => exportBundelSupervisiDocx(activeMapel.id, getSupervisiConfig()),
        'Merakit Bundel Supervisi Lengkap Word (.docx)...'
      );
    });
  },

  renderDoc(state) {
    const mapels = (state.mapel || []).filter((m) => !m.isDeleted);
    const activeMapel = mapels.find((m) => m.id === state._ui?.activeMapelId) || mapels[0];
    if (!activeMapel) return null;
    const meta = getEffectiveMeta(activeMapel, state);

    const cfg = getSupervisiConfig(state);
    const sems = getSemesters(cfg.semesterScope);
    const semTitle =
      cfg.semesterScope === '1'
        ? 'SEMESTER 1 (GANJIL)'
        : cfg.semesterScope === '2'
          ? 'SEMESTER 2 (GENAP)'
          : 'SEMESTER 1 (GANJIL) DAN SEMESTER 2 (GENAP)';
    const tglOpt = cfg.tanggalPengesahan || formatTanggal(new Date());
    const rombel = parseJson(activeMapel.daftarRombelJson, []);
    const audit = auditConstructiveAlignment(activeMapel.id, state);
    const pages = [];

    // 1. SAMPUL RESMI
    if (cfg.sections.cover) {
      const logoLeft = meta.logoInstansi ? `<img src="${escapeHtml(meta.logoInstansi)}" alt="Logo Instansi" />` : '';
      const logoRight = meta.logoSekolah ? `<img src="${escapeHtml(meta.logoSekolah)}" alt="Logo Sekolah" />` : '';
      pages.push(`
        <section class="supervisi-page">
          <div class="cover-frame">
            <div style="width:100%">
              ${logoLeft || logoRight ? `<div class="cover-logos">${logoLeft}${logoRight}</div>` : ''}
              <div class="cover-badge">Kurikulum Merdeka · Pendekatan Pembelajaran Mendalam</div>
              <div class="cover-main-title">PORTOFOLIO PERANGKAT PEMBELAJARAN</div>
              <div class="cover-sub-title">${semTitle} · TAHUN AJARAN ${escapeHtml(meta.tahunAjaran || '-')}</div>
            </div>

            <div class="cover-mapel-box">
              <div style="font-size:10.5pt;letter-spacing:.06em;text-transform:uppercase">Mata Pelajaran</div>
              <div class="cover-mapel-name">${escapeHtml(activeMapel.namaMapel)}</div>
              <div style="font-size:11pt;margin-top:4px">
                Fase ${escapeHtml(activeMapel.fase)} · Kelas ${escapeHtml(activeMapel.kelas)}
                ${rombel.length ? ` (${escapeHtml(rombel.join(', '))})` : ''}
                · Alokasi ${escapeHtml(activeMapel.jpPerMinggu)} JP/Minggu
              </div>
            </div>

            <div class="cover-identity-box">
              <table>
                <tr><td style="width:36%"><strong>Disusun Oleh</strong></td><td style="width:10px">:</td><td><strong>${escapeHtml(meta.namaGuru || '-')}</strong></td></tr>
                <tr><td><strong>NIP</strong></td><td>:</td><td>${escapeHtml(meta.nipGuru || '-')}</td></tr>
                <tr><td><strong>Satuan Pendidikan</strong></td><td>:</td><td>${escapeHtml(meta.namaSekolah || '-')}</td></tr>
                <tr><td><strong>NPSN</strong></td><td>:</td><td>${escapeHtml(meta.npsn || '-')}</td></tr>
              </table>
            </div>

            <div class="cover-footer">
              ${meta.instansi ? `<div>${escapeHtml(meta.instansi)}</div>` : ''}
              <div>${escapeHtml(meta.namaSekolah || 'SATUAN PENDIDIKAN')}</div>
              ${meta.kotaTtd ? `<div style="font-size:10.5pt;font-weight:400;margin-top:2px">${escapeHtml(meta.kotaTtd)}</div>` : ''}
            </div>
          </div>
        </section>
      `);
    }

    // 2. LEMBAR PENGESAHAN
    if (cfg.sections.pengesahan) {
      pages.push(`
        <section class="supervisi-page">
          ${kopSurat(meta)}
          <div class="doc-title">
            <h2>Lembar Pengesahan Perangkat Pembelajaran</h2>
            <p>Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')}</p>
          </div>
          <p style="text-align:justify;margin:14px 0 12px;line-height:1.6">
            Setelah dilakukan pemeriksaan kelengkapan administrasi, kesesuaian alokasi jam efektif, serta keterpaduan
            <em>Constructive Alignment</em> berbasis <strong>Pembelajaran Mendalam (Deep Learning)</strong> pada Kurikulum Merdeka,
            maka dokumen Perangkat Pembelajaran di bawah ini:
          </p>
          <table class="doc-table">
            <tbody>
              <tr><td style="width:32%"><strong>Mata Pelajaran</strong></td><td><strong>${escapeHtml(activeMapel.namaMapel)}</strong> (${escapeHtml(activeMapel.kodeMapel || '-')})</td></tr>
              <tr><td><strong>Fase / Kelas / Rombel</strong></td><td>Fase ${escapeHtml(activeMapel.fase)} / Kelas ${escapeHtml(activeMapel.kelas)}${rombel.length ? ` (${escapeHtml(rombel.join(', '))})` : ''}</td></tr>
              <tr><td><strong>Cakupan Semester</strong></td><td>${semTitle}</td></tr>
              <tr><td><strong>Tahun Ajaran</strong></td><td>${escapeHtml(meta.tahunAjaran || '-')}</td></tr>
              <tr><td><strong>Nama Guru Penyusun</strong></td><td>${escapeHtml(meta.namaGuru || '-')} ${meta.nipGuru ? `(NIP. ${escapeHtml(meta.nipGuru)})` : ''}</td></tr>
              <tr><td><strong>Satuan Pendidikan</strong></td><td>${escapeHtml(meta.namaSekolah || '-')} ${meta.npsn ? `(NPSN: ${escapeHtml(meta.npsn)})` : ''}</td></tr>
            </tbody>
          </table>
          <p style="text-align:justify;margin:12px 0 16px;line-height:1.6">
            dinyatakan <strong>SAH dan LAYAK DIGUNAKAN</strong> sebagai pedoman pelaksanaan kegiatan belajar mengajar,
            asesmen pembelajaran, serta dokumen supervisi akademik pada Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')}.
          </p>
          ${blokTtd(meta, { tanggal: tglOpt })}
          ${renderPengawasBlock(cfg)}
        </section>
      `);
    }

    // 3. DAFTAR ISI & AUDIT KELENGKAPAN SUPERVISI
    if (cfg.sections.daftarIsi) {
      const apes = (state.ape || []).filter((r) => !r.isDeleted && r.mapelId === activeMapel.id && sems.includes(String(r.semester)));
      const tps = (state.cpTpAtp || []).filter((r) => !r.isDeleted && r.mapelId === activeMapel.id && sems.includes(String(r.semester)));
      const semTpIds = new Set(tps.map((t) => t.id));
      const protas = (state.prota || []).filter((r) => !r.isDeleted && r.mapelId === activeMapel.id && sems.includes(String(r.semester)));
      const promes = (state.promes || []).filter((r) => !r.isDeleted && r.mapelId === activeMapel.id && sems.includes(String(r.semester)));
      const kktps = (state.kktp || []).filter((r) => !r.isDeleted && r.mapelId === activeMapel.id && semTpIds.has(r.tpId));
      const moduls = (state.modulAjar || []).filter((r) => !r.isDeleted && r.mapelId === activeMapel.id && sems.includes(String(r.semester)));
      const modSemMap = new Map((state.modulAjar || []).filter((m) => !m.isDeleted).map((m) => [m.id, String(m.semester)]));
      const tpSemMap = new Map((state.cpTpAtp || []).filter((t) => !t.isDeleted).map((t) => [t.id, String(t.semester)]));
      const getLkpdSem = (l) => modSemMap.get(l.modulId) || tpSemMap.get(l.tpId) || '1';
      const lkpds = (state.lkpd || []).filter((r) => !r.isDeleted && r.mapelId === activeMapel.id && sems.includes(getLkpdSem(r)));
      const asesmens = (state.asesmen || []).filter((r) => !r.isDeleted && r.mapelId === activeMapel.id && sems.includes(String(r.semester)));
      const shownLkpdCount = cfg.modulMode === 'all' ? lkpds.length : sems.filter((s) => lkpds.some((l) => getLkpdSem(l) === s)).length;
      const shownPaketCount = cfg.modulMode === 'all' ? asesmens.length : sems.filter((s) => asesmens.some((a) => String(a.semester) === s)).length;

      const tocRows = [
        ['1', 'Sampul Resmi & Identitas Perangkat', cfg.sections.cover ? 'Terlampir' : 'Tidak Dicetak', 'Profil resmi mapel & satuan pendidikan'],
        ['2', 'Lembar Pengesahan Kepala Sekolah & Pengawas', cfg.sections.pengesahan ? 'Terlampir' : 'Tidak Dicetak', `Disahkan tanggal ${tglOpt}`],
        ['3', 'Analisis Pekan Efektif (APE)', cfg.sections.ape && apes.length ? `Lengkap (${apes.length} Smt)` : 'Belum / Dilewati', apes.map((a) => `Smt ${a.semester}: ${a.totalJamEfektif} JP efektif`).join(' · ') || '-'],
        ['4', 'Capaian, Tujuan & Alur Tujuan Pembelajaran (CP-TP-ATP)', cfg.sections.cptpatp && tps.length ? `Lengkap (${tps.length} TP)` : 'Belum / Dilewati', sems.map((s) => { const c = cekJpAtp(activeMapel.id, s, state); return `Smt ${s}: ${c.total}/${c.target} JP`; }).join(' · ')],
        ['5', 'Program Tahunan (PROTA)', cfg.sections.prota && protas.length ? `Lengkap (${protas.length} baris)` : 'Belum / Dilewati', sems.map((s) => { const c = cekJpProta(activeMapel.id, s, state); return `Smt ${s}: ${c.total}/${c.target} JP`; }).join(' · ')],
        ['6', 'Program Semester (PROMES)', cfg.sections.promes && promes.length ? `Lengkap (${promes.filter((p) => cekPromes(p).status === 'ok').length}/${promes.length} sesuai)` : 'Belum / Dilewati', 'Distribusi matriks pekan efektif'],
        ['7', 'Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)', cfg.sections.kktp && kktps.length ? `Lengkap (${kktps.length} KKTP)` : 'Belum / Dilewati', `Cakupan ${kktps.length}/${tps.length} TP`],
        ['8', 'Rencana Pembelajaran Mendalam (Modul Ajar / RPM)', cfg.sections.modul && moduls.length ? `Terlampir (${cfg.modulMode === 'all' ? moduls.length : sems.filter((s) => moduls.some((m) => String(m.semester) === s)).length} dari ${moduls.length} Modul)` : 'Belum / Dilewati', 'Memahami — Mengaplikasi — Merefleksi'],
        ['9', 'Lembar Kerja Peserta Didik (LKPD)', cfg.sections.lkpd && lkpds.length ? `Terlampir (${shownLkpdCount} dari ${lkpds.length} LKPD)` : 'Belum / Dilewati', 'Aktivitas kontekstual & rubrik'],
        ['10', 'Instrumen Asesmen, Kisi-Kisi & Kunci (100 Poin)', cfg.sections.asesmen && asesmens.length ? `Terlampir (${shownPaketCount} dari ${asesmens.length} Paket)` : 'Belum / Dilewati', `Constructive Alignment: ${audit.score}% (${audit.alignedSoalCount}/${audit.soalTotal} soal selaras)`]
      ];

      pages.push(`
        <section class="supervisi-page">
          ${kopSurat(meta)}
          <div class="doc-title">
            <h2>Daftar Isi &amp; Rekapitulasi Audit Supervisi Akademik</h2>
            <p>${escapeHtml(activeMapel.namaMapel)} · Kelas ${escapeHtml(activeMapel.kelas)} · Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')}</p>
          </div>
          <table class="doc-table doc-table-compact">
            <thead>
              <tr>
                <th style="width:32px">No</th>
                <th>Komponen Dokumen Perangkat Pembelajaran</th>
                <th style="width:20%">Status Kelengkapan</th>
                <th style="width:30%">Catatan Validasi Otomatis</th>
              </tr>
            </thead>
            <tbody>
              ${tocRows
                .map(
                  (r) => `
                    <tr>
                      <td class="num">${r[0]}</td>
                      <td><strong>${escapeHtml(r[1])}</strong></td>
                      <td class="num">${escapeHtml(r[2])}</td>
                      <td>${escapeHtml(r[3])}</td>
                    </tr>
                  `
                )
                .join('')}
            </tbody>
          </table>
          <div class="doc-rekap-box">
            <strong>Ringkasan Audit Kualitas Pedagogis (Constructive Alignment):</strong>
            <table style="margin-top:4px">
              <tr>
                <td style="width:42%">Indeks Keselarasan Konstruktif</td><td>: <strong>${audit.score}%</strong></td>
                <td style="width:32%">TP Terukur KKTP</td><td>: <strong>${audit.tpCoveredKktp}/${audit.tpTotal} TP</strong></td>
              </tr>
              <tr>
                <td>Kesesuaian Level KKO TP ↔ Soal</td><td>: <strong>${audit.alignedSoalCount}/${audit.soalTotal} butir soal</strong></td>
                <td>TP Terukur Instrumen Soal</td><td>: <strong>${audit.tpCoveredSoal}/${audit.tpTotal} TP</strong></td>
              </tr>
            </table>
          </div>
        </section>
      `);
    }

    // 4. APE
    if (cfg.sections.ape) {
      for (const sem of sems) {
        const ape = (state.ape || []).find(
          (r) => !r.isDeleted && r.mapelId === activeMapel.id && String(r.semester) === sem
        );
        if (!ape) continue;
        const rows = parseJson(ape.rincianBulanJson, []);
        const calc = hitungApe(rows, ape.jpPerMinggu || activeMapel.jpPerMinggu, ape.cadanganJp);
        const hari = parseJson(ape.hariMengajarJson, []).join(', ') || '-';
        pages.push(`
          <section class="supervisi-page">
            ${kopSurat(meta)}
            <div class="doc-title">
              <h2>Analisis Pekan Efektif (APE) — Semester ${sem === '1' ? '1 (Ganjil)' : '2 (Genap)'}</h2>
              <p>${escapeHtml(activeMapel.namaMapel)} · Kelas ${escapeHtml(activeMapel.kelas)} · Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')}</p>
            </div>
            <table class="doc-meta-table">
              <tr><td style="width:22%">Mata Pelajaran</td><td style="width:10px">:</td><td><strong>${escapeHtml(activeMapel.namaMapel)}</strong></td><td style="width:22%">JP per Minggu</td><td style="width:10px">:</td><td>${escapeHtml(ape.jpPerMinggu || activeMapel.jpPerMinggu)} JP</td></tr>
              <tr><td>Hari Mengajar</td><td>:</td><td>${escapeHtml(hari)}</td><td>Cadangan JP</td><td>:</td><td>${calc.cadanganJp} JP</td></tr>
            </table>
            <table class="doc-table doc-table-compact">
              <thead>
                <tr><th style="width:32px">No</th><th>Bulan</th><th style="width:74px">Jml Pekan</th><th style="width:90px">Tdk Efektif</th><th style="width:80px">Efektif</th><th>Keterangan</th></tr>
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
                <tr><td colspan="2" class="num">JUMLAH</td><td class="num">${calc.totalPekan}</td><td class="num">${calc.totalPekanTidakEfektif}</td><td class="num">${calc.totalPekanEfektif}</td><td>Total Jam Efektif: ${calc.totalJamEfektif} JP (Intrakurikuler: ${calc.jamEfektifIntrakurikuler} JP)</td></tr>
              </tfoot>
            </table>
            ${blokTtd(meta, { tanggal: tglOpt })}
          </section>
        `);
      }
    }

    // 5. CP-TP-ATP
    if (cfg.sections.cptpatp) {
      const tps = (state.cpTpAtp || [])
        .filter((t) => !t.isDeleted && t.mapelId === activeMapel.id && sems.includes(String(t.semester)))
        .sort((a, b) => Number(a.semester) - Number(b.semester) || Number(a.urutan) - Number(b.urutan));
      if (tps.length) {
        const totalJp = tps.reduce((a, b) => a + (Number(b.alokasiJp) || 0), 0);
        pages.push(`
          <section class="supervisi-page">
            ${kopSurat(meta)}
            <div class="doc-title">
              <h2>Capaian, Tujuan &amp; Alur Tujuan Pembelajaran (CP - TP - ATP)</h2>
              <p>${escapeHtml(activeMapel.namaMapel)} · Fase ${escapeHtml(activeMapel.fase)} / Kelas ${escapeHtml(activeMapel.kelas)} · TA ${escapeHtml(meta.tahunAjaran || '-')}</p>
            </div>
            <table class="doc-table doc-table-compact">
              <thead>
                <tr>
                  <th style="width:28px">No</th>
                  <th style="width:38px">Smt</th>
                  <th style="width:14%">Elemen</th>
                  <th style="width:62px">Kode TP</th>
                  <th>Rumusan Tujuan Pembelajaran &amp; Lingkup Materi</th>
                  <th style="width:52px">Bloom</th>
                  <th style="width:38px">JP</th>
                  <th style="width:18%">Dimensi Profil Lulusan</th>
                </tr>
              </thead>
              <tbody>
                ${tps
                  .map((t, idx) => {
                    const bl = klasifikasiBloomTp(t);
                    const dims = parseJson(t.dimensiProfilJson, []).join(', ') || '-';
                    return `
                      <tr>
                        <td class="num">${idx + 1}</td>
                        <td class="num">${escapeHtml(t.semester)}</td>
                        <td>${escapeHtml(t.elemen)}</td>
                        <td class="num"><strong>${escapeHtml(t.kodeTp)}</strong></td>
                        <td><strong>${escapeHtml(t.lingkupMateri)}:</strong> ${escapeHtml(t.rumusanTp)}</td>
                        <td class="num">${bl.level}<br/><small>${bl.kategori}</small></td>
                        <td class="num">${escapeHtml(t.alokasiJp)}</td>
                        <td>${escapeHtml(dims)}</td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
              <tfoot>
                <tr><td colspan="6" class="text-right">TOTAL ALOKASI JP INTRAKURIKULER</td><td class="num">${totalJp}</td><td></td></tr>
              </tfoot>
            </table>
            ${blokTtd(meta, { tanggal: tglOpt })}
          </section>
        `);
      }
    }

    // 6. PROTA
    if (cfg.sections.prota) {
      const protas = (state.prota || [])
        .filter((p) => !p.isDeleted && p.mapelId === activeMapel.id && sems.includes(String(p.semester)))
        .sort((a, b) => Number(a.semester) - Number(b.semester) || Number(a.urutan) - Number(b.urutan));
      if (protas.length) {
        const tpMap = new Map((state.cpTpAtp || []).map((t) => [t.id, t]));
        const sumJp = protas.reduce((a, b) => a + (Number(b.alokasiJp) || 0), 0);
        pages.push(`
          <section class="supervisi-page">
            ${kopSurat(meta)}
            <div class="doc-title">
              <h2>Program Tahunan (PROTA)</h2>
              <p>${escapeHtml(activeMapel.namaMapel)} · Kelas ${escapeHtml(activeMapel.kelas)} · Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')}</p>
            </div>
            <table class="doc-table doc-table-compact">
              <thead>
                <tr><th style="width:32px">No</th><th style="width:44px">Smt</th><th style="width:82px">Jenis</th><th style="width:70px">Kode TP</th><th>Uraian Tujuan Pembelajaran / Kegiatan</th><th style="width:48px">JP</th><th>Keterangan</th></tr>
              </thead>
              <tbody>
                ${protas
                  .map((p, i) => {
                    const tp = tpMap.get(p.tpId);
                    return `
                      <tr>
                        <td class="num">${i + 1}</td>
                        <td class="num">${escapeHtml(p.semester)}</td>
                        <td class="num">${escapeHtml(p.jenisBaris)}</td>
                        <td class="num">${escapeHtml(tp?.kodeTp || '-')}</td>
                        <td>${escapeHtml(p.labelKegiatan)}</td>
                        <td class="num"><strong>${escapeHtml(p.alokasiJp)}</strong></td>
                        <td>${escapeHtml(p.keterangan || '-')}</td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
              <tfoot>
                <tr><td colspan="5" class="text-right">TOTAL JAM PELAJARAN PROTA</td><td class="num">${sumJp}</td><td></td></tr>
              </tfoot>
            </table>
            ${blokTtd(meta, { tanggal: tglOpt })}
          </section>
        `);
      }
    }

    // 7. PROMES
    if (cfg.sections.promes) {
      const ta = meta.tahunAjaran || '2025/2026';
      const protaMap = new Map((state.prota || []).filter((p) => !p.isDeleted).map((p) => [p.id, p]));
      const tpMap = new Map((state.cpTpAtp || []).filter((t) => !t.isDeleted).map((t) => [t.id, t]));
      for (const sem of sems) {
        const promesRows = (state.promes || [])
          .filter((r) => !r.isDeleted && r.mapelId === activeMapel.id && String(r.semester) === sem)
          .sort((a, b) => Number(a.urutan) - Number(b.urutan));
        if (!promesRows.length) continue;
        const ape = (state.ape || []).find(
          (r) => !r.isDeleted && r.mapelId === activeMapel.id && String(r.semester) === sem
        );
        const months = getSemesterMonths(ape, sem, ta);
        pages.push(`
          <section class="supervisi-page">
            ${kopSurat(meta)}
            <div class="doc-title">
              <h2>Program Semester (PROMES) — Semester ${sem === '1' ? '1 (Ganjil)' : '2 (Genap)'}</h2>
              <p>${escapeHtml(activeMapel.namaMapel)} · Kelas ${escapeHtml(activeMapel.kelas)} · Tahun Ajaran ${escapeHtml(ta)}</p>
            </div>
            <table class="doc-table doc-table-compact">
              <thead>
                <tr>
                  <th style="width:28px">No</th>
                  <th>TP / Kegiatan Pembelajaran</th>
                  <th style="width:42px">JP</th>
                  ${months.map((m) => `<th>${escapeHtml(m.namaBulan.slice(0, 3))} (P1–P${m.jumlahPekan})</th>`).join('')}
                </tr>
              </thead>
              <tbody>
                ${promesRows
                  .map((r, i) => {
                    const p = protaMap.get(r.protaId);
                    const tp = tpMap.get(r.tpId);
                    const dist = normalizeDistribusiMap(months, r.distribusiPekanJson);
                    const label = tp ? `[${tp.kodeTp}] ${tp.lingkupMateri}` : p?.labelKegiatan || r.catatan || '-';
                    return `
                      <tr>
                        <td class="num">${i + 1}</td>
                        <td>${escapeHtml(label)}</td>
                        <td class="num"><strong>${escapeHtml(r.totalJpTarget)}</strong></td>
                        ${months
                          .map((m) => {
                            const wks = (dist[m.ym] || []).slice(0, m.jumlahPekan);
                            const activeWks = wks
                              .map((v, wi) => (Number(v) > 0 ? `M${wi + 1}:${v}` : ''))
                              .filter(Boolean)
                              .join(', ');
                            return `<td class="num">${escapeHtml(activeWks || '-')}</td>`;
                          })
                          .join('')}
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
            ${blokTtd(meta, { tanggal: tglOpt })}
          </section>
        `);
      }
    }

    // 8. KKTP
    if (cfg.sections.kktp) {
      const tpMap = new Map(
        (state.cpTpAtp || [])
          .filter((t) => !t.isDeleted && t.mapelId === activeMapel.id && sems.includes(String(t.semester)))
          .map((t) => [t.id, t])
      );
      const kktps = (state.kktp || [])
        .filter((k) => !k.isDeleted && k.mapelId === activeMapel.id && tpMap.has(k.tpId))
        .sort((a, b) => {
          const ta = tpMap.get(a.tpId);
          const tb = tpMap.get(b.tpId);
          return Number(ta?.semester || 0) - Number(tb?.semester || 0) || Number(ta?.urutan || 0) - Number(tb?.urutan || 0);
        });
      if (kktps.length) {
        pages.push(`
          <section class="supervisi-page">
            ${kopSurat(meta)}
            <div class="doc-title">
              <h2>Kriteria Ketercapaian Tujuan Pembelajaran (KKTP)</h2>
              <p>${escapeHtml(activeMapel.namaMapel)} · Kelas ${escapeHtml(activeMapel.kelas)} · Tahun Ajaran ${escapeHtml(meta.tahunAjaran || '-')}</p>
            </div>
            <table class="doc-table doc-table-compact">
              <thead>
                <tr>
                  <th style="width:28px">No</th>
                  <th style="width:66px">Kode TP</th>
                  <th style="width:24%">Tujuan Pembelajaran</th>
                  <th style="width:74px">Pendekatan</th>
                  <th>Indikator / Rubrik Ketercapaian (Cakap &amp; Mahir)</th>
                  <th style="width:52px">Tuntas</th>
                </tr>
              </thead>
              <tbody>
                ${kktps
                  .map((k, i) => {
                    const tp = tpMap.get(k.tpId);
                    let detail = '-';
                    if (k.pendekatan === 'rubrik') {
                      const rub = parseJson(k.rubrikKriteriaJson, []);
                      detail = rub.map((r) => `${r.aspek}: Cakap (${r.cakap || '-'}) · Mahir (${r.mahir || '-'})`).join('; ');
                    } else if (k.pendekatan === 'interval') {
                      const intv = parseJson(k.skalaIntervalJson, []);
                      detail = intv.map((x) => `${x.min}–${x.max}%: ${x.label}`).join(' | ');
                    } else {
                      const desk = parseJson(k.deskripsiKriteriaJson, []);
                      detail = desk
                        .map((d) =>
                          d && typeof d === 'object'
                            ? `${d.kriteria || d.indikator || '-'} (${d.memadai !== false ? 'Memadai' : 'Perlu Bimbingan'})`
                            : String(d || '-')
                        )
                        .join('; ');
                    }
                    return `
                      <tr>
                        <td class="num">${i + 1}</td>
                        <td class="num"><strong>${escapeHtml(tp?.kodeTp || '-')}</strong></td>
                        <td>${escapeHtml(tp?.lingkupMateri || '-')}</td>
                        <td class="num">${escapeHtml(k.pendekatan)}</td>
                        <td>${escapeHtml(detail)}</td>
                        <td class="num">${escapeHtml(k.batasTuntas || 75)}%</td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
            </table>
            ${blokTtd(meta, { tanggal: tglOpt })}
          </section>
        `);
      }
    }

    // 9. MODUL AJAR / RPM PEMBELAJARAN MENDALAM
    if (cfg.sections.modul) {
      const allMods = (state.modulAjar || []).filter(
        (m) => !m.isDeleted && m.mapelId === activeMapel.id && sems.includes(String(m.semester))
      );
      const selectedMods =
        cfg.modulMode === 'all'
          ? allMods
          : sems.map((s) => allMods.find((m) => String(m.semester) === s)).filter(Boolean);
      const allTps = (state.cpTpAtp || []).filter((t) => !t.isDeleted && t.mapelId === activeMapel.id);

      for (const modul of selectedMods) {
        const tpIds = parseJson(modul.tpIdsJson, []);
        const linkedTps = allTps.filter((t) => tpIds.includes(t.id));
        const ident = parseJson(modul.identifikasiJson, {});
        const desain = parseJson(modul.desainJson, {});
        const peng = parseJson(modul.pengalamanBelajarJson, {});
        const as = parseJson(modul.asesmenJson, {});
        const dif = parseJson(modul.diferensiasiJson, {});
        const semLabel = String(modul.semester) === '2' ? '2 (Genap)' : '1 (Ganjil)';

        pages.push(`
          <section class="supervisi-page">
            ${kopSurat(meta)}
            <div class="doc-title">
              <h2>Rencana Pembelajaran Mendalam (Modul Ajar / RPM)</h2>
              <p>${escapeHtml(modul.judulModul)} · Semester ${semLabel}</p>
            </div>
            <table class="doc-meta-table">
              <tr><td style="width:22%">Mata Pelajaran</td><td style="width:10px">:</td><td><strong>${escapeHtml(activeMapel.namaMapel)}</strong></td><td style="width:20%">Pertemuan / JP</td><td style="width:10px">:</td><td>Ke-${escapeHtml(modul.pertemuanKe || '1')} (${escapeHtml(modul.alokasiJp || 2)} JP)</td></tr>
              <tr><td>Model Pedagogis</td><td>:</td><td>${escapeHtml(desain.modelPembelajaran || '-')}</td><td>Dimensi Profil</td><td>:</td><td>${escapeHtml((ident.dimensiProfil || []).join(', ') || '-')}</td></tr>
            </table>
            <table class="doc-table doc-table-compact">
              <tbody>
                <tr><td style="width:24%"><strong>Tujuan Pembelajaran</strong></td><td>${linkedTps.map((t) => `[${escapeHtml(t.kodeTp)}] ${escapeHtml(t.rumusanTp)}`).join('<br/>') || '-'}</td></tr>
                <tr><td><strong>Sumber Ajar &amp; Bahan Eksplorasi</strong></td><td>${multilineHtml(desain.sumberAjar || 'Belum disusun.')}</td></tr>
                <tr><td><strong>Identifikasi Kesiapan</strong></td><td>${multilineHtml(ident.kesiapanPesertaDidik)}</td></tr>
                <tr><td><strong>Kegiatan Awal</strong></td><td>${multilineHtml(peng.kegiatanAwal)}</td></tr>
                <tr><td><strong>Inti 1 — Memahami</strong></td><td>${multilineHtml(peng.memahami)}</td></tr>
                <tr><td><strong>Inti 2 — Mengaplikasi</strong></td><td>${multilineHtml(peng.mengaplikasi)}</td></tr>
                <tr><td><strong>Inti 3 — Merefleksi</strong></td><td>${multilineHtml(peng.merefleksi)}</td></tr>
                <tr><td><strong>Kegiatan Penutup</strong></td><td>${multilineHtml(peng.kegiatanPenutup)}</td></tr>
                <tr><td><strong>Asesmen &amp; Diferensiasi</strong></td><td><strong>Awal:</strong> ${escapeHtml(as.awal || '-')}<br/><strong>Proses:</strong> ${escapeHtml(as.proses || '-')}<br/><strong>Akhir:</strong> ${escapeHtml(as.akhir || '-')}<br/><strong>Remedial/Pengayaan:</strong> ${escapeHtml(dif.remedial || '-')} / ${escapeHtml(dif.pengayaan || '-')}</td></tr>
              </tbody>
            </table>
            ${blokTtd(meta, { tanggal: tglOpt })}
          </section>
        `);
      }
    }

    // 10. LKPD
    if (cfg.sections.lkpd) {
      const modSemMap = new Map((state.modulAjar || []).filter((m) => !m.isDeleted).map((m) => [m.id, String(m.semester)]));
      const tpSemMap = new Map((state.cpTpAtp || []).filter((t) => !t.isDeleted).map((t) => [t.id, String(t.semester)]));
      const getLkpdSem = (l) => modSemMap.get(l.modulId) || tpSemMap.get(l.tpId) || '1';
      const lkpds = (state.lkpd || []).filter(
        (l) => !l.isDeleted && l.mapelId === activeMapel.id && sems.includes(getLkpdSem(l))
      );
      const selectedLkpds =
        cfg.modulMode === 'all'
          ? lkpds
          : sems.map((s) => lkpds.find((l) => getLkpdSem(l) === s)).filter(Boolean);
      for (const lkpd of selectedLkpds) {
        const acts = parseJson(lkpd.aktivitasJson, []);
        pages.push(`
          <section class="supervisi-page">
            ${kopSurat(meta)}
            <div class="doc-title">
              <h2>Lembar Kerja Peserta Didik (LKPD)</h2>
              <p>${escapeHtml(lkpd.judulLkpd)} · ${escapeHtml(lkpd.tipeKerja || 'Kelompok')} (${escapeHtml(lkpd.alokasiMenit || 90)} Menit)</p>
            </div>
            ${renderStimulusBlockHtml(lkpd.stimulus)}
            <table class="doc-table doc-table-compact">
              <thead>
                <tr><th style="width:32px">No</th><th style="width:110px">Tahap PM</th><th>Instruksi Aktivitas Siswa</th><th style="width:110px">Format Produk</th><th style="width:48px">Skor</th></tr>
              </thead>
              <tbody>
                ${acts
                  .map(
                    (a, i) => `
                      <tr>
                        <td class="num">${escapeHtml(a.nomor || i + 1)}</td>
                        <td class="num"><strong>${escapeHtml(a.tahap || '-')}</strong></td>
                        <td>${formatAcademicHtml(a.instruksi)}</td>
                        <td class="num">${escapeHtml(a.formatJawaban || '-')}</td>
                        <td class="num">${escapeHtml(a.skorMaks || 0)}</td>
                      </tr>
                    `
                  )
                  .join('')}
              </tbody>
            </table>
            ${blokTtd(meta, { tanggal: tglOpt })}
          </section>
        `);
      }
    }

    // 11. ASESMEN (KISI-KISI + RINGKASAN NASKAH & KUNCI)
    if (cfg.sections.asesmen) {
      const pakets = (state.asesmen || []).filter(
        (a) => !a.isDeleted && a.mapelId === activeMapel.id && sems.includes(String(a.semester))
      );
      const selectedPakets =
        cfg.modulMode === 'all'
          ? pakets
          : sems.map((s) => pakets.find((p) => String(p.semester) === s)).filter(Boolean);
      const tpMap = new Map((state.cpTpAtp || []).filter((t) => !t.isDeleted).map((t) => [t.id, t]));

      for (const paket of selectedPakets) {
        const soals = (state.asesmenSoal || [])
          .filter((s) => !s.isDeleted && s.asesmenId === paket.id)
          .sort((a, b) => Number(a.nomorUrut || 0) - Number(b.nomorUrut || 0));
        const totalSkor = soals.reduce((a, s) => a + (Number(s.skorMaks) || 0), 0);

        pages.push(`
          <section class="supervisi-page">
            ${kopSurat(meta)}
            <div class="doc-title">
              <h2>Kisi-Kisi &amp; Instrumen Asesmen (${escapeHtml(paket.jenisAsesmen)})</h2>
              <p>${escapeHtml(paket.judulPaket)} · Semester ${escapeHtml(paket.semester)} · Total Skor: ${totalSkor} Poin</p>
            </div>
            <table class="doc-table doc-table-compact">
              <thead>
                <tr>
                  <th style="width:28px">No</th>
                  <th style="width:68px">TP &amp; KKO</th>
                  <th>Indikator &amp; Pokok Pertanyaan</th>
                  <th style="width:68px">Bentuk</th>
                  <th style="width:82px">Alignment</th>
                  <th style="width:64px">Kunci</th>
                  <th style="width:38px">Skor</th>
                </tr>
              </thead>
              <tbody>
                ${soals
                  .map((s) => {
                    const tp = tpMap.get(s.tpId);
                    const bl = tp ? klasifikasiBloomTp(tp) : null;
                    const al = cekKeselarasanSoal(s, tp || null);
                    return `
                      <tr>
                        <td class="num">${escapeHtml(s.nomorUrut)}</td>
                        <td class="num"><strong>${escapeHtml(tp?.kodeTp || '-')}</strong><br/><small>${bl ? bl.level : '-'}</small></td>
                        <td>
                          ${s.indikatorSoal ? `<div><em>${escapeHtml(s.indikatorSoal)}</em></div>` : ''}
                          ${unpackStimulus(s.stimulus).imageDataUrl ? `<div><small>[+Gambar Stimulus${unpackStimulus(s.stimulus).imageCaption ? `: ${escapeHtml(unpackStimulus(s.stimulus).imageCaption)}` : ''}]</small></div>` : ''}
                          <div>${formatAcademicHtml(s.pertanyaan)}</div>
                        </td>
                        <td class="num">${escapeHtml(s.bentukSoal)}</td>
                        <td class="num">${escapeHtml(s.levelKognitif || 'L2')}<br/><small>${escapeHtml(al.status === 'selaras' ? 'Selaras' : al.status === 'over' ? 'Pengayaan' : 'Periksa')}</small></td>
                        <td class="num"><strong>${escapeHtml(String(s.kunciJawaban || '-').slice(0, 24))}</strong></td>
                        <td class="num">${escapeHtml(s.skorMaks)}</td>
                      </tr>
                    `;
                  })
                  .join('')}
              </tbody>
              <tfoot>
                <tr><td colspan="6" class="text-right">TOTAL SKOR MAKSIMAL</td><td class="num">${totalSkor}</td></tr>
              </tfoot>
            </table>
            ${blokTtd(meta, { tanggal: tglOpt })}
          </section>
        `);
      }
    }

    if (!pages.length) {
      return `
        <div class="doc-title">
          <h2>Bundel Supervisi Belum Memuat Komponen</h2>
          <p>Centang minimal satu komponen dokumen pada panel tengah untuk melihat pratinjau bundel.</p>
        </div>
      `;
    }

    return pages.join('\n');
  }
};
