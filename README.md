# Grand Pokédex

**Live demo:** [pokedex.alirusta.workers.dev](https://pokedex.alirusta.workers.dev)

A personal Pokédex built with React and the [PokéAPI](https://pokeapi.co/), designed like a classic red Pokédex that smoothly folds open. It has grown into a small Pokémon companion: browse entries and items, filter Pokémon by type and ability, build teams in the Team Lab, and battle in a turn-based Battle Arena with iconic trainers, weather and lore-matched arenas, all saved locally in your browser.

## Current Features

### Pokédex

- **Pokédex hardware UI:** Classic red chassis with a pulsing camera lens while scanning, status LEDs, global sound mute toggle, and a smooth closed-to-open display bay (respecting `prefers-reduced-motion`).
- **Instant EN / DE / JA autocomplete:** Search by English, German, or Japanese name, Pokédex number (`25`, `#25`), or special form (`Mega Charizard X`, `Glurak`, `ピカチュウ`) with keyboard navigation and popularity-aware ranking backed by a compact static index.
- **Interactive sprite stage & game versions:** Toggle Front / Back, Shiny (front and back), and official Pokémon cries right on the sprite stage, or switch between historical game-version sprites (`Gen I · Red / Blue` through `Gen IX`) with zero extra API calls.
- **Unified special-form switcher:** Switch between Mega, Gigantamax, and regional forms directly on the card with in-memory caching, or jump straight into a form from autocomplete.
- **In-LCD Sprite Viewer:** Click any sprite or the expand button to zoom (`1×`–`5×` via wheel, pinch, double-click/tap, or toolbar), pan, toggle Light/Dark backdrop, pop out to a native fullscreen `<dialog>`, and switch Front/Back, Shiny, Form, or Version (including Official Artwork and Pokémon HOME) while zoomed.
- **In-screen Inspector (Overview, Moves & Evolutions):** Switch the lower LCD between **Overview** (entry text, height/weight, base stats, clickable abilities with localized descriptions), **Moves** (Level-Up / All filter, paginated with swipe support, lazy-loaded elemental move pills with inline SVG type symbols, and Move Detail with Power/Accuracy/PP and type effectiveness matchups), and **Evolutions** (lazy-loaded interactive linear and branching evolution chains with localized trigger badges and item names).
- **Audio & cries:** Plays official PokéAPI cries with legacy fallback, controlled by a persisted header mute toggle.
- **Real evolution triggers:** Evolution badges show the actual method (level, item, trade, Link Trade, friendship, special items like the Gimmighoul Coin or Alcremie Sweets) instead of a generic "Special" label.
- **Multilingual (EN / DE / JA):** Instant language switching for UI copy, stats, types, official Pokémon names, abilities, and moves.

### Itemdex & Filters

- **Itemdex:** Search every item in EN / DE / JA right in the Pokédex tab, browse 8 strategic categories (including fossils and TMs), and see TM moves, evolution uses, form changes, and wild holders (one row with an expandable `+N more`).
- **Pokémon Filter:** Filter by type and ability, including a pure single-type option, with duplicate types blocked across dropdowns.
- **Ability Browser:** Browse and search all 314 abilities from the filter panel.

### Favorites & Team Lab

- **Favorites:** Star Pokémon into a collapsible Favorites shelf.
- **Teams:** Add the current Pokémon or form to a team with `+ Team`, and manage up to 6-member teams (new, rename, duplicate, delete) in the wider Team Lab workspace.
- **Editions & Training Plan:** Pick a game edition per team (National Dex or Gen I–IX version groups) to filter available Pokémon and learnsets, and plan each member's training steps (evolutions, TMs, level-up moves, items, custom steps) with notes.
- **Competitive sets:** Edit nature, EVs, IVs, ability, item, Tera type, and moves per member, with a trilingual move and held-item picker, guards against species-locked items, a stats legend, and a type coverage modal.
- **Import & export:** Import teams from Pokémon Showdown / Poképaste text or PKHeX Showdown `.txt` exports, export teams as Showdown text, share a team via URL, and back up or restore all teams as JSON.

### Battle Arena

- **Turn-based battles powered by [`@pkmn/sim`](https://github.com/pkmn/ps):** Real Pokémon Showdown battle mechanics, lazy-loaded only when the Battle Arena opens so the Pokédex stays light. Choose 6v6 or 1v1, playback speed (1×, 2×, Instant), and your trainer avatar.
- **Weather & arenas:** Sun, rain, sandstorm and snow effects on the battlefield, and lore-matched arenas with an arena picker.
- **Fair scaling & mechanics:** Opponent levels scale to your team, with Mega Evolution, Gen 9 Dynamax and Gigantamax handled correctly.
- **30 iconic & World Champion trainers:** Gym Leaders, Elite Four, rivals and villains, Champions, and World Champions with pixel trainer sprites, each with a curated level-50 team.
- **Randomizer:** Three modes (Mayhem, Optimized, Legendaries) generate random opposing teams, with Shiny support.
- **Battle audio:** PokéAPI cries and synthesized sound effects. The Music button is paused until custom royalty-free battle tracks are ready.
- **Trainer Card & Badge Case:** A local Trainer Card with an editable name, rank, win/loss/draw record, win rate, and current/best streak. Defeating each of the 30 trainers unlocks a badge (9 official Gym badge PNGs from PokéAPI and 21 custom enamel SVGs). Trainer sprites and the official Gym badge PNGs are bundled locally and fall back to Pokémon Showdown / PokéAPI and then to an inline SVG if a copy fails to load. Defeated trainers are marked in the opponent list. Stats live only in your browser's `localStorage`.
- **Backup & Quick Guide:** One JSON file backs up teams, favorites, the Trainer Card and avatars (Team Lab, Trainer Card or the `?` Quick Guide). The guide also explains what can erase saved data.

## Tech Stack

- React 19 & Vite 8
- `@pkmn/sim` battle simulator (lazy-split chunk)
- CSS Modules (zero runtime UI or animation libraries)
- ESLint 10 & Prettier 3
- Node 24 built-in test runner (`node --test`)
- GitHub Actions CI
- Cloudflare Workers hosting (static assets)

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
- `npm test` — run the unit tests with Node's built-in test runner

## Testing & CI

```bash
npm test
```

The tests in `tests/` cover pure logic such as the Trainer Card and badges, trainer data, Showdown/JSON team import and export, the randomizer, and battle set conversion. `tests/vite-compat.mjs` lets plain Node load the app's Vite-style imports, so no test framework is needed.

`.github/workflows/ci.yml` runs on every push to `main` and every pull request targeting `main`: it installs dependencies with `npm ci` and then runs lint, the Prettier check, the unit tests, and the production build.

## Project Structure

```text
.github/workflows/  # CI workflow (lint, format check, tests, build)
src/
├── components/     # Pokédex shell, search, card, Sprite Viewer, Inspector, Itemdex, filters, Team Lab, Battle Arena, Trainer Card (+ CSS Modules)
├── config/         # Legal link configuration (Impressum URL)
├── data/           # Compact static EN / DE / JA autocomplete index
├── hooks/          # Language, Pokémon data, sound, teams, bezel light
├── i18n/           # EN / DE / JA translations
├── services/       # PokéAPI client, search, teams, team sharing, battle engine, trainers, randomizer, audio, Trainer Card
├── styles/         # Global tokens and Rotom backdrop
└── utils/          # Type chart and evolution formatting
tests/              # Unit tests (node --test)
```

## Credits

Grand Pokédex is an unofficial, non-commercial fan and portfolio project. Pokémon and all related names, sprites, and cries are trademarks and © of Nintendo, Creatures Inc., GAME FREAK Inc., and The Pokémon Company.

- [PokéAPI](https://pokeapi.co/) — Pokémon data, sprites, cries, and Gym badge sprites (BSD-3-Clause)
- [Pokémon Showdown](https://pokemonshowdown.com/) — trainer and battle sprites (`play.pokemonshowdown.com`)
- [`@pkmn/sim`](https://github.com/pkmn/ps) — battle simulator (MIT)
- [Montserrat](https://fonts.google.com/specimen/Montserrat) — self-hosted font (SIL Open Font License 1.1)

## Privacy & Legal

No accounts, analytics or tracking cookies: all saved data stays in the browser's `localStorage`. The full privacy policy (EN / DE / JA) is built into the app's footer, and the Impressum links to the author's website.

## Roadmap

- **Battle music:** Custom royalty-free battle music tracks to re-enable the Music button, plus optional real 8-bit move sound effect clips.
