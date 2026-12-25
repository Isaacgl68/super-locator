// The language of the data (stores, categories, products...): each has its own database on the backend.
// The user app's own texts follow it (src/i18n), the admin app's stay in English. Kept in localStorage, shared by the admin and end user apps.
const KEY = 'super.dataLang';

export const DEFAULT_DATA_LANG = 'en';
export const DATA_LANGS = ['en', 'he'];

function read() {
  try {
    const lang = window.localStorage.getItem(KEY);
    return DATA_LANGS.includes(lang) ? lang : DEFAULT_DATA_LANG;
  } catch {
    return DEFAULT_DATA_LANG; // storage is blocked
  }
}

/**
 * This page's data language. Read once: a page never mixes two databases, even when another tab
 * switches (e.g. it can't save an English floor plan into the Hebrew database).
 */
export const dataLang = read();

/** Switch the database: remember the language and reload the page, so nothing loaded from the other one is left. */
export function switchDataLang(lang) {
  if (lang === dataLang) return;
  window.localStorage.setItem(KEY, lang);
  window.location.reload();
}
