// Pure archetype recipes for the upgraded battle SFX. No audio graph here:
// each recipe returns plain layer descriptors that battleAudio.js plays.

export const normalizeMoveId = (id) =>
  String(id ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')

// Base duration (s) per tier; intensity stretches it inside the tier
const TIER_DUR = { calm: 0.17, mid: 0.3, heavy: 0.44 }
const TIER_SPAN = { calm: 0.09, mid: 0.11, heavy: 0.2 }

export function moveIntensity(basePower, category) {
  if (category === 'Status') return 0.3
  const bp = Number(basePower) || 0
  return Math.min(1, Math.max(0.12, bp / 130))
}

export function moveTier(basePower, category) {
  if (category === 'Status') return 'calm'
  const bp = Number(basePower) || 0
  if (bp >= 90) return 'heavy'
  if (bp >= 55) return 'mid'
  return 'calm'
}

const list = (s) => new Set(s.split(' '))

const MOVES = {
  'flame-jet': list(
    'ember flamethrower fireblast eruption blastburn overheat heatwave firepunch firefang flamewheel flareblitz sacredfire lavaplume flamespin flamecharge fierywrath pyroball burningjealousy bitterblade armorcannon torchsong mysticalfire inferno firepledge searingshot blueflare vcreate fusionflare magmastorm incinerate firelash',
  ),
  'water-squirt': list(
    'watergun bubble bubblebeam waterpulse brine aquajet watershuriken lifedew soak',
  ),
  'water-surge': list(
    'hydropump surf muddywater scald waterfall aquatail liquidation originpulse waterspout hydrocannon dive wavecrash sparklingaria surgingstrikes waterpledge razorshell clamp whirlpool',
  ),
  'electric-zap': list(
    'thundershock spark thunderfang nuzzle electroball chargebeam volswitch shockwave electroweb thunderwave zapcannon wildcharge discharge voltswitch plasmafists boltstrike fusionbolt zingzap thunderpunch',
  ),
  'thunder-strike': list('thunderbolt thunder'),
  'beam-charge': list(
    'hyperbeam solarbeam icebeam moonblast flashcannon dragonpulse aurorabeam signalbeam psychoboost prismaticlaser steelbeam triattack chargebeam terablast doomdesire dynamaxcannon photongeyser lusterpurge mistball originpulse freezedry',
  ),
  'quake-rumble': list(
    'earthquake earthpower bulldoze magnitude fissure precipiceblades drillrun dig thousandarrows thousandwaves highhorsepower sandtomb boneclub bonemerang',
  ),
  'slash-cut': list(
    'scratch slash cut nightslash xscissor leafblade airslash sacredsword psychocut razorleaf furycutter crosschop aerialace shadowclaw dragonclaw metalclaw crosspoison slash aquacutter bitterblade kowtowcleave ceaselessedge stoneaxe',
  ),
  'heavy-slam': list(
    'tackle bodyslam gigaimpact takedown doubleedge slam megapunch hammerarm woodhammer headcharge headbutt stompingtantrum closecombat superpower outrage thrash explosion selfdestruct hypervoice bodyslam skullbash strength pound quickattack extremespeed facade return frustration bodyslam ironhead playrough highjumpkick megakick seismic toss seismictoss submission',
  ),
  'multi-hit': list(
    'doubleslap cometpunch furyswipes pinmissile bulletseed rockblast iciclespear tailslap bonerush doublekick dualchop armthrust furyattack spikecannon barrage twineedle doublehit geargrind scaleshot tripleaxel populationbomb tachyoncutter watershuriken doubleironbash surgingstrikes triplekick bonemerang',
  ),
  'wind-storm': list(
    'gust hurricane whirlwind tailwind twister icywind bleakwindstorm springtidestorm sandsearstorm wildboltstorm airslash aeroblast air cutter aircutter heatwave ominouswind silverwind',
  ),
  'ice-crystal': list(
    'powdersnow blizzard iciclecrash avalanche icepunch iceshard icywind freezedry icefang iciclespear glaciate sheercold auroraveil hail snowscape',
  ),
  'rock-crash': list(
    'rockslide stoneedge rockthrow rocktomb powergem ancientpower rockblast smackdown diamondstorm accelerock rockwrecker headsmash meteorbeam saltcure',
  ),
  'psychic-warp': list(
    'psychic psybeam psyshock extrasensory zenheadbutt storedpower futuresight expandingforce psystrike psychocut confusion dreameater lumina crash luminacrash',
  ),
  'shadow-ghost': list(
    'shadowball hex nightshade phantomforce shadowforce astonish lick spite curse confuseray destinybond omninouswind ominouswind poltergeist astralbarrage moongeistbeam spectrealthief spectraltheif',
  ),
  'dragon-roar': list(
    'dracometeor outrage dragonrush dragonbreath dragonrage dragonpulse dragonclaw twister clangingscales clangoroussoulbreak roaring break breakingswipe breaking swipe',
  ),
  'metallic-clang': list(
    'ironhead irontail metalsound steelwing smartstrike meteormash gyroball heavyslam irondefense metalburst anchorshot geargrind kingsshield',
  ),
  'nature-bloom': list(
    'gigadrain megadrain absorb leechlife drainpunch drainingkiss hornleech oblivionwing paraboliccharge energyball leafstorm petalblizzard seedbomb solarblade magicalleaf synthesis leechseed strengthsap spore stunspore sleeppowder poisonpowder cottonspore aromatherapy grassyglide',
  ),
  'poison-sludge': list(
    'sludgebomb sludge sludgewave poisonjab gunkshot acidspray venomdrench acid toxic poisonfang poisontail crosspoison clearsmog smog belch mortalspin',
  ),
  'status-shield': list(
    'protect detect substitute kingsshield spikyshield banefulbunker wideguard quickguard craftyshield matblock endure magiccoat snatch',
  ),
  'status-buff': list(
    'swordsdance dragondance calmmind nastyplot bulkup agility rockpolish quiverdance shellsmash growth workup coil honeclaws irondefense acidarmor barrier amnesia cosmicpower defendorder harden withdraw recover roost synthesis moonlight morningsun softboiled slackoff rest bellydrum geomancy tailglow charge focusenergy stockpile reflect lightscreen auroraveil safeguard wish aromatherapy healbell refresh batonpass minimize doubleteam',
  ),
  'status-debuff': list(
    'growl leer tailwhip screech charm faketears metalsound scaryface stringshot sandattack smokescreen flash sweetscent tickle willowisp thunderwave toxic poisonpowder stunspore sleeppowder hypnosis spore stealthrock spikes toxicspikes stickyweb taunt torment encore disable swagger flatter confuseray haze defog knockoff trick switcheroo roar whirlwind',
  ),
}

const TYPE_FALLBACK = {
  normal: 'heavy-slam',
  fire: 'flame-jet',
  water: 'water-squirt',
  electric: 'electric-zap',
  grass: 'nature-bloom',
  ice: 'ice-crystal',
  fighting: 'heavy-slam',
  poison: 'poison-sludge',
  ground: 'quake-rumble',
  flying: 'wind-storm',
  psychic: 'psychic-warp',
  bug: 'multi-hit',
  rock: 'rock-crash',
  ghost: 'shadow-ghost',
  dragon: 'dragon-roar',
  dark: 'shadow-ghost',
  steel: 'metallic-clang',
  fairy: 'beam-charge',
}

const STATUS_PRIORITY = ['status-shield', 'status-buff', 'status-debuff']

export function resolveArchetype(beat) {
  const { moveId, moveType, category, isSelfTarget } = beat
  const id = normalizeMoveId(moveId)
  const type = String(moveType ?? 'normal').toLowerCase()
  if (category === 'Status') {
    for (const a of STATUS_PRIORITY) if (MOVES[a].has(id)) return a
    return isSelfTarget === false ? 'status-debuff' : 'status-buff'
  }
  for (const [a, ids] of Object.entries(MOVES)) {
    if (!a.startsWith('status-') && ids.has(id)) return a
  }
  let a = TYPE_FALLBACK[type] ?? 'heavy-slam'
  // Big water attacks roar like a wave, big electric ones strike like thunder
  if (a === 'water-squirt' && (Number(beat.basePower) || 0) >= 85)
    a = 'water-surge'
  if (a === 'electric-zap' && (Number(beat.basePower) || 0) >= 90)
    a = 'thunder-strike'
  return a
}

// ---------- layer builders ----------
const osc = (o) => ({ src: 'osc', wave: 'square', g: 0.3, ...o })
const noise = (o) => ({ src: 'noise', g: 0.3, ...o })

// Scale helpers: heavier tiers get more level, lower pitch and longer tails
const lvl = (k, tier) => k * { calm: 0.75, mid: 0.95, heavy: 1.15 }[tier]
const low = (f, tier) => f * { calm: 1.25, mid: 1, heavy: 0.8 }[tier]

function sub(d, tier, g = 0.5, at = 0) {
  return osc({
    wave: 'sine',
    f: tier === 'heavy' ? 140 : 110,
    f2: tier === 'heavy' ? 32 : 40,
    at,
    dur: d * 0.55,
    g,
  })
}

function cracks(d, n, filter, g, start = 0.1, color = 'white') {
  const out = []
  for (let i = 0; i < n; i++) {
    out.push(
      noise({
        color,
        at: start + ((d - start) * 0.8 * i) / Math.max(1, n),
        dur: 0.035 + 0.01 * (i % 2),
        g,
        filter,
      }),
    )
  }
  return out
}

const A = {
  'flame-jet'(d, tier, k) {
    const L = [
      noise({
        f: low(700, tier),
        f2: low(1800, tier) * (1 + k),
        dur: d,
        g: lvl(0.55, tier),
        filter: ['bandpass', 0, 0, 1.2],
        drive: true,
      }),
      noise({
        f: 300,
        f2: 120,
        dur: d * 0.9,
        g: lvl(0.35, tier),
        filter: ['lowpass', 0, 0, 0.8],
        color: 'brown',
      }),
      osc({
        wave: 'sawtooth',
        f: low(220, tier),
        f2: low(520, tier),
        dur: d * 0.8,
        g: lvl(0.16, tier),
        drive: true,
      }),
    ]
    L[0].filter = ['bandpass', L[0].f, L[0].f2, 1.2]
    L[1].filter = ['lowpass', 300, 120, 0.8]
    if (tier !== 'calm')
      L.push(
        ...cracks(
          d,
          tier === 'heavy' ? 5 : 3,
          ['highpass', 2500, 4000, 1],
          0.3,
        ),
      )
    if (tier === 'heavy') L.push(sub(d, tier, 0.55, d * 0.15))
    // Fire Blast / Eruption: extra blast boom on top of Flamethrower
    if (tier === 'heavy' && k > 0.8)
      L.push(
        noise({
          color: 'brown',
          at: d * 0.1,
          dur: d * 0.9,
          g: 0.5,
          filter: ['lowpass', 500, 80, 1.5],
        }),
      )
    return L
  },
  'water-squirt'(d, tier, k) {
    const n = tier === 'calm' ? 3 : tier === 'mid' ? 4 : 6
    const L = []
    for (let i = 0; i < n; i++) {
      const at = (d * 0.6 * i) / n
      L.push(
        osc({
          wave: 'sine',
          f: 500 + i * 90,
          f2: 1100 + i * 160 + k * 200,
          at,
          dur: d * 0.22,
          g: lvl(0.32, tier),
        }),
      )
    }
    L.push(
      noise({
        dur: d,
        g: lvl(0.22, tier),
        filter: ['highpass', 3000, 6000, 0.7],
      }),
    )
    if (tier === 'heavy') L.push(sub(d, tier, 0.4))
    return L
  },
  'water-surge'(d, tier) {
    const L = [
      noise({
        color: 'brown',
        dur: d,
        g: lvl(0.7, tier),
        filter: ['lowpass', 350, 1400, 1.4],
        sweepPeak: 0.45,
      }),
      noise({
        dur: d * 0.9,
        at: d * 0.1,
        g: lvl(0.25, tier),
        filter: ['highpass', 2500, 5000, 0.7],
      }),
      osc({
        wave: 'sine',
        f: 70,
        f2: 45,
        dur: d,
        g: lvl(0.45, tier),
        swell: true,
      }),
    ]
    if (tier === 'heavy') L.push(sub(d, tier, 0.5, d * 0.3))
    if (tier !== 'calm')
      L.push(...cracks(d, 3, ['bandpass', 1800, 3200, 2], 0.18, d * 0.35))
    return L
  },
  'electric-zap'(d, tier) {
    const L = [
      osc({
        wave: 'p12',
        f: 1900,
        f2: 1400,
        dur: d * 0.9,
        g: lvl(0.28, tier),
        fm: { ratio: 3.7, depth: 900 },
        trem: { rate: 38, depth: 0.6 },
      }),
      noise({
        dur: d * 0.8,
        g: lvl(0.22, tier),
        filter: ['highpass', 4000, 7000, 1],
      }),
    ]
    if (tier !== 'calm')
      L.push(
        osc({
          wave: 'p25',
          f: 2600,
          f2: 900,
          at: d * 0.2,
          dur: d * 0.6,
          g: lvl(0.18, tier),
          trem: { rate: 55, depth: 0.8 },
        }),
      )
    if (tier === 'heavy') L.push(sub(d, tier, 0.4))
    return L
  },
  'thunder-strike'(d, tier, k) {
    const L = [
      osc({
        wave: 'sawtooth',
        f: 1500,
        f2: 220,
        dur: d * 0.35,
        g: lvl(0.3, tier),
        fm: { ratio: 1.41, depth: 1600, depth2: 200 },
        drive: true,
      }),
      noise({
        dur: 0.05,
        g: lvl(0.6, tier),
        filter: ['highpass', 3000, 1500, 1],
      }),
      noise({
        color: 'brown',
        at: d * 0.12,
        dur: d * 0.88,
        g: lvl(0.75, tier),
        filter: ['lowpass', 900, 120, 1.2],
        trem: { rate: 9, depth: 0.5 },
      }),
      sub(d, tier, 0.6, d * 0.1),
    ]
    if (tier === 'heavy')
      L.push(
        ...cracks(d, 3, ['bandpass', 2000, 800, 3], 0.25, d * 0.05),
        osc({
          wave: 'p12',
          f: 2800,
          f2: 700,
          dur: d * 0.25,
          g: 0.2,
          trem: { rate: 60, depth: 0.9 },
        }),
      )
    // Thunder: longer rolling aftershock
    if (tier === 'heavy' && k > 0.8)
      L.push(
        noise({
          color: 'brown',
          at: d * 0.4,
          dur: d * 0.6,
          g: 0.45,
          filter: ['lowpass', 400, 70, 1],
          trem: { rate: 6, depth: 0.6 },
        }),
      )
    return L
  },
  'beam-charge'(d, tier) {
    const charge = d * (tier === 'calm' ? 0.25 : 0.32)
    const L = [
      osc({
        wave: 'p25',
        f: 300,
        f2: 2400,
        dur: charge,
        g: lvl(0.22, tier),
      }),
      osc({
        wave: 'sawtooth',
        f: 900,
        f2: 600,
        at: charge,
        dur: d - charge,
        g: lvl(0.26, tier),
        vib: { rate: 18, depth: 40 },
        drive: true,
      }),
      osc({
        wave: 'square',
        f: 1350,
        f2: 900,
        at: charge,
        dur: d - charge,
        g: lvl(0.18, tier),
        vib: { rate: 21, depth: 50 },
      }),
      noise({
        at: charge,
        dur: d - charge,
        g: lvl(0.18, tier),
        filter: ['bandpass', 2000, 5000, 1.5],
      }),
    ]
    if (tier === 'heavy') L.push(sub(d, tier, 0.5, charge))
    if (tier !== 'calm')
      L.push(
        osc({
          wave: 'triangle',
          f: 1800,
          f2: 1200,
          at: charge,
          dur: d - charge,
          g: 0.14,
        }),
      )
    return L
  },
  'quake-rumble'(d, tier) {
    const L = [
      osc({
        wave: 'sine',
        f: 62,
        f2: 38,
        dur: d,
        g: lvl(0.8, tier),
        trem: { rate: 13, depth: 0.55 },
      }),
      noise({
        color: 'brown',
        dur: d,
        g: lvl(0.5, tier),
        filter: ['lowpass', 260, 90, 1],
        trem: { rate: 11, depth: 0.4 },
      }),
    ]
    if (tier !== 'calm')
      L.push(
        ...cracks(
          d,
          tier === 'heavy' ? 6 : 3,
          ['bandpass', 700, 1400, 2.5],
          0.3,
          d * 0.1,
        ),
      )
    if (tier === 'heavy')
      L.push(
        osc({
          wave: 'triangle',
          f: 95,
          f2: 50,
          dur: d * 0.8,
          g: 0.4,
          trem: { rate: 7, depth: 0.5 },
        }),
      )
    return L
  },
  'slash-cut'(d, tier) {
    const L = [
      noise({
        dur: d * 0.55,
        g: lvl(0.5, tier),
        filter: ['highpass', 1500, 6500, 1.2],
      }),
      osc({
        wave: 'sawtooth',
        f: 2800,
        f2: 500,
        at: d * 0.12,
        dur: d * 0.45,
        g: lvl(0.22, tier),
        drive: true,
      }),
    ]
    if (tier !== 'calm')
      L.push(
        noise({
          at: d * 0.3,
          dur: d * 0.5,
          g: 0.3,
          filter: ['bandpass', 4000, 1200, 2],
        }),
        osc({
          wave: 'p25',
          f: 180,
          f2: 80,
          at: d * 0.35,
          dur: d * 0.4,
          g: 0.35,
        }),
      )
    if (tier === 'heavy') L.push(sub(d, tier, 0.45, d * 0.35))
    // slash is mid; keep tail to full d
    L.push(
      noise({
        at: d * 0.6,
        dur: d * 0.4,
        g: 0.08,
        filter: ['highpass', 5000, 7000, 1],
      }),
    )
    return L
  },
  'heavy-slam'(d, tier, k) {
    const hit = d * 0.18
    const L = [
      noise({
        dur: hit,
        g: lvl(0.3, tier),
        filter: ['bandpass', 800, 2500, 1],
      }),
      noise({
        at: hit,
        dur: d * 0.35,
        g: lvl(0.55, tier),
        filter: ['lowpass', 3000, 400, 1],
        drive: true,
      }),
      osc({
        wave: 'triangle',
        f: 160 + k * 20,
        f2: 45,
        at: hit,
        dur: d - hit,
        g: lvl(0.5 + k * 0.3, tier),
      }),
    ]
    if (tier !== 'calm')
      L.push(
        osc({
          wave: 'p25',
          f: 120,
          f2: 60,
          at: hit,
          dur: d * 0.4,
          g: 0.3,
          drive: true,
        }),
      )
    if (tier === 'heavy') L.push(sub(d, tier, 0.65, hit))
    return L
  },
  'multi-hit'(d, tier) {
    const n = tier === 'calm' ? 2 : tier === 'mid' ? 3 : 4
    const L = []
    for (let i = 0; i < n; i++) {
      const at = (d * 0.8 * i) / n
      const dur = d * 0.2
      L.push(
        noise({
          at,
          dur,
          g: lvl(0.4 + i * 0.05, tier),
          filter: ['bandpass', 1200 + i * 500, 2500 + i * 700, 2],
        }),
        osc({
          wave: 'p25',
          f: 420 + i * 110,
          f2: 180 + i * 50,
          at,
          dur,
          g: lvl(0.28, tier),
        }),
      )
    }
    // extend last tail to d
    L.push(
      noise({
        at: d * 0.85,
        dur: d * 0.15,
        g: 0.06,
        filter: ['highpass', 3000, 4000, 1],
      }),
    )
    if (tier === 'heavy')
      L.push({ ...sub(d, tier, 0.45, d * 0.6), dur: d * 0.4 })
    return L
  },
  'wind-storm'(d, tier) {
    const L = [
      noise({
        dur: d,
        g: lvl(0.85, tier),
        filter: ['bandpass', 500, 2600, 3],
        sweepPeak: 0.5,
      }),
      noise({
        dur: d,
        g: lvl(0.4, tier),
        filter: ['bandpass', 2200, 600, 5],
        trem: { rate: 6, depth: 0.6 },
      }),
    ]
    if (tier !== 'calm')
      L.push(
        osc({
          wave: 'sine',
          f: 700,
          f2: 1300,
          dur: d,
          g: 0.1,
          vib: { rate: 5, depth: 120 },
        }),
      )
    if (tier === 'heavy')
      L.push(
        noise({
          color: 'brown',
          dur: d,
          g: 0.45,
          filter: ['lowpass', 500, 200, 1],
        }),
        sub(d, tier, 0.35),
      )
    return L
  },
  'ice-crystal'(d, tier) {
    const notes = [2637, 3136, 3520, 4186]
    const n = tier === 'calm' ? 2 : tier === 'mid' ? 3 : 4
    const L = []
    for (let i = 0; i < n; i++) {
      L.push(
        osc({
          wave: 'triangle',
          f: notes[i],
          at: (d * 0.5 * i) / n,
          dur: d - (d * 0.5 * i) / n,
          g: lvl(0.2, tier),
        }),
      )
    }
    L.push(
      noise({
        at: d * 0.2,
        dur: d * 0.5,
        g: lvl(0.3, tier),
        filter: ['highpass', 5000, 8000, 1.5],
      }),
    )
    if (tier !== 'calm')
      L.push(...cracks(d, 3, ['highpass', 6000, 9000, 2], 0.22, d * 0.35))
    if (tier === 'heavy')
      L.push(
        osc({
          wave: 'sine',
          f: 140,
          f2: 60,
          at: d * 0.2,
          dur: d * 0.6,
          g: 0.4,
        }),
      )
    return L
  },
  'rock-crash'(d, tier) {
    const n = tier === 'calm' ? 2 : tier === 'mid' ? 3 : 5
    const L = []
    for (let i = 0; i < n; i++) {
      const at = (d * 0.7 * i) / n
      L.push(
        noise({
          at,
          dur: d * 0.25,
          g: lvl(0.5 - i * 0.04, tier),
          filter: ['bandpass', 900 - i * 80, 300, 1.8],
          drive: true,
        }),
        osc({
          wave: 'square',
          f: 200 - i * 15,
          f2: 70,
          at,
          dur: d * 0.22,
          g: lvl(0.25, tier),
        }),
      )
    }
    L.push(
      noise({
        color: 'brown',
        at: d * 0.3,
        dur: d * 0.7,
        g: lvl(0.3, tier),
        filter: ['lowpass', 600, 150, 1],
      }),
    )
    if (tier === 'heavy') L.push(sub(d, tier, 0.6, d * 0.05))
    return L
  },
  'psychic-warp'(d, tier) {
    const L = [
      osc({
        wave: 'sine',
        f: 880,
        f2: 1320,
        dur: d,
        g: lvl(0.3, tier),
        vib: { rate: 14, depth: 60 },
      }),
      osc({
        wave: 'triangle',
        f: 887,
        f2: 1331,
        dur: d,
        g: lvl(0.24, tier),
        vib: { rate: 16, depth: 70 },
      }),
      osc({
        wave: 'p25',
        f: 440,
        f2: 660,
        dur: d * 0.9,
        g: lvl(0.12, tier),
        trem: { rate: 22, depth: 0.7 },
      }),
    ]
    if (tier !== 'calm')
      L.push(
        osc({
          wave: 'sine',
          f: 1760,
          f2: 2640,
          at: d * 0.2,
          dur: d * 0.8,
          g: 0.12,
          vib: { rate: 19, depth: 90 },
        }),
      )
    if (tier === 'heavy')
      L.push(
        sub(d, tier, 0.4, d * 0.3),
        noise({ dur: d, g: 0.12, filter: ['bandpass', 3000, 1200, 4] }),
      )
    return L
  },
  'shadow-ghost'(d, tier) {
    const L = [
      osc({
        wave: 'sine',
        f: 420,
        f2: 160,
        dur: d,
        g: lvl(0.38, tier),
        vib: { rate: 4.5, depth: 45 },
        filter: ['lowpass', 1400, 500, 3],
      }),
      osc({
        wave: 'triangle',
        f: 427,
        f2: 150,
        dur: d,
        g: lvl(0.25, tier),
        vib: { rate: 5.5, depth: 55 },
      }),
      noise({
        color: 'brown',
        dur: d,
        g: lvl(0.2, tier),
        filter: ['bandpass', 900, 250, 4],
        trem: { rate: 3, depth: 0.6 },
      }),
    ]
    if (tier !== 'calm')
      L.push(
        osc({
          wave: 'sine',
          f: 210,
          f2: 80,
          at: d * 0.3,
          dur: d * 0.7,
          g: 0.3,
          vib: { rate: 3, depth: 20 },
        }),
      )
    if (tier === 'heavy') L.push(sub(d, tier, 0.4, d * 0.4))
    return L
  },
  'dragon-roar'(d, tier) {
    const L = [
      osc({
        wave: 'sawtooth',
        f: low(180, tier),
        f2: low(80, tier),
        dur: d,
        g: lvl(0.32, tier),
        fm: { ratio: 0.5, depth: 120, depth2: 40 },
        vib: { rate: 24, depth: 30 },
        drive: true,
      }),
      osc({
        wave: 'p25',
        f: low(92, tier),
        f2: low(55, tier),
        dur: d,
        g: lvl(0.3, tier),
        drive: true,
      }),
      noise({
        color: 'brown',
        at: d * 0.2,
        dur: d * 0.8,
        g: lvl(0.35, tier),
        filter: ['lowpass', 700, 180, 1],
      }),
    ]
    if (tier !== 'calm')
      L.push(
        osc({
          wave: 'sawtooth',
          f: low(360, tier),
          f2: low(140, tier),
          dur: d * 0.7,
          g: 0.14,
          fm: { ratio: 1.5, depth: 200 },
        }),
      )
    if (tier === 'heavy') L.push(sub(d, tier, 0.55, d * 0.1))
    return L
  },
  'metallic-clang'(d, tier) {
    const L = [
      osc({
        wave: 'sine',
        f: 1240,
        dur: d,
        g: lvl(0.28, tier),
        fm: { ratio: 2.76, depth: 1800, depth2: 80 },
      }),
      osc({
        wave: 'sine',
        f: 1870,
        dur: d * 0.8,
        g: lvl(0.16, tier),
        fm: { ratio: 3.41, depth: 1200, depth2: 60 },
      }),
      noise({
        dur: 0.04,
        g: lvl(0.45, tier),
        filter: ['highpass', 2500, 5000, 1],
      }),
    ]
    if (tier !== 'calm')
      L.push(
        osc({
          wave: 'triangle',
          f: 3100,
          f2: 2900,
          at: 0.01,
          dur: d * 0.7,
          g: 0.12,
        }),
        osc({ wave: 'square', f: 220, f2: 90, dur: d * 0.3, g: 0.3 }),
      )
    if (tier === 'heavy') L.push(sub(d, tier, 0.45))
    return L
  },
  'nature-bloom'(d, tier, k, opts) {
    const L = [
      noise({
        dur: d * 0.5,
        g: lvl(0.25, tier),
        filter: ['bandpass', 2500, 4500, 1.5],
        trem: { rate: 16, depth: 0.6 },
      }),
    ]
    const notes = opts?.drain ? [1319, 988, 784, 659] : [784, 988, 1319, 1568]
    const n = tier === 'calm' ? 2 : tier === 'mid' ? 3 : 4
    for (let i = 0; i < n; i++) {
      L.push(
        osc({
          wave: 'triangle',
          f: notes[i],
          f2: opts?.drain ? notes[i] * 0.75 : notes[i] * 1.01,
          at: d * 0.15 + (d * 0.55 * i) / n,
          dur: d - (d * 0.15 + (d * 0.55 * i) / n),
          g: lvl(0.24, tier),
        }),
      )
    }
    if (opts?.drain)
      L.push(
        osc({
          wave: 'sine',
          f: 1200,
          f2: 300,
          dur: d,
          g: lvl(0.25, tier),
          vib: { rate: 9, depth: 40 },
        }),
      )
    if (tier === 'heavy')
      L.push(
        osc({
          wave: 'p25',
          f: 392,
          f2: 523,
          at: d * 0.2,
          dur: d * 0.7,
          g: 0.14,
        }),
      )
    return L
  },
  'poison-sludge'(d, tier) {
    const n = tier === 'calm' ? 3 : tier === 'mid' ? 4 : 6
    const L = []
    for (let i = 0; i < n; i++) {
      const at = (d * 0.7 * i) / n
      L.push(
        osc({
          wave: 'sine',
          f: 620 - i * 40,
          f2: 180 - i * 10,
          at,
          dur: d * 0.22,
          g: lvl(0.34, tier),
          filter: ['bandpass', 900, 350, 6],
        }),
      )
    }
    L.push(
      noise({
        at: d * 0.1,
        dur: d * 0.9,
        g: lvl(0.16, tier),
        filter: ['highpass', 3500, 6000, 0.8],
      }),
    )
    if (tier !== 'calm')
      L.push(
        osc({
          wave: 'sawtooth',
          f: 140,
          f2: 90,
          dur: d,
          g: 0.16,
          filter: ['lowpass', 500, 250, 5],
          vib: { rate: 7, depth: 25 },
        }),
      )
    if (tier === 'heavy') L.push(sub(d, tier, 0.4, d * 0.2))
    return L
  },
  'status-buff'(d) {
    return [
      osc({ wave: 'p25', f: 523, dur: d * 0.3, g: 0.22 }),
      osc({ wave: 'p25', f: 659, at: d * 0.25, dur: d * 0.3, g: 0.22 }),
      osc({ wave: 'p25', f: 784, at: d * 0.5, dur: d * 0.5, g: 0.24 }),
      osc({
        wave: 'triangle',
        f: 1568,
        at: d * 0.5,
        dur: d * 0.5,
        g: 0.12,
        vib: { rate: 8, depth: 20 },
      }),
    ]
  },
  'status-debuff'(d) {
    return [
      osc({ wave: 'p12', f: 700, f2: 520, dur: d * 0.35, g: 0.22 }),
      osc({
        wave: 'p12',
        f: 520,
        f2: 330,
        at: d * 0.3,
        dur: d * 0.7,
        g: 0.24,
        vib: { rate: 6, depth: 18 },
      }),
      noise({
        at: d * 0.3,
        dur: d * 0.6,
        g: 0.1,
        filter: ['lowpass', 1800, 500, 1],
      }),
    ]
  },
  'status-shield'(d) {
    return [
      noise({ dur: d * 0.3, g: 0.25, filter: ['bandpass', 1200, 4000, 2] }),
      osc({
        wave: 'sine',
        f: 1047,
        dur: d,
        g: 0.26,
        fm: { ratio: 3.5, depth: 500, depth2: 30 },
      }),
      osc({ wave: 'triangle', f: 1568, at: d * 0.1, dur: d * 0.9, g: 0.14 }),
    ]
  },
}

const DRAIN = list(
  'gigadrain megadrain absorb leechlife drainpunch drainingkiss hornleech oblivionwing paraboliccharge strengthsap',
)

export function recipeDuration(layers) {
  return layers.reduce((m, l) => Math.max(m, (l.at ?? 0) + l.dur), 0)
}

export function buildMoveRecipe(beat = {}) {
  const archetype = resolveArchetype(beat)
  const tier = moveTier(beat.basePower, beat.category)
  const intensity = moveIntensity(beat.basePower, beat.category)
  const d = TIER_DUR[tier] + TIER_SPAN[tier] * intensity
  const drain = DRAIN.has(normalizeMoveId(beat.moveId))
  const layers = A[archetype](d, tier, intensity, { drain })
  return {
    archetype,
    tier,
    intensity,
    layers,
    duration: recipeDuration(layers),
    cue: `move:${archetype}:${tier}`,
  }
}

// ---------- upgraded impact / lifecycle / status SFX ----------
export const IMPACT_RECIPES = {
  hitNormal: () => [
    noise({
      dur: 0.09,
      g: 0.55,
      filter: ['lowpass', 3500, 600, 1],
      drive: true,
    }),
    osc({ wave: 'p25', f: 220, f2: 80, dur: 0.14, g: 0.45 }),
    osc({ wave: 'sine', f: 120, f2: 50, dur: 0.12, g: 0.4 }),
  ],
  hitSuper: () => [
    noise({ dur: 0.2, g: 0.7, filter: ['lowpass', 5000, 400, 1], drive: true }),
    osc({ wave: 'p25', f: 260, f2: 55, dur: 0.24, g: 0.5, drive: true }),
    osc({ wave: 'sine', f: 140, f2: 32, dur: 0.26, g: 0.65 }),
    ...cracks(0.26, 2, ['bandpass', 1800, 900, 2], 0.25, 0.04),
  ],
  hitResisted: () => [
    noise({ dur: 0.05, g: 0.25, filter: ['highpass', 2500, 4000, 1] }),
    osc({ wave: 'triangle', f: 420, f2: 300, dur: 0.1, g: 0.35 }),
  ],
  crit: () => [
    osc({ wave: 'p12', f: 2093, dur: 0.06, g: 0.3 }),
    osc({ wave: 'p12', f: 2637, at: 0.05, dur: 0.14, g: 0.3 }),
    noise({ dur: 0.05, g: 0.3, filter: ['highpass', 5000, 7000, 1] }),
  ],
  miss: () => [
    noise({ dur: 0.2, g: 0.3, filter: ['bandpass', 3000, 700, 2] }),
    osc({ wave: 'sine', f: 1200, f2: 500, dur: 0.18, g: 0.2 }),
  ],
  immune: () => [
    osc({
      wave: 'p25',
      f: 330,
      dur: 0.07,
      g: 0.3,
      filter: ['lowpass', 2000, 1200, 1],
    }),
    osc({ wave: 'p25', f: 262, at: 0.08, dur: 0.13, g: 0.3 }),
  ],
  fail: () => [
    osc({
      wave: 'sawtooth',
      f: 196,
      f2: 140,
      dur: 0.2,
      g: 0.28,
      filter: ['lowpass', 1200, 500, 2],
    }),
  ],
  heal: () => [
    osc({ wave: 'triangle', f: 784, dur: 0.08, g: 0.35 }),
    osc({ wave: 'triangle', f: 988, at: 0.06, dur: 0.08, g: 0.35 }),
    osc({ wave: 'triangle', f: 1319, at: 0.12, dur: 0.16, g: 0.35 }),
    osc({ wave: 'sine', f: 2637, at: 0.18, dur: 0.12, g: 0.1 }),
  ],
  statUp: () => [
    osc({ wave: 'p25', f: 659, dur: 0.06, g: 0.26 }),
    osc({ wave: 'p25', f: 880, at: 0.06, dur: 0.1, g: 0.26 }),
  ],
  statDown: () => [
    osc({ wave: 'p25', f: 587, dur: 0.06, g: 0.26 }),
    osc({ wave: 'p25', f: 440, at: 0.06, dur: 0.1, g: 0.26 }),
  ],
  ballThrow: () => [
    noise({ dur: 0.12, g: 0.3, filter: ['bandpass', 1200, 3000, 1.5] }),
    osc({ wave: 'p25', f: 900, f2: 300, dur: 0.12, g: 0.3 }),
    osc({ wave: 'triangle', f: 1400, at: 0.12, dur: 0.07, g: 0.3 }),
  ],
  ballRecall: () => [
    osc({ wave: 'p25', f: 300, f2: 1100, dur: 0.17, g: 0.32 }),
    noise({ dur: 0.14, g: 0.15, filter: ['bandpass', 2000, 4500, 2] }),
  ],
  transform: () => [
    osc({ wave: 'triangle', f: 523, dur: 0.1, g: 0.35 }),
    osc({ wave: 'triangle', f: 659, at: 0.07, dur: 0.1, g: 0.35 }),
    osc({ wave: 'triangle', f: 784, at: 0.14, dur: 0.1, g: 0.35 }),
    osc({
      wave: 'p25',
      f: 1047,
      at: 0.21,
      dur: 0.26,
      g: 0.26,
      vib: { rate: 10, depth: 15 },
    }),
    osc({
      wave: 'sine',
      f: 1568,
      at: 0.21,
      dur: 0.26,
      g: 0.16,
      fm: { ratio: 2, depth: 300, depth2: 20 },
    }),
    noise({ at: 0.21, dur: 0.24, g: 0.1, filter: ['highpass', 5000, 8000, 1] }),
  ],
  brn: () => [
    noise({
      dur: 0.26,
      g: 0.35,
      filter: ['bandpass', 600, 1600, 1.2],
      trem: { rate: 20, depth: 0.5 },
    }),
    osc({ wave: 'sawtooth', f: 300, f2: 170, dur: 0.24, g: 0.2, drive: true }),
    ...cracks(0.26, 3, ['highpass', 3000, 4500, 1], 0.2, 0.03),
  ],
  par: () => [
    osc({
      wave: 'p12',
      f: 1800,
      dur: 0.05,
      g: 0.3,
      trem: { rate: 50, depth: 0.8 },
    }),
    osc({
      wave: 'p12',
      f: 1500,
      at: 0.06,
      dur: 0.05,
      g: 0.3,
      trem: { rate: 50, depth: 0.8 },
    }),
    osc({
      wave: 'p12',
      f: 1900,
      at: 0.12,
      dur: 0.07,
      g: 0.3,
      fm: { ratio: 3.3, depth: 700 },
    }),
    noise({ dur: 0.18, g: 0.12, filter: ['highpass', 5000, 7000, 1] }),
  ],
  psn: () => [
    osc({
      wave: 'sine',
      f: 500,
      f2: 240,
      dur: 0.11,
      g: 0.36,
      filter: ['bandpass', 800, 300, 5],
    }),
    osc({
      wave: 'sine',
      f: 460,
      f2: 220,
      at: 0.11,
      dur: 0.12,
      g: 0.36,
      filter: ['bandpass', 800, 300, 5],
    }),
    noise({ at: 0.05, dur: 0.18, g: 0.1, filter: ['highpass', 4000, 6000, 1] }),
  ],
  frz: () => [
    osc({ wave: 'triangle', f: 2400, dur: 0.08, g: 0.3 }),
    osc({ wave: 'triangle', f: 2800, at: 0.07, dur: 0.08, g: 0.3 }),
    osc({ wave: 'triangle', f: 3200, at: 0.14, dur: 0.12, g: 0.28 }),
    noise({
      at: 0.1,
      dur: 0.14,
      g: 0.18,
      filter: ['highpass', 6000, 9000, 1.5],
    }),
  ],
  slp: () => [
    osc({
      wave: 'sine',
      f: 520,
      dur: 0.11,
      g: 0.32,
      vib: { rate: 5, depth: 10 },
    }),
    osc({
      wave: 'sine',
      f: 440,
      at: 0.1,
      dur: 0.11,
      g: 0.32,
      vib: { rate: 5, depth: 10 },
    }),
    osc({
      wave: 'sine',
      f: 370,
      at: 0.2,
      dur: 0.14,
      g: 0.28,
      vib: { rate: 4, depth: 10 },
    }),
  ],
  statusDefault: () => [
    osc({ wave: 'p25', f: 600, f2: 480, dur: 0.15, g: 0.26 }),
  ],
}

export const ARCHETYPES = Object.keys(A)
