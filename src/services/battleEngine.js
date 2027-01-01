import { chooseAiAction } from './battleAi'
import { getEntryBySlug, getSpeciesById } from './pokemonSearch'

// Lazy-load @pkmn/sim so the initial Pokédex and Team Lab bundles never pay its cost
let simPromise = null
export function loadSim() {
  if (!simPromise) {
    simPromise = import('@pkmn/sim').then((sim) => {
      allowDynamaxOutsideGen8(sim)
      return sim
    })
  }
  return simPromise
}

// @pkmn/sim only allows Dynamax in Gen 8, but battles here run as gen9customgame.
// Lift that gen check so each side can Dynamax once, keeping every other rule
// (once per side, no Dynamax while able to Mega Evolve or after Mega Evolving).
function allowDynamaxOutsideGen8(sim) {
  const proto = sim.Side.prototype
  const canDynamaxNow = proto.canDynamaxNow
  proto.canDynamaxNow = function () {
    if (this.battle.gen === 8) return canDynamaxNow.call(this)
    // Sides start with dynamaxUsed = true outside Gen 8; clear it once per side
    if (!this.dynamaxUnlocked) {
      this.dynamaxUnlocked = true
      this.dynamaxUsed = false
    }
    return !this.dynamaxUsed
  }
  // Choosing "dynamax" is also rejected outside Gen 8, so parse that choice as Gen 8
  const chooseMove = proto.chooseMove
  proto.chooseMove = function (moveText, targetLoc = 0, event = '') {
    const battle = this.battle
    if (battle.gen === 8 || event !== 'dynamax') {
      return chooseMove.call(this, moveText, targetLoc, event)
    }
    const gen = battle.gen
    battle.gen = 8
    try {
      return chooseMove.call(this, moveText, targetLoc, event)
    } finally {
      battle.gen = gen
    }
  }
}

// Base playback durations (ms) at 1x speed; 2x scales by 0.48, instant flushes at 0ms
const BEAT_MS = {
  turn: 260,
  recall: 460,
  switch: 860,
  pause: 250,
  move: 540,
  damage: 520,
  callout: 320,
  heal: 340,
  status: 360,
  transform: 520,
  faint: 540,
}

const SPEED_SCALE = { '1x': 1, '2x': 0.48, instant: 0 }

const SELF_MOVE_TARGETS = new Set([
  'self',
  'allySide',
  'allyTeam',
  'adjacentAllyOrSelf',
  'allies',
])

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
  // Random teams carry the exact Showdown species (e.g. Tauros-Paldea-Blaze)
  if (member.simSpecies) candidates.push(member.simSpecies)
  if (member.formSlug) candidates.push(member.formSlug)
  if (member.slug) candidates.push(member.slug)
  const entry = getSpeciesById(member.speciesId)
  if (entry?.names?.en) candidates.push(entry.names.en)

  for (const raw of candidates) {
    let sp = dex.species.get(raw)
    // PokéAPI names gendered forms "-male" / "-female"; the sim uses the base name / "-F"
    if (!sp?.exists && typeof raw === 'string') {
      if (raw.endsWith('-male')) sp = dex.species.get(raw.slice(0, -5))
      else if (raw.endsWith('-female'))
        sp = dex.species.get(`${raw.slice(0, -7)}-f`)
    }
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

function clampLevel(level) {
  return Math.min(100, Math.max(1, Number(level) || 50))
}

// Highest level on the player's team (1-100), so the opponent never gets an unfair level gap
export function highestTeamLevel(members) {
  if (!members?.length) return 50
  return Math.max(...members.map((m) => clampLevel(m.level)))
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

  const level = clampLevel(member.level)

  // Iconic trainers bring their own nature/EVs; Team Lab members keep the defaults
  const nature = dex.natures.get(member.nature)
  const evs = { hp: 85, atk: 85, def: 85, spa: 85, spd: 85, spe: 85 }
  if (member.evs) {
    for (const stat of Object.keys(evs)) {
      evs[stat] = Math.min(252, Math.max(0, Number(member.evs[stat]) || 0))
    }
  }

  const ivs = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }
  if (member.ivs) {
    for (const stat of Object.keys(ivs)) {
      const value = Number(member.ivs[stat])
      if (Number.isFinite(value)) {
        ivs[stat] = Math.min(31, Math.max(0, Math.round(value)))
      }
    }
  }

  const set = {
    name: member.nickname || '',
    species: species.name,
    item,
    ability,
    moves,
    level,
    nature: nature?.exists ? nature.name : 'Serious',
    evs,
    ivs,
    gigantamax: Boolean(member.gmax),
    shiny: Boolean(member.shiny),
  }
  if (member.gender === 'M' || member.gender === 'F') set.gender = member.gender
  const happiness = Number(member.happiness)
  if (
    member.happiness !== null &&
    member.happiness !== undefined &&
    Number.isFinite(happiness)
  ) {
    set.happiness = Math.min(255, Math.max(0, Math.round(happiness)))
  }
  if (member.teraType) {
    const tera = dex.types.get(member.teraType)
    if (tera?.exists) set.teraType = tera.name
  }
  return set
}

