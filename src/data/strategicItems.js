/*
 * Shared Itemdex category metadata.
 * The full item list lives in src/data/itemCatalogData.js and loads lazily
 * when Items mode or Categories opens, keeping the main bundle lean.
 */

export const ITEM_CATEGORIES = [
  'all',
  'battle',
  'pokeballs',
  'medicine',
  'berries',
  'evolution',
  'mega-form',
  'stat-ev',
  'tms-hms',
]

export const ITEM_PAGE_SIZE = 12

// Matches PokéAPI TM (tm01..tm229) and HM (hm01..hm08) slugs
export function isMachineSlug(slug) {
  return /^(tm|hm)\d+$/.test(slug)
}
