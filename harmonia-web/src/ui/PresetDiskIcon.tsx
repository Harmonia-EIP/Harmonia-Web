/**
 * Disquette avec une onde : un preset sauvegardé. Icône du bouton Gallery,
 * dessinée comme les icônes Lucide (trait, 24 × 24) pour s'y mêler.
 */
export default function PresetDiskIcon({
  size = 18,
  strokeWidth = 2,
}: {
  size?: number
  strokeWidth?: number
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {/* corps, coin haut droit coupé */}
      <path d="M5 3h11.2L21 7.8V19a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z" />
      {/* volet métallique */}
      <path d="M7.5 3v4h7V3" />
      {/* onde sonore */}
      <path
        className="hm-disk-wave"
        pathLength={1}
        d="M6 14.5h1.5l1.5-3 2 6 2-6 2 6 1.5-3H18"
      />
    </svg>
  )
}
