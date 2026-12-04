import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi, type AdminCategory } from '../../../services/control'
import { ControlEmpty, ControlError, ControlField, ControlLoading, ControlModal } from '../shared'

export function CategoriesPage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [editing, setEditing] = useState<AdminCategory | null>(null)
  const [error, setError] = useState('')
  const categories = useQuery({ queryKey: ['control', 'categories'], queryFn: ({ signal }) => controlApi.categories(token!, signal), enabled: Boolean(token) })
  const save = useMutation({
    mutationFn: (data: { name: string; slug?: string; parent_id?: number | null; position?: number }) => controlApi.saveCategory(token!, data, editing?.id),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['control', 'categories'] }); setEditing(null); setError('') },
    onError: (cause: Error) => setError(cause.message),
  })
  const remove = useMutation({
    mutationFn: (id: number) => controlApi.deleteCategory(token!, id),
    onSuccess: () => client.invalidateQueries({ queryKey: ['control', 'categories'] }),
    onError: (cause: Error) => setError(cause.message),
  })

  const flat = (categories.data?.data ?? []).map((category) => ({ ...category, depth: category.parent_id ? 1 : 0 }))

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const parentValue = String(form.get('parent_id') ?? '')
    save.mutate({
      name: String(form.get('name')).trim(),
      slug: String(form.get('slug')).trim() || undefined,
      parent_id: parentValue ? Number(parentValue) : null,
      position: Number(form.get('position') || 0),
    })
  }

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">CATALOGUE / ORGANISATION</p><h2>Catégories</h2><p>Deux niveaux maximum : catégories principales et sous-catégories.</p></div>
        <button className="control-button" type="button" onClick={() => { setEditing({ id: 0, name: '', slug: '', parent_id: null, position: 0 }); setError('') }}>Ajouter une catégorie <span>+</span></button>
      </section>
      {error && !editing && <p className="control-inline-error" role="alert">{error}</p>}
      {categories.isPending ? <ControlLoading /> : categories.isError ? <ControlError message={categories.error.message} retry={() => categories.refetch()} /> : (
        <section className="control-panel control-table-panel">
          {flat.length === 0 ? <ControlEmpty title="Aucune catégorie" detail="Crée une catégorie principale pour commencer." /> : (
            <div className="control-table-scroll"><table className="control-table">
              <thead><tr><th>Catégorie</th><th>Slug</th><th>Produits</th><th>Ordre</th><th>Actions</th></tr></thead>
              <tbody>{flat.map((category) => (
                <tr key={category.id}>
                  <td><strong>{category.depth ? <span className="control-category-child">↳ </span> : null}{category.name}</strong></td>
                  <td>{category.slug}</td><td>{category.products_count ?? 0}</td><td>{category.position}</td>
                  <td className="control-row-actions">
                    <button type="button" onClick={() => { setEditing(category); setError('') }}>Modifier</button>
                    <button type="button" className="is-danger" onClick={() => {
                      if (window.confirm(`Supprimer la catégorie « ${category.name} » ?`)) remove.mutate(category.id)
                    }}>Supprimer</button>
                  </td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
        </section>
      )}
      {editing && (
        <ControlModal title={editing.id ? 'Modifier la catégorie' : 'Nouvelle catégorie'} eyebrow="CATALOGUE / CATÉGORIES" onClose={() => setEditing(null)}>
          <form className="control-form" onSubmit={submit}>
            <ControlField label="Nom"><input name="name" required maxLength={120} defaultValue={editing.name} /></ControlField>
            <ControlField label="Slug" hint="Laisse vide pour le générer automatiquement."><input name="slug" maxLength={140} defaultValue={editing.slug} pattern="[a-z0-9-]*" /></ControlField>
            <ControlField label="Catégorie parente">
              <select name="parent_id" defaultValue={editing.parent_id ?? ''}>
                <option value="">Catégorie principale</option>
                {(categories.data?.data ?? []).filter((category) => category.parent_id === null && category.id !== editing.id).map((category) => <option value={category.id} key={category.id}>{category.name}</option>)}
              </select>
            </ControlField>
            <ControlField label="Position"><input name="position" type="number" min={0} max={65000} defaultValue={editing.position} /></ControlField>
            {error && <p className="control-inline-error" role="alert">{error}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setEditing(null)}>Annuler</button><button className="control-button" disabled={save.isPending}>{save.isPending ? 'Enregistrement…' : 'Enregistrer'}</button></div>
          </form>
        </ControlModal>
      )}
    </div>
  )
}
