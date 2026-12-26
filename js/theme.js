export const DEFAULT_THEME_ID = 'biru-akademik';

export const THEME_PRESETS = [
  // ======================== WARNA SOLID ELEGAN ========================
  {
    id: 'biru-akademik',
    name: 'Biru Akademik',
    category: 'solid',
    desc: 'Biru resmi bersih dan fokus tinggi (standar PerangkatAjar Pro).',
    swatch: '#2563eb',
    isDark: false,
    vars: {
      '--primary': '#2563eb',
      '--primary-hover': '#1d4ed8',
      '--primary-50': '#eff6ff',
      '--primary-100': '#dbeafe',
      '--primary-200': '#bfdbfe',
      '--bg': '#f5f9ff',
      '--bg-glow': 'rgba(219, 234, 254, 0.55)',
      '--surface': '#ffffff',
      '--surface-alt': '#f8fbff',
      '--border': '#dbe5f3',
      '--border-strong': '#c2d3eb',
      '--text': '#1e293b',
      '--text-soft': '#334155',
      '--muted': '#64748b',
      '--heading': '#0f172a',
      '--topbar-bg': 'rgba(255, 255, 255, 0.94)',
      '--topbar-shadow': 'rgba(37, 99, 235, 0.06)',
      '--preview-bg': '#e8eef7',
      '--hero-bg': 'linear-gradient(135deg, #1d4ed8 0%, #2563eb 100%)',
      '--hero-shadow': 'rgba(37, 99, 235, 0.22)',
      '--btn-bg': '#2563eb',
      '--btn-bg-hover': '#1d4ed8'
    }
  },
  {
    id: 'zamrud-cendekia',
    name: 'Zamrud Cendekia',
    category: 'solid',
    desc: 'Hijau zamrud teduh yang menenangkan mata untuk kerja jangka panjang.',
    swatch: '#059669',
    isDark: false,
    vars: {
      '--primary': '#059669',
      '--primary-hover': '#047857',
      '--primary-50': '#ecfdf5',
      '--primary-100': '#d1fae5',
      '--primary-200': '#a7f3d0',
      '--bg': '#f3fbf7',
      '--bg-glow': 'rgba(209, 250, 229, 0.55)',
      '--surface': '#ffffff',
      '--surface-alt': '#f7fcf9',
      '--border': '#d4ece1',
      '--border-strong': '#b4dccb',
      '--text': '#1e293b',
      '--text-soft': '#334155',
      '--muted': '#5b7068',
      '--heading': '#064e3b',
      '--topbar-bg': 'rgba(255, 255, 255, 0.94)',
      '--topbar-shadow': 'rgba(5, 150, 105, 0.07)',
      '--preview-bg': '#e3efe9',
      '--hero-bg': 'linear-gradient(135deg, #047857 0%, #059669 100%)',
      '--hero-shadow': 'rgba(5, 150, 105, 0.22)',
      '--btn-bg': '#059669',
      '--btn-bg-hover': '#047857'
    }
  },
  {
    id: 'nila-eksekutif',
    name: 'Nila Eksekutif',
    category: 'solid',
    desc: 'Biru-indigo berwibawa khas dokumen institusi pendidikan tinggi.',
    swatch: '#4338ca',
    isDark: false,
    vars: {
      '--primary': '#4338ca',
      '--primary-hover': '#3730a3',
      '--primary-50': '#eef2ff',
      '--primary-100': '#e0e7ff',
      '--primary-200': '#c7d2fe',
      '--bg': '#f5f6ff',
      '--bg-glow': 'rgba(224, 231, 255, 0.6)',
      '--surface': '#ffffff',
      '--surface-alt': '#f8f9ff',
      '--border': '#dce0f5',
      '--border-strong': '#c0c7eb',
      '--text': '#1e293b',
      '--text-soft': '#334155',
      '--muted': '#646b82',
      '--heading': '#1e1b4b',
      '--topbar-bg': 'rgba(255, 255, 255, 0.94)',
      '--topbar-shadow': 'rgba(67, 56, 202, 0.07)',
      '--preview-bg': '#e6e8f6',
      '--hero-bg': 'linear-gradient(135deg, #312e81 0%, #4338ca 100%)',
      '--hero-shadow': 'rgba(67, 56, 202, 0.22)',
      '--btn-bg': '#4338ca',
      '--btn-bg-hover': '#3730a3'
    }
  },
  {
    id: 'grafit-minimalis',
    name: 'Grafit Minimalis',
    category: 'solid',
    desc: 'Abu arang netral profesional, sangat tenang tanpa distraksi warna.',
    swatch: '#334155',
    isDark: false,
    vars: {
      '--primary': '#334155',
      '--primary-hover': '#1e293b',
      '--primary-50': '#f1f5f9',
      '--primary-100': '#e2e8f0',
      '--primary-200': '#cbd5e1',
      '--bg': '#f8fafc',
      '--bg-glow': 'rgba(226, 232, 240, 0.55)',
      '--surface': '#ffffff',
      '--surface-alt': '#f8fafc',
      '--border': '#e2e8f0',
      '--border-strong': '#cbd5e1',
      '--text': '#1e293b',
      '--text-soft': '#334155',
      '--muted': '#64748b',
      '--heading': '#0f172a',
      '--topbar-bg': 'rgba(255, 255, 255, 0.95)',
      '--topbar-shadow': 'rgba(15, 23, 42, 0.06)',
      '--preview-bg': '#e5e9f0',
      '--hero-bg': 'linear-gradient(135deg, #1e293b 0%, #334155 100%)',
      '--hero-shadow': 'rgba(15, 23, 42, 0.2)',
      '--btn-bg': '#334155',
      '--btn-bg-hover': '#1e293b'
    }
  },
  {
    id: 'marun-nusantara',
    name: 'Marun Nusantara',
    category: 'solid',
    desc: 'Merah marun elegan dan tegas bernuansa kebangsaan Indonesia.',
    swatch: '#9f1239',
    isDark: false,
    vars: {
      '--primary': '#9f1239',
      '--primary-hover': '#881337',
      '--primary-50': '#fff1f2',
      '--primary-100': '#ffe4e6',
      '--primary-200': '#fecdd3',
      '--bg': '#fff7f8',
      '--bg-glow': 'rgba(254, 205, 211, 0.35)',
      '--surface': '#ffffff',
      '--surface-alt': '#fff9fa',
      '--border': '#f1dce0',
      '--border-strong': '#e5bec6',
      '--text': '#1e293b',
      '--text-soft': '#3b2f35',
      '--muted': '#7a5c65',
      '--heading': '#4c0519',
      '--topbar-bg': 'rgba(255, 255, 255, 0.94)',
      '--topbar-shadow': 'rgba(159, 18, 57, 0.06)',
      '--preview-bg': '#f2e6e8',
      '--hero-bg': 'linear-gradient(135deg, #881337 0%, #9f1239 100%)',
      '--hero-shadow': 'rgba(159, 18, 57, 0.22)',
      '--btn-bg': '#9f1239',
      '--btn-bg-hover': '#881337'
    }
  },

  // ======================== WARNA GRADASI ELEGAN ========================
  {
    id: 'samudra-gradasi',
    name: 'Gradasi Samudra Biru',
    category: 'gradient',
    desc: 'Gradasi royal blue ke cyan modern yang dinamis dan profesional.',
    swatch: 'linear-gradient(135deg, #1d4ed8 0%, #2563eb 50%, #0ea5e9 100%)',
    isDark: false,
    vars: {
      '--primary': '#2563eb',
      '--primary-hover': '#1d4ed8',
      '--primary-50': '#eff6ff',
      '--primary-100': '#dbeafe',
      '--primary-200': '#bae6fd',
      '--bg': '#f2f8ff',
      '--bg-glow': 'rgba(14, 165, 233, 0.16)',
      '--surface': '#ffffff',
      '--surface-alt': '#f7fbff',
      '--border': '#d7e6f7',
      '--border-strong': '#b9d4f1',
      '--text': '#1e293b',
      '--text-soft': '#334155',
      '--muted': '#64748b',
      '--heading': '#0f172a',
      '--topbar-bg': 'linear-gradient(90deg, rgba(255,255,255,0.96) 0%, rgba(239,246,255,0.96) 100%)',
      '--topbar-shadow': 'rgba(14, 165, 233, 0.1)',
      '--preview-bg': '#e4edf8',
      '--hero-bg': 'linear-gradient(135deg, #1e3a8a 0%, #2563eb 52%, #0ea5e9 100%)',
      '--hero-shadow': 'rgba(14, 165, 233, 0.28)',
      '--btn-bg': 'linear-gradient(135deg, #1d4ed8 0%, #0284c7 100%)',
      '--btn-bg-hover': 'linear-gradient(135deg, #1e40af 0%, #0369a1 100%)'
    }
  },
  {
    id: 'aurora-zamrud',
    name: 'Gradasi Aurora Teal',
    category: 'gradient',
    desc: 'Perpaduan teal dan biru laut yang segar serta kontemporer.',
    swatch: 'linear-gradient(135deg, #0f766e 0%, #0d9488 52%, #0284c7 100%)',
    isDark: false,
    vars: {
      '--primary': '#0d9488',
      '--primary-hover': '#0f766e',
      '--primary-50': '#f0fdfa',
      '--primary-100': '#ccfbf1',
      '--primary-200': '#99f6e4',
      '--bg': '#f1fbfa',
      '--bg-glow': 'rgba(13, 148, 136, 0.14)',
      '--surface': '#ffffff',
      '--surface-alt': '#f5fcfb',
      '--border': '#cdeae6',
      '--border-strong': '#a5d8d2',
      '--text': '#1e293b',
      '--text-soft': '#334155',
      '--muted': '#5b716f',
      '--heading': '#134e4a',
      '--topbar-bg': 'linear-gradient(90deg, rgba(255,255,255,0.96) 0%, rgba(240,253,250,0.96) 100%)',
      '--topbar-shadow': 'rgba(13, 148, 136, 0.1)',
      '--preview-bg': '#e2efee',
      '--hero-bg': 'linear-gradient(135deg, #115e59 0%, #0d9488 52%, #0284c7 100%)',
      '--hero-shadow': 'rgba(13, 148, 136, 0.28)',
      '--btn-bg': 'linear-gradient(135deg, #0f766e 0%, #0284c7 100%)',
      '--btn-bg-hover': 'linear-gradient(135deg, #115e59 0%, #0369a1 100%)'
    }
  },
  {
    id: 'ametis-kerajaan',
    name: 'Gradasi Ametis Royal',
    category: 'gradient',
    desc: 'Gradasi indigo ke ungu lembut yang kreatif, modern, dan elegan.',
    swatch: 'linear-gradient(135deg, #3730a3 0%, #6d28d9 55%, #8b5cf6 100%)',
    isDark: false,
    vars: {
      '--primary': '#6d28d9',
      '--primary-hover': '#5b21b6',
      '--primary-50': '#f5f3ff',
      '--primary-100': '#ede9fe',
      '--primary-200': '#ddd6fe',
      '--bg': '#f6f4ff',
      '--bg-glow': 'rgba(139, 92, 246, 0.14)',
      '--surface': '#ffffff',
      '--surface-alt': '#faf8ff',
      '--border': '#e2dcf7',
      '--border-strong': '#cbbef0',
      '--text': '#1e293b',
      '--text-soft': '#38324c',
      '--muted': '#6b6482',
      '--heading': '#2e1065',
      '--topbar-bg': 'linear-gradient(90deg, rgba(255,255,255,0.96) 0%, rgba(245,243,255,0.96) 100%)',
      '--topbar-shadow': 'rgba(109, 40, 217, 0.09)',
      '--preview-bg': '#eae6f6',
      '--hero-bg': 'linear-gradient(135deg, #3730a3 0%, #6d28d9 55%, #8b5cf6 100%)',
      '--hero-shadow': 'rgba(109, 40, 217, 0.28)',
      '--btn-bg': 'linear-gradient(135deg, #4f46e5 0%, #7c3aed 100%)',
      '--btn-bg-hover': 'linear-gradient(135deg, #4338ca 0%, #6d28d9 100%)'
    }
  },
  {
    id: 'perunggu-klasik',
    name: 'Gradasi Perunggu Hangat',
    category: 'gradient',
    desc: 'Gradasi cokelat-amber hangat yang mewah dan berkarakter.',
    swatch: 'linear-gradient(135deg, #78350f 0%, #b45309 55%, #d97706 100%)',
    isDark: false,
    vars: {
      '--primary': '#b45309',
      '--primary-hover': '#92400e',
      '--primary-50': '#fffbeb',
      '--primary-100': '#fef3c7',
      '--primary-200': '#fde68a',
      '--bg': '#fffaf2',
      '--bg-glow': 'rgba(217, 119, 6, 0.13)',
      '--surface': '#ffffff',
      '--surface-alt': '#fffdf7',
      '--border': '#efe1ca',
      '--border-strong': '#e2c9a2',
      '--text': '#1e293b',
      '--text-soft': '#443525',
      '--muted': '#7c6751',
      '--heading': '#451a03',
      '--topbar-bg': 'linear-gradient(90deg, rgba(255,255,255,0.96) 0%, rgba(255,251,235,0.96) 100%)',
      '--topbar-shadow': 'rgba(180, 83, 9, 0.08)',
      '--preview-bg': '#f2eae0',
      '--hero-bg': 'linear-gradient(135deg, #78350f 0%, #b45309 55%, #d97706 100%)',
      '--hero-shadow': 'rgba(180, 83, 9, 0.25)',
      '--btn-bg': 'linear-gradient(135deg, #92400e 0%, #d97706 100%)',
      '--btn-bg-hover': 'linear-gradient(135deg, #78350f 0%, #b45309 100%)'
    }
  },
  {
    id: 'malam-elegan',
    name: 'Gradasi Malam Elegan (Dark)',
    category: 'gradient',
    desc: 'Mode gelap kontras lembut untuk bekerja malam hari; kertas cetak tetap putih.',
    swatch: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #0284c7 100%)',
    isDark: true,
    vars: {
      '--primary': '#38bdf8',
      '--primary-hover': '#7dd3fc',
      '--primary-50': 'rgba(56, 189, 248, 0.14)',
      '--primary-100': 'rgba(56, 189, 248, 0.24)',
      '--primary-200': 'rgba(56, 189, 248, 0.36)',
      '--bg': '#0b1120',
      '--bg-glow': 'rgba(56, 189, 248, 0.1)',
      '--surface': '#111827',
      '--surface-alt': '#172033',
      '--border': '#243044',
      '--border-strong': '#334155',
      '--text': '#e2e8f0',
      '--text-soft': '#cbd5e1',
      '--muted': '#94a3b8',
      '--heading': '#f8fafc',
      '--topbar-bg': 'linear-gradient(90deg, rgba(15,23,42,0.95) 0%, rgba(17,24,39,0.95) 100%)',
      '--topbar-shadow': 'rgba(0, 0, 0, 0.38)',
      '--preview-bg': '#1e293b',
      '--hero-bg': 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 58%, #0284c7 100%)',
      '--hero-shadow': 'rgba(2, 132, 199, 0.26)',
      '--btn-bg': 'linear-gradient(135deg, #2563eb 0%, #0284c7 100%)',
      '--btn-bg-hover': 'linear-gradient(135deg, #3b82f6 0%, #0ea5e9 100%)'
    }
  }
];

export function getThemePreset(themeId) {
  return THEME_PRESETS.find((t) => t.id === themeId) || THEME_PRESETS[0];
}

export function applyTheme(themeId, { density = 'nyaman' } = {}) {
  if (typeof document === 'undefined') return getThemePreset(themeId);
  const preset = getThemePreset(themeId);
  const root = document.documentElement;
  for (const [key, val] of Object.entries(preset.vars)) {
    root.style.setProperty(key, val);
  }
  root.setAttribute('data-theme', preset.id);
  root.setAttribute('data-theme-mode', preset.isDark ? 'dark' : 'light');
  root.setAttribute('data-density', density === 'kompak' ? 'kompak' : 'nyaman');
  root.style.colorScheme = preset.isDark ? 'dark' : 'light';

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', preset.isDark ? '#0f172a' : preset.vars['--primary']);
  }

  try {
    localStorage.setItem(
      'perangkatajar_theme_v1',
      JSON.stringify({ themeId: preset.id, density })
    );
  } catch {
    // Abaikan jika penyimpanan dibatasi
  }

  return preset;
}
