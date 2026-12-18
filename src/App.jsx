import { useLanguage } from './hooks/useLanguage'
import { usePokemon } from './hooks/usePokemon'
import { PokedexShell } from './components/PokedexShell'
import { SearchBar } from './components/SearchBar'
import { PokemonCard } from './components/PokemonCard'

// Root component: connects the language state and the search state to the
// Pokédex shell, the search bar and the Pokémon card.
export function App() {
  const { lang, setLang, t } = useLanguage()
  const { pokemon, isOpen, isLoading, errorCode, search, close } = usePokemon()

  // Closing hides the Close button, so move keyboard focus back to the search field
  function handleClose() {
    close()
    document.getElementById('pokedex-search')?.focus()
  }

  return (
    <PokedexShell
      lang={lang}
      onLangChange={setLang}
      t={t}
      isLoading={isLoading}
      isOpen={isOpen}
      onClose={handleClose}
      searchSlot={
        <SearchBar
          t={t}
          isLoading={isLoading}
          errorCode={errorCode}
          onSearch={search}
        />
      }
      screenSlot={
        pokemon ? (
          // Keyed by pokemon.id so shiny/hover state resets cleanly on each new result
          <PokemonCard key={pokemon.id} pokemon={pokemon} lang={lang} t={t} />
        ) : null
      }
    />
  )
}
