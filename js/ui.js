const BULAN_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export function escapeHtml(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function formatTanggal(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getDate()} ${BULAN_ID[d.getMonth()]} ${d.getFullYear()}`;
}

const activeDebouncers = new Set();

export function debounce(fn, delay = 250) {
  let timer = null;
  let lastArgs = null;

  const cancel = () => {
    if (timer !== null) {
      clearTimeout(timer);
      timer = null;
    }
    lastArgs = null;
    activeDebouncers.delete(debounced);
  };

  const flush = () => {
    if (timer === null) return;
    const args = lastArgs || [];
    cancel();
    fn(...args);
  };

  function debounced(...args) {
    lastArgs = args;
    if (timer !== null) clearTimeout(timer);
    activeDebouncers.add(debounced);
    timer = setTimeout(() => {
      timer = null;
      const runArgs = lastArgs || args;
      lastArgs = null;
      activeDebouncers.delete(debounced);
      fn(...runArgs);
    }, delay);
  }

  debounced.cancel = cancel;
  debounced.flush = flush;
  debounced.pending = () => timer !== null;
  return debounced;
}

export function flushAllDebounces() {
  for (const d of Array.from(activeDebouncers)) {
    try {
      d.flush();
    } catch (err) {
      console.error('Gagal menyelesaikan simpan tunda:', err);
    }
  }
}

export function cancelAllDebounces() {
  for (const d of Array.from(activeDebouncers)) {
    d.cancel();
  }
}

export function h(tag, attrs = {}, children = []) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === null || v === undefined || v === false) continue;
    if (k === 'className' || k === 'class') {
      el.className = v;
    } else if (k === 'html') {
      el.innerHTML = v;
    } else if (k === 'dataset' && typeof v === 'object') {
      Object.assign(el.dataset, v);
    } else if (k.startsWith('on')) {
      if (typeof v === 'function') {
        el.addEventListener(k.slice(2).toLowerCase(), v);
      }
    } else if (v === true) {
      el.setAttribute(k, '');
    } else {
      el.setAttribute(k, String(v));
    }
  }
  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) continue;
    if (typeof child === 'string' || typeof child === 'number') {
      el.appendChild(document.createTextNode(String(child)));
    } else {
      el.appendChild(child);
    }
  }
  return el;
}

export function toast(message, type = 'info', duration = 3400) {
  const root = document.getElementById('toastRoot');
  if (!root) return;
  const item = h('div', {
    className: `toast ${type}`,
    role: type === 'error' ? 'alert' : 'status'
  }, [
    h('span', {}, message),
    h('button', {
      type: 'button',
      className: 'chip-remove',
      'aria-label': 'Tutup notifikasi',
      onclick: () => item.remove()
    }, '×')
  ]);
  root.appendChild(item);
  setTimeout(() => {
    if (item.parentNode) item.remove();
  }, duration);
}

let activeModalState = null;

export function closeModal({ notifyClose = true } = {}) {
  const prev = activeModalState;
  activeModalState = null;
  if (prev?.onKeyDown && typeof window !== 'undefined') {
    window.removeEventListener('keydown', prev.onKeyDown);
  }
  const root = document.getElementById('modalRoot');
  if (root) root.innerHTML = '';
  if (notifyClose && prev?.onClose) {
    try {
      prev.onClose();
    } catch {
      // Abaikan error callback penutupan modal
    }
  }
  if (prev?.restoreFocusEl && typeof prev.restoreFocusEl.focus === 'function' && prev.restoreFocusEl.isConnected) {
    try {
      prev.restoreFocusEl.focus();
    } catch {
      // Abaikan jika elemen tidak lagi fokus-able
    }
  }
}

export function openModal({ title, content, footerButtons = [], large = false, onClose }) {
  const root = document.getElementById('modalRoot');
  if (!root) return;

  if (activeModalState) {
    closeModal({ notifyClose: true });
  } else {
    root.innerHTML = '';
  }

  const restoreFocusEl = typeof document !== 'undefined' ? document.activeElement : null;
  const titleId = `modalTitle_${Date.now().toString(36)}`;

  const close = () => {
    closeModal({ notifyClose: true });
  };

  const dialogBox = h(
    'div',
    {
      className: `modal-box ${large ? 'modal-lg' : ''}`,
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': titleId,
      tabindex: '-1'
    },
    [
      h('div', { className: 'modal-header' }, [
        h('h3', { className: 'modal-title', id: titleId }, title),
        h('button', {
          type: 'button',
          className: 'icon-btn icon-btn-sm',
          'aria-label': 'Tutup dialog',
          onclick: close
        }, '✕')
      ]),
      h(
        'div',
        { className: 'modal-body' },
        typeof content === 'string' ? [h('div', {}, content)] : [content]
      ),
      footerButtons.length
        ? h('div', { className: 'modal-footer' }, footerButtons)
        : null
    ]
  );

  const backdrop = h('div', {
    className: 'modal-backdrop',
    onclick: (e) => {
      if (e.target === backdrop) close();
    }
  }, [dialogBox]);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key === 'Tab') {
      const focusables = Array.from(
        dialogBox.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      );
      if (!focusables.length) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  };

  activeModalState = { onClose, onKeyDown, restoreFocusEl };
  if (typeof window !== 'undefined') {
    window.addEventListener('keydown', onKeyDown);
  }

  root.appendChild(backdrop);
  setTimeout(() => {
    if (!dialogBox.isConnected) return;
    if (dialogBox.contains(document.activeElement)) return;
    const firstInput = dialogBox.querySelector(
      'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), .modal-footer .btn:not(.btn-light):not([disabled]), button:not([disabled])'
    );
    (firstInput || dialogBox).focus?.();
  }, 20);

  return { close };
}

export function confirmDialog({ title = 'Konfirmasi', message, confirmLabel = 'Ya, Lanjutkan', cancelLabel = 'Batal', danger = false }) {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      closeModal();
      resolve(val);
    };

    openModal({
      title,
      content: h('p', { style: 'font-size:14px;line-height:1.6' }, message),
      onClose: () => finish(false),
      footerButtons: [
        h('button', { type: 'button', className: 'btn btn-light', onclick: () => finish(false) }, cancelLabel),
        h('button', {
          type: 'button',
          className: `btn ${danger ? 'btn-danger' : ''}`,
          onclick: () => finish(true)
        }, confirmLabel)
      ]
    });
  });
}

export function promptDialog({ title, label, defaultValue = '', hint = '', confirmLabel = 'Simpan' }) {
  return new Promise((resolve) => {
    let settled = false;
    const input = h('input', { className: 'input', type: 'text', value: defaultValue });
    const finish = (val) => {
      if (settled) return;
      settled = true;
      closeModal();
      resolve(val);
    };

    const form = h('form', {
      onsubmit: (e) => {
        e.preventDefault();
        finish(input.value);
      }
    }, [
      h('div', { className: 'field' }, [
        h('label', {}, label),
        input,
        hint ? h('span', { className: 'field-hint' }, hint) : null
      ])
    ]);

    openModal({
      title,
      content: form,
      onClose: () => finish(null),
      footerButtons: [
        h('button', { type: 'button', className: 'btn btn-light', onclick: () => finish(null) }, 'Batal'),
        h('button', {
          type: 'button',
          className: 'btn',
          onclick: () => finish(input.value)
        }, confirmLabel)
      ]
    });

    setTimeout(() => input.focus(), 30);
  });
}

export function createChipPicker({ options = [], selected = [], onChange }) {
  const current = new Set(selected);
  const wrap = h('div', { className: 'chip-group' });

  const render = (focusOpt = null) => {
    wrap.innerHTML = '';
    for (const opt of options) {
      const isSelected = current.has(opt);
      const chip = h('button', {
        type: 'button',
        className: `chip ${isSelected ? 'selected' : ''}`,
        'aria-pressed': isSelected ? 'true' : 'false',
        onclick: () => {
          if (current.has(opt)) current.delete(opt);
          else current.add(opt);
          render(opt);
          onChange?.(Array.from(current));
        }
      }, [
        isSelected ? '✓ ' : '',
        opt
      ]);
      wrap.appendChild(chip);
      if (focusOpt !== null && opt === focusOpt) {
        queueMicrotask(() => chip.focus?.());
      }
    }
  };

  render();
  return wrap;
}

export function createTagInput({ values = [], hintText = 'Ketik lalu tekan Enter', onChange }) {
  const list = [...values];
  const box = h('div', { className: 'chip-input-box' });

  const commitToken = (rawVal, refocus = true) => {
    const tokens = String(rawVal || '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    let changed = false;
    for (const clean of tokens) {
      if (!list.includes(clean)) {
        list.push(clean);
        changed = true;
      }
    }
    if (changed) {
      render(refocus);
      onChange?.([...list]);
    }
    return changed;
  };

  const render = (focusInput = false) => {
    box.innerHTML = '';
    list.forEach((val, idx) => {
      const chip = h('span', { className: 'chip selected' }, [
        val,
        h('button', {
          type: 'button',
          className: 'chip-remove',
          'aria-label': `Hapus ${val}`,
          onclick: () => {
            list.splice(idx, 1);
            render(true);
            onChange?.([...list]);
          }
        }, '×')
      ]);
      box.appendChild(chip);
    });

    const input = h('input', {
      type: 'text',
      placeholder: hintText,
      'aria-label': hintText,
      onkeydown: (e) => {
        if (e.key === 'Enter' || e.key === ',') {
          e.preventDefault();
          if (!commitToken(input.value, true)) {
            input.value = '';
          }
        } else if (e.key === 'Backspace' && !input.value && list.length) {
          list.pop();
          render(true);
          onChange?.([...list]);
        }
      },
      onblur: () => {
        if (input.value.trim()) {
          commitToken(input.value, false);
        }
      }
    });
    box.appendChild(input);
    if (focusInput) {
      queueMicrotask(() => input.focus?.());
    }
  };

  render(false);
  return box;
}

export function sanitizeSvgDataUrl(rawDataUrl) {
  try {
    const commaIdx = rawDataUrl.indexOf(',');
    if (commaIdx === -1) return null;
    const header = rawDataUrl.slice(0, commaIdx);
    const payload = rawDataUrl.slice(commaIdx + 1);
    const svgText = header.includes(';base64')
      ? decodeURIComponent(
          Array.from(atob(payload), (c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2)).join('')
        )
      : decodeURIComponent(payload);
    const clean = svgText
      .replace(/<script[\s\S]*?<\/script>/gi, '')
      .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
      .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/(?:href|xlink:href)\s*=\s*["']\s*javascript:[^"']*["']/gi, '');
    const encoded = btoa(
      encodeURIComponent(clean).replace(/%([0-9A-F]{2})/g, (_, p1) => String.fromCharCode(parseInt(p1, 16)))
    );
    return `data:image/svg+xml;base64,${encoded}`;
  } catch {
    return null;
  }
}

export function compressImageToDataUrl(file, maxSize = 300) {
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
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = () => {
      let srcUrl = String(reader.result || '');
      if (file.type === 'image/svg+xml') {
        const cleanSvg = sanitizeSvgDataUrl(srcUrl);
        if (!cleanSvg) {
          reject(new Error('Berkas SVG tidak valid.'));
          return;
        }
        srcUrl = cleanSvg;
        if (srcUrl.length < 40000) {
          resolve(srcUrl);
          return;
        }
      }
      const img = new Image();
      img.onerror = () => reject(new Error('Format gambar tidak dapat dimuat.'));
      img.onload = () => {
        let width = img.naturalWidth || img.width || maxSize;
        let height = img.naturalHeight || img.height || maxSize;
        if (width > maxSize || height > maxSize) {
          const ratio = Math.min(maxSize / width, maxSize / height);
          width = Math.max(1, Math.round(width * ratio));
          height = Math.max(1, Math.round(height * ratio));
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        // Gunakan PNG jika berkas asal PNG/WebP/SVG agar transparansi terjaga, cek ukuran hasil
        const preferPng = file.type === 'image/png' || file.type === 'image/webp' || file.type === 'image/svg+xml';
        let dataUrl = canvas.toDataURL(preferPng ? 'image/png' : 'image/jpeg', 0.85);
        if (dataUrl.length > 65000) {
          // Isi latar belakang putih sebelum konversi JPEG agar piksel transparan tidak menjadi hitam
          const jpgCanvas = document.createElement('canvas');
          jpgCanvas.width = width;
          jpgCanvas.height = height;
          const jpgCtx = jpgCanvas.getContext('2d');
          jpgCtx.fillStyle = '#ffffff';
          jpgCtx.fillRect(0, 0, width, height);
          jpgCtx.drawImage(canvas, 0, 0);
          dataUrl = jpgCanvas.toDataURL('image/jpeg', 0.82);
        }
        resolve(dataUrl);
      };
      img.src = srcUrl;
    };
    reader.readAsDataURL(file);
  });
}
