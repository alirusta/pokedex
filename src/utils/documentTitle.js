const BRAND = 'Grand Pokédex'

// Browser tab title for the live view: Team Lab / Battle Arena show their
// localized mode name, the Pokédex shows the loaded Pokémon while open, and
// the closed or reset Pokédex falls back to the plain brand.
export function buildDocumentTitle({ mode, isOpen, pokemon, lang, t }) {
  if (mode === 'teamLab' || mode === 'battleArena') {
    return `${t.lab[mode]} — ${BRAND}`
  }
  if (isOpen && pokemon) {
    const name = pokemon.names?.[lang] || pokemon.slug
    return `${name} (#${String(pokemon.id).padStart(3, '0')}) — ${BRAND}`
  }
  return BRAND
}
