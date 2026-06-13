import 'dayjs/locale/de'
import 'dayjs/locale/el'
import 'dayjs/locale/es'
import 'dayjs/locale/fr'
import 'dayjs/locale/ja'
import 'dayjs/locale/ko'
import 'dayjs/locale/pt'
import 'dayjs/locale/ro'
import 'dayjs/locale/ru'
import 'dayjs/locale/vi'
import 'dayjs/locale/zh-cn'
import 'dayjs/locale/zh-tw'

import { preferenceService } from '@data/PreferenceService'
import { loggerService } from '@logger'
import { defaultLanguage } from '@shared/config/constant'
import dayjs from 'dayjs'
import i18n from 'i18next'
import { initReactI18next } from 'react-i18next'

// Default language loaded synchronously (used as fallback)
import enUS from './locales/en-us.json'

const logger = loggerService.withContext('I18N')

// Map i18n language codes to dayjs locale codes
const dayjsLocaleMap: Record<string, string> = {
  'en-US': 'en',
  'ja-JP': 'ja',
  'ko-KR': 'ko',
  'ru-RU': 'ru',
  'zh-CN': 'zh-cn',
  'zh-TW': 'zh-tw',
  'de-DE': 'de',
  'el-GR': 'el',
  'es-ES': 'es',
  'fr-FR': 'fr',
  'pt-PT': 'pt',
  'ro-RO': 'ro',
  'vi-VN': 'vi'
}

// Language bundle loaders — each dynamic import produces a separate Vite chunk
const languageLoaders: Record<string, () => Promise<{ default: Record<string, string> }>> = {
  'zh-CN': () => import('./locales/zh-cn.json'),
  'zh-TW': () => import('./locales/zh-tw.json'),
  'ja-JP': () => import('./locales/ja-JP.json'),
  'ko-KR': () => import('./locales/ko-KR.json'),
  'de-DE': () => import('./translate/de-de.json'),
  'el-GR': () => import('./translate/el-gr.json'),
  'es-ES': () => import('./translate/es-es.json'),
  'fr-FR': () => import('./translate/fr-fr.json'),
  'pt-PT': () => import('./translate/pt-pt.json'),
  'ro-RO': () => import('./translate/ro-ro.json'),
  'ru-RU': () => import('./translate/ru-ru.json'),
  'vi-VN': () => import('./translate/vi-vn.json')
}

/** Languages whose bundles have already been loaded into i18n */
const loadedLanguages = new Set<string>(['en-US'])

/** Dynamically load a language bundle and register it with i18n */
async function loadLanguageBundle(lng: string): Promise<void> {
  if (loadedLanguages.has(lng)) return

  const loader = languageLoaders[lng]
  if (!loader) return

  // Skip in test environments where i18n is a mock
  if (typeof i18n.addResourceBundle !== 'function') return

  const mod = await loader()
  i18n.addResourceBundle(lng, 'translation', mod.default || mod)
  loadedLanguages.add(lng)
}

export const getLanguage = async () => {
  return (await preferenceService.get('app.language')) || navigator.language || defaultLanguage
}

export const getLanguageCode = async () => {
  return (await getLanguage()).split('-')[0]
}

export const setDayjsLocale = (language: string) => {
  const dayjsLocale = dayjsLocaleMap[language] || 'en'
  dayjs.locale(dayjsLocale)
}

/**
 * Change the i18n language, loading the bundle on demand if necessary.
 * Use this instead of `i18n.changeLanguage()` to ensure the language
 * bundle is loaded before switching.
 */
export const changeLanguage = async (lng: string): Promise<void> => {
  await loadLanguageBundle(lng)
  await i18n.changeLanguage(lng)
}

// ── Bootstrap ────────────────────────────────────────────────────────────────
// Initialize i18n first (so addResourceBundle is available), then load the
// user's preferred language bundle if it's not the default.
// In test environments (vitest), skip preferenceService but still init i18n.
const isTestEnv = typeof process !== 'undefined' && process.env?.NODE_ENV === 'test'
let initialLanguage = defaultLanguage
if (!isTestEnv) {
  initialLanguage = await getLanguage()
}

// For test environments, include zh-CN bundle so tests that expect Chinese text work
const testResources = isTestEnv
  ? await import('./locales/zh-cn.json').then((mod) => ({
      'en-US': { translation: enUS },
      'zh-CN': { translation: mod.default || mod }
    }))
  : { 'en-US': { translation: enUS } }

void i18n.use(initReactI18next).init({
  resources: testResources,
  lng: isTestEnv ? 'zh-CN' : initialLanguage,
  fallbackLng: defaultLanguage,
  interpolation: {
    escapeValue: false
  },
  saveMissing: true,
  missingKeyHandler: (_1, _2, key) => {
    logger.error(`Missing key: ${key}`)
  }
})

// Load the user's preferred language on demand (after init so addResourceBundle works)
if (!isTestEnv && initialLanguage !== defaultLanguage) {
  await loadLanguageBundle(initialLanguage)
}

export default i18n
