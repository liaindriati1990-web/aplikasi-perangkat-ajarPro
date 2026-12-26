import { escapeHtml, sanitizeSvgDataUrl, toast } from './ui.js';

const IMG_MARKER_START = '[[STIMULUS_IMG:';
const IMG_MARKER_END = ']]';

// Regex pendeteksi aksara Arab (Al-Qur'an, Hadis, Bahasa Arab, termasuk ligatur tunggal)
const ARABIC_CHAR_RE = /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/;
const ARABIC_RUN_RE = /([\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF](?:[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\s\u064B-\u065F\u0670\u06D6-\u06ED0-9٠-٩،؛؟۝۞﴿﴾ﷺﷻ]*[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u064B-\u065F\u0670﴿﴾ﷺﷻ])?)/g;

export const ACADEMIC_SYMBOLS = {
  math: {
    label: '∑ Matematika',
    items: [
      { sym: '±', tip: 'Plus-minus' },
      { sym: '×', tip: 'Kali' },
      { sym: '÷', tip: 'Bagi' },
      { sym: '≠', tip: 'Tidak sama dengan' },
      { sym: '≈', tip: 'Hampir sama dengan' },
      { sym: '≤', tip: 'Kurang dari atau sama dengan' },
      { sym: '≥', tip: 'Lebih dari atau sama dengan' },
      { sym: '∞', tip: 'Tak hingga' },
      { sym: '√', tip: 'Akar kuadrat' },
      { sym: '∛', tip: 'Akar pangkat tiga' },
      { sym: 'π', tip: 'Pi' },
      { sym: 'θ', tip: 'Theta / Sudut' },
      { sym: 'Δ', tip: 'Delta / Selisih' },
      { sym: '∑', tip: 'Sigma / Penjumlahan' },
      { sym: '∫', tip: 'Integral' },
      { sym: '∈', tip: 'Elemen dari' },
      { sym: '∉', tip: 'Bukan elemen' },
      { sym: '⊂', tip: 'Himpunan bagian' },
      { sym: '∪', tip: 'Gabungan' },
      { sym: '∩', tip: 'Irisan' },
      { sym: '⇒', tip: 'Implikasi' },
      { sym: '⇔', tip: 'Biimplikasi' },
      { sym: '°', tip: 'Derajat' },
      { sym: '²', tip: 'Pangkat 2' },
      { sym: '³', tip: 'Pangkat 3' },
      { sym: 'ⁿ', tip: 'Pangkat n' },
      { sym: '½', tip: 'Pecahan 1/2' },
      { sym: '¼', tip: 'Pecahan 1/4' }
    ]
  },
  science: {
    label: '⚗️ Sains & Kimia',
    items: [
      { sym: '→', tip: 'Reaksi searah' },
      { sym: '⇌', tip: 'Kesetimbangan kimia' },
      { sym: '↑', tip: 'Gas menguap' },
      { sym: '↓', tip: 'Endapan' },
      { sym: 'H₂O', tip: 'Air' },
      { sym: 'CO₂', tip: 'Karbon dioksida' },
      { sym: 'O₂', tip: 'Oksigen' },
      { sym: 'H⁺', tip: 'Ion Hidrogen' },
      { sym: 'OH⁻', tip: 'Ion Hidroksida' },
      { sym: 'SO₄²⁻', tip: 'Ion Sulfat' },
      { sym: 'e⁻', tip: 'Elektron' },
      { sym: 'λ', tip: 'Lambda (panjang gelombang)' },
      { sym: 'μ', tip: 'Mikro / Koefisien gesek' },
      { sym: 'Ω', tip: 'Ohm (hambatan listrik)' },
      { sym: 'α', tip: 'Alfa' },
      { sym: 'β', tip: 'Beta' },
      { sym: 'γ', tip: 'Gamma' },
      { sym: 'ρ', tip: 'Rho (massa jenis)' },
      { sym: 'ω', tip: 'Omega (kecepatan sudut)' },
      { sym: '℃', tip: 'Derajat Celcius' },
      { sym: '₁', tip: 'Subskrip 1' },
      { sym: '₂', tip: 'Subskrip 2' },
      { sym: '₃', tip: 'Subskrip 3' },
      { sym: '₄', tip: 'Subskrip 4' },
      { sym: '⁺', tip: 'Superskrip +' },
      { sym: '⁻', tip: 'Superskrip -' }
    ]
  },
  arab: {
    label: '☪️ Arab & PAIBP (RTL)',
    items: [
      { sym: '﷽', tip: 'Basmalah' },
      { sym: 'ﷺ', tip: 'Shallallahu alaihi wasallam' },
      { sym: 'ﷻ', tip: 'Jalla jalaluh' },
      { sym: '﴿', tip: 'Kurung ayat awal' },
      { sym: '﴾', tip: 'Kurung ayat akhir' },
      { sym: '۞', tip: 'Tanda hizb/ayat' },
      { sym: 'قَالَ اللّٰهُ تَعَالَى: ', tip: 'Pembuka dalil Al-Qur’an' },
      { sym: 'قَالَ رَسُوْلُ اللّٰهِ ﷺ: ', tip: 'Pembuka dalil Hadis' },
      { sym: 'َ', tip: 'Fathah' },
      { sym: 'ِ', tip: 'Kasrah' },
      { sym: 'ُ', tip: 'Dhammah' },
      { sym: 'ً', tip: 'Fathatain' },
      { sym: 'ٍ', tip: 'Kasratain' },
      { sym: 'ٌ', tip: 'Dhammatain' },
      { sym: 'ْ', tip: 'Sukun' },
      { sym: 'ّ', tip: 'Tasydid' },
      { sym: 'ٰ', tip: 'Alif khanjariyah' }
    ]
  }
};

