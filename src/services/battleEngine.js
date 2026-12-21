import { chooseAiAction } from './battleAi'
import { getEntryBySlug, getSpeciesById } from './pokemonSearch'

// Lazy-load @pkmn/sim so the initial Pokédex and Team Lab bundles never pay its cost
let simPromise = null
export function loadSim() {
  if (!simPromise) {
    simPromise = import('@pkmn/sim')
  }
  return simPromise
}

// Sensible STAB fallback moves when a Team Lab member has 0 moves equipped
const FALLBACK_STAB_MOVES = {
  normal: ['Body Slam', 'Quick Attack'],
  fire: ['Flamethrower', 'Flame Charge'],
  water: ['Surf', 'Aqua Jet'],
  electric: ['Thunderbolt', 'Spark'],
  grass: ['Energy Ball', 'Magical Leaf'],
  ice: ['Ice Beam', 'Ice Shard'],
  fighting: ['Brick Break', 'Mach Punch'],
  poison: ['Sludge Bomb', 'Poison Jab'],
  ground: ['Earthquake', 'Bulldoze'],
  flying: ['Air Slash', 'Aerial Ace'],
  psychic: ['Psychic', 'Psybeam'],
  bug: ['Bug Buzz', 'X-Scissor'],
  rock: ['Rock Slide', 'Ancient Power'],
  ghost: ['Shadow Ball', 'Shadow Sneak'],
  dragon: ['Dragon Claw', 'Dragon Pulse'],
  dark: ['Dark Pulse', 'Crunch'],
  steel: ['Flash Cannon', 'Iron Head'],
  fairy: ['Dazzling Gleam', 'Play Rough'],
}

function resolveSimSpecies(dex, member) {
  const candidates = []
  if (member.formSlug) candidates.push(member.formSlug)
  if (member.slug) candidates.push(member.slug)
  const entry = getSpeciesById(member.speciesId)
  if (entry?.names?.en) candidates.push(entry.names.en)

  for (const raw of candidates) {
    const sp = dex.species.get(raw)
    if (sp?.exists) return sp
  }
  return dex.species.get('Pikachu')
}

function resolveSimMoves(dex, member, species) {
  const moves = []
  for (const slug of member.moves ?? []) {
    const m = dex.moves.get(slug)
    if (m?.exists && !moves.includes(m.name)) {
      moves.push(m.name)
    }
    if (moves.length >= 4) break
  }
  if (moves.length > 0) return moves

  // Auto-fill STAB + Quick Attack + Tackle so @pkmn/sim never crashes on empty movesets
  for (const type of species.types ?? []) {
    const pool = FALLBACK_STAB_MOVES[type.toLowerCase()] ?? []
    for (const moveName of pool) {
      if (!moves.includes(moveName)) moves.push(moveName)
      if (moves.length >= 3) break
    }
    if (moves.length >= 3) break
  }
  for (const extra of ['Quick Attack', 'Tackle', 'Protect']) {
    if (moves.length >= 4) break
    if (!moves.includes(extra)) moves.push(extra)
  }
  return moves
}

export function memberToPokemonSet(dex, member) {
  const species = resolveSimSpecies(dex, member)
  const moves = resolveSimMoves(dex, member, species)

  let ability = species.abilities?.[0] || ''
  if (member.abilitySlug) {
    const ab = dex.abilities.get(member.abilitySlug)
    if (ab?.exists) ability = ab.name
  }

  let item = ''
  if (member.item) {
    const it = dex.items.get(member.item)
    if (it?.exists) item = it.name
  }

  const level = Math.min(100, Math.max(1, Number(member.level) || 50))

  return {
    name: '',
    species: species.name,
    item,
    ability,
    moves,
    level,
    nature: 'Serious',
    evs: { hp: 85, atk: 85, def: 85, spa: 85, spd: 85, spe: 85 },
    ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
    gigantamax: Boolean(member.gmax),
  }
}

