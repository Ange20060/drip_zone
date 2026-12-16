import type { Availability } from '../../types/api'

const MAP: Record<Availability, { label: string; dot: string }> = {
  in_stock: { label: 'Disponible', dot: 'bg-dz-blue' },
  available: { label: 'Disponible', dot: 'bg-dz-blue' },
  pre_order: { label: 'Disponible sur commande', dot: 'bg-earth' },
  hybrid: { label: 'Disponible', dot: 'border border-ink' },
  unavailable: { label: 'Indisponible', dot: 'bg-chrome' },
}

// Le statut est porté par le texte, jamais par la couleur seule.
export function AvailabilityBadge({ value }: { value: Availability }) {
  const { label, dot } = MAP[value]
  return (
    <span className="inline-flex items-center gap-2 text-xs uppercase tracking-wider">
      <span className={`h-2 w-2 rounded-full ${dot}`} aria-hidden="true" />
      {label}
    </span>
  )
}
