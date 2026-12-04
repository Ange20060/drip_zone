import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi, type AdminBrand } from '../../../services/control'
import { ControlEmpty, ControlError, ControlField, ControlLoading, ControlModal } from '../shared'

export function BrandsPage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [editing, setEditing] = useState<AdminBrand | null>(null)
  const [error, setError] = useState('')
  const brands = useQuery({ queryKey: ['control', 'brands'], queryFn: ({ signal }) => controlApi.brands(token!, signal), enabled: Boolean(token) })
  const save = useMutation({
    mutationFn: (data: { name: string; slug?: string; is_own: boolean }) => controlApi.saveBrand(token!, data, editing?.id),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['control', 'brands'] }); setEditing(null); setError('') },
    onError: (cause: Error) => setError(cause.message),
  })
  const remove = useMutation({
    mutationFn: (id: number) => controlApi.deleteBrand(token!, id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['control', 'brands'] }),
    onError: (cause: Error) => setError(cause.message),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save.mutate({ name: String(form.get('name')).trim(), slug: String(form.get('slug')).trim() || undefined, is_own: form.get('is_own') === 'on' })
  }

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">CATALOGUE / IDENTITÉ</p><h2>Marques</h2><p>Gère les labels du catalogue et distingue la marque propriétaire.</p></div>
        <button className="control-button" type="button" onClick={() => { setEditing({ id: 0, name: '', slug: '', is_own: false }); setError('') }}>Ajouter une marque <span>+</span></button>
      </section>
      {error && <p className="control-inline-error" role="alert">{error}</p>}
      {brands.isPending ? <ControlLoading /> : brands.isError ? <ControlError message={brands.error.message} retry={() => brands.refetch()} /> : (
        <section className="control-panel control-table-panel">
          {brands.data.data.length === 0 ? <ControlEmpty title="Aucune marque" detail="Ajoute une marque pour organiser tes produits." /> : (
            <div className="control-table-scroll"><table className="control-table">
              <thead><tr><th>Marque</th><th>Slug</th><th>Produits</th><th>Type</th><th>Actions</th></tr></thead>
              <tbody>{brands.data.data.map((brand) => (
                <tr key={brand.id}>
                  <td><strong>{brand.name}</strong></td><td>{brand.slug}</td><td>{brand.products_count ?? 0}</td>
                  <td><span className={`control-status-chip${brand.is_own ? ' is-active' : ''}`}>{brand.is_own ? 'Drip Zone' : 'Partenaire'}</span></td>
                  <td className="control-row-actions">
                    <button type="button" onClick={() => { setEditing(brand); setError('') }}>Modifier</button>
                    <button type="button" className="is-danger" onClick={() => {
                      if (window.confirm(`Supprimer la marque « ${brand.name} » ?`)) remove.mutate(brand.id)
                    }}>Supprimer</button>
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
      )}
      {editing && (
        <ControlModal title={editing.id ? 'Modifier la marque' : 'Nouvelle marque'} eyebrow="CATALOGUE / MARQUES" onClose={() => setEditing(null)}>
          <form className="control-form" onSubmit={submit}>
            <ControlField label="Nom"><input name="name" required maxLength={120} defaultValue={editing.name} /></ControlField>
            <ControlField label="Slug" hint="Laisse vide pour le générer automatiquement."><input name="slug" maxLength={140} defaultValue={editing.slug} pattern="[a-z0-9-]*" /></ControlField>
            <label className="control-checkbox"><input type="checkbox" name="is_own" defaultChecked={editing.is_own} /> Marque propriétaire Drip Zone</label>
            {error && <p className="control-inline-error" role="alert">{error}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setEditing(null)}>Annuler</button><button className="control-button" disabled={save.isPending}>{save.isPending ? 'Enregistrement…' : 'Enregistrer'}</button></div>
          </form>
        </ControlModal>
      )}
    </div>
  )
}
