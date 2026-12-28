import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { useLanguage } from './hooks/useLanguage'
import { usePokemon } from './hooks/usePokemon'
import { useItemdex } from './hooks/useItemdex'
import { useSound } from './hooks/useSound'
import { PokedexShell } from './components/PokedexShell'
import { LegalFooter } from './components/LegalFooter'
import { triggerRotomPulse } from './services/rotomActivity'
import { SearchBar } from './components/SearchBar'
import { PokemonCard } from './components/PokemonCard'
import { TeamLab } from './components/TeamLab'
import { ItemdexCard } from './components/Itemdex'
import {
  getAdjacentItemSlug,
  getRandomItemSlug,
  isItemCatalogLoaded,
  loadItemCatalog,
  searchItems,
} from './services/itemdex'
import itemStyles from './components/Itemdex.module.css'
import { PokemonFilter } from './components/PokemonFilter'
import { ItemCategories } from './components/ItemCategories'
import { findAbilityBySlug, loadFilterIndex } from './services/pokemonFilter'
import filterStyles from './components/PokemonFilter.module.css'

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
  // Itemdex: Pokémon | Items switch inside the Pokédex tab
  const [dexMode, setDexMode] = useState('pokemon')
  const itemsMode = dexMode === 'items'
  // Pokémon type / ability filter; its index loads on first open only
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterIndex, setFilterIndex] = useState(null)
  const [filterError, setFilterError] = useState(false)
  const [filters, setFilters] = useState({
    type1: null,
    type2: null,
    ability: null,
  })
  const [filterPage, setFilterPage] = useState(1)
  // Ability Browser view, search, page and return flag live here so they survive
  // the panel collapsing after a Pokémon is picked; cleared on Reset or close
  const [abilityBrowser, setAbilityBrowser] = useState({
    browsing: false,
    fromBrowser: false,
    query: '',
    page: 1,
  })
  const resetAbilityBrowser = () =>
    setAbilityBrowser({
      browsing: false,
      fromBrowser: false,
      query: '',
      page: 1,
    })
  const filterPanelRef = useRef(null)
  // Ability slug from a card badge, applied once the index has loaded
  const pendingAbilityRef = useRef(null)
  const [scrollToFilter, setScrollToFilter] = useState(0)
  const filterCount = [filters.type1, filters.type2, filters.ability].filter(
    (v) => v != null,
  ).length

  function ensureFilterIndex() {
    setFilterError(false)
    loadFilterIndex().then(
      (index) => {
        setFilterIndex(index)
        const slug = pendingAbilityRef.current
        if (!slug) return
        pendingAbilityRef.current = null
        const ability = findAbilityBySlug(index.abilities, slug)?.index
        if (ability == null) return
        setFilters({ type1: null, type2: null, ability })
        setFilterPage(1)
      },
      () => setFilterError(true),
    )
  }

  // Closes the open Pokémon card and drops ?pokemon= so the URL matches the view
  function closePokemonCard() {
    if (!isOpen && !isLoading) return
    close()
    const url = new URL(window.location.href)
    if (url.searchParams.has('pokemon')) {
      url.searchParams.delete('pokemon')
      window.history.pushState(null, '', url)
    }
  }

  // Opening the filter shows only its roster; filters and page stay as they were
  function toggleFilter() {
    if (!filterOpen) closePokemonCard()
    else resetAbilityBrowser()
    setFilterOpen((open) => !open)
    ensureFilterIndex()
  }

  function changeFilters(next) {
    setFilters(next)
    closePokemonCard()
  }

  // Ability badge on a Pokémon card: show the filter preset to that ability
  function handleFilterAbility(slug) {
    closePokemonCard()
    setMode('pokedex')
    setDexMode('pokemon')
    setFilterOpen(true)
    if (filterIndex) {
      const ability = findAbilityBySlug(filterIndex.abilities, slug)?.index
      if (ability != null) {
        setFilters({ type1: null, type2: null, ability })
        setFilterPage(1)
      }
    } else {
      pendingAbilityRef.current = slug
      ensureFilterIndex()
    }
    setScrollToFilter((n) => n + 1)
  }

  // Bring the filter panel into view after an ability badge opened it
  useEffect(() => {
    if (!scrollToFilter) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    filterPanelRef.current?.scrollIntoView({
      block: 'start',
      behavior: reduce ? 'auto' : 'smooth',
    })
  }, [scrollToFilter])
  // Item categories panel; category and page stay while an item card is open
  const [categoriesOpen, setCategoriesOpen] = useState(false)
  const [itemCategory, setItemCategory] = useState('all')
  const [itemPage, setItemPage] = useState(1)
  const [itemCatalogReady, setItemCatalogReady] = useState(isItemCatalogLoaded)
  const [itemCatalogError, setItemCatalogError] = useState(false)

  function ensureItemCatalog() {
    setItemCatalogError(false)
    loadItemCatalog().then(
      () => setItemCatalogReady(true),
      () => setItemCatalogError(true),
    )
  }
  const {
    item,
    isItemOpen,
    isItemLoading,
    itemError,
    catalog,
    loadItemList,
    searchItem,
    closeItem,
  } = useItemdex()
  const suggestItems = useCallback(
    (query, language) => searchItems(query, language, { catalog }),
    [catalog],
  )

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
  const pageTitle = buildDocumentTitle({
    mode,
    isOpen,
    pokemon,
    lang,
    t,
    dexMode,
    item,
    isItemOpen,
  })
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
        setDexMode('pokemon')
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
    setFilterOpen(false)
    scan()
    search(String(id))
  }

  function handleSearch(rawQuery) {
    if (rawQuery.trim()) {
      setFilterOpen(false)
      scan()
    }
    search(rawQuery)
  }

  // Closing hides the Close button, so move keyboard focus back to the search field
  function handleClose() {
    close()
    closeItem()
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

  // Switching Pokémon | Items clears the search field and loads the item list once
  function handleDexMode(next) {
    if (next === dexMode) return
    setDexMode(next)
    setSearchResetKey((k) => k + 1)
    if (next === 'items') {
      ensureItemCatalog()
      loadItemList()
    }
  }

  function handleItemSearch(rawQuery, suggestion) {
    if (!rawQuery.trim()) return
    setCategoriesOpen(false)
    scan()
    // Plain submit of a partial name (e.g. "master") opens the top suggestion
    const best =
      suggestion?.slug ??
      searchItems(rawQuery, lang, { catalog, limit: 1 })[0]?.slug ??
      null
    searchItem(rawQuery, best)
  }

  // Item navigation over the full curated catalog
  const currentItemSlug = itemsMode && isItemOpen && item ? item.slug : null
  const prevItemSlug = itemsMode
    ? getAdjacentItemSlug(currentItemSlug, -1)
    : null
  const nextItemSlug = itemsMode
    ? getAdjacentItemSlug(currentItemSlug, 1)
    : null
  function openItem(slug) {
    if (!slug) return
    searchItem(slug, slug)
  }
  function handleItemRandom() {
    setCategoriesOpen(false)
    scan()
    if (isItemCatalogLoaded()) {
      openItem(getRandomItemSlug(currentItemSlug))
    } else {
      loadItemCatalog()
        .then(() => {
          setItemCatalogReady(true)
          openItem(getRandomItemSlug(currentItemSlug))
        })
        .catch(() => setItemCatalogError(true))
    }
  }

  // Arrow keys step through items, unless typing or a dialog is open
  useEffect(() => {
    if (!itemsMode || mode !== 'pokedex') return
    function onKey(event) {
      if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const el = event.target
      if (
        el instanceof HTMLElement &&
        (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
      )
        return
      if (document.querySelector('dialog[open]')) return
      event.preventDefault()
      openItem(event.key === 'ArrowRight' ? nextItemSlug : prevItemSlug)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  // Evolution item badges on Pokémon cards switch to Items mode and open the item
  function handleEvolutionItem(slug) {
    setMode('pokedex')
    setDexMode('items')
    setSearchResetKey((k) => k + 1)
    ensureItemCatalog()
    loadItemList()
    scan()
    searchItem(slug, slug)
  }

  // A "held by" pill jumps back to Pokémon mode and opens that Pokémon
  function handleHolderSelect(slug) {
    setDexMode('pokemon')
    setSearchResetKey((k) => k + 1)
    scan()
    search(slug)
  }

  // The screen is open when the active mode shows a loaded entry
  const screenOpen = itemsMode ? isItemOpen && Boolean(item) : isOpen
  // Desktop shell also widens while the Filter or Categories panel is open
  const shellWide = screenOpen || (itemsMode ? categoriesOpen : filterOpen)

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
          {/* Favorites only apply to Pokémon */}
          {!itemsMode && (
            <FavoritesShelf
              favorites={store.favorites}
              lang={lang}
              t={t}
              wide={shellWide}
              onSelect={(slug) => search(slug)}
            />
          )}
          <PokedexShell
            isMuted={isMuted}
            onToggleMute={toggleMute}
            t={t}
            isLoading={itemsMode ? isItemLoading : isLoading || isFormLoading}
            isOpen={screenOpen}
            isWide={shellWide}
            onClose={handleClose}
            prevId={
              itemsMode ? (currentItemSlug ? prevItemSlug : null) : prevId
            }
            nextId={itemsMode ? nextItemSlug : nextId}
            onNavigate={(id) => (itemsMode ? openItem(id) : search(String(id)))}
            onRandom={itemsMode ? handleItemRandom : handleRandom}
            navLabels={
              itemsMode
                ? {
                    nav: t.itemdex.navLabel,
                    prev: t.itemdex.prevItem,
                    next: t.itemdex.nextItem,
                    random: t.itemdex.randomItem,
                  }
                : null
            }
            searchSlot={
              <>
                <div
                  className={itemStyles.modeToggle}
                  role="group"
                  aria-label={t.itemdex.modeLabel}
                >
                  {['pokemon', 'items'].map((key) => (
                    <button
                      key={key}
                      type="button"
                      className={itemStyles.modeBtn}
                      aria-pressed={dexMode === key}
                      onClick={() => handleDexMode(key)}
                    >
                      {t.itemdex[key]}
                    </button>
                  ))}
                </div>
                <SearchBar
                  key={`${dexMode}-${searchResetKey}`}
                  lang={lang}
                  t={t}
                  isLoading={itemsMode ? isItemLoading : isLoading}
                  isScanning={isScanning}
                  errorCode={itemsMode ? itemError : errorCode}
                  onSearch={itemsMode ? handleItemSearch : handleSearch}
                  suggest={itemsMode ? suggestItems : null}
                  extraAction={
                    itemsMode ? (
                      <button
                        type="button"
                        className={filterStyles.toggleBtn}
                        aria-expanded={categoriesOpen}
                        aria-controls="itemdex-categories-panel"
                        aria-label={t.itemCategories.toggleAria}
                        onClick={() => {
                          // Opening Categories shows only its roster
                          if (!categoriesOpen) closeItem()
                          setCategoriesOpen((open) => !open)
                          ensureItemCatalog()
                        }}
                      >
                        {t.itemCategories.toggle}
                        {itemCategory !== 'all' && (
                          <span className={filterStyles.badge}>1</span>
                        )}
                      </button>
                    ) : (
                      <button
                        type="button"
                        className={filterStyles.toggleBtn}
                        aria-expanded={filterOpen}
                        aria-controls="pokedex-filter-panel"
                        aria-label={t.filter.toggleAria}
                        onClick={toggleFilter}
                      >
                        {t.filter.toggle}
                        {filterCount > 0 && (
                          <span className={filterStyles.badge}>
                            {filterCount}
                          </span>
                        )}
                      </button>
                    )
                  }
                  labels={
                    itemsMode
                      ? {
                          searchLabel: t.itemdex.searchLabel,
                          placeholder: t.itemdex.placeholder,
                          suggestionsLabel: t.itemdex.suggestionsLabel,
                          notFound: t.itemdex.notFound,
                        }
                      : null
                  }
                />
                {!itemsMode && filterOpen && (
                  <PokemonFilter
                    index={filterIndex}
                    loadError={filterError}
                    onRetry={ensureFilterIndex}
                    lang={lang}
                    t={t}
                    filters={filters}
                    page={filterPage}
                    onFilters={changeFilters}
                    onPage={setFilterPage}
                    onSelect={(slug) => {
                      // Show the card alone; the filter stays behind its toggle
                      setFilterOpen(false)
                      scan()
                      search(slug)
                    }}
                    panelRef={filterPanelRef}
                    browser={abilityBrowser}
                    onBrowser={setAbilityBrowser}
                  />
                )}
                {itemsMode && categoriesOpen && (
                  <ItemCategories
                    lang={lang}
                    t={t}
                    category={itemCategory}
                    page={itemPage}
                    loading={!itemCatalogReady && !itemCatalogError}
                    error={itemCatalogError}
                    onRetry={ensureItemCatalog}
                    onCategory={(category) => {
                      setItemCategory(category)
                      closeItem()
                    }}
                    onPage={setItemPage}
                    disabled={isItemLoading}
                    onSelect={(slug) => {
                      // Show the item alone; category and page stay behind the toggle
                      setCategoriesOpen(false)
                      scan()
                      searchItem(slug, slug)
                    }}
                  />
                )}
              </>
            }
            screenSlot={
              itemsMode ? (
                item ? (
                  <ItemdexCard
                    item={item}
                    lang={lang}
                    t={t}
                    onSelectPokemon={handleHolderSelect}
                  />
                ) : null
              ) : pokemon ? (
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
                  onSelectItem={handleEvolutionItem}
                  onFilterAbility={handleFilterAbility}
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