function parseHpString(hpStr) {
  if (!hpStr)
    return { hp: 100, maxHp: 100, hpPct: 100, status: null, fainted: false }
  const parts = hpStr.trim().split(' ')
  if (parts[0] === '0' || parts[1] === 'fnt') {
    return { hp: 0, maxHp: 100, hpPct: 0, status: null, fainted: true }
  }
  const [curRaw, maxRaw] = parts[0].split('/')
  const cur = Number(curRaw)
  const max = Number(maxRaw) || 100
  const hpPct =
    max > 0 ? Math.max(0, Math.min(100, Math.round((cur / max) * 100))) : 0
  const status = parts[1] && parts[1] !== 'fnt' ? parts[1] : null
  return { hp: cur, maxHp: max, hpPct, status, fainted: cur <= 0 }
}

function makeMonState(dex, member, set) {
  const sp = dex.species.get(set.species)
  const entry = getEntryBySlug(member.formSlug || member.slug)
  const dexNum = member.speciesId || sp.num || 25
  const spriteId = member.spriteId || dexNum
  return {
    uid: member.uid || `${dexNum}-${Math.random().toString(36).slice(2, 6)}`,
    speciesName: sp.name,
    baseSpecies: (sp.baseSpecies || sp.name).toLowerCase(),
    dexNum,
    spriteId,
    slug: entry?.slug || member.slug || sp.id,
    level: set.level,
    hp: 100,
    maxHp: 100,
    hpPct: 100,
    status: null,
    fainted: false,
    active: false,
    types: (sp.types ?? ['Normal']).map((t) => t.toLowerCase()),
    item: set.item,
    ability: set.ability,
  }
}

function enrichRequest(dex, req) {
  if (!req?.active?.[0]?.moves) return req
  const enrichedMoves = req.active[0].moves.map((m) => {
    const data = dex.moves.get(m.id || m.move)
    return {
      ...m,
      type: (data?.type || 'Normal').toLowerCase(),
      category: data?.category || 'Physical',
      basePower: data?.basePower || 0,
      accuracy: data?.accuracy ?? 100,
    }
  })
  return {
    ...req,
    active: [
      { ...req.active[0], moves: enrichedMoves },
      ...req.active.slice(1),
    ],
  }
}

function parseIdent(ident) {
  // Format: "p1a: Charizard" or "p2a: Blastoise"
  const side = ident?.startsWith('p2') ? 'p2' : 'p1'
  const name = ident?.includes(': ')
    ? ident.split(': ').slice(1).join(': ')
    : ident || ''
  return { side, name }
}

/**
 * Interactive @pkmn/sim battle session. Emits immutable snapshots via onStateChange
 * whenever protocol lines or p1 requests arrive.
 */
export class BattleSession {
  constructor({ sim, p1Team, p2Team, format = '6v6', onStateChange }) {
    this.sim = sim
    this.dex = sim.Dex
    this.onStateChange = onStateChange
    this.destroyed = false
    this.logCounter = 0
    this.hitCounter = 0
    this.requestCounter = 0
    this.p1Memory = {}
    this.p2Memory = {}
    this.latestP1Request = null

    const limit = format === '1v1' ? 1 : 6
    const p1Members = p1Team.members.slice(0, limit)
    const p2Members = p2Team.members.slice(0, limit)

    const p1Sets = p1Members.map((m) => memberToPokemonSet(this.dex, m))
    const p2Sets = p2Members.map((m) => memberToPokemonSet(this.dex, m))

    this.state = {
      status: 'running',
      format,
      turn: 0,
      winner: null,
      sides: {
        p1: {
          name: p1Team.name || 'Player',
          activeIndex: 0,
          pokemon: p1Members.map((m, i) =>
            makeMonState(this.dex, m, p1Sets[i]),
          ),
        },
        p2: {
          name: p2Team.name || 'Opponent',
          activeIndex: 0,
          pokemon: p2Members.map((m, i) =>
            makeMonState(this.dex, m, p2Sets[i]),
          ),
        },
      },
      request: null,
      requestId: 0,
      waitingForPlayer: false,
      lastHit: null,
      log: [],
    }

    this.stream = new sim.BattleStreams.BattleStream()
    this.p1Packed = sim.Teams.pack(p1Sets)
    this.p2Packed = sim.Teams.pack(p2Sets)
  }

