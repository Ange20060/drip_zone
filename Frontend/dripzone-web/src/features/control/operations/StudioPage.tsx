import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi, type AdminMedia } from '../../../services/control'
import { ControlEmpty, ControlError, ControlField, ControlLoading, ControlModal, ControlPagination } from '../shared'

export function StudioPage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [editing, setEditing] = useState<AdminMedia | null>(null)
  const [error, setError] = useState('')
  const media = useQuery({
    queryKey: ['control', 'media', query, page],
    queryFn: ({ signal }) => controlApi.media(token!, { q: query || undefined, page }, signal),
    enabled: Boolean(token),
  })
  const upload = useMutation({
    mutationFn: ({ file, alt }: { file: File; alt: string }) => controlApi.uploadMedia(token!, file, alt, 'studio'),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['control', 'media'] })
      setError('')
    },
    onError: (cause: Error) => setError(cause.message),
  })
  const update = useMutation({
    mutationFn: (data: { alt: string | null; folder: string | null }) => controlApi.updateMedia(token!, editing!.id, data),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['control', 'media'] })
      setEditing(null)
      setError('')
    },
    onError: (cause: Error) => setError(cause.message),
  })
  const remove = useMutation({
    mutationFn: (item: AdminMedia) => controlApi.deleteMedia(token!, item.id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['control', 'media'] }),
    onError: (cause: Error) => setError(cause.message),
  })

  function submitUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const file = form.get('file')
    if (!(file instanceof File) || !file.size) {
      setError('Choisis un fichier image avant de téléverser.')
      return
    }
    upload.mutate({ file, alt: String(form.get('alt')).trim() })
    event.currentTarget.reset()
  }

  function submitEdit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    update.mutate({ alt: String(form.get('alt')).trim() || null, folder: String(form.get('folder')).trim() || null })
  }

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">ÉDITORIAL / ASSETS</p><h2>Creative Studio</h2><p>Médiathèque pour rechercher, prévisualiser et organiser les visuels de la marque.</p></div>
      </section>
      <section className="control-panel control-studio-upload">
        <div><p className="control-eyebrow">AJOUTER UN VISUEL</p><strong>La bibliothèque garde les fichiers réutilisables du catalogue et du storefront.</strong></div>
        <form className="control-studio-upload-form" onSubmit={submitUpload}>
          <label className="control-field"><span>Fichier image</span><input name="file" type="file" accept="image/*" required /></label>
          <label className="control-field"><span>Texte alternatif (facultatif)</span><input name="alt" maxLength={200} /></label>
          <button className="control-button" disabled={upload.isPending}>{upload.isPending ? 'Téléversement…' : 'Téléverser'}</button>
        </form>
      </section>
      {error && !editing && <p className="control-inline-error" role="alert">{error}</p>}
      <div className="control-list-toolbar"><label className="control-search"><span aria-hidden="true">⌕</span><input aria-label="Rechercher un média" value={query} placeholder="Nom de fichier…" onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label></div>
      {media.isPending ? <ControlLoading rows={4} /> : media.isError ? <ControlError message={media.error.message} retry={() => media.refetch()} /> : (
        <section className="control-panel control-studio-grid">
          {media.data.data.length === 0 ? <ControlEmpty title="Aucun visuel" detail="Téléverse une première image pour la retrouver ici." /> : media.data.data.map((item) => (
            <article className="control-studio-card" key={item.id}>
              <a href={item.urls.lg} target="_blank" rel="noreferrer" className="control-studio-preview"><img src={item.urls.md} alt={item.alt ?? ''} loading="lazy" /></a>
              <div className="control-studio-card-info"><strong title={item.original_name}>{item.original_name}</strong><span>{item.folder ?? 'Sans dossier'} · {Math.ceil(item.size_bytes / 1024)} Ko</span><span>{item.width} × {item.height}</span></div>
              <div className="control-row-actions"><button type="button" onClick={() => { setEditing(item); setError('') }}>Modifier</button><button type="button" className="is-danger" onClick={() => {
                if (window.confirm(`Supprimer « ${item.original_name} » ?`)) remove.mutate(item)
              }}>Supprimer</button></div>
            </article>
          ))}
          <ControlPagination page={media.data.meta.current_page} lastPage={media.data.meta.last_page} onChange={setPage} />
        </section>
      )}
      {editing && (
        <ControlModal title="Organiser le média" eyebrow="CREATIVE STUDIO / MÉTADONNÉES" onClose={() => setEditing(null)}>
          <form className="control-form" onSubmit={submitEdit}>
            <ControlField label="Texte alternatif"><input name="alt" maxLength={200} defaultValue={editing.alt ?? ''} /></ControlField>
            <ControlField label="Dossier" hint="Lettres minuscules, chiffres et tirets."><input name="folder" maxLength={60} defaultValue={editing.folder ?? 'studio'} pattern="[a-z0-9-]+" /></ControlField>
            {error && <p className="control-inline-error" role="alert">{error}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setEditing(null)}>Annuler</button><button className="control-button" disabled={update.isPending}>{update.isPending ? 'Enregistrement…' : 'Enregistrer'}</button></div>
          </form>
        </ControlModal>
      )}
    </div>
  )
}
