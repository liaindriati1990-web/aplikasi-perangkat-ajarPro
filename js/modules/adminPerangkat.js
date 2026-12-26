import { NAV_PERANGKAT } from '../config.js';
import { list, setActiveMapelId } from '../store.js';
import { escapeHtml } from '../ui.js';
import supervisiMod from './supervisi.js';

const DOC_MODULE_DESCS = {
  ape: 'Analisis pekan efektif dan alokasi jam intrakurikuler.',
  cptpatp: 'Capaian, tujuan, dan alur tujuan pembelajaran.',
  prota: 'Distribusi alokasi waktu pembelajaran satu tahun ajaran.',
  promes: 'Pemetaan pekan efektif pembelajaran per semester.',
  kktp: 'Kriteria ketercapaian tujuan pembelajaran dan tindak lanjut.',
  modul: 'Penyusunan dan pencetakan modul ajar terstruktur.',
  lkpd: 'Lembar kerja peserta didik siap cetak dan ekspor.',
  asesmen: 'Kisi-kisi, butir soal, kunci jawaban, dan skrip formulir.',
  supervisi: 'Bundel lengkap seluruh perangkat untuk keperluan supervisi.'
};

const DOC_ACCENTS = {
  ape: 'accent-blue',
  cptpatp: 'accent-indigo',
  prota: 'accent-sky',
  promes: 'accent-teal',
  kktp: 'accent-emerald',
  modul: 'accent-violet',
  lkpd: 'accent-amber',
  asesmen: 'accent-rose',
  supervisi: 'accent-blue'
};

export const DOC_ITEMS = NAV_PERANGKAT;

let pendingDocId = '';
let selectedGuruId = '';
let selectedMapelId = '';

export function getSelectedAdminGuruId() {
  return selectedGuruId;
}

export function setSelectedAdminGuruId(id) {
  selectedGuruId = String(id || '');
}

export function clearPendingAdminDoc() {
  pendingDocId = '';
}

function renderListView(container, { gurus, allMapels, rerender }) {
  const activeMapels = allMapels.filter((m) => m.status !== 'Arsip');
  container.innerHTML = `
    <div class="workspace-header">
      <div>
        <h1 class="workspace-title">Perangkat Ajar</h1>
        <p class="workspace-subtitle">Pilih jenis dokumen, lalu tentukan guru dan mata pelajaran yang akan dicetak.</p>
      </div>
      <div class="workspace-actions">
        <span class="badge badge-info">${gurus.length} Guru · ${activeMapels.length} Mapel</span>
      </div>
    </div>

    <div class="doc-menu-grid">
      ${DOC_ITEMS.map(
        (item, idx) => `
          <button
            type="button"
            class="doc-menu-card ${DOC_ACCENTS[item.id] || 'accent-blue'}"
            data-ap-pick="${escapeHtml(item.id)}"
            style="--stagger:${idx}"
          >
            <div class="doc-menu-top">
              <span class="doc-icon-badge" aria-hidden="true">${item.icon}</span>
              <span class="doc-menu-num">0${idx + 1}</span>
            </div>
            <div class="doc-menu-body">
              <strong class="doc-menu-title">${escapeHtml(item.label)}</strong>
              <p class="doc-menu-desc">${escapeHtml(DOC_MODULE_DESCS[item.id] || '')}</p>
            </div>
            <div class="doc-menu-foot">
              <span>Pilih Guru &amp; Mapel</span>
              <span class="doc-menu-arrow" aria-hidden="true">→</span>
            </div>
          </button>
        `
      ).join('')}
    </div>
  `;

  container.querySelectorAll('[data-ap-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pendingDocId = btn.dataset.apPick;
      rerender();
    });
  });
}