  start() {
    this._readLoop()
    // gen9customgame@@@!Team Preview allows National Dex, Mega/Primal/Ultra, and starts Turn 1 immediately
    this.stream.write('>start {"formatid":"gen9customgame@@@!Team Preview"}\n')
    this.stream.write(
      `>player p1 ${JSON.stringify({ name: 'p1', team: this.p1Packed })}\n`,
    )
    this.stream.write(
      `>player p2 ${JSON.stringify({ name: 'p2', team: this.p2Packed })}\n`,
    )
  }

  destroy() {
    this.destroyed = true
    try {
      this.stream.destroy()
    } catch {
      // Ignore already-closed stream
    }
  }

  chooseP1(choice) {
    if (this.destroyed || this.state.status !== 'running' || !choice) return
    this.state.waitingForPlayer = false
    this._emit()
    this.stream.write(`>p1 ${choice}\n`)
  }

  chooseAiForP1() {
    if (
      this.destroyed ||
      this.state.status !== 'running' ||
      !this.latestP1Request
    ) {
      return false
    }
    const choice = chooseAiAction(
      this.latestP1Request,
      this.state,
      this.dex,
      'p1',
      this.p1Memory,
    )
    if (!choice) return false
    this.chooseP1(choice)
    return true
  }

  _pushLog(entry) {
    this.logCounter += 1
    this.state.log = [
      ...this.state.log.slice(-119),
      { id: this.logCounter, ...entry },
    ]
  }

  _syncSideFromRequest(sideId, reqSide) {
    const side = this.state.sides[sideId]
    if (!side || !reqSide?.pokemon) return
    // Showdown reorders reqSide.pokemon so the active mon is always index 0.
    // Match each entry back to its real mon object (preserving dexNum/spriteId)
    // and adopt Showdown's slot order so "switch N" always targets the right mon.
    const pool = [...side.pokemon]
    const used = new Set()
    const reordered = reqSide.pokemon
      .map((p) => {
        const spName = p.details.split(',')[0].trim()
        const sp = this.dex.species.get(spName)
        const spLower = (sp?.exists ? sp.name : spName).toLowerCase()
        const baseLower = (
          sp?.exists ? sp.baseSpecies || sp.name : spName.split('-')[0]
        ).toLowerCase()

        let matchIdx = pool.findIndex(
          (m, i) => !used.has(i) && m.speciesName.toLowerCase() === spLower,
        )
        if (matchIdx < 0) {
          matchIdx = pool.findIndex(
            (m, i) => !used.has(i) && m.baseSpecies === baseLower,
          )
        }
        if (matchIdx < 0) {
          matchIdx = pool.findIndex((_, i) => !used.has(i))
        }
        const target = matchIdx >= 0 ? pool[matchIdx] : null
        if (matchIdx >= 0) used.add(matchIdx)
        if (!target) return null

        const parsed = parseHpString(p.condition)
        target.hp = parsed.hp
        target.maxHp = parsed.maxHp
        target.hpPct = parsed.hpPct
        target.status = parsed.status
        target.fainted = parsed.fainted
        target.active = Boolean(p.active)
        if (sp?.exists) {
          target.speciesName = sp.name
          target.types = (sp.types ?? ['Normal']).map((t) => t.toLowerCase())
        }
        return target
      })
      .filter(Boolean)

    if (reordered.length > 0) {
      side.pokemon = reordered
      const activeIdx = reordered.findIndex((m) => m.active)
      if (activeIdx >= 0) side.activeIndex = activeIdx
    }
  }

  _findMonIndex(sideId, speciesOrNick) {
    const side = this.state.sides[sideId]
    if (!side) return 0
    const clean = (speciesOrNick || '').split(',')[0].trim().toLowerCase()
    const exact = side.pokemon.findIndex(
      (m) => m.speciesName.toLowerCase() === clean,
    )
    if (exact >= 0) return exact
    const base = clean.split('-')[0]
    const partial = side.pokemon.findIndex((m) =>
      m.speciesName.toLowerCase().startsWith(base),
    )
    return partial >= 0 ? partial : side.activeIndex
  }

