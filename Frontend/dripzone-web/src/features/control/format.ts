export function formatXof(value: number) {
  return `${value.toLocaleString('fr-FR')} XOF`
}

export function displayDate(value: string | null | undefined) {
  if (!value) return '—'
  return new Intl.DateTimeFormat('fr-FR', { dateStyle: 'medium' }).format(new Date(value))
}

export function humanizeStatus(value: string) {
  return value.replaceAll('_', ' ')
}
