import { useEffect, useState } from 'react'
import {
  TEAM_SIZE,
  createMember,
  createTeam,
  loadFavorites,
  loadTeamsState,
  saveFavorites,
  saveTeamsState,
} from '../services/teams'

/**
 * Favorites + Team Lab teams, persisted to localStorage.
 * Teams always keep at least one entry so "+ Team" has a target.
 */
export function useTeams(defaultTeamName) {
  const [favorites, setFavorites] = useState(loadFavorites)
  const [state, setState] = useState(() => loadTeamsState(defaultTeamName))

  useEffect(() => saveFavorites(favorites), [favorites])
  useEffect(() => saveTeamsState(state), [state])

  const activeTeam =
    state.teams.find((team) => team.id === state.activeId) ?? state.teams[0]

  function toggleFavorite(pokemon) {
    setFavorites((list) =>
      list.some((f) => f.slug === pokemon.slug)
        ? list.filter((f) => f.slug !== pokemon.slug)
        : [...list, { slug: pokemon.slug, id: pokemon.id }],
    )
  }

  function updateActive(update) {
    setState((s) => ({
      ...s,
      teams: s.teams.map((team) =>
        team.id === activeTeam.id ? update(team) : team,
      ),
    }))
  }

  // Returns false when the active team is already full
  function addToTeam(pokemon) {
    if (activeTeam.members.length >= TEAM_SIZE) return false
    const member = createMember(pokemon.slug, {
      abilitySlug: pokemon.abilities?.[0]?.slug ?? null,
    })
    if (!member) return false
    updateActive((team) => ({ ...team, members: [...team.members, member] }))
    return true
  }

  function removeMember(uid) {
    updateActive((team) => ({
      ...team,
      members: team.members.filter((m) => m.uid !== uid),
    }))
  }

  function addTeam(name, members = []) {
    const team = createTeam(name, members)
    setState((s) => ({ teams: [...s.teams, team], activeId: team.id }))
  }

  function renameTeam(name) {
    updateActive((team) => ({ ...team, name }))
  }

  function deleteTeam() {
    setState((s) => {
      const rest = s.teams.filter((team) => team.id !== activeTeam.id)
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
    removeMember,
    addTeam,
    renameTeam,
    deleteTeam,
  }
}
