import { getSession } from '../auth.js';
import { NAV_PERANGKAT } from '../config.js';
import { getActiveMapelId, list, setActiveMapelId } from '../store.js';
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

let pendingDocId = '';
let selectedMapelId = '';

function renderListView(container, { ses, myMapels, rerender }) {
  container.innerHTML = `
    <div class="workspace-header">
      <div>
        <h1 class="workspace-title">Perangkat Ajar</h1>
        <p class="workspace-subtitle">Pilih jenis dokumen yang akan disusun atau dicetak.</p>
      </div>
      <div class="workspace-actions">
        <span class="badge badge-info">${myMapels.length} Mapel</span>
      </div>
    </div>

    ${
      myMapels.length
        ? `
          <div class="doc-menu-grid">
            ${NAV_PERANGKAT.map(
              (item, idx) => `
                <button
                  type="button"
                  class="doc-menu-card ${DOC_ACCENTS[item.id] || 'accent-blue'}"
                  data-gp-pick="${escapeHtml(item.id)}"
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
                    <span>Pilih Kelas</span>
                    <span class="doc-menu-arrow" aria-hidden="true">→</span>
                  </div>
                </button>
              `
            ).join('')}
          </div>
        `
        : `
          <div class="card">
            <div class="empty-state">
              <h3>Belum Ada Mata Pelajaran</h3>
              <p>Hubungi Admin Sekolah untuk menugaskan mata pelajaran pada akun <code>${escapeHtml(ses?.nip || ses?.username || '')}</code>.</p>
            </div>
          </div>
        `
    }
  `;

  container.querySelectorAll('[data-gp-pick]').forEach((btn) => {
    btn.addEventListener('click', () => {
      pendingDocId = btn.dataset.gpPick;
      rerender();
    });
  });
}

function renderPickerStep(container, { targetItem, myMapels, navigate, rerender }) {
  const curActive = getActiveMapelId();
  if (!selectedMapelId || !myMapels.some((m) => m.id === selectedMapelId)) {
    selectedMapelId = myMapels.some((m) => m.id === curActive) ? curActive : myMapels[0]?.id || '';
  }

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
        <button type="button" class="btn btn-light btn-sm" id="gpBackList">← Kembali</button>
      </div>
    </div>

    <div class="card doc-picker-card">
      <div class="card-header">
        <div>
          <h3 class="card-title">Pilih Kelas &amp; Mata Pelajaran</h3>
          <p class="card-subtitle">Tentukan kelas dan mata pelajaran sebelum membuka dokumen.</p>
        </div>
      </div>

      <div class="field">
        <label for="gpPickMapel">Mata Pelajaran &amp; Kelas <span class="req">*</span></label>
        <select class="select" id="gpPickMapel" ${myMapels.length ? '' : 'disabled'}>
          ${
            myMapels.length
              ? myMapels
                  .map(
                    (m) =>
                      `<option value="${escapeHtml(m.id)}" ${selectedMapelId === m.id ? 'selected' : ''}>${escapeHtml(m.namaMapel)} · Fase ${escapeHtml(m.fase)} Kelas ${escapeHtml(m.kelas)} (${escapeHtml(m.jpPerMinggu)} JP)</option>`
                  )
                  .join('')
              : '<option value="">— Belum ada mata pelajaran —</option>'
          }
        </select>
      </div>

      <div class="wizard-footer" style="margin-top:16px;padding-top:12px">
        <button type="button" class="btn btn-light btn-sm" id="gpCancelPick">Batal</button>
        <button type="button" class="btn" id="gpProceedBtn" ${selectedMapelId ? '' : 'disabled'}>
          Buka Dokumen →
        </button>
      </div>
    </div>
  `;

  container.querySelector('#gpBackList')?.addEventListener('click', () => {
    pendingDocId = '';
    rerender();
  });
  container.querySelector('#gpCancelPick')?.addEventListener('click', () => {
    pendingDocId = '';
    rerender();
  });
  container.querySelector('#gpPickMapel')?.addEventListener('change', (e) => {
    selectedMapelId = e.target.value;
    const goBtn = container.querySelector('#gpProceedBtn');
    if (goBtn) goBtn.disabled = !selectedMapelId;
  });
  container.querySelector('#gpProceedBtn')?.addEventListener('click', () => {
    if (!selectedMapelId) return;
    setActiveMapelId(selectedMapelId);
    const dest = targetItem.id;
    pendingDocId = '';
    navigate(dest);
  });
}

export default {
  id: 'guru-perangkat',
  title: 'Perangkat Ajar',
  orientasi: 'portrait',
  emptyPreviewTitle: 'Pratinjau Perangkat Ajar',
  emptyPreviewText: 'Pilih jenis dokumen dan kelas yang diampu untuk menampilkan pratinjau cetak.',

  render(container, { navigate, rerender }) {
    const ses = getSession();
    const myMapels = list('mapel').filter((m) => m.status !== 'Arsip');
    const targetItem = pendingDocId ? NAV_PERANGKAT.find((i) => i.id === pendingDocId) : null;

    if (targetItem && myMapels.length) {
      renderPickerStep(container, { targetItem, myMapels, navigate, rerender });
      return;
    }
    pendingDocId = '';
    renderListView(container, { ses, myMapels, rerender });
  },

  renderDoc(state) {
    if (!pendingDocId && getActiveMapelId()) {
      return supervisiMod.renderDoc(state);
    }
    return null;
  }
};
