// Accessible palette for all 18 Pokémon types:
// - bg/text: solid badge colors (high contrast)
// - tint/border: subtle elemental move-pill surface paired with dark #0f172a ink
export const TYPE_COLORS = {
  normal: {
    bg: '#a8a77a',
    text: '#1c1917',
    tint: '#f5f5ee',
    border: '#c9c8a8',
  },
  fire: { bg: '#dc2626', text: '#ffffff', tint: '#fef2f2', border: '#fca5a5' },
  water: { bg: '#2563eb', text: '#ffffff', tint: '#eff6ff', border: '#93c5fd' },
  electric: {
    bg: '#eab308',
    text: '#1c1917',
    tint: '#fefce8',
    border: '#fde047',
  },
  grass: { bg: '#16a34a', text: '#ffffff', tint: '#f0fdf4', border: '#86efac' },
  ice: { bg: '#67e8f9', text: '#083344', tint: '#ecfeff', border: '#67e8f9' },
  fighting: {
    bg: '#b91c1c',
    text: '#ffffff',
    tint: '#fef2f2',
    border: '#f87171',
  },
  poison: {
    bg: '#9333ea',
    text: '#ffffff',
    tint: '#faf5ff',
    border: '#d8b4fe',
  },
  ground: {
    bg: '#d97706',
    text: '#1c1917',
    tint: '#fffbeb',
    border: '#fcd34d',
  },
  flying: {
    bg: '#6366f1',
    text: '#ffffff',
    tint: '#eef2ff',
    border: '#a5b4fc',
  },
  psychic: {
    bg: '#db2777',
    text: '#ffffff',
    tint: '#fdf2f8',
    border: '#f9a8d4',
  },
  bug: { bg: '#84cc16', text: '#1a2e05', tint: '#f7fee7', border: '#bef264' },
  rock: { bg: '#a16207', text: '#ffffff', tint: '#fefce8', border: '#e5c17b' },
  ghost: { bg: '#6d28d9', text: '#ffffff', tint: '#f5f3ff', border: '#c4b5fd' },
  dragon: {
    bg: '#4f46e5',
    text: '#ffffff',
    tint: '#eef2ff',
    border: '#a5b4fc',
  },
  dark: { bg: '#374151', text: '#ffffff', tint: '#f3f4f6', border: '#9ca3af' },
  steel: { bg: '#94a3b8', text: '#0f172a', tint: '#f1f5f9', border: '#cbd5e1' },
  fairy: { bg: '#f472b6', text: '#4a044e', tint: '#fdf2f8', border: '#f9a8d4' },
}

export const FALLBACK_TYPE_COLOR = {
  bg: '#64748b',
  text: '#ffffff',
  tint: '#f8fafc',
  border: '#cbd5e1',
}
