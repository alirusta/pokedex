# Grand Pokédex

A fast, tactile Pokédex built in React around [PokéAPI](https://pokeapi.co/). Search any Pokémon by name or national Pokédex number, unfold the hardware screen, inspect base stats and abilities, flip sprites, and toggle shiny forms — in English, German, and Japanese.

## Features

- **Hardware-inspired shell:** Classic red Pokédex casing with a pulsing blue camera lens while scanning, status LEDs, and a smooth closed-to-open screen hinge (respects `prefers-reduced-motion`).
- **Search by name or number:** Supports inputs like `pikachu`, `25`, `#25`, or `mr mime` (automatically normalized to `mr-mime`), with clear error feedback for empty queries, unknown Pokémon, and network issues.
- **Interactive Pokémon card:** Color-coded type pills, front/back sprite preview on hover, click-to-toggle shiny form (with official artwork fallback when pixel sprites are unavailable), visual base stat bars, and abilities with hidden abilities tagged.
- **Multilingual (EN / DE / JA):** Instant language switching for UI copy, stats, types, and official localized Pokémon names from PokéAPI species data.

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
├── hooks/        # useLanguage, usePokemon
├── i18n/         # EN / DE / JA translations
├── services/     # PokéAPI client and query normalization
└── styles/       # Global tokens and Rotom backdrop
```

## Roadmap

Grand Pokédex is structured to grow into a full Pokémon reference platform over time:

- **Encyclopedia:** Full movesets, held items, evolution chains, and type effectiveness matchups.
- **Accounts & Teams:** User accounts with saved favorites and custom team builders.
- **Battle Simulator:** Turn-based matchup and damage calculator powered by the same core data.
