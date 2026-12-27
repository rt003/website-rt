export const SITE_THEMES = [
  {
    id: 'colorful',
    name: 'Colorful',
    tagline: 'Ceria, modern & penuh energi (Sunset → Berry → Violet)',
    themeColor: '#9e2a6b',
    swatches: ['#D95326', '#B32D68', '#6334B5', '#4F46E5', '#FFEBD6', '#FAF7FA'],
  },
  {
    id: 'sage_coastal',
    name: 'Sage & Coastal Cream',
    tagline: 'Tenang, hangat & berkelas (Botanical Sage)',
    themeColor: '#414b42',
    swatches: ['#657166', '#99CDD8', '#DAEBE3', '#FDE8D3', '#F3C3B2', '#CFD6C4'],
  },
  {
    id: 'emerald_asri',
    name: 'Hijau Zamrud Asri',
    tagline: 'Segar, alami & cerah (Palet Awal)',
    themeColor: '#047857',
    swatches: ['#059669', '#0d9488', '#d1fae5', '#e0f2fe', '#fef3c7', '#065f46'],
  },
  {
    id: 'navy_pemerintahan',
    name: 'Biru Pemerintahan',
    tagline: 'Formal, tegas & berwibawa (Gaya Instansi)',
    themeColor: '#1e3a5f',
    swatches: ['#1e3a5f', '#2b598a', '#dbeafe', '#f0f9ff', '#fef3c7', '#132742'],
  },
];

export const DEFAULT_SITE_THEME = 'colorful';
const THEME_STORAGE_KEY = 'rt003_site_theme';

export function getThemeMeta(themeId) {
  return (
    SITE_THEMES.find((t) => t.id === themeId) ||
    SITE_THEMES.find((t) => t.id === DEFAULT_SITE_THEME)
  );
}

export function applySiteTheme(themeId) {
  if (typeof document === 'undefined') return;
  const meta = getThemeMeta(themeId);
  document.documentElement.setAttribute('data-theme', meta.id);

  const metaTag = document.querySelector('meta[name="theme-color"]');
  if (metaTag) {
    metaTag.setAttribute('content', meta.themeColor);
  }
  try {
    localStorage.setItem(THEME_STORAGE_KEY, meta.id);
  } catch {
    // Ignore storage errors in restricted contexts
  }
}

export function getCachedSiteTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && SITE_THEMES.some((t) => t.id === saved)) {
      return saved;
    }
  } catch {
    // Ignore storage errors
  }
  return DEFAULT_SITE_THEME;
}
