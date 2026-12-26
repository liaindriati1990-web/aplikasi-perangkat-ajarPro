import { PAPER_SIZES } from './config.js';
import { getActiveMapelId, getEffectiveMeta, getMeta, getState, getUi, setUi } from './store.js';
import { escapeHtml, formatTanggal } from './ui.js';

const DEFAULT_CONFIG = {
  moduleId: 'dashboard',
  docHtml: null,
  rawPaper: false,
  defaultOrientasi: '',
  emptyTitle: 'Pratinjau Dokumen',
  emptyText: 'Pilih modul perangkat untuk melihat tampilan kertas siap cetak.'
};

let currentConfig = { ...DEFAULT_CONFIG };
let zoomAuto = true;
let resizeBound = false;
let previewObserver = null;
let lastRenderedModuleId = null;

function isSafeImageDataUrl(url) {
  return typeof url === 'string' && /^data:image\/(?:png|jpeg|jpg|webp|gif|svg\+xml);/i.test(url.trim());
}

export function kopSurat(meta = {}) {
  const logoLeft = isSafeImageDataUrl(meta.logoInstansi)
    ? `<img src="${escapeHtml(meta.logoInstansi)}" alt="Logo Instansi" />`
    : '';
  const logoRight = isSafeImageDataUrl(meta.logoSekolah)
    ? `<img src="${escapeHtml(meta.logoSekolah)}" alt="Logo Sekolah" />`
    : '';

  const contacts = [
    meta.alamat,
    meta.telepon ? `Telp. ${meta.telepon}` : '',
    meta.email ? `Email: ${meta.email}` : '',
    meta.website
  ].filter(Boolean).map(escapeHtml).join(' · ');

  return `
    <header class="kop-surat">
      <div class="kop-logo">${logoLeft}</div>
      <div class="kop-text">
        ${meta.instansi ? `<div class="kop-instansi">${escapeHtml(meta.instansi)}</div>` : ''}
        <div class="kop-sekolah">${escapeHtml(meta.namaSekolah || 'NAMA SEKOLAH')}</div>
        ${contacts ? `<div class="kop-detail">${contacts}</div>` : ''}
        ${meta.npsn ? `<div class="kop-detail">NPSN: ${escapeHtml(meta.npsn)}</div>` : ''}
      </div>
      <div class="kop-logo">${logoRight}</div>
    </header>
  `;
}

export function blokTtd(meta = {}, opts = {}) {
  const kota = meta.kotaTtd || '.................';
  const tanggal = opts.tanggal || formatTanggal(new Date());
  const nipKepsek = meta.nipKepsek ? `NIP. ${escapeHtml(meta.nipKepsek)}` : 'NIP. .................................';
  const nipGuru = meta.nipGuru ? `NIP. ${escapeHtml(meta.nipGuru)}` : 'NIP. .................................';

  return `
    <section class="ttd-block">
      <div class="ttd-col">
        <div>Mengetahui,</div>
        <div>Kepala Sekolah</div>
        <div class="ttd-space"></div>
        <div class="ttd-name">${escapeHtml(meta.namaKepsek || '....................................')}</div>
        <div>${nipKepsek}</div>
      </div>
      <div class="ttd-col">
        <div>${escapeHtml(kota)}, ${escapeHtml(tanggal)}</div>
        <div>Guru Mata Pelajaran</div>
        <div class="ttd-space"></div>
        <div class="ttd-name">${escapeHtml(meta.namaGuru || '....................................')}</div>
        <div>${nipGuru}</div>
      </div>
    </section>
  `;
}

function getActivePaperSettings(moduleId, defaultOrientasi) {
  const meta = getMeta();
  const ui = getUi();
  const paperKey = ui.paperByModule?.[moduleId] || meta.ukuranKertas || 'A4';
  const orientasi = ui.orientasiByModule?.[moduleId] || defaultOrientasi || meta.orientasi || 'portrait';
  return { paperKey, orientasi };
}

export function applyPageStyle(paperKey, orientasi) {
  const spec = PAPER_SIZES[paperKey] || PAPER_SIZES.A4;
  const w = orientasi === 'landscape' ? spec.h : spec.w;
  const h = orientasi === 'landscape' ? spec.w : spec.h;
  const styleEl = document.getElementById('pageStyle');
  if (styleEl) {
    styleEl.textContent = `@page { size: ${w}mm ${h}mm; margin: 12mm; }`;
  }
  return { w, h };
}

function updateScale() {
  const scroll = document.getElementById('previewScroll');
  const wrap = document.getElementById('previewScaleWrap');
  const paper = document.getElementById('previewPaper');
  if (!scroll || !wrap || !paper) return;

  if (!zoomAuto) {
    paper.style.transform = 'none';
    paper.style.transformOrigin = 'top left';
    wrap.style.width = '';
    wrap.style.height = '';
    return;
  }

  const availW = Math.max(220, scroll.clientWidth - 34);
  const paperRect = paper.offsetWidth;
  if (!paperRect) return;

  const scale = Math.min(1, availW / paperRect);
  paper.style.transformOrigin = 'top left';
  paper.style.transform = `scale(${scale.toFixed(4)})`;
  wrap.style.width = `${Math.ceil(paperRect * scale)}px`;
  wrap.style.height = `${Math.ceil(paper.offsetHeight * scale)}px`;
}