// @pkmn/sim weather ids -> our weather keys (Snow is sent as "Snowscape")
const WEATHER_KEYS = {
  raindance: 'rain',
  sunnyday: 'sun',
  sandstorm: 'sand',
  snowscape: 'snow',
  snow: 'snow',
  hail: 'hail',
  desolateland: 'harshSun',
  primordialsea: 'heavyRain',
  deltastream: 'strongWinds',
}

// Maps a |-weather| id to a weather key, or null for "none" / unknown ids
export function weatherKeyFromId(id) {
  return WEATHER_KEYS[String(id ?? '').toLowerCase()] ?? null
}

const CHOICE_ITEMS = new Set(['choiceband', 'choicescarf', 'choicespecs'])

function itemInfo(dex, itemId) {
  if (!itemId) return null
  const it = dex.items.get(itemId)
  if (!it?.exists) return null
  return {
    id: it.id,
    name: it.name,
    shortDesc: it.shortDesc || it.desc || '',
    isChoice: CHOICE_ITEMS.has(it.id),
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

function toShowdownSpriteSlug(sp) {
  if (!sp?.exists) return null
  const base = (sp.baseSpecies || sp.name)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
  const forme = (sp.forme || '').toLowerCase().replace(/[^a-z0-9]+/g, '')
  return forme ? `${base}-${forme}` : base
}

function applySpeciesForm(mon, dex, speciesName) {
  if (!mon || !speciesName) return
  const sp = dex.species.get(speciesName)
  if (!sp?.exists) return
  const changed = sp.name !== mon.speciesName
  mon.speciesName = sp.name
  mon.types = (sp.types ?? mon.types ?? ['Normal']).map((t) => t.toLowerCase())
  mon.showdownSlug = toShowdownSpriteSlug(sp)
  if (!sp.forme) {
    mon.spriteSlug = null
  } else if (changed || !mon.spriteId || mon.spriteId === mon.dexNum) {
    mon.spriteSlug = toShowdownSpriteSlug(sp)
  }
}

function makeMonState(dex, member, set) {
  const sp = dex.species.get(set.species)
  const dexNum = member.speciesId || sp.num || 25
  const entry = getEntryBySlug(member.formSlug || member.slug)
  const spriteId = member.spriteId || entry?.id || dexNum
  return {
    uid: member.uid || `${dexNum}-${Math.random().toString(36).slice(2, 6)}`,
    speciesName: sp.name,
    baseSpecies: (sp.baseSpecies || sp.name).toLowerCase(),
    dexNum,
    spriteId,
    spriteSlug: null,
    showdownSlug: toShowdownSpriteSlug(sp),
    shiny: Boolean(set.shiny),
    slug: entry?.slug || member.slug || sp.id,
    level: set.level,
    hp: 100,
    maxHp: 100,
    hpPct: 100,
    status: null,
    fainted: false,
    active: false,
    // Hidden until its own send-out, so the other starter isn't shown before its throw
    recalled: true,
    types: (sp.types ?? ['Normal']).map((t) => t.toLowerCase()),
    item: itemInfo(dex, set.item),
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
      priority: data?.priority ?? 0,
      shortDesc: data?.shortDesc || data?.desc || '',
      target: data?.target || 'normal',
    }
  })
  const active = { ...req.active[0], moves: enrichedMoves }
  // While Dynamaxed the request lists the Max Moves by id only; add name, type and power
  const maxMoves = req.active[0].maxMoves?.maxMoves
  if (maxMoves) {
    active.maxMoves = {
      maxMoves: maxMoves.map((mm, i) =>
        enrichMaxMove(dex, mm, enrichedMoves[i]),
      ),
    }
  }
  return {
    ...req,
    active: [active, ...req.active.slice(1)],
  }
}

