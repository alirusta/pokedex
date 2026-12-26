import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { useLanguage } from './hooks/useLanguage'
import { usePokemon } from './hooks/usePokemon'
import { useSound } from './hooks/useSound'
import { PokedexShell } from './components/PokedexShell'
import { LegalFooter } from './components/LegalFooter'
import { triggerRotomPulse } from './services/rotomActivity'
import { SearchBar } from './components/SearchBar'
import { PokemonCard } from './components/PokemonCard'
import { TeamLab } from './components/TeamLab'

const BattleArena = lazy(() => import('./components/BattleArena'))
import {
  FavoritesShelf,
  GuideButton,
  TypeMatrixButton,
  LangSwitch,
  ModeSwitch,
} from './components/AppModes'
import { QuickGuideDialog } from './components/QuickGuideDialog'
import { TypeMatrixDialog } from './components/TypeMatrixDialog'
import { useTeams } from './hooks/useTeams'
import { useTrainerProfile } from './hooks/useTrainerProfile'
import { downloadText } from './services/download'
import { decodeTeamParam, exportAllTeamsBackup } from './services/teamShare'
import modeStyles from './components/AppModes.module.css'
import { buildDocumentTitle } from './utils/documentTitle'

// Root component: connects language, sound, and Pokémon search state to the
// Pokédex shell, the autocomplete search bar, and the Pokémon card.
function readInitialTeamShare() {
  const teamParam = new URLSearchParams(window.location.search).get('team')
  if (!teamParam) return null
  const decoded = decodeTeamParam(teamParam)
  return decoded && decoded.members.length > 0
    ? { kind: 'ok', team: decoded }
    : { kind: 'error', team: null }
}