export function renderPreview(config) {
  currentConfig = { ...DEFAULT_CONFIG, ...(config || {}) };
  const pane = document.getElementById('previewPane');
  if (!pane) return;

  if (!resizeBound) {
    resizeBound = true;
    window.addEventListener('resize', () => updateScale());
  }

  const prevScrollEl = document.getElementById('previewScroll');
  const sameModule = prevScrollEl && lastRenderedModuleId === currentConfig.moduleId;
  const savedScrollTop = sameModule ? prevScrollEl.scrollTop : 0;
  const savedScrollLeft = sameModule ? prevScrollEl.scrollLeft : 0;

  const { moduleId, docHtml, defaultOrientasi, emptyTitle, emptyText, rawPaper } = currentConfig;
  const meta = moduleId.startsWith('admin-')
    ? getMeta()
    : getEffectiveMeta(getActiveMapelId(), getState());
  const ui = getUi();
  const isWide = Boolean(ui.previewWide);
  const { paperKey, orientasi } = getActivePaperSettings(moduleId, defaultOrientasi);
  const { w, h } = applyPageStyle(paperKey, orientasi);

  const appEl = document.getElementById('app');
  if (appEl) {
    appEl.classList.toggle('preview-wide', isWide);
  }

  if (previewObserver) {
    previewObserver.disconnect();
    previewObserver = null;
  }

  pane.innerHTML = `
    <div class="preview-toolbar">
      <div class="preview-controls">
        <div class="tabs" role="group" aria-label="Ukuran kertas">
          <button type="button" class="tab-btn ${paperKey === 'A4' ? 'active' : ''}" data-paper="A4">A4</button>
          <button type="button" class="tab-btn ${paperKey === 'F4' ? 'active' : ''}" data-paper="F4">F4</button>
        </div>
        <div class="tabs" role="group" aria-label="Orientasi kertas">
          <button type="button" class="tab-btn ${orientasi === 'portrait' ? 'active' : ''}" data-orientasi="portrait">Portrait</button>
          <button type="button" class="tab-btn ${orientasi === 'landscape' ? 'active' : ''}" data-orientasi="landscape">Landscape</button>
        </div>
        <button type="button" class="btn btn-light btn-sm" id="btnZoomMode" title="Ubah skala pratinjau">
          ${zoomAuto ? 'Sesuai Layar' : '100%'}
        </button>
        <button type="button" class="btn btn-light btn-sm hide-mobile" id="btnPreviewWidth" title="Ubah proporsi lebar panel pratinjau">
          ${isWide ? '⇔ Ringkas' : '⇔ Lebarkan'}
        </button>
      </div>
      <div class="preview-controls">
        <button type="button" class="btn btn-sm" id="btnPrintDoc" ${docHtml ? '' : 'disabled'}>
          🖨 Cetak / PDF
        </button>
      </div>
    </div>
    <div class="preview-scroll" id="previewScroll">
      ${
        docHtml
          ? `<div class="preview-scale-wrap" id="previewScaleWrap">
              <article class="paper ${rawPaper ? 'paper-bundle' : ''}" id="previewPaper" style="--paper-w:${w}mm;--paper-h:${h}mm;">
                ${rawPaper ? docHtml : `${kopSurat(meta)}${docHtml}${blokTtd(meta)}`}
              </article>
            </div>`
          : `<div class="preview-empty">
              <h3>${escapeHtml(emptyTitle)}</h3>
              <p>${escapeHtml(emptyText)}</p>
            </div>`
      }
    </div>
  `;

  lastRenderedModuleId = moduleId;

  pane.querySelectorAll('[data-paper]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const curUi = getUi();
      setUi({
        paperByModule: { ...(curUi.paperByModule || {}), [moduleId]: btn.dataset.paper }
      });
    });
  });

  pane.querySelectorAll('[data-orientasi]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const curUi = getUi();
      setUi({
        orientasiByModule: { ...(curUi.orientasiByModule || {}), [moduleId]: btn.dataset.orientasi }
      });
    });
  });

  pane.querySelector('#btnZoomMode')?.addEventListener('click', () => {
    zoomAuto = !zoomAuto;
    renderPreview(currentConfig);
  });

  pane.querySelector('#btnPreviewWidth')?.addEventListener('click', () => {
    const cur = Boolean(getUi()?.previewWide);
    setUi({ previewWide: !cur });
    setTimeout(() => updateScale(), 180);
  });

  pane.querySelector('#btnPrintDoc')?.addEventListener('click', () => {
    applyPageStyle(paperKey, orientasi);
    window.print();
  });

  const nextScrollEl = document.getElementById('previewScroll');
  const nextPaperEl = document.getElementById('previewPaper');
  if (typeof ResizeObserver === 'function' && (nextScrollEl || nextPaperEl)) {
    previewObserver = new ResizeObserver(() => updateScale());
    if (nextScrollEl) previewObserver.observe(nextScrollEl);
    if (nextPaperEl) previewObserver.observe(nextPaperEl);
  }
  if (nextPaperEl) {
    nextPaperEl.addEventListener('load', () => updateScale(), true);
  }

  requestAnimationFrame(() => {
    updateScale();
    if (sameModule && nextScrollEl) {
      nextScrollEl.scrollTop = savedScrollTop;
      nextScrollEl.scrollLeft = savedScrollLeft;
    }
  });
}

export function refreshCurrentPreviewScale() {
  requestAnimationFrame(() => updateScale());
}