export function hasArabicScript(str) {
  return ARABIC_CHAR_RE.test(String(str || ''));
}

/**
 * Memisahkan teks stimulus murni dari lampiran gambar terkompresi
 * tanpa mengubah kolom skema 11 tabel Google Sheets.
 */
export function unpackStimulus(rawStimulus) {
  const raw = String(rawStimulus ?? '');
  const idx = raw.indexOf(IMG_MARKER_START);
  if (idx === -1) {
    return { text: raw, imageDataUrl: '', imageCaption: '' };
  }
  const endIdx = raw.indexOf(IMG_MARKER_END, idx + IMG_MARKER_START.length);
  if (endIdx === -1) {
    return { text: raw, imageDataUrl: '', imageCaption: '' };
  }

  const before = raw.slice(0, idx).replace(/\r?\n$/, '');
  const after = raw.slice(endIdx + IMG_MARKER_END.length).replace(/^\r?\n/, '');
  const text = [before, after].filter(Boolean).join('\n');
  const payload = raw.slice(idx + IMG_MARKER_START.length, endIdx);
  const sep = payload.indexOf('|');
  if (sep === -1) {
    return {
      text,
      imageDataUrl: payload.startsWith('data:image/') ? payload : '',
      imageCaption: ''
    };
  }
  const rawCap = payload.slice(0, sep);
  const dataUrl = payload.slice(sep + 1);
  let imageCaption = '';
  try {
    imageCaption = decodeURIComponent(rawCap);
  } catch {
    imageCaption = rawCap;
  }
  return {
    text,
    imageDataUrl: dataUrl.startsWith('data:image/') ? dataUrl : '',
    imageCaption
  };
}

export function packStimulus({ text = '', imageDataUrl = '', imageCaption = '' } = {}) {
  const cleanText = String(text ?? '').trimEnd();
  const cleanUrl = String(imageDataUrl ?? '').trim();
  if (!cleanUrl || !cleanUrl.startsWith('data:image/')) {
    return cleanText;
  }
  const encodedCap = encodeURIComponent(String(imageCaption ?? '').trim());
  const prefix = cleanText ? `${cleanText}\n` : '';
  return `${prefix}${IMG_MARKER_START}${encodedCap}|${cleanUrl}${IMG_MARKER_END}`;
}

/**
 * Mengompres berkas gambar stimulus agar tajam di kertas A4/F4 & Word
 * sekaligus dijamin < 38.000 karakter (aman di bawah batas 50.000 karakter sel Google Sheets).
 */
