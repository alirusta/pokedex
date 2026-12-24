import { useEffect, useState } from 'react'
import { teamsMatch } from '../services/teamShare'
import { isGmaxEligible } from '../services/battleForms'
import {
  DEFAULT_EDITION,
  getEdition,
  isMemberAvailableInEdition,
  normalizeEdition,
} from '../services/editions'
import {
  MAX_MOVES,
  TEAM_SIZE,
  clampLevel,
  createMember,
  createTeam,
  loadFavorites,
  loadTeamsState,
  saveFavorites,
  saveTeamsState,
  normalizeNotes,
  normalizeTrainingPlan,
} from '../services/teams'

function resolveActiveId(state) {
  return state.teams.some((team) => team.id === state.activeId)
    ? state.activeId
    : state.teams[0]?.id
}

/**
 * Favorites + Team Lab teams, persisted to localStorage.
 * Teams always keep at least one entry so "+ Team" has a target.
 */
export function useTeams(defaultTeamName, initialSharedTeam = null) {
  const [favorites, setFavorites] = useState(loadFavorites)
  const [state, setState] = useState(() => {
    const loaded = loadTeamsState(defaultTeamName)
    if (!initialSharedTeam) return loaded
    const existing = loaded.teams.find((t) => teamsMatch(t, initialSharedTeam))
    if (existing) return { ...loaded, activeId: existing.id }
    const created = createTeam(
      initialSharedTeam.name,
      initialSharedTeam.members,
      initialSharedTeam.edition,
    )
    return { teams: [...loaded.teams, created], activeId: created.id }
  })

  useEffect(() => saveFavorites(favorites), [favorites])
  useEffect(() => saveTeamsState(state), [state])

  const activeTeam =
    state.teams.find((team) => team.id === state.activeId) ?? state.teams[0]

  function toggleFavorite(pokemon) {
    setFavorites((list) =>
      list.some((f) => f.slug === pokemon.slug)
        ? list.filter((f) => f.slug !== pokemon.slug)
        : [
            ...list,
            {
              slug: pokemon.slug,
              id: pokemon.id,
              spriteId: pokemon.pokemonId ?? pokemon.id,
            },
          ],
    )
  }

  function updateActive(update) {
    setState((s) => {
      const targetId = resolveActiveId(s)
      return {
        ...s,
        teams: s.teams.map((team) =>
          team.id === targetId ? update(team) : team,
        ),
      }
    })
  }

  // Returns false when the active team is already full
  function addToTeam(pokemon) {
    if (activeTeam.members.length >= TEAM_SIZE) return false
    const member = createMember(pokemon.slug, {
      abilitySlug: pokemon.abilities?.[0]?.slug ?? null,
      spriteId: pokemon.pokemonId ?? pokemon.id,
    })
    if (!member) return false
    updateActive((team) =>
      team.members.length >= TEAM_SIZE
        ? team
        : { ...team, members: [...team.members, member] },
    )
    return true
  }

  function addMemberBySlug(slug) {
    if (activeTeam.members.length >= TEAM_SIZE) return false
    const member = createMember(slug)
    if (!member) return false
    updateActive((team) =>
      team.members.length >= TEAM_SIZE
        ? team
        : { ...team, members: [...team.members, member] },
    )
    return true
  }

  function replaceMember(uid, newSlug) {
    updateActive((team) => ({
      ...team,
      members: team.members.map((m) => {
        if (m.uid !== uid) return m
        return createMember(newSlug, { uid: m.uid, level: m.level }) ?? m
      }),
    }))
  }

  function updateMember(uid, patch) {
    updateActive((team) => ({
      ...team,
      members: team.members.map((m) => {
        if (m.uid !== uid) return m
        const next = { ...m }
        if ('level' in patch) next.level = clampLevel(patch.level)
        if ('abilitySlug' in patch) {
          next.abilitySlug = patch.abilitySlug || null
        }
        if ('item' in patch) {
          next.item = String(patch.item ?? '').slice(0, 40)
        }
        if ('moves' in patch && Array.isArray(patch.moves)) {
          const seen = new Set()
          next.moves = patch.moves
            .filter((slug) => {
              if (typeof slug !== 'string' || !slug || seen.has(slug)) {
                return false
              }
              seen.add(slug)
              return true
            })
            .slice(0, MAX_MOVES)
        }
        if ('trainingPlan' in patch) {
          next.trainingPlan = normalizeTrainingPlan(patch.trainingPlan)
        }
        if ('notes' in patch) next.notes = normalizeNotes(patch.notes)
        if ('shiny' in patch) next.shiny = Boolean(patch.shiny)
        if ('gmax' in patch) {
          const effectiveSlug = m.formSlug || m.slug
          next.gmax = isGmaxEligible(effectiveSlug) && Boolean(patch.gmax)
        }
        return next
      }),
    }))
  }

  function moveMember(uid, delta) {
    updateActive((team) => {
      const idx = team.members.findIndex((m) => m.uid === uid)
      const target = idx + delta
      if (idx === -1 || target < 0 || target >= team.members.length) return team
      const members = [...team.members]
      const [picked] = members.splice(idx, 1)
      members.splice(target, 0, picked)
      return { ...team, members }
    })
  }

  function removeMember(uid) {
    updateActive((team) => ({
      ...team,
      members: team.members.filter((m) => m.uid !== uid),
    }))
  }

  function addTeam(name, members = [], edition = DEFAULT_EDITION) {
    const team = createTeam(name, members, edition)
    setState((s) => ({ teams: [...s.teams, team], activeId: team.id }))
  }

  function setTeamEdition(editionId, { pruneIncompatible = false } = {}) {
    const nextId = normalizeEdition(editionId)
    const nextEd = getEdition(nextId)
    updateActive((team) => ({
      ...team,
      edition: nextId,
      members: pruneIncompatible
        ? team.members.filter((m) => isMemberAvailableInEdition(m, nextEd))
        : team.members,
    }))
  }

  function replaceActiveMembers(members) {
    updateActive((team) => ({ ...team, members }))
  }

  function renameTeam(name) {
    const clean = String(name ?? '')
      .trim()
      .slice(0, 40)
    if (!clean) return
    updateActive((team) => ({ ...team, name: clean }))
  }

  function deleteTeam() {
    setState((s) => {
      const targetId = resolveActiveId(s)
      const rest = s.teams.filter((team) => team.id !== targetId)
      const teams = rest.length ? rest : [createTeam(defaultTeamName)]
      return { teams, activeId: teams[0].id }
    })
  }

  return {
    favorites,
    toggleFavorite,
    teams: state.teams,
    activeTeam,
    setActiveId: (activeId) => setState((s) => ({ ...s, activeId })),
    addToTeam,
    addMemberBySlug,
    replaceMember,
    updateMember,
    moveMember,
    removeMember,
    addTeam,
    setTeamEdition,
    replaceActiveMembers,
    renameTeam,
    deleteTeam,
  }
}
