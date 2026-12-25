import { useState } from 'react'
import {
  loadAvatars,
  loadTrainerCard,
  saveAvatar,
  saveTrainerCard,
} from '../services/trainerCard'

/**
 * Trainer Card and P1/P2 avatars, shared by the Battle Arena and backup restore.
 */
export function useTrainerProfile() {
  const [trainerCard, setTrainerCard] = useState(loadTrainerCard)
  const [avatars, setAvatars] = useState(loadAvatars)

  function setAvatar(side, value) {
    setAvatars((current) => ({ ...current, [side]: value }))
    saveAvatar(side, value)
  }

  // Only the sections present in the backup are replaced
  function restore(backup) {
    if (backup.trainerCard) {
      setTrainerCard(backup.trainerCard)
      saveTrainerCard(backup.trainerCard)
    }
    for (const [side, value] of Object.entries(backup.avatars ?? {})) {
      setAvatar(side, value)
    }
  }

  return { trainerCard, setTrainerCard, avatars, setAvatar, restore }
}