export function compressStimulusImage(file, { maxWidth = 460, maxChars = 37500 } = {}) {
  return new Promise((resolve, reject) => {
    if (!file || !String(file.type || '').startsWith('image/')) {
      reject(new Error('Pilih berkas gambar (PNG, JPG, WebP, atau SVG).'));
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      reject(new Error('Ukuran berkas gambar terlalu besar (maksimal 12 MB).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar stimulus.'));
    reader.onload = () => {
      let rawUrl = String(reader.result || '');
      if (file.type === 'image/svg+xml') {
        const cleanSvg = sanitizeSvgDataUrl(rawUrl);
        if (!cleanSvg) {
          reject(new Error('Berkas SVG stimulus tidak valid.'));
          return;
        }
        rawUrl = cleanSvg;
        if (rawUrl.length <= maxChars) {
          resolve(rawUrl);
          return;
        }
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat diproses.'));
      img.onload = () => {
        const srcW = img.naturalWidth || img.width || maxWidth;
        const srcH = img.naturalHeight || img.height || maxWidth;
        let scale = 1;
        if (srcW > maxWidth || srcH > maxWidth) {
          scale = Math.min(maxWidth / srcW, maxWidth / srcH);
        }

        const attemptEncode = (dimScale, quality) => {
          const w = Math.max(24, Math.round(srcW * scale * dimScale));
          const h = Math.max(24, Math.round(srcH * scale * dimScale));
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          return canvas.toDataURL('image/jpeg', quality);
        };

        let result = attemptEncode(1, 0.8);
        const steps = [
          [1, 0.7],
          [0.85, 0.68],
          [0.72, 0.62],
          [0.6, 0.58],
          [0.5, 0.52],
          [0.4, 0.45],
          [0.32, 0.4]
        ];
        for (const [ds, q] of steps) {
          if (result.length <= maxChars) break;
          result = attemptEncode(ds, q);
        }
        if (result.length > maxChars) {
          reject(new Error('Gambar terlalu kompleks untuk dikompresi di bawah batas Google Sheets.'));
          return;
        }
        resolve(result);
      };
      img.src = rawUrl;
    };
    reader.readAsDataURL(file);
  });
}

function formatLineRichHtml(line) {
  const trimmed = line.trim();
  if (!trimmed) return '';

  // Format superskrip ^{...} dan subskrip _{...} secara aman setelah escapeHtml
  const applySubSup = (escaped) =>
    escaped
      .replace(/\^\{([^}]{1,24})\}/g, '<sup>$1</sup>')
      .replace(/_\{([^}]{1,24})\}/g, '<sub>$1</sub>');

  if (!hasArabicScript(trimmed)) {
    return applySubSup(escapeHtml(line));
  }

  // Hitung rasio huruf Arab terhadap huruf Latin untuk menentukan apakah seluruh baris rata kanan (blok ayat/hadis)
  const arabMatches = trimmed.match(/[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF]/g) || [];
  const latinMatches = trimmed.match(/[A-Za-z]/g) || [];
  if (arabMatches.length >= 4 && latinMatches.length === 0) {
    return `<span class="rtl-arab-block" dir="rtl" lang="ar">${escapeHtml(trimmed)}</span>`;
  }

  // Campuran Indonesia + kutipan Arab sebaris
  let out = '';
  let lastIdx = 0;
  ARABIC_RUN_RE.lastIndex = 0;
  let m;
  while ((m = ARABIC_RUN_RE.exec(line)) !== null) {
    if (m.index > lastIdx) {
      out += applySubSup(escapeHtml(line.slice(lastIdx, m.index)));
    }
    out += `<span class="rtl-arab" dir="rtl" lang="ar">${escapeHtml(m[0])}</span>`;
    lastIdx = m.index + m[0].length;
  }
  if (lastIdx < line.length) {
    out += applySubSup(escapeHtml(line.slice(lastIdx)));
  }
  return out;
}

/**
 * Merender teks akademik (mendukung aksara Arab RTL otomatis, ^{sup}, _{sub}, dan baris baru).
 */