export function App() {
  const { lang, setLang, t } = useLanguage()
  const { isMuted, toggleMute, playCry } = useSound()
  const {
    pokemon,
    isOpen,
    isLoading,
    isFormLoading,
    errorCode,
    searchNonce,
    search,
    selectForm,
    close,
  } = usePokemon()
  const [initialTeamShare] = useState(readInitialTeamShare)
  const store = useTeams(t.lab.defaultTeamName, initialTeamShare?.team ?? null)
  const profile = useTrainerProfile()
  const [guideOpen, setGuideOpen] = useState(false)
  const [typeMatrixOpen, setTypeMatrixOpen] = useState(false)
  // Full JSON backup, shared by Team Lab, the Trainer Card and the Quick Guide
  const backup = {
    download() {
      const json = exportAllTeamsBackup(
        { teams: store.teams, activeId: store.activeTeam.id },
        {
          favorites: store.favorites,
          trainerCard: profile.trainerCard,
          avatars: profile.avatars,
        },
      )
      downloadText(json, 'pokedex-backup.json', 'application/json')
    },
    restore(data) {
      store.replaceAllTeams(data.teams, data.activeIndex)
      if (data.favorites) store.replaceFavorites(data.favorites)
      profile.restore(data)
    },
  }
  const [mode, setMode] = useState(() =>
    initialTeamShare ? 'teamLab' : 'pokedex',
  )
  const [teamNotice, setTeamNotice] = useState(() =>
    initialTeamShare ? { kind: initialTeamShare.kind } : null,
  )
  const [searchResetKey, setSearchResetKey] = useState(0)

  // Rotom flash only on Search and Random, never Prev/Next
  // Shiny face lasts ~1.2 s so even instant cached results show it
  const [isScanning, setIsScanning] = useState(false)
  const scanTimer = useRef(null)
  useEffect(() => () => clearTimeout(scanTimer.current), [])
  function scan() {
    clearTimeout(scanTimer.current)
    setIsScanning(true)
    triggerRotomPulse()
    scanTimer.current = setTimeout(() => setIsScanning(false), 1200)
  }

  // Keep the tab title in sync with the active mode, open Pokémon and language;
  // the meta description follows the active language
  const pageTitle = buildDocumentTitle({ mode, isOpen, pokemon, lang, t })
  useEffect(() => {
    document.title = pageTitle
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute('content', t.seoDescription)
  }, [pageTitle, t.seoDescription])

  // Clean ?team= from the address bar after importing (preserving ?pokemon= if present)
  useEffect(() => {
    const url = new URL(window.location.href)
    if (!url.searchParams.has('team')) return
    url.searchParams.delete('team')
    window.history.replaceState(null, '', url)
  }, [])

  // Shareable ?pokemon=<slug> URLs: load on start and on Back/Forward.
  // Those loads replace the entry (canonical slug) instead of pushing a new one.
  const replaceUrlRef = useRef(false)
  useEffect(() => {
    function loadFromUrl() {
      const slug = new URLSearchParams(window.location.search).get('pokemon')
      if (slug) {
        replaceUrlRef.current = true
        search(slug)
      } else {
        close()
      }
    }
    if (new URLSearchParams(window.location.search).has('pokemon')) {
      loadFromUrl()
    }
    window.addEventListener('popstate', loadFromUrl)
    return () => window.removeEventListener('popstate', loadFromUrl)
  }, [search, close])

  useEffect(() => {
    if (!isOpen || !pokemon) return
    const url = new URL(window.location.href)
    const replace = replaceUrlRef.current
    replaceUrlRef.current = false
    if (url.searchParams.get('pokemon') === pokemon.slug) return
    url.searchParams.set('pokemon', pokemon.slug)
    window.history[replace ? 'replaceState' : 'pushState'](null, '', url)
  }, [isOpen, pokemon])

  // Dex navigation over National Dex 1–1025, wrapping at both ends
  const MAX_DEX = 1025
  const currentId = isOpen && pokemon ? pokemon.id : null
  const prevId = currentId && (currentId === 1 ? MAX_DEX : currentId - 1)
  const nextId = currentId && (currentId === MAX_DEX ? 1 : currentId + 1)
  function handleRandom() {
    let id
    do {
      id = 1 + Math.floor(Math.random() * MAX_DEX)
    } while (id === currentId)
    scan()
    search(String(id))
  }

  function handleSearch(rawQuery) {
    if (rawQuery.trim()) {
      scan()
    }
    search(rawQuery)
  }

  // Closing hides the Close button, so move keyboard focus back to the search field
  function handleClose() {
    close()
    setSearchResetKey((k) => k + 1)
    const url = new URL(window.location.href)
    if (url.searchParams.has('pokemon')) {
      url.searchParams.delete('pokemon')
      window.history.pushState(null, '', url)
    }
    requestAnimationFrame(() =>
      document.getElementById('pokedex-search')?.focus(),
    )
  }

  function handleResetToPokedex() {
    setMode('pokedex')
    handleClose()
  }

  return (
    <>
      <div className={modeStyles.main}>
        <div className={modeStyles.topBar}>
          <ModeSwitch mode={mode} onChange={setMode} t={t} />
          <div className={modeStyles.topTools}>
            <LangSwitch lang={lang} onChange={setLang} t={t} />
            <TypeMatrixButton onClick={() => setTypeMatrixOpen(true)} t={t} />
            <GuideButton onClick={() => setGuideOpen(true)} t={t} />
          </div>
        </div>
        {mode === 'teamLab' && (
          <div className={modeStyles.panel}>
            <TeamLab
              t={t}
              lang={lang}
              store={store}
              isMuted={isMuted}
              onPlayCry={playCry}
              notice={teamNotice}
              onDismissNotice={() => setTeamNotice(null)}
              onReset={handleResetToPokedex}
              backup={backup}
            />
          </div>
        )}
        {mode === 'battleArena' && (
          <div className={modeStyles.panel}>
            <Suspense
              fallback={
                <p
                  style={{
                    color: '#e2e8f0',
                    fontWeight: 700,
                    padding: '2rem 1rem',
                  }}
                >
                  {t.battle.loadingEngine}
                </p>
              }
            >
              <BattleArena
                t={t}
                lang={lang}
                teams={store.teams}
                onReset={handleResetToPokedex}
                isMuted={isMuted}
                onToggleMute={toggleMute}
                isActive={mode === 'battleArena'}
                profile={profile}
                backup={backup}
              />
            </Suspense>
          </div>
        )}
        <div className={modeStyles.panel} hidden={mode !== 'pokedex'}>
          <FavoritesShelf
            favorites={store.favorites}
            lang={lang}
            t={t}
            wide={isOpen}
            onSelect={(slug) => search(slug)}
          />
          <PokedexShell
            isMuted={isMuted}
            onToggleMute={toggleMute}
            t={t}
            isLoading={isLoading || isFormLoading}
            isOpen={isOpen}
            onClose={handleClose}
            prevId={prevId}
            nextId={nextId}
            onNavigate={(id) => search(String(id))}
            onRandom={handleRandom}
            searchSlot={
              <SearchBar
                key={searchResetKey}
                lang={lang}
                t={t}
                isLoading={isLoading}
                isScanning={isScanning}
                errorCode={errorCode}
                onSearch={handleSearch}
              />
            }
            screenSlot={
              pokemon ? (
                // Keyed by species id + searchNonce so switching Pokémon resets the viewer,
                // while switching forms keeps zoom/pan and viewer state intact
                <PokemonCard
                  key={`${pokemon.id}-${searchNonce}`}
                  pokemon={pokemon}
                  lang={lang}
                  t={t}
                  isFormLoading={isFormLoading}
                  onSelectForm={selectForm}
                  onSelectPokemon={(query) => search(String(query))}
                  onPlayCry={playCry}
                  isFavorite={store.favorites.some(
                    (f) => f.slug === pokemon.slug,
                  )}
                  onToggleFavorite={store.toggleFavorite}
                  onAddToTeam={store.addToTeam}
                  onResetPokedex={handleResetToPokedex}
                />
              ) : null
            }
          />
        </div>
      </div>
      <LegalFooter t={t} />
      {guideOpen && (
        <QuickGuideDialog
          mode={mode}
          t={t}
          onDownload={backup.download}
          onClose={() => setGuideOpen(false)}
        />
      )}
      {typeMatrixOpen && (
        <TypeMatrixDialog
          pokemon={pokemon}
          lang={lang}
          teamMembers={store.activeTeam.members}
          t={t}
          onClose={() => setTypeMatrixOpen(false)}
        />
      )}
    </>
  )
}
