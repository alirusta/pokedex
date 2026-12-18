import { useEffect } from 'react'
import { useLanguage } from './hooks/useLanguage'
import { usePokemon } from './hooks/usePokemon'
import { useSound } from './hooks/useSound'
import { PokedexShell } from './components/PokedexShell'
import { SearchBar } from './components/SearchBar'
import { PokemonCard } from './components/PokemonCard'

// Root component: connects language, sound, and Pokémon search state to the
// Pokédex shell, the autocomplete search bar, and the Pokémon card.
export function App() {
  const { lang, setLang, t } = useLanguage()
  const { isMuted, toggleMute, playRotomSearch, playCry } = useSound()
  const {
    pokemon,
    isOpen,
    isLoading,
    isFormLoading,
    errorCode,
    search,
    selectForm,
    close,
  } = usePokemon()

  // Keep the tab title and meta description in the active language and Pokémon
  const pageTitle = pokemon
    ? `${pokemon.names[lang] || pokemon.slug} (#${String(pokemon.id).padStart(3, '0')}) — Grand Pokédex`
    : t.seoTitle
  useEffect(() => {
    document.title = pageTitle
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', t.seoDescription)
  }, [pageTitle, t.seoDescription])

  function handleSearch(rawQuery) {
    if (rawQuery.trim()) {
      playRotomSearch()
    }
    search(rawQuery)
  }

  // Closing hides the Close button, so move keyboard focus back to the search field
  function handleClose() {
    close()
    document.getElementById('pokedex-search')?.focus()
  }

  return (
    <PokedexShell
      lang={lang}
      onLangChange={setLang}
      isMuted={isMuted}
      onToggleMute={toggleMute}
      t={t}
      isLoading={isLoading || isFormLoading}
      isOpen={isOpen}
      onClose={handleClose}
      searchSlot={
        <SearchBar
          lang={lang}
          t={t}
          isLoading={isLoading}
          errorCode={errorCode}
          onSearch={handleSearch}
        />
      }
      screenSlot={
        pokemon ? (
          // Keyed by slug so sprite/version state resets cleanly on each Pokémon or form
          <PokemonCard
            key={pokemon.slug}
            pokemon={pokemon}
            lang={lang}
            t={t}
            isFormLoading={isFormLoading}
            onSelectForm={selectForm}
            onPlayCry={playCry}
          />
        ) : null
      }
    />
  )
}