export function formatAcademicHtml(text) {
  const raw = String(text ?? '');
  if (!raw) return '-';
  const lines = raw.split(/\r?\n/);
  let html = '';
  let prevIsBlock = false;
  for (let i = 0; i < lines.length; i++) {
    const rendered = formatLineRichHtml(lines[i]);
    const isBlock = rendered.startsWith('<span class="rtl-arab-block"');
    const isBlank = lines[i].trim() === '';
    if (i > 0 && ((!isBlock && !prevIsBlock) || (isBlank && prevIsBlock))) {
      html += '<br/>';
    }
    html += rendered;
    prevIsBlock = isBlock;
  }
  return html;
}

/**
 * Merender blok stimulus lengkap (Gambar + Keterangan Gambar + Wacana Akademik/RTL) untuk pratinjau & cetak PDF.
 */
export function renderStimulusBlockHtml(rawStimulus, { emptyFallback = '' } = {}) {
  const { text, imageDataUrl, imageCaption } = unpackStimulus(rawStimulus);
  if (!text.trim() && !imageDataUrl) return emptyFallback;

  const figHtml = imageDataUrl
    ? `
      <figure class="doc-stimulus-fig">
        <img src="${escapeHtml(imageDataUrl)}" alt="${escapeHtml(imageCaption || 'Gambar Stimulus')}" />
        ${imageCaption ? `<figcaption>${escapeHtml(imageCaption)}</figcaption>` : ''}
      </figure>
    `
    : '';

  const textHtml = text.trim() ? `<div class="doc-stimulus-text">${formatAcademicHtml(text)}</div>` : '';

  return `
    <div class="doc-stimulus-box">
      ${figHtml}
      ${textHtml}
    </div>
  `;
}

function safeSetSelection(inputEl, start, end) {
  if (!inputEl || typeof inputEl.setSelectionRange !== 'function') return;
  const okType =
    inputEl.tagName === 'TEXTAREA' ||
    ['text', 'search', 'url', 'tel', 'password'].includes(String(inputEl.type || '').toLowerCase());
  if (!okType) return;
  try {
    inputEl.setSelectionRange(start, end);
  } catch {
    // Abaikan input yang tidak mendukung selection range
  }
}

/**
 * Menyisipkan teks/simbol pada posisi kursor textarea/input aktif.
 */
export function insertAtCursor(inputEl, snippet) {
  if (!inputEl) return;
  inputEl.focus();
  const val = String(inputEl.value ?? '');
  const start = typeof inputEl.selectionStart === 'number' ? inputEl.selectionStart : val.length;
  const end = typeof inputEl.selectionEnd === 'number' ? inputEl.selectionEnd : val.length;
  inputEl.value = val.slice(0, start) + snippet + val.slice(end);
  const nextPos = start + snippet.length;
  safeSetSelection(inputEl, nextPos, nextPos);
  inputEl.dispatchEvent(new Event('input', { bubbles: true }));
}

function wrapOrInsertFormat(inputEl, openTag, closeTag, defaultSample) {
  if (!inputEl) return;
  inputEl.focus();
  const val = String(inputEl.value ?? '');
  const start = typeof inputEl.selectionStart === 'number' ? inputEl.selectionStart : val.length;
  const end = typeof inputEl.selectionEnd === 'number' ? inputEl.selectionEnd : val.length;
  const selected = val.slice(start, end);
  const inner = selected || defaultSample;
  const snippet = `${openTag}${inner}${closeTag}`;
  inputEl.value = val.slice(0, start) + snippet + val.slice(end);
  if (selected) {
    const afterPos = start + snippet.length;
    safeSetSelection(inputEl, afterPos, afterPos);
  } else {
    safeSetSelection(inputEl, start + openTag.length, start + openTag.length + inner.length);
  }
  inputEl.dispatchEvent(new Event('input', { bubbles: true }));
}

/**
 * Membuat komponen Bilah Simbol Matematika, Sains/Kimia, & Arab RTL untuk dipasang di atas textarea/input.
 */
