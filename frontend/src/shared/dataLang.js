// The language of the data (stores, categories, products...): each has its own database on the backend.
// The user app's own texts follow it (src/i18n), the admin app's stay in English. Kept in localStorage, shared by the admin and end user apps.
const KEY = 'super.dataLang';

/** The language of the API without a language in its path (/super-api). */
export const DEFAULT_DATA_LANG = 'en';
export const DATA_LANGS = ['en', 'he'];

/** Until the user picks one with the flags: Hebrew in the user app, English in the admin app (/admin). */
const initialLang = () => (/^\/admin(\/|$)/.test(window.location.pathname) ? 'en' : 'he');

function read() {
  try {
    const lang = window.localStorage.getItem(KEY);
    return DATA_LANGS.includes(lang) ? lang : initialLang();
  } catch {
    return initialLang(); // storage is blocked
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