// Max Move power comes from the base move; a few G-Max moves keep their own fixed power
const FIXED_POWER_GMAX = new Set([
  'gmaxdrumsolo',
  'gmaxfireball',
  'gmaxhydrosnipe',
])
function enrichMaxMove(dex, mm, base) {
  const data = dex.moves.get(mm.move)
  const baseData = base ? dex.moves.get(base.id || base.move) : null
  const status = base?.category === 'Status'
  let basePower = 0
  if (!status) {
    basePower = FIXED_POWER_GMAX.has(data.id)
      ? data.basePower
      : baseData?.maxMove?.basePower || data.basePower || 0
  }
  return {
    ...mm,
    id: data.id,
    name: data.name,
    type: (data?.type || 'Normal').toLowerCase(),
    category: status ? 'Status' : base?.category || data.category,
    basePower,
    accuracy: true,
    priority: base?.priority ?? 0,
    shortDesc: data.shortDesc || data.desc || '',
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

function pickMembersForFormat(members, format, fighterIndex) {
  if (format !== '1v1') return members.slice(0, 6)
  if (!members.length) return []
  const safeIdx = Math.max(
    0,
    Math.min(members.length - 1, Number(fighterIndex) || 0),
  )
  return [members[safeIdx]]
}

/**
 * Interactive @pkmn/sim battle session with a sequential turn playback queue.
 * Emits immutable snapshots beat-by-beat via onStateChange scaled by speed.
 */
export class BattleSession {
  constructor({
    sim,
    p1Team,
    p2Team,
    format = '6v6',
    p1FighterIndex = 0,
    p2FighterIndex = 0,
    speed = '1x',
    onStateChange,
  }) {
    this.sim = sim
    this.dex = sim.Dex
    this.onStateChange = onStateChange
    this.speed = speed in SPEED_SCALE ? speed : '1x'
    this.destroyed = false
    this.logCounter = 0
    this.hitCounter = 0
    this.beatCounter = 0
    this.requestCounter = 0
    this.p1Memory = {}
    this.p2Memory = {}
    this.latestP1Request = null
    this.hasSentOut = { p1: false, p2: false }
    // Set after a recall beat so the next send-out on that side waits a beat
    this.recallPending = { p1: false, p2: false }
    this.pendingCallouts = []
    this.lastMoveTargetSide = 'p2'
    this.weatherBurstCounter = 0

    // Sequential playback queue state
    this.beatQueue = []
    this.draining = false
    this.activeTimer = null
    this.wakeDrain = null

    const p1Members = pickMembersForFormat(
      p1Team.members,
      format,
      p1FighterIndex,
    )
    // Scale the whole opponent team to the player's highest level (uses the full team, even in 1v1)
    const opponentLevel = highestTeamLevel(p1Team.members)
    const p2Members = pickMembersForFormat(
      p2Team.members,
      format,
      p2FighterIndex,
    ).map((m) => ({ ...m, level: opponentLevel }))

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
      activeBeat: null,
      choiceLocked: false,
      trickRoom: false,
      // Active weather key (rain, sun, ...) and a counter that bumps on every start/upkeep beat
      weather: null,
      weatherBurstId: 0,
      p1UsedMega: false,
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

  setSpeed(newSpeed) {
    if (!(newSpeed in SPEED_SCALE)) return
    this.speed = newSpeed
    // If the user switches to Instant mid-turn, cancel the current sleep to flush immediately
    if (newSpeed === 'instant' && this.wakeDrain) {
      if (this.activeTimer) {
        clearTimeout(this.activeTimer)
        this.activeTimer = null
      }
      const wake = this.wakeDrain
      this.wakeDrain = null
      wake()
    }
  }

  destroy() {
    this.destroyed = true
    this.beatQueue.length = 0
    if (this.activeTimer) {
      clearTimeout(this.activeTimer)
      this.activeTimer = null
    }
    if (this.wakeDrain) {
      const wake = this.wakeDrain
      this.wakeDrain = null
      wake()
    }
    try {
      this.stream.destroy()
    } catch {
      // Ignore already-closed stream
    }
  }

  chooseP1(choice) {
    if (this.destroyed || this.state.status !== 'running' || !choice) return
    this.state.waitingForPlayer = false
    this._emitSnapshot(
      this._cloneState({ waitingForPlayer: false, activeBeat: null }),
    )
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

  _cloneState(overrides = {}) {
    return {
      ...this.state,
      ...overrides,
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
    }
  }

  _emitSnapshot(snapshot) {
    if (this.destroyed || !this.onStateChange) return
    this.onStateChange(snapshot)
  }

  _enqueueBeat(activeBeat, baseMs, waitingForPlayer = false) {
    if (this.destroyed) return
    const snapshot = this._cloneState({
      waitingForPlayer,
      activeBeat,
    })
    this.beatQueue.push({ snapshot, baseMs })
    if (!this.draining) {
      this._drainQueue()
    }
  }

  _sleep(ms) {
    return new Promise((resolve) => {
      if (this.destroyed || ms <= 0) {
        resolve()
        return
      }
      this.wakeDrain = resolve
      this.activeTimer = setTimeout(() => {
        this.activeTimer = null
        this.wakeDrain = null
        resolve()
      }, ms)
    })
  }

  async _drainQueue() {
    this.draining = true
    try {
      while (this.beatQueue.length > 0 && !this.destroyed) {
        if (this.speed === 'instant') {
          const last = this.beatQueue[this.beatQueue.length - 1]
          this.beatQueue.length = 0
          this._emitSnapshot({ ...last.snapshot, activeBeat: null })
          continue
        }
        const item = this.beatQueue.shift()
        this._emitSnapshot(item.snapshot)
        const scale = SPEED_SCALE[this.speed] ?? 1
        const delay = Math.round(item.baseMs * scale)
        if (delay > 0 && !this.destroyed) {
          await this._sleep(delay)
        }
      }
    } finally {
      this.draining = false
    }
  }

  _flushPendingCallouts(side) {
    if (this.pendingCallouts.length === 0) return
    const callouts = this.pendingCallouts
    this.pendingCallouts = []
    for (const kind of callouts) {
      this._pushLog({ kind })
    }
    this.beatCounter += 1
    this._enqueueBeat(
      {
        type: 'callout',
        side: side || this.lastMoveTargetSide,
        callouts,
        nonce: this.beatCounter,
      },
      BEAT_MS.callout,
    )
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
          (m, i) =>
            !used.has(i) &&
            (m.gmaxFrom || m.speciesName).toLowerCase() === spLower,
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
          applySpeciesForm(target, this.dex, sp.name)
        }
        // Requests still name the base species, so keep the Gmax look while it lasts
        if (target.gmaxFrom) this._applyGmaxForm(target, true)
        target.item = itemInfo(this.dex, p.item)
        return target
      })
      .filter(Boolean)

    if (reordered.length > 0) {
      side.pokemon = reordered
      const activeIdx = reordered.findIndex((m) => m.active)
      if (activeIdx >= 0) side.activeIndex = activeIdx
    }
  }

  // Speed as the sim sees it (stages, status, item, ability, Tailwind).
  // Trick Room only reverses the order, so it is reported separately.
  _updateSpeeds() {
    const battle = this.stream.battle
    if (!battle) return
    for (const id of ['p1', 'p2']) {
      const live = battle[id]?.active?.[0]
      const mon = this.state.sides[id].pokemon.find((m) => m.active)
      if (mon) {
        mon.speed = live && !live.fainted ? live.getStat('spe') : null
      }
    }
    this.state.trickRoom = Boolean(battle.field.pseudoWeather.trickroom)
  }

  // Choice lock: holding a Choice item and the request disables every other usable move
  _updateChoiceLock(req) {
    const moves = req.active?.[0]?.moves
    const side = this.state.sides.p1
    const active = side.pokemon.find((m) => m.active)
    let locked = false
    if (moves?.length > 1 && active?.item?.isChoice && !req.forceSwitch) {
      const open = moves.filter((m) => !m.disabled)
      locked = open.length === 1 && open[0].id !== 'struggle'
    }
    this.state.choiceLocked = locked
  }

  // Swap a mon to its Gigantamax form (sprite + name) and back to the stored base form
  _applyGmaxForm(mon, on) {
    if (on) {
      if (!mon.gmaxFrom) mon.gmaxFrom = mon.speciesName
      const base =
        this.dex.species.get(mon.gmaxFrom).baseSpecies || mon.gmaxFrom
      applySpeciesForm(
        mon,
        this.dex,
        this.dex.species.get(mon.gmaxFrom + '-Gmax').exists
          ? mon.gmaxFrom + '-Gmax'
          : base + '-Gmax',
      )
    } else {
      const base = mon.gmaxFrom
      mon.gmaxFrom = null
      applySpeciesForm(mon, this.dex, base)
    }
  }

  // Drop Dynamax (and the Gigantamax look) from a mon
  _clearDynamax(mon) {
    if (!mon?.dynamax) return
    mon.dynamax = false
    mon.dynamaxTurns = 0
    if (mon.gmaxFrom) this._applyGmaxForm(mon, false)
  }

  _monFromIdent(ident) {
    const { side, name } = parseIdent(ident)
    const sideObj = this.state.sides[side]
    if (!sideObj) return null
    const clean = name.toLowerCase()
    return (
      sideObj.pokemon.find(
        (m) =>
          m.speciesName.toLowerCase() === clean ||
          // A Gigantamaxed mon shows its Gmax name, but the sim still uses the base name
          (m.gmaxFrom && m.gmaxFrom.toLowerCase() === clean),
      ) ||
      sideObj.pokemon[sideObj.activeIndex] ||
      null
    )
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

      this._flushPendingCallouts()
      this._syncSideFromRequest(sideId, req.side)
      if (sideId === 'p1') this._updateChoiceLock(req)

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

      // p1 request: the turn is fully resolved, so live Speeds are current
      this._updateSpeeds()
      const enriched = enrichRequest(this.dex, req)
      this.latestP1Request = enriched
      this.state.request = enriched
      const waiting = !req.wait && this.state.status === 'running'
      this.state.waitingForPlayer = waiting
      if (waiting) {
        this.requestCounter += 1
        this.state.requestId = this.requestCounter
        this._enqueueBeat(null, 0, true)
      }
      return
    }

    if (cmd === '-weather') {
      this._flushPendingCallouts()
      const raw = parts[2] || ''
      if (raw === 'none') {
        // Weather ended: name the weather that was active
        const ended = this.state.weather
        this.state.weather = null
        if (ended) {
          this._pushLog({ kind: 'weather', weather: ended, phase: 'end' })
          this._enqueueBeat(null, BEAT_MS.status)
        }
        return
      }
      const weather = weatherKeyFromId(raw)
      if (!weather) return
      // Upkeep fires at the end of each turn; anything else is a new weather starting
      const upkeep = parts.slice(3).some((p) => p.trim() === '[upkeep]')
      this.state.weather = weather
      this.weatherBurstCounter += 1
      this.state.weatherBurstId = this.weatherBurstCounter
      this._pushLog({
        kind: 'weather',
        weather,
        phase: upkeep ? 'upkeep' : 'start',
      })
      this._enqueueBeat(null, BEAT_MS.status)
      return
    }

    if (cmd === 'turn') {
      this._flushPendingCallouts()
      this.state.turn = Number(parts[2]) || this.state.turn + 1
      // Dynamax lasts the turn it starts plus the next two
      for (const id of ['p1', 'p2']) {
        for (const m of this.state.sides[id].pokemon) {
          if (m.dynamax && m.dynamaxTurn < this.state.turn) {
            m.dynamaxTurns = Math.max(1, m.dynamaxTurns - 1)
          }
        }
      }
      this._pushLog({ kind: 'turn', turn: this.state.turn })
      this.beatCounter += 1
      this._enqueueBeat(
        { type: 'turn', turn: this.state.turn, nonce: this.beatCounter },
        BEAT_MS.turn,
      )
      return
    }

    if (cmd === 'switch' || cmd === 'drag') {
      this._flushPendingCallouts()
      const { side, name } = parseIdent(parts[2])
      const details = parts[3] || name
      const speciesName = details.split(',')[0].trim()
      const idx = this._findMonIndex(side, speciesName)
      const sideObj = this.state.sides[side]
      const prevMon = sideObj.pokemon[sideObj.activeIndex]
      const nextMon = sideObj.pokemon[idx]

      // Voluntary switch-out plays a recall beam before sending out the replacement
      if (
        cmd === 'switch' &&
        this.hasSentOut[side] &&
        prevMon &&
        !prevMon.fainted &&
        prevMon !== nextMon
      ) {
        this.beatCounter += 1
        this._enqueueBeat(
          { type: 'recall', side, nonce: this.beatCounter },
          BEAT_MS.recall,
        )
        prevMon.recalled = true
        this.recallPending[side] = true
      }

      // Short empty-field pause between a recall (switch-out or faint) and the next throw
      if (this.recallPending[side]) {
        this.recallPending[side] = false
        this._enqueueBeat(null, BEAT_MS.pause)
      }

      sideObj.pokemon.forEach((m, i) => {
        m.active = i === idx
      })
      sideObj.activeIndex = idx
      const mon = sideObj.pokemon[idx]
      if (mon) {
        applySpeciesForm(mon, this.dex, speciesName)
        const parsed = parseHpString(parts[4])
        if (side === 'p2' || !mon.maxHp || mon.maxHp === 100) {
          mon.hp = parsed.hp
          mon.maxHp = parsed.maxHp
        }
        mon.hpPct = parsed.hpPct
        mon.status = parsed.status
        mon.fainted = parsed.fainted
      }
      // Unknown until the next request, rather than showing an old value
      if (mon) {
        mon.recalled = false
        mon.speed = null
      }
      // Dynamax ends on switch-out (usually via -end just before); make sure it is gone
      if (prevMon && prevMon !== nextMon) this._clearDynamax(prevMon)
      this.hasSentOut[side] = true
      this._pushLog({
        kind: 'switch',
        side,
        dexNum: mon?.dexNum,
        species: speciesName,
      })
      this.beatCounter += 1
      this._enqueueBeat(
        { type: 'switch', side, nonce: this.beatCounter },
        BEAT_MS.switch,
      )
      return
    }

    if (cmd === 'move') {
      this._flushPendingCallouts()
      const { side, name } = parseIdent(parts[2])
      const moveName = parts[3] || ''
      const targetIdent = parts[4] || ''
      const moveData = this.dex.moves.get(moveName)
      const moveType = (moveData?.type || 'Normal').toLowerCase()
      const category = moveData?.category || 'Physical'
      const targetSide = targetIdent
        ? parseIdent(targetIdent).side
        : side === 'p1'
          ? 'p2'
          : 'p1'
      const isSelfTarget =
        SELF_MOVE_TARGETS.has(moveData?.target) || targetSide === side
      this.lastMoveTargetSide = isSelfTarget
        ? side
        : side === 'p1'
          ? 'p2'
          : 'p1'

      const mon =
        this.state.sides[side]?.pokemon[this.state.sides[side].activeIndex]
      this._pushLog({
        kind: 'move',
        side,
        dexNum: mon?.dexNum,
        species: mon?.speciesName || name,
        move: moveName,
      })
      this.beatCounter += 1
      this._enqueueBeat(
        {
          type: 'move',
          side,
          targetSide: this.lastMoveTargetSide,
          moveName,
          moveType,
          moveId: moveData?.id || '',
          basePower: moveData?.basePower || 0,
          category,
          isSelfTarget,
          nonce: this.beatCounter,
        },
        BEAT_MS.move,
      )
      return
    }

    if (cmd === '-supereffective' || cmd === '-resisted' || cmd === '-crit') {
      this.pendingCallouts.push(cmd.slice(1))
      return
    }

    if (cmd === '-damage' || cmd === '-heal') {
      const { side, name } = parseIdent(parts[2])
      const sideObj = this.state.sides[side]
      const mon = sideObj?.pokemon[sideObj.activeIndex]
      const parsed = parseHpString(parts[3])
      let tookDamage = false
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
          tookDamage = true
          this.hitCounter += 1
          this.state.lastHit = { side, nonce: this.hitCounter }
        }
      }

      if (cmd === '-damage') {
        const callouts = this.pendingCallouts
        this.pendingCallouts = []
        for (const kind of callouts) {
          this._pushLog({ kind })
        }
        // Sandstorm / hail chip damage at end of turn
        const chip = /\[from\] (Sandstorm|Hail)\b/.exec(
          parts.slice(4).join('|'),
        )
        if (chip && mon) {
          this._pushLog({
            kind: 'weatherDamage',
            weather: chip[1] === 'Hail' ? 'hail' : 'sand',
            side,
            dexNum: mon.dexNum,
            species: mon.speciesName || name,
          })
        }
        this.beatCounter += 1
        this._enqueueBeat(
          {
            type: 'damage',
            side,
            tookDamage,
            callouts,
            nonce: this.beatCounter,
          },
          BEAT_MS.damage,
        )
        return
      }

      // -heal: silent heals (e.g. Dynamax max-HP change) only update HP
      if (parts.slice(4).some((p) => p.trim() === '[silent]')) {
        // Refresh the view without a heal log or animation
        this._enqueueBeat(null, 0)
        return
      }
      this._flushPendingCallouts(side)
      this._pushLog({
        kind: 'heal',
        side,
        dexNum: mon?.dexNum,
        species: mon?.speciesName || name,
        hpPct: parsed.hpPct,
      })
      this.beatCounter += 1
      this._enqueueBeat(
        { type: 'heal', side, nonce: this.beatCounter },
        BEAT_MS.heal,
      )
      return
    }

    if (cmd === '-immune' || cmd === '-miss' || cmd === '-fail') {
      const kind = cmd.slice(1)
      const targetSide = parts[2]
        ? parseIdent(parts[2]).side
        : this.lastMoveTargetSide
      this._pushLog({ kind })
      this.beatCounter += 1
      this._enqueueBeat(
        {
          type: 'callout',
          side: targetSide,
          callouts: [kind],
          nonce: this.beatCounter,
        },
        BEAT_MS.callout,
      )
      return
    }

    if (cmd === '-item' || cmd === '-enditem') {
      const mon = this._monFromIdent(parts[2])
      if (mon) mon.item = cmd === '-item' ? itemInfo(this.dex, parts[3]) : null
      return
    }

    if (cmd === '-status') {
      this._flushPendingCallouts()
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
      this.beatCounter += 1
      this._enqueueBeat(
        {
          type: 'status',
          side,
          status: parts[3] || '',
          nonce: this.beatCounter,
        },
        BEAT_MS.status,
      )
      return
    }

    if (cmd === '-curestatus') {
      const { side } = parseIdent(parts[2])
      const mon =
        this.state.sides[side]?.pokemon[this.state.sides[side].activeIndex]
      if (mon) mon.status = null
      return
    }

    // Dynamax: |-start|...|Dynamax| marks plain Dynamax, |Gmax marks Gigantamax
    if (
      (cmd === '-start' || cmd === '-end') &&
      (parts[3] || '').trim() === 'Dynamax'
    ) {
      const isGmax = cmd === '-start' && (parts[4] || '').trim() === 'Gmax'
      // Dynamax always affects the active mon; its label may be the base species name
      const sideId = parseIdent(parts[2]).side
      const side = this.state.sides[sideId]
      const mon = side?.pokemon[side.activeIndex]
      if (!mon) return
      if (cmd === '-start') {
        mon.dynamax = true
        mon.dynamaxTurns = 3
        mon.dynamaxTurn = this.state.turn
        if (isGmax) this._applyGmaxForm(mon, true)
      } else {
        // Switching out already ends Dynamax before the switch; skip a second revert
        if (!mon.dynamax) return
        this._clearDynamax(mon)
      }
      this._pushLog({
        kind: cmd === '-start' ? 'dynamax' : 'dynamaxEnd',
        side: sideId,
        dexNum: mon.dexNum,
        species: mon.speciesName,
      })
      this.beatCounter += 1
      this._enqueueBeat(
        { type: 'transform', side: sideId, nonce: this.beatCounter },
        BEAT_MS.transform,
      )
      return
    }

    if (cmd === 'detailschange' || cmd === '-formechange') {
      const { side } = parseIdent(parts[2])
      const mon =
        this.state.sides[side]?.pokemon[this.state.sides[side].activeIndex]
      const speciesName = (parts[3] || '').split(',')[0].trim()
      if (mon && speciesName) {
        applySpeciesForm(mon, this.dex, speciesName)
      }
      if (cmd === '-formechange') {
        this.beatCounter += 1
        this._enqueueBeat(
          { type: 'transform', side, nonce: this.beatCounter },
          BEAT_MS.transform,
        )
      }
      return
    }

    if (cmd === '-mega' || cmd === '-primal' || cmd === '-burst') {
      this._flushPendingCallouts()
      const { side, name } = parseIdent(parts[2])
      // One Mega Evolution per side per battle
      if (cmd === '-mega' && side === 'p1') this.state.p1UsedMega = true
      const mon =
        this.state.sides[side]?.pokemon[this.state.sides[side].activeIndex]
      const newSpecies = parts[3] || mon?.speciesName || name
      if (mon && !mon.spriteSlug) {
        const megaCandidate =
          cmd === '-mega' && parts[4] ? `${newSpecies}-Mega` : newSpecies
        applySpeciesForm(mon, this.dex, megaCandidate)
      }
      this._pushLog({
        kind: 'transform',
        side,
        dexNum: mon?.dexNum,
        species: mon?.speciesName || name,
      })
      this.beatCounter += 1
      this._enqueueBeat(
        { type: 'transform', side, nonce: this.beatCounter },
        BEAT_MS.transform,
      )
      return
    }

    if (cmd === 'faint') {
      this._flushPendingCallouts()
      const { side, name } = parseIdent(parts[2])
      const mon =
        this.state.sides[side]?.pokemon[this.state.sides[side].activeIndex]
      if (mon) {
        mon.hp = 0
        mon.hpPct = 0
        mon.fainted = true
        mon.status = null
        // A fainted mon sends no -end Dynamax line
        this._clearDynamax(mon)
      }
      this._pushLog({
        kind: 'faint',
        side,
        dexNum: mon?.dexNum,
        species: mon?.speciesName || name,
      })
      this.beatCounter += 1
      this._enqueueBeat(
        { type: 'faint', side, nonce: this.beatCounter },
        BEAT_MS.faint,
      )
      // After the faint is visible, a Pokéball recalls the fainted mon so the slot clears
      this.beatCounter += 1
      this._enqueueBeat(
        { type: 'recall', side, nonce: this.beatCounter },
        BEAT_MS.recall,
      )
      if (mon) mon.recalled = true
      this.recallPending[side] = true
      this._enqueueBeat(null, 0)
      return
    }

    if (cmd === 'win') {
      this._flushPendingCallouts()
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
      this._enqueueBeat(null, 0, false)
      return
    }

    if (cmd === 'tie') {
      this._flushPendingCallouts()
      this.state.status = 'ended'
      this.state.winner = 'tie'
      this.state.waitingForPlayer = false
      this._pushLog({ kind: 'tie' })
      this._enqueueBeat(null, 0, false)
    }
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
        this._flushPendingCallouts()
      }
    } catch (err) {
      if (!this.destroyed) {
        this._pushLog({
          kind: 'error',
          message: err?.message || 'Battle error',
        })
        this.state.status = 'ended'
        this.state.waitingForPlayer = false
        this._enqueueBeat(null, 0, false)
      }
    }
  }
}