export function createAcademicToolbar({ getTarget, compact = false } = {}) {
  let activeGroup = 'math';
  let isOpen = !compact;
  let isRtlInput = false;

  const root = document.createElement('div');
  root.className = 'acad-toolbar';

  const syncRtlFromTarget = () => {
    const target = getTarget?.();
    const nextRtl = Boolean(target && target.classList?.contains('rtl-editor'));
    if (nextRtl !== isRtlInput) {
      isRtlInput = nextRtl;
      const rtlBtn = root.querySelector('[data-acad-rtl]');
      if (rtlBtn) {
        rtlBtn.className = `btn ${isRtlInput ? '' : 'btn-light'} btn-xs`;
        rtlBtn.textContent = `⇄ ${isRtlInput ? 'RTL Arab Aktif' : 'Arah RTL'}`;
      }
    }
  };

  const render = () => {
    const targetNow = getTarget?.();
    if (targetNow) {
      isRtlInput = Boolean(targetNow.classList?.contains('rtl-editor'));
    }
    const grp = ACADEMIC_SYMBOLS[activeGroup];
    root.innerHTML = `
      <div class="acad-toolbar-top">
        <button type="button" class="btn btn-light btn-xs" data-acad-toggle>
          ${isOpen ? '▾ Sembunyikan Simbol & Arab RTL' : '∑ ⚗️ ☪️ Sisipkan Simbol MIPA / Arab RTL'}
        </button>
        <div class="flex gap-8" style="align-items:center">
          <button type="button" class="btn btn-soft btn-xs" data-acad-sup title="Format pangkat ^{...}">x² Pangkat</button>
          <button type="button" class="btn btn-soft btn-xs" data-acad-sub title="Format indeks bawah _{...}">H₂O Subskrip</button>
          <button type="button" class="btn ${isRtlInput ? '' : 'btn-light'} btn-xs" data-acad-rtl title="Ubah arah pengetikan kanan-ke-kiri untuk teks Arab">
            ⇄ ${isRtlInput ? 'RTL Arab Aktif' : 'Arah RTL'}
          </button>
        </div>
      </div>
      ${
        isOpen
          ? `
            <div class="acad-toolbar-body">
              <div class="tabs" style="margin-bottom:6px">
                ${Object.entries(ACADEMIC_SYMBOLS)
                  .map(
                    ([k, v]) =>
                      `<button type="button" class="tab-btn ${activeGroup === k ? 'active' : ''}" data-acad-tab="${k}">${escapeHtml(v.label)}</button>`
                  )
                  .join('')}
              </div>
              <div class="acad-sym-grid ${activeGroup === 'arab' ? 'is-arab' : ''}">
                ${grp.items
                  .map(
                    (it) =>
                      `<button type="button" class="acad-sym-btn" data-sym="${escapeHtml(it.sym)}" title="${escapeHtml(it.tip)}">${escapeHtml(it.sym)}</button>`
                  )
                  .join('')}
              </div>
            </div>
          `
          : ''
      }
    `;

    root.querySelector('[data-acad-toggle]')?.addEventListener('click', () => {
      isOpen = !isOpen;
      render();
    });

    root.querySelectorAll('[data-acad-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeGroup = btn.dataset.acadTab;
        render();
      });
    });

    root.querySelector('[data-acad-sup]')?.addEventListener('click', () => {
      wrapOrInsertFormat(getTarget?.(), '^{', '}', '2');
    });

    root.querySelector('[data-acad-sub]')?.addEventListener('click', () => {
      wrapOrInsertFormat(getTarget?.(), '_{', '}', '2');
    });

    root.querySelector('[data-acad-rtl]')?.addEventListener('click', () => {
      const target = getTarget?.();
      if (!target) return;
      isRtlInput = !Boolean(target.classList?.contains('rtl-editor'));
      target.dir = isRtlInput ? 'rtl' : 'ltr';
      target.classList.toggle('rtl-editor', isRtlInput);
      render();
      target.focus();
    });

    root.querySelectorAll('[data-sym]').forEach((btn) => {
      btn.addEventListener('click', () => {
        insertAtCursor(getTarget?.(), btn.dataset.sym);
      });
    });
  };

  queueMicrotask(() => {
    const scopeEl = root.closest?.('.modal-box') || root.closest?.('.workspace') || root.parentElement;
    if (!scopeEl) return;
    const onScopeFocus = () => {
      if (!root.isConnected) {
        scopeEl.removeEventListener('focusin', onScopeFocus);
        return;
      }
      syncRtlFromTarget();
    };
    scopeEl.addEventListener('focusin', onScopeFocus);
  });

  render();
  return root;
}

