// Every localStorage key the app uses, all under the grand-pokedex- prefix
export const STORAGE_KEYS = {
  lang: 'grand-pokedex-lang',
  muted: 'grand-pokedex-muted',
  teams: 'grand-pokedex-teams-v1',
  favorites: 'grand-pokedex-favorites-v1',
  trainerCard: 'grand-pokedex-trainer-card-v1',
  avatar: 'grand-pokedex-trainer-avatar-v1',
  avatarP2: 'grand-pokedex-trainer-avatar-p2-v1',
  battleMusic: 'grand-pokedex-battle-music-v1',
}

export const LANGUAGE_STORAGE_KEY = STORAGE_KEYS.lang

// Names used by earlier releases, migrated on first read
export const LEGACY_KEYS = {
  teams: ['pokedex_teams_v1'],
  favorites: ['pokedex_favorites_v1'],
  trainerCard: ['pokedex_trainer_card_v1'],
  avatar: ['pokedex_trainer_avatar_v1'],
  avatarP2: ['pokedex_trainer_avatar_p2_v1'],
  battleMusic: ['pokedex_battle_music_v1'],
}

// Returns the stored string or null; never throws. A legacy value moves to the new
// key once, and the old entry is only removed after the copy was written.
export function readStorage(key, legacyKeys = [], storage) {
  try {
    const store = storage === undefined ? globalThis.localStorage : storage
    if (typeof store?.getItem !== 'function') return null
    const current = store.getItem(key)
    if (current !== null) return current
    for (const legacyKey of legacyKeys) {
      const value = store.getItem(legacyKey)
      if (value === null) continue
      try {
        store.setItem(key, value)
        store.removeItem(legacyKey)
      } catch {
        // Full or read-only storage: keep the old entry and use its value
      }
      return value
    }
    return null
  } catch {
    return null
  }
}