  _handleProtocolLine(line) {
    if (!line || !line.startsWith('|')) return
    const parts = line.split('|')
    const cmd = parts[1]

    if (cmd === 'request') {
      const raw = parts.slice(2).join('|')
      if (!raw) return
      const req = JSON.parse(raw)
      const sideId = req.side?.id
      if (!sideId) return

      this._syncSideFromRequest(sideId, req.side)

      if (req.teamPreview) {
        this.stream.write(`>${sideId} default\n`)
        return
      }

      if (sideId === 'p2') {
        if (!req.wait) {
          const choice = chooseAiAction(
            req,
            this.state,
            this.dex,
            'p2',
            this.p2Memory,
          )
          if (choice) this.stream.write(`>p2 ${choice}\n`)
        }
        return
      }

      // p1 request
      const enriched = enrichRequest(this.dex, req)
      this.latestP1Request = enriched
      this.state.request = enriched
      const waiting = !req.wait && this.state.status === 'running'
      this.state.waitingForPlayer = waiting
      if (waiting) {
        this.requestCounter += 1
        this.state.requestId = this.requestCounter
      }
      return
    }

    if (cmd === 'turn') {
      this.state.turn = Number(parts[2]) || this.state.turn + 1
      this._pushLog({ kind: 'turn', turn: this.state.turn })
      return
    }

    if (cmd === 'switch' || cmd === 'drag') {
      const { side, name } = parseIdent(parts[2])
      const details = parts[3] || name
      const speciesName = details.split(',')[0].trim()
      const idx = this._findMonIndex(side, speciesName)
      const sideObj = this.state.sides[side]
      sideObj.pokemon.forEach((m, i) => {
        m.active = i === idx
      })
      sideObj.activeIndex = idx
      const mon = sideObj.pokemon[idx]
      if (mon) {
        const sp = this.dex.species.get(speciesName)
        if (sp?.exists) {
          mon.speciesName = sp.name
          mon.types = (sp.types ?? ['Normal']).map((t) => t.toLowerCase())
        }
        const parsed = parseHpString(parts[4])
        if (side === 'p2' || !mon.maxHp || mon.maxHp === 100) {
          mon.hp = parsed.hp
          mon.maxHp = parsed.maxHp
        }
        mon.hpPct = parsed.hpPct
        mon.status = parsed.status
        mon.fainted = parsed.fainted
      }
      this._pushLog({
        kind: 'switch',
        side,
        dexNum: mon?.dexNum,
        species: speciesName,
      })
      return
    }

    if (cmd === 'move') {
      const { side, name } = parseIdent(parts[2])
      const mon =
        this.state.sides[side]?.pokemon[this.state.sides[side].activeIndex]
      this._pushLog({
        kind: 'move',
        side,
        dexNum: mon?.dexNum,
        species: mon?.speciesName || name,
        move: parts[3] || '',
      })
      return
    }

    if (cmd === '-damage' || cmd === '-heal') {
      const { side, name } = parseIdent(parts[2])
      const sideObj = this.state.sides[side]
      const mon = sideObj?.pokemon[sideObj.activeIndex]
      const parsed = parseHpString(parts[3])
      if (mon) {
        const prevPct = mon.hpPct
        mon.hpPct = parsed.hpPct
        if (side === 'p2' || parsed.maxHp > 100) {
          mon.hp = parsed.hp
          mon.maxHp = parsed.maxHp
        } else {
          mon.hp = Math.round((parsed.hpPct / 100) * mon.maxHp)
        }
        mon.status = parsed.status
        mon.fainted = parsed.fainted
        if (cmd === '-damage' && parsed.hpPct < prevPct) {
          this.hitCounter += 1
          this.state.lastHit = { side, nonce: this.hitCounter }
        }
      }
      if (cmd === '-heal') {
        this._pushLog({
          kind: 'heal',
          side,
          dexNum: mon?.dexNum,
          species: mon?.speciesName || name,
          hpPct: parsed.hpPct,
        })
      }
      return
    }

    if (cmd === '-supereffective') {
      this._pushLog({ kind: 'supereffective' })
      return
    }
    if (cmd === '-resisted') {
      this._pushLog({ kind: 'resisted' })
      return
    }
    if (cmd === '-immune') {
      this._pushLog({ kind: 'immune' })
      return
    }
    if (cmd === '-crit') {
      this._pushLog({ kind: 'crit' })
      return
    }
    if (cmd === '-miss') {
      this._pushLog({ kind: 'miss' })
      return
    }
    if (cmd === '-fail') {
      this._pushLog({ kind: 'fail' })
      return
    }

    if (cmd === '-status') {
      const { side, name } = parseIdent(parts[2])
      const mon =
        this.state.sides[side]?.pokemon[this.state.sides[side].activeIndex]
      if (mon) mon.status = parts[3] || null
      this._pushLog({
        kind: 'status',
        side,
        dexNum: mon?.dexNum,
        species: mon?.speciesName || name,
        status: parts[3] || '',
      })
      return
    }

    if (cmd === '-curestatus') {
      const { side } = parseIdent(parts[2])
      const mon =
        this.state.sides[side]?.pokemon[this.state.sides[side].activeIndex]
      if (mon) mon.status = null
      return
    }

    if (cmd === '-mega' || cmd === '-primal' || cmd === '-burst') {
      const { side, name } = parseIdent(parts[2])
      const mon =
        this.state.sides[side]?.pokemon[this.state.sides[side].activeIndex]
      const newSpecies = parts[3] || mon?.speciesName || name
      if (mon) {
        const megaCandidate =
          cmd === '-mega' && parts[4] ? `${newSpecies}-Mega` : newSpecies
        const sp = this.dex.species.get(megaCandidate)
        if (sp?.exists) {
          mon.speciesName = sp.name
          mon.types = (sp.types ?? mon.types).map((t) => t.toLowerCase())
        }
      }
      this._pushLog({
        kind: 'transform',
        side,
        dexNum: mon?.dexNum,
        species: mon?.speciesName || name,
      })
      return
    }

    if (cmd === 'faint') {
      const { side, name } = parseIdent(parts[2])
      const mon =
        this.state.sides[side]?.pokemon[this.state.sides[side].activeIndex]
      if (mon) {
        mon.hp = 0
        mon.hpPct = 0
        mon.fainted = true
        mon.status = null
      }
      this._pushLog({
        kind: 'faint',
        side,
        dexNum: mon?.dexNum,
        species: mon?.speciesName || name,
      })
      return
    }

    if (cmd === 'win') {
      const winnerName = parts[2] || ''
      const winner = winnerName === 'p1' ? 'p1' : 'p2'
      this.state.status = 'ended'
      this.state.winner = winner
      this.state.waitingForPlayer = false
      this._pushLog({
        kind: 'win',
        winner,
        name: this.state.sides[winner].name,
      })
      return
    }

    if (cmd === 'tie') {
      this.state.status = 'ended'
      this.state.winner = 'tie'
      this.state.waitingForPlayer = false
      this._pushLog({ kind: 'tie' })
    }
  }

