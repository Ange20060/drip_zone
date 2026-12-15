const base = { width: 22, height: 22, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.6, 'aria-hidden': true } as const

export const MenuIcon = () => <svg {...base}><path d="M3 7h18M3 12h18M3 17h18" /></svg>
export const CloseIcon = () => <svg {...base}><path d="M5 5l14 14M19 5L5 19" /></svg>
export const SearchIcon = () => <svg {...base}><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.5 4.5" /></svg>
export const BagIcon = () => <svg {...base}><path d="M5 8h14l-1 12H6L5 8z" /><path d="M9 8V6a3 3 0 016 0v2" /></svg>
export const HeartIcon = ({ filled = false }: { filled?: boolean }) => <svg {...base} fill={filled ? 'currentColor' : 'none'}><path d="M20.8 8.8c0 5.1-8.8 10.2-8.8 10.2S3.2 13.9 3.2 8.8A4.3 4.3 0 0112 6.6a4.3 4.3 0 018.8 2.2z" /></svg>
