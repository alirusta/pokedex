// Adding a new language only requires adding its code to LANGUAGES,
// a locale file next to this one and an entry in TRANSLATIONS below.
import { de } from './de'
import { en } from './en'
import { ja } from './ja'

export { LANGUAGE_STORAGE_KEY } from '../services/storageKeys'
export const DEFAULT_LANGUAGE = 'en'

export const LANGUAGES = [
  { code: 'en', label: 'EN', name: 'English' },
  { code: 'de', label: 'DE', name: 'Deutsch' },
  { code: 'ja', label: 'JA', name: '日本語' },
]

// All UI text per language. Error keys match the error codes from services/pokeapi.js.
export const TRANSLATIONS = { en, de, ja }
