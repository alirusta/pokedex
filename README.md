# Grand Pokédex

A personal Pokédex built with React and the [PokéAPI](https://pokeapi.co/), designed like a classic red Pokédex that smoothly folds open to reveal each Pokémon's entry.

## Current Features

- **Pokédex hardware UI:** Classic red chassis with a pulsing camera lens while scanning, status LEDs, global sound mute toggle, and a smooth closed-to-open display bay (respecting `prefers-reduced-motion`).
- **Instant EN / DE / JA autocomplete:** Search by English, German, or Japanese name, Pokédex number (`25`, `#25`), or special form (`Mega Charizard X`, `Glurak`, `ピカチュウ`) with keyboard navigation and popularity-aware ranking backed by a compact static index.
- **Interactive sprite stage & game versions:** Toggle Front / Back, Shiny (front and back), and official Pokémon cries right on the sprite stage, or switch between historical game-version sprites (`Gen I · Red / Blue` through `Gen IX`) with zero extra API calls.
- **Unified special-form switcher:** Switch between Mega, Gigantamax, and regional forms directly on the card with in-memory caching, or jump straight into a form from autocomplete.
- **Audio & cries:** Plays official PokéAPI cries with legacy fallback and a subtle Rotom cry on search, controlled by a persisted header mute toggle.
- **In-LCD Sprite Viewer:** Click any sprite or the expand button to zoom (`1×`–`5×` via wheel, pinch, double-click/tap, or toolbar), pan, toggle Light/Dark backdrop, pop out to a native fullscreen `<dialog>`, and switch Front/Back, Shiny, Form, or Version (including Official Artwork and Pokémon HOME) while zoomed.
- **In-screen Inspector (Overview, Moves & Evolutions):** Switch the lower LCD between **Overview** (entry text, height/weight, base stats, clickable abilities with localized descriptions), **Moves** (Level-Up / All filter, paginated with swipe support, lazy-loaded elemental move pills with inline SVG type symbols, and Move Detail with Power/Accuracy/PP and type effectiveness matchups), and **Evolutions** (lazy-loaded interactive linear and branching evolution chains with localized trigger badges and item names).
- **Favorites & Team Lab:** Star Pokémon into a collapsible Favorites shelf, add the current Pokémon or form to a team with `+ Team`, and manage up to 6-member teams (new, rename, duplicate, delete) in the wider Team Lab workspace. Everything is saved locally in your browser.
- **Multilingual (EN / DE / JA):** Instant language switching for UI copy, stats, types, official Pokémon names, abilities, and moves.

## Tech Stack

- React 19 & Vite 8
- CSS Modules (zero runtime UI or animation libraries)
- ESLint 10 & Prettier

## Local Setup

Requires Node.js 24+.

```bash
npm install
npm run dev
```

### Available Scripts

- `npm run dev` — start the local Vite dev server
- `npm run build` — create a production build in `dist/`
- `npm run preview` — preview the production build locally
- `npm run lint` — run ESLint
- `npm run format` — format all files with Prettier
- `npm run format:check` — verify Prettier formatting

## Project Structure

```text
src/
├── components/   # PokedexShell, SearchBar, PokemonCard (+ CSS Modules)
├── data/         # Compact static EN / DE / JA autocomplete index
├── hooks/        # useLanguage, usePokemon, useSound
├── i18n/         # EN / DE / JA translations
├── services/     # PokéAPI client, local search index, audio playback
└── styles/       # Global tokens and Rotom backdrop
```

## Roadmap

Grand Pokédex is structured to grow into a full Pokémon reference platform over time:

- **Encyclopedia:** Full held items, per-version Pokédex entries, and complete defensive type matchups.
- **Accounts & Teams:** User accounts with saved favorites and custom team builders.
- **Battle Simulator:** Turn-based matchup and damage calculator powered by the same core data.
