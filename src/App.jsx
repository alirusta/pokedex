import { useLanguage } from './hooks/useLanguage'
import { usePokemon } from './hooks/usePokemon'
import { PokedexShell } from './components/PokedexShell'
import { SearchBar } from './components/SearchBar'
import { PokemonCard } from './components/PokemonCard'

export function App() {
  const { lang, setLang, t } = useLanguage()
  const { pokemon, isOpen, isLoading, errorCode, search, close } = usePokemon()

  return (
    <PokedexShell
      lang={lang}
      onLangChange={setLang}
      t={t}
      isLoading={isLoading}
      isOpen={isOpen}
      onClose={close}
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
