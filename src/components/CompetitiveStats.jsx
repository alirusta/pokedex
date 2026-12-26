import { useState } from 'react'
import {
  EV_MAX_PER_STAT,
  EV_MAX_TOTAL,
  IV_MAX,
  NATURES,
  STAT_KEYS,
  TERA_TYPES,
  calcStatPreview,
} from '../services/teams'
import styles from './TeamLab.module.css'

const ZERO_EVS = { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0 }
const MAX_IVS = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }
const EV_PRESETS = [
  ['atk', 'spe'],
  ['spa', 'spe'],
  ['hp', 'def'],
  ['hp', 'spd'],
]
// PokéAPI stat keys -> our short keys
const BASE_STAT_KEYS = {
  hp: 'hp',
  attack: 'atk',
  defense: 'def',
  'special-attack': 'spa',
  'special-defense': 'spd',
  speed: 'spe',
}

function clampInput(raw, max) {
  const num = Math.round(Number(raw))
  if (raw === '' || !Number.isFinite(num)) return 0
  return Math.min(max, Math.max(0, num))
}

// Numeric input that lets the user clear it while typing and commits on blur
function StatInput({ value, max, label, onCommit }) {
  const [draft, setDraft] = useState(null)
  return (
    <input
      type="number"
      min={0}
      max={max}
      inputMode="numeric"
      aria-label={label}
      value={draft ?? (value === null ? '' : String(value))}
      placeholder={value === null ? '–' : undefined}
      onChange={(e) => {
        setDraft(e.target.value)
        if (e.target.value !== '') onCommit(clampInput(e.target.value, max))
      }}
      onBlur={() => {
        if (draft !== null) {
          onCommit(clampInput(draft, max))
          setDraft(null)
        }
      }}
    />
  )
}

/**
 * Collapsible competitive editor for one Team Lab slot:
 * nature, gender, EVs, IVs, happiness and Tera type.
 */