function renderPickerStep(container, { targetItem, gurus, allMapels, navigate, rerender }) {
  const activeGurus = gurus.filter((g) => g.status !== 'Nonaktif');
  if (selectedGuruId && !activeGurus.some((g) => g.id === selectedGuruId)) {
    selectedGuruId = '';
    selectedMapelId = '';
  }

  const guruMapels = selectedGuruId
    ? allMapels.filter((m) => m.status !== 'Arsip' && String(m.guruId || '') === String(selectedGuruId))
    : [];

  if (selectedMapelId && !guruMapels.some((m) => m.id === selectedMapelId)) {
    selectedMapelId = guruMapels[0]?.id || '';
  }
  if (!selectedMapelId && guruMapels.length === 1) {
    selectedMapelId = guruMapels[0].id;
  }

  const pickedGuru = activeGurus.find((g) => g.id === selectedGuruId) || null;
  const ready = Boolean(selectedGuruId && selectedMapelId);

  container.innerHTML = `
    <div class="workspace-header">
      <div>
        <h1 class="workspace-title" style="display:flex;align-items:center;gap:10px">
          <span class="doc-icon-badge ${DOC_ACCENTS[targetItem.id] || 'accent-blue'}" aria-hidden="true">${targetItem.icon}</span>
          <span>${escapeHtml(targetItem.label)}</span>
        </h1>
        <p class="workspace-subtitle">${escapeHtml(DOC_MODULE_DESCS[targetItem.id] || '')}</p>
      </div>
      <div class="workspace-actions">
        <button type="button" class="btn btn-light btn-sm" id="apBackList">← Kembali</button>
      </div>
    </div>

    <div class="card doc-picker-card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Pilih Sasaran Dokumen</h3>
          <p class="card-subtitle">Tentukan guru pengampu dan mata pelajaran sebelum membuka dokumen.</p>
        </div>
      </div>

      <div class="field">
        <label for="apPickGuru">1. Guru Pengampu <span class="req">*</span></label>
        <select class="select" id="apPickGuru">
          <option value="">— Pilih Guru —</option>
          ${activeGurus
            .map((g) => {
              const cnt = allMapels.filter((m) => m.status !== 'Arsip' && String(m.guruId || '') === String(g.id)).length;
              return `<option value="${escapeHtml(g.id)}" ${selectedGuruId === g.id ? 'selected' : ''}>${escapeHtml(g.nama)} (${escapeHtml(g.nip || g.id)}) · ${cnt} Mapel</option>`;
            })
            .join('')}
        </select>
      </div>

      <div class="field">
        <label for="apPickMapel">2. Mata Pelajaran <span class="req">*</span></label>
        <select class="select" id="apPickMapel" ${!selectedGuruId || !guruMapels.length ? 'disabled' : ''}>
          ${
            !selectedGuruId
              ? '<option value="">— Pilih guru terlebih dahulu —</option>'
              : !guruMapels.length
                ? '<option value="">— Belum ada mata pelajaran —</option>'
                : `<option value="">— Pilih Mata Pelajaran —</option>` +
                  guruMapels
                    .map(
                      (m) =>
                        `<option value="${escapeHtml(m.id)}" ${selectedMapelId === m.id ? 'selected' : ''}>${escapeHtml(m.namaMapel)} · Fase ${escapeHtml(m.fase)} Kelas ${escapeHtml(m.kelas)} (${escapeHtml(m.jpPerMinggu)} JP)</option>`
                    )
                    .join('')
          }
        </select>
      </div>

      ${
        selectedGuruId && !guruMapels.length
          ? `
            <div class="alert alert-warn" style="margin-bottom:14px">
              <div><strong>${escapeHtml(pickedGuru?.nama || '')}</strong> belum mengampu mata pelajaran. Atur melalui menu <strong>Guru</strong>.</div>
              <button type="button" class="btn btn-soft btn-xs" id="apGoKelolaGuru">Buka Menu Guru</button>
            </div>
          `
          : ''
      }

      <div class="wizard-footer" style="margin-top:16px;padding-top:12px">
        <button type="button" class="btn btn-light btn-sm" id="apCancelPick">Batal</button>
        <button type="button" class="btn" id="apProceedBtn" ${ready ? '' : 'disabled'}>
          Buka Dokumen →
        </button>
      </div>
    </div>
  `;

  container.querySelector('#apBackList')?.addEventListener('click', () => {
    pendingDocId = '';
    rerender();
  });
  container.querySelector('#apCancelPick')?.addEventListener('click', () => {
    pendingDocId = '';
    rerender();
  });
  container.querySelector('#apGoKelolaGuru')?.addEventListener('click', () => navigate('admin-guru'));

  container.querySelector('#apPickGuru')?.addEventListener('change', (e) => {
    selectedGuruId = e.target.value;
    selectedMapelId = '';
    rerender();
  });

  container.querySelector('#apPickMapel')?.addEventListener('change', (e) => {
    selectedMapelId = e.target.value;
    const goBtn = container.querySelector('#apProceedBtn');
    if (goBtn) goBtn.disabled = !(selectedGuruId && selectedMapelId);
  });

  container.querySelector('#apProceedBtn')?.addEventListener('click', () => {
    if (!selectedGuruId || !selectedMapelId) return;
    setActiveMapelId(selectedMapelId);
    const dest = targetItem.id;
    pendingDocId = '';
    navigate(dest);
  });
}

export default {
  id: 'admin-perangkat',
  title: 'Perangkat Ajar',
  orientasi: 'portrait',
  emptyPreviewTitle: 'Pratinjau Perangkat Ajar',
  emptyPreviewText: 'Pilih jenis dokumen, guru, dan mata pelajaran untuk menampilkan pratinjau cetak.',

  render(container, { navigate, rerender }) {
    const gurus = list('guru');
    const allMapels = list('mapel', { unscoped: true });
    const targetItem = pendingDocId ? DOC_ITEMS.find((i) => i.id === pendingDocId) : null;

    if (targetItem) {
      renderPickerStep(container, { targetItem, gurus, allMapels, navigate, rerender });
      return;
    }

    renderListView(container, { gurus, allMapels, rerender });
  },

  renderDoc(state) {
    if (!pendingDocId && selectedMapelId) {
      return supervisiMod.renderDoc(state);
    }
    return null;
  }
};
