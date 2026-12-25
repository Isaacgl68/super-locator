// The UI's own texts (i18next + react-i18next). Both apps call initI18n() before they render: the user app with the data
// language, the admin app with English. In components: useTranslation() / <Trans>; in stores: i18n.t().
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import en from './locales/en.json';
import he from './locales/he.json';

/** Set the language of the page's texts, and its direction (Hebrew = right to left). It is fixed until the page reloads. */
export function initI18n(lang) {
  i18n.use(initReactI18next).init({
    lng: lang,
    fallbackLng: 'en',
    resources: { en: { translation: en }, he: { translation: he } },
    initAsync: false, // the texts are in the bundle: ready when this returns
    interpolation: { escapeValue: false }, // React escapes
  });
  document.documentElement.lang = lang;
  document.documentElement.dir = i18n.dir(lang);
}

export default i18n;
