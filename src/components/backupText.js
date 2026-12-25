import { countBadges } from '../services/trainerCard'

export function backupErrorText(code, t) {
  if (code === 'format') return t.lab.backupWrongFormat
  if (code === 'tooLarge') return t.lab.fileTooLarge
  return t.lab.backupInvalid
}

// Lines describing what a parsed backup would restore
export function backupSummary(backup, t) {
  const b = t.backup
  const pokemon = backup.teams.reduce((n, team) => n + team.members.length, 0)
  const lines = [`${b.teams}: ${backup.teams.length} (Pokémon: ${pokemon})`]
  if (backup.favorites) {
    lines.push(`${t.lab.favorites}: ${backup.favorites.length}`)
  }
  const card = backup.trainerCard
  if (card) {
    const tc = t.battle.trainerCard
    lines.push(
      `${tc.title}: ${tc.wins} ${card.wins} · ${tc.losses} ${card.losses} · ${tc.badgesLabel} ${countBadges(card)}`,
    )
  }
  if (backup.avatars) lines.push(b.avatarsIncluded)
  if (backup.damaged.length) {
    const names = {
      favorites: t.lab.favorites,
      trainerCard: t.battle.trainerCard.title,
      avatars: b.avatars,
    }
    lines.push(
      b.damaged.replace(
        '{parts}',
        backup.damaged.map((key) => names[key]).join(', '),
      ),
    )
  }
  return lines
}