/**
 * Komponen pengunggah + tempel clipboard (Ctrl+V) Gambar Stimulus terkompresi.
 */
export function createStimulusImageControl({
  initialDataUrl = '',
  initialCaption = '',
  pasteTarget = null,
  onChange
} = {}) {
  let imageDataUrl = initialDataUrl || '';
  let imageCaption = initialCaption || '';

  const wrap = document.createElement('div');
  wrap.className = 'stim-img-control';

  const emitChange = () => {
    onChange?.({ imageDataUrl, imageCaption });
  };

  const handleFile = async (file) => {
    try {
      const compressed = await compressStimulusImage(file);
      imageDataUrl = compressed;
      render();
      emitChange();
      const kb = Math.round((compressed.length * 3) / 4 / 1024);
      toast(`Gambar stimulus dimuat & dikompresi (~${kb} KB, siap cetak & sinkron cloud).`, 'success');
    } catch (err) {
      toast(err.message || 'Gagal memuat gambar.', 'error');
    }
  };

  const onPasteImage = (e) => {
    const items = e.clipboardData?.items || [];
    for (const it of items) {
      if (it.type && it.type.startsWith('image/')) {
        const f = it.getAsFile();
        if (f) {
          e.preventDefault();
          handleFile(f);
          return true;
        }
      }
    }
    return false;
  };

  const render = () => {
    const kb = imageDataUrl ? Math.round((imageDataUrl.length * 3) / 4 / 1024) : 0;
    wrap.innerHTML = `
      <div class="stim-img-box">
        <div class="stim-img-preview" tabindex="0" title="Klik area ini lalu tekan Ctrl+V untuk menempel gambar" aria-label="Pratinjau gambar stimulus (dapat ditempel via Ctrl+V)">
          ${
            imageDataUrl
              ? `<img src="${escapeHtml(imageDataUrl)}" alt="Pratinjau Gambar Stimulus" />`
              : `<span>Belum ada gambar</span>`
          }
        </div>
        <div style="flex:1;min-width:180px">
          <div class="flex gap-8" style="flex-wrap:wrap;margin-bottom:6px">
            <button type="button" class="btn btn-soft btn-xs" data-pick-img>🖼 Pilih Gambar Stimulus</button>
            ${
              imageDataUrl
                ? `<button type="button" class="btn btn-danger-outline btn-xs" data-clear-img>✕ Hapus Gambar (${kb} KB)</button>`
                : ''
            }
            <input type="file" accept="image/*" data-file-img style="display:none" />
          </div>
          <input
            type="text"
            class="input input-sm"
            data-cap-img
            value="${escapeHtml(imageCaption)}"
            placeholder="Keterangan / sumber gambar (misal: Gambar 1. Grafik laju reaksi / Peta Nusantara)"
          />
          <div class="field-hint" style="margin-top:3px">
            Mendukung unggah PNG/JPG/SVG atau tempel tangkapan layar (Ctrl+V) langsung di kolom stimulus. Otomatis dikompresi hemat memori &amp; masuk ke cetakan PDF serta MS Word (.docx).
          </div>
        </div>
      </div>
    `;

    const fileInput = wrap.querySelector('[data-file-img]');
    wrap.querySelector('[data-pick-img]')?.addEventListener('click', () => fileInput?.click());
    fileInput?.addEventListener('change', () => {
      const f = fileInput.files?.[0];
      if (f) handleFile(f);
      fileInput.value = '';
    });

    wrap.querySelector('[data-clear-img]')?.addEventListener('click', () => {
      imageDataUrl = '';
      imageCaption = '';
      render();
      emitChange();
    });

    const capInput = wrap.querySelector('[data-cap-img]');
    capInput?.addEventListener('input', () => {
      imageCaption = capInput.value;
      emitChange();
    });
  };

  wrap.addEventListener('paste', onPasteImage);
  if (pasteTarget && pasteTarget !== wrap) {
    const guardedPaste = (e) => {
      if (!wrap.isConnected) {
        pasteTarget.removeEventListener('paste', guardedPaste);
        return;
      }
      onPasteImage(e);
    };
    pasteTarget.addEventListener('paste', guardedPaste);
  }

  render();
  return wrap;
}
