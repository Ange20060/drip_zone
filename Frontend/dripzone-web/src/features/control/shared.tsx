import type { ReactNode } from 'react'

export function ControlError({ message, retry }: { message: string; retry: () => void }) {
  return (
    <div className="control-panel control-error-panel" role="alert">
      <div><strong>Une erreur est survenue.</strong><p>{message}</p></div>
      <button className="control-button control-button-quiet" type="button" onClick={retry}>Réessayer</button>
    </div>
  )
}

export function ControlLoading({ rows = 5 }: { rows?: number }) {
  return (
    <div className="control-table-skeleton" aria-label="Chargement" role="status">
      {Array.from({ length: rows }, (_, index) => <span key={index} />)}
    </div>
  )
}

export function ControlEmpty({ title, detail }: { title: string; detail: string }) {
  return <div className="control-table-empty"><strong>{title}</strong><p>{detail}</p></div>
}

export function ControlPagination({
  page,
  lastPage,
  onChange,
}: {
  page: number
  lastPage: number
  onChange: (page: number) => void
}) {
  if (lastPage <= 1) return null
  return (
    <div className="control-pagination">
      <button type="button" className="control-button control-button-quiet" disabled={page <= 1} onClick={() => onChange(page - 1)}>Précédent</button>
      <span>Page {page} / {lastPage}</span>
      <button type="button" className="control-button control-button-quiet" disabled={page >= lastPage} onClick={() => onChange(page + 1)}>Suivant</button>
    </div>
  )
}

export function ControlModal({
  title,
  eyebrow,
  onClose,
  children,
}: {
  title: string
  eyebrow: string
  onClose: () => void
  children: ReactNode
}) {
  return (
    <div className="control-modal-backdrop" role="presentation" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose()
    }}>
      <section className="control-modal" role="dialog" aria-modal="true" aria-labelledby="control-modal-title">
        <div className="control-modal-heading">
          <div><p className="control-eyebrow">{eyebrow}</p><h2 id="control-modal-title">{title}</h2></div>
          <button type="button" className="control-modal-close" aria-label="Fermer" onClick={onClose}>×</button>
        </div>
        {children}
      </section>
    </div>
  )
}

export function ControlField({
  label,
  children,
  hint,
}: {
  label: string
  children: ReactNode
  hint?: string
}) {
  return (
    <label className="control-field">
      <span>{label}</span>
      {children}
      {hint && <small>{hint}</small>}
    </label>
  )
}

