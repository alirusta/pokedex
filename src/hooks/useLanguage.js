import { useEffect, useState } from 'react'
import {
  DEFAULT_LANGUAGE,
  LANGUAGE_STORAGE_KEY,
  TRANSLATIONS,
} from '../i18n/translations'
import { readStorage } from '../services/storageKeys'

// Start with the saved language, then the browser language, then English
function detectInitialLanguage() {
  const saved = readStorage(LANGUAGE_STORAGE_KEY)
  if (saved && saved in TRANSLATIONS) return saved

  const browserLang = navigator.language?.slice(0, 2).toLowerCase()
  if (browserLang && browserLang in TRANSLATIONS) return browserLang

  return DEFAULT_LANGUAGE
}

/**
 * Manages the active UI language, persists it to localStorage,
 * and keeps <html lang> in sync for screen readers and fonts.
 */
export function useLanguage() {
  const [lang, setLangState] = useState(detectInitialLanguage)

  useEffect(() => {
    document.documentElement.lang = lang
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, lang)
    } catch {
      // Non-fatal if storage is blocked
    }
  }, [lang])

  function setLang(nextLang) {
    if (nextLang in TRANSLATIONS) {
      setLangState(nextLang)
    }
  }

  return {
    lang,
    setLang,
    t: TRANSLATIONS[lang] ?? TRANSLATIONS[DEFAULT_LANGUAGE],
  }
}
