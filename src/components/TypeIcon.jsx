// Lightweight inline SVG symbols for all 18 Pokémon types (no icon libraries)
const TYPE_PATHS = {
  normal: (
    <>
      <circle
        cx="8"
        cy="8"
        r="5.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
      />
      <circle cx="8" cy="8" r="2" />
    </>
  ),
  fire: (
    <path d="M8.6 1.5C9.4 4.1 12.5 5.6 12.5 9.2a4.5 4.5 0 0 1-9 0c0-1.9 1-3.5 2.1-4.6-.1 1.2.5 2 1.2 2.2-.2-1.8.6-3.9 1.8-5.3ZM8 12.2a1.8 1.8 0 0 0 1.8-1.8c0-1-.8-1.8-1.4-2.5-.5.8-1.8 1.4-1.8 2.6A1.7 1.7 0 0 0 8 12.2Z" />
  ),
  water: (
    <path d="M8 1.5C5.6 4.7 3.5 7.4 3.5 9.8a4.5 4.5 0 0 0 9 0C12.5 7.4 10.4 4.7 8 1.5Zm-1.4 9.7a2.1 2.1 0 0 1-1.3-2c0-.4.2-.8.4-1.2.1 1 .7 1.9 1.7 2.4-.2.4-.5.7-.8.8Z" />
  ),
  electric: <path d="M9.6 1.5 3.8 8.8h3.7L6.4 14.5l5.8-7.3H8.5l1.1-5.7Z" />,
  grass: (
    <path d="M13.5 2.5C8 2.5 3.8 5.2 3.2 10.3c-.1.7 0 1.4.2 2l-1.4 1.3 1.1 1.1 1.3-1.3c.7.3 1.4.4 2.2.4 4.8 0 7.1-4.2 6.9-11.3Zm-8 8.1c1.3-1.8 3.2-3.4 5.4-4.5-1.6 1.6-3.1 3.3-4.3 5.2l-1.1-.7Z" />
  ),
  ice: (
    <path
      d="M8 1.5v13M2.4 4.75l11.2 6.5M13.6 4.75l-11.2 6.5M6.3 3.2 8 4.8l1.7-1.6M6.3 12.8 8 11.2l1.7 1.6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  ),
  fighting: (
    <path d="M4.2 6.5V4.4a1.2 1.2 0 0 1 2.4 0v1.6h.6V3.6a1.2 1.2 0 0 1 2.4 0V6h.6V4.5a1.2 1.2 0 0 1 2.3.4v4.4c0 2.6-1.8 4.7-4.5 4.7H7.4c-2.5 0-4.2-1.7-4.2-4.2V7.7a1.2 1.2 0 0 1 1-1.2Z" />
  ),
  poison: (
    <>
      <circle cx="5.2" cy="9.6" r="2.6" />
      <circle cx="10.8" cy="9.6" r="2.6" />
      <circle cx="8" cy="5.2" r="2.8" />
    </>
  ),
  ground: <path d="M1.5 12.5 5.6 5.2l2.6 4.4 2-3.1 4.3 6H1.5Z" />,
  flying: (
    <path d="M14.2 3.2C9.8 3.6 6.2 5.4 3.5 8.8l2.8-.3C4.8 10 3.6 11.4 2.2 12.6c2.6-.1 5.1-.8 7.3-2.2l-1.5-.6c2.6-1.1 4.7-3.3 6.2-6.6Z" />
  ),
  psychic: (
    <>
      <path
        d="M1.8 8C3.3 5.2 5.5 3.8 8 3.8S12.7 5.2 14.2 8c-1.5 2.8-3.7 4.2-6.2 4.2S3.3 10.8 1.8 8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
      />
      <circle cx="8" cy="8" r="2.1" />
    </>
  ),
  bug: (
    <path
      d="M5.6 3.5 4.3 2.1M10.4 3.5l1.3-1.4M3.5 7.2H2M14 7.2h-1.5M3.8 10.5 2.2 11.6M12.2 10.5l1.6 1.1M8 4.4c-2 0-3.5 1.8-3.5 4.2 0 2.5 1.5 4.4 3.5 4.4s3.5-1.9 3.5-4.4c0-2.4-1.5-4.2-3.5-4.2Z"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
  ),
  rock: <path d="M5.2 2.4 11.2 3l2.8 4.4-2.1 5.6-6.3.6-3.6-4.2 3.2-7Z" />,
  ghost: (
    <path d="M8 2a5 5 0 0 0-5 5v6.5l1.8-1.4 1.6 1.4L8 12.1l1.6 1.4 1.6-1.4L13 13.5V7a5 5 0 0 0-5-5ZM6.2 7.5a1 1 0 1 1 0-2 1 1 0 0 1 0 2Zm3.6 0a1 1 0 1 1 0-2 1 1 0 0 1 0 2Z" />
  ),
  dragon: (
    <path d="M12.8 2.2 9.2 4.4 6.5 2.8 7 5.6 3.2 7.4l2.9 1.3-1.4 4.9 4.5-2.8 4.1 2.2-1.1-4.3 2-2.6-3-.6 1.6-3.3Z" />
  ),
  dark: <path d="M10.8 2.4a5.8 5.8 0 1 0 2.8 10.4A5.1 5.1 0 0 1 10.8 2.4Z" />,
  steel: (
    <>
      <path
        d="M8 1.8 13.3 4.9v6.2L8 14.2 2.7 11.1V4.9L8 1.8Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
      <circle cx="8" cy="8" r="2.2" />
    </>
  ),
  fairy: (
    <path d="M8 1.6 9.7 6.3 14.4 8 9.7 9.7 8 14.4 6.3 9.7 1.6 8l4.7-1.7L8 1.6Z" />
  ),
}

export function TypeIcon({ type, className }) {
  const symbol = TYPE_PATHS[type] ?? TYPE_PATHS.normal
  return (
    <svg
      viewBox="0 0 16 16"
      width="14"
      height="14"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      {symbol}
    </svg>
  )
}