  _emit() {
    if (this.destroyed || !this.onStateChange) return
    // Shallow clone top-level + sides so React re-renders cleanly
    this.onStateChange({
      ...this.state,
      sides: {
        p1: {
          ...this.state.sides.p1,
          pokemon: this.state.sides.p1.pokemon.map((m) => ({ ...m })),
        },
        p2: {
          ...this.state.sides.p2,
          pokemon: this.state.sides.p2.pokemon.map((m) => ({ ...m })),
        },
      },
    })
  }

  async _readLoop() {
    try {
      for await (const chunk of this.stream) {
        if (this.destroyed) break
        const lines = chunk.split('\n')
        for (let i = 0; i < lines.length; i++) {
          const line = lines[i]
          if (line.startsWith('|split|')) {
            // Process exact-HP line and skip the duplicate public percentage line
            if (i + 1 < lines.length) this._handleProtocolLine(lines[i + 1])
            i += 2
            continue
          }
          this._handleProtocolLine(line)
        }
        this._emit()
      }
    } catch (err) {
      if (!this.destroyed) {
        this._pushLog({
          kind: 'error',
          message: err?.message || 'Battle error',
        })
        this.state.status = 'ended'
        this.state.waitingForPlayer = false
        this._emit()
      }
    }
  }
}
