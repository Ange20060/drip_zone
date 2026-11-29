export function Logo({ className = '' }: { className?: string }) {
  return (
    <img
      className={`brand-mark ${className}`}
      src="/brand-wordmark.png"
      alt="Drip Zone"
      width={577}
      height={119}
    />
  )
}
