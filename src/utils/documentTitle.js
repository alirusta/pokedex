const BRAND = 'Grand Pokédex'

// Browser tab title for the live view: Team Lab / Battle Arena show their
// localized mode name, the Pokédex shows the loaded Pokémon while open, and
// the closed or reset Pokédex falls back to the plain brand.
// In Items mode the open item's localized name replaces the Pokémon.
export function buildDocumentTitle({
  mode,
  isOpen,
  pokemon,
  lang,
  t,
  dexMode = 'pokemon',
  item = null,
  isItemOpen = false,
}) {
  if (mode === 'teamLab' || mode === 'battleArena') {
    return `${t.lab[mode]} — ${BRAND}`
  }
  if (mode === 'pokedex' && dexMode === 'items') {
    if (!isItemOpen || !item) return BRAND
    const name = item.names?.[lang] || item.names?.en || item.slug
    return `${name} — ${BRAND}`
  }
  if (isOpen && pokemon) {
    const name = pokemon.names?.[lang] || pokemon.slug
    return `${name} (#${String(pokemon.id).padStart(3, '0')}) — ${BRAND}`
  }
  return BRAND
}