export function CompetitiveStats({ member, info, t, onUpdate }) {
  const L = t.lab
  const [legendOpen, setLegendOpen] = useState(false)
  const legendId = 'stats-legend-' + member.uid
  const stats = L.statLabels
  const evs = member.evs
  const ivs = member.ivs
  const evTotal = evs ? STAT_KEYS.reduce((sum, k) => sum + evs[k], 0) : 0
  const nature = NATURES.find((n) => n.name === member.nature)
  const baseStats = {}
  if (info?.status === 'ok') {
    for (const s of info.stats ?? []) {
      const key = BASE_STAT_KEYS[s.key]
      if (key) baseStats[key] = s.value
    }
  }

  const set = (patch) => onUpdate(member.uid, patch)

  function setEv(key, value) {
    set({ evs: { ...ZERO_EVS, ...(evs ?? {}), [key]: value } })
  }

  function setIv(key, value) {
    set({ ivs: { ...MAX_IVS, ...(ivs ?? {}), [key]: value } })
  }

  const showPreview =
    (nature || evs || ivs) &&
    STAT_KEYS.every((k) => Number.isFinite(baseStats[k]))

  return (
    <details className={styles.compStats}>
      <summary>{L.competitiveStats}</summary>

      {/* Small ? toggle explaining IVs, EVs, Nature, Friendship and Tera Type */}
      <div className={styles.statsLegendRow}>
        <button
          type="button"
          className={styles.statsLegendBtn}
          aria-expanded={legendOpen}
          aria-controls={legendId}
          aria-label={L.statsLegend.legend}
          title={L.statsLegend.legend}
          onClick={() => setLegendOpen((open) => !open)}
        >
          ?
        </button>
      </div>
      {legendOpen ? <StatsLegend id={legendId} legend={L.statsLegend} /> : null}

      <div className={styles.compRow}>
        <label className={styles.compField}>
          <span className={styles.fieldLabel}>{L.nature}</span>
          <select
            value={member.nature ?? ''}
            onChange={(e) => set({ nature: e.target.value || null })}
          >
            <option value="">{L.natureDefault}</option>
            {NATURES.map((n) => (
              <option key={n.name} value={n.name}>
                {n.name}
                {n.plus
                  ? ' (+' + stats[n.plus] + ' / -' + stats[n.minus] + ')'
                  : ''}
              </option>
            ))}
          </select>
        </label>
        <div className={styles.compField}>
          <span className={styles.fieldLabel} id={'gender-' + member.uid}>
            {L.gender}
          </span>
          <div
            className={styles.genderGroup}
            role="group"
            aria-labelledby={'gender-' + member.uid}
          >
            {[
              [null, '—', L.genderNone],
              ['M', '♂', L.genderMale],
              ['F', '♀', L.genderFemale],
            ].map(([value, symbol, label]) => {
              const active = (member.gender ?? null) === value
              return (
                <button
                  key={label}
                  type="button"
                  className={
                    active
                      ? styles.genderBtn + ' ' + styles.genderActive
                      : styles.genderBtn
                  }
                  aria-pressed={active}
                  aria-label={label}
                  title={label}
                  onClick={() => set({ gender: value })}
                >
                  {symbol}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      <div className={styles.compHead}>
        <span className={styles.fieldLabel}>{L.evs}</span>
        <span
          className={
            evTotal > EV_MAX_TOTAL ? styles.evCounterOver : styles.evCounter
          }
        >
          {L.evsLeft.replace(
            '{count}',
            String(Math.max(0, EV_MAX_TOTAL - evTotal)),
          )}
        </span>
        <button
          type="button"
          className={styles.compMiniBtn}
          disabled={!evs}
          onClick={() => set({ evs: null })}
        >
          {L.resetEvs}
        </button>
      </div>
      <div className={styles.statGrid}>
        {STAT_KEYS.map((k) => (
          <label key={k} className={styles.statCell}>
            <span>{stats[k]}</span>
            <StatInput
              value={evs ? evs[k] : null}
              max={EV_MAX_PER_STAT}
              label={L.evs + ' ' + stats[k]}
              onCommit={(v) => setEv(k, v)}
            />
          </label>
        ))}
      </div>
      {evTotal > EV_MAX_TOTAL ? (
        <p className={styles.compWarn} role="alert">
          {L.evsOver}
        </p>
      ) : null}
      <div className={styles.compQuick}>
        {EV_PRESETS.map(([a, b]) => (
          <button
            key={a + b}
            type="button"
            className={styles.compMiniBtn}
            onClick={() =>
              set({
                evs: {
                  ...ZERO_EVS,
                  [a]: EV_MAX_PER_STAT,
                  [b]: EV_MAX_PER_STAT,
                },
              })
            }
          >
            252 {stats[a]}/{stats[b]}
          </button>
        ))}
      </div>

      <div className={styles.compHead}>
        <span className={styles.fieldLabel}>{L.ivs}</span>
        <button
          type="button"
          className={styles.compMiniBtn}
          onClick={() => set({ ivs: null })}
        >
          {L.ivAll31}
        </button>
        <button
          type="button"
          className={styles.compMiniBtn}
          onClick={() => set({ ivs: { ...MAX_IVS, ...(ivs ?? {}), atk: 0 } })}
        >
          {L.ivZeroAtk}
        </button>
        <button
          type="button"
          className={styles.compMiniBtn}
          onClick={() => set({ ivs: { ...MAX_IVS, ...(ivs ?? {}), spe: 0 } })}
        >
          {L.ivZeroSpe}
        </button>
      </div>
      <div className={styles.statGrid}>
        {STAT_KEYS.map((k) => (
          <label key={k} className={styles.statCell}>
            <span>{stats[k]}</span>
            <StatInput
              value={ivs ? ivs[k] : IV_MAX}
              max={IV_MAX}
              label={L.ivs + ' ' + stats[k]}
              onCommit={(v) => setIv(k, v)}
            />
          </label>
        ))}
      </div>

      <div className={styles.compRow}>
        <label className={styles.compField}>
          <span className={styles.fieldLabel}>{L.happiness}</span>
          <input
            type="number"
            min={0}
            max={255}
            inputMode="numeric"
            placeholder="255"
            value={member.happiness ?? ''}
            onChange={(e) =>
              set({ happiness: e.target.value === '' ? null : e.target.value })
            }
          />
        </label>
        <label className={styles.compField}>
          <span className={styles.fieldLabel}>{L.teraType}</span>
          <select
            value={member.teraType ?? ''}
            onChange={(e) => set({ teraType: e.target.value || null })}
          >
            <option value="">{L.teraNone}</option>
            {TERA_TYPES.map((type) => (
              <option key={type} value={type}>
                {type === 'stellar' ? L.teraStellar : (t.types[type] ?? type)}
              </option>
            ))}
          </select>
        </label>
      </div>

      {showPreview ? (
        <div className={styles.statPreview} aria-hidden="true">
          {STAT_KEYS.map((k) => (
            <span key={k}>
              <small>{stats[k]}</small>{' '}
              {calcStatPreview(baseStats[k], {
                iv: ivs ? ivs[k] : 31,
                ev: evs ? evs[k] : 85,
                level: member.level || 50,
                natureMod:
                  nature?.plus === k ? 1.1 : nature?.minus === k ? 0.9 : 1,
                isHp: k === 'hp',
              })}
            </span>
          ))}
        </div>
      ) : null}
    </details>
  )
}

const LEGEND_KEYS = ['ivs', 'evs', 'nature', 'friendship', 'tera']

// Shared legend list, also reused by the Quick Guide's Team Lab tab
export function StatsLegend({ id, legend }) {
  return (
    <ul id={id} className={styles.statsLegend}>
      {LEGEND_KEYS.map((key) => (
        <li key={key}>{legend[key]}</li>
      ))}
    </ul>
  )
}
