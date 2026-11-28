// PROVISOIRE : à remplacer par le logo officiel DRIP ZONE (SVG) dès réception du fichier.
export function Logo({ className = '' }: { className?: string }) {
  return (
    <span className={`font-impact text-xl font-bold uppercase tracking-[0.14em] ${className}`}>
      Drip Zone
    </span>
  )
}
