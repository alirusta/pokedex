import { getEntryBySlug } from '../services/pokemonSearch'
import { TEAM_SIZE, makeId, spriteUrl } from '../services/teams'
import { FALLBACK_TYPE_COLOR, TYPE_COLORS } from './typeColors'
import { TypeIcon } from './TypeIcon'
import { usePokemonTypes } from '../hooks/usePokemonTypes'
import styles from './TeamLab.module.css'

/**
 * Team Lab workspace (Slice 1): team bar + 6 read-only slots.
 * The full slot editor (level, ability, moves, item) lands in a follow-up.
 */
export function TeamLab({ t, lang, store }) {
  const { teams, activeTeam } = store
  const types = usePokemonTypes(activeTeam.members)

  function handleRename() {
    const name = window.prompt(t.lab.renamePrompt, activeTeam.name)?.trim()
    if (name) store.renameTeam(name.slice(0, 40))
  }

  function handleDuplicate() {
    store.addTeam(
      `${activeTeam.name} (${t.lab.copySuffix})`.slice(0, 40),
      activeTeam.members.map((m) => ({ ...m, uid: makeId() })),
    )
  }

  function handleDelete() {
    if (window.confirm(t.lab.deleteConfirm)) store.deleteTeam()
  }

  const slots = Array.from(
    { length: TEAM_SIZE },
    (_, i) => activeTeam.members[i] ?? null,
  )

  return (
    <section className={styles.lab} aria-label={t.lab.teamLab}>
      <div className={styles.teamBar}>
        <label className={styles.teamSelect}>
          <span className={styles.label}>{t.lab.activeTeam}</span>
          <select
            value={activeTeam.id}
            onChange={(e) => store.setActiveId(e.target.value)}
          >
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name} ({team.members.length}/{TEAM_SIZE})
              </option>
            ))}
          </select>
        </label>
        <div className={styles.teamActions}>
          <button
            type="button"
            onClick={() => store.addTeam(t.lab.defaultTeamName)}
          >
            {t.lab.newTeam}
          </button>
          <button type="button" onClick={handleRename}>
            {t.lab.rename}
          </button>
          <button type="button" onClick={handleDuplicate}>
            {t.lab.duplicate}
          </button>
          <button type="button" onClick={handleDelete}>
            {t.lab.delete}
          </button>
        </div>
      </div>

      <ol className={styles.slots}>
        {slots.map((member, i) => {
          if (!member) {
            return (
              <li key={`empty-${i}`} className={styles.emptySlot}>
                <span className={styles.slotNumber}>{i + 1}</span>
                <span>{t.lab.emptySlot}</span>
                <span className={styles.hint}>{t.lab.emptySlotHint}</span>
              </li>
            )
          }
          const entry = getEntryBySlug(member.formSlug || member.slug)
          const name = entry?.names[lang] || entry?.names.en || member.slug
          return (
            <li key={member.uid} className={styles.slot}>
              <span className={styles.slotNumber}>{i + 1}</span>
              <img
                className={styles.sprite}
                src={spriteUrl(member.speciesId)}
                alt=""
                width="96"
                height="96"
                loading="lazy"
              />
              <span className={styles.name}>{name}</span>
              <span className={styles.types}>
                {types[member.formSlug || member.slug]?.map((type) => {
                  const palette = TYPE_COLORS[type] ?? FALLBACK_TYPE_COLOR
                  return (
                    <span
                      key={type}
                      className={styles.typeBadge}
                      style={{
                        backgroundColor: palette.bg,
                        color: palette.text,
                      }}
                    >
                      <TypeIcon type={type} />
                      {t.types[type] ?? type}
                    </span>
                  )
                }) ?? <span className={styles.hint}>{t.lab.loading}</span>}
              </span>
              <button
                type="button"
                className={styles.remove}
                onClick={() => store.removeMember(member.uid)}
                aria-label={`${t.lab.remove}: ${name}`}
              >
                {t.lab.remove}
              </button>
            </li>
          )
        })}
      </ol>
    </section>
  )
}
