import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi } from '../../../services/control'
import { ControlEmpty, ControlError, ControlLoading, ControlPagination } from '../shared'

export function ArchivePage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [error, setError] = useState('')
  const archived = useQuery({
    queryKey: ['control', 'archive', query, page],
    queryFn: ({ signal }) => controlApi.archivedProducts(token!, { q: query || undefined, page }, signal),
    enabled: Boolean(token),
  })
  const restore = useMutation({
    mutationFn: (id: number) => controlApi.restoreProduct(token!, id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['control', 'archive'] })
      await client.invalidateQueries({ queryKey: ['control', 'products'] })
      setError('')
    },
    onError: (cause: Error) => setError(cause.message),
  })

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">CATALOGUE / CONSERVATION</p><h2>Archive</h2><p>Les produits supprimés logiquement restent ici et peuvent être restaurés avec leur état précédent.</p></div>
      </section>
      {error && <p className="control-inline-error" role="alert">{error}</p>}
      <div className="control-list-toolbar">
        <label className="control-search"><span aria-hidden="true">⌕</span><input aria-label="Rechercher dans l’archive" value={query} placeholder="Nom du produit…" onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>
      </div>
      {archived.isPending ? <ControlLoading /> : archived.isError ? <ControlError message={archived.error.message} retry={() => archived.refetch()} /> : (
        <section className="control-panel control-table-panel">
          {archived.data.data.length === 0 ? <ControlEmpty title="Archive vide" detail="Les produits supprimés apparaîtront ici." /> : (
            <div className="control-table-scroll"><table className="control-table">
              <thead><tr><th>Produit</th><th>Référence</th><th>Variantes</th><th>Supprimé le</th><th>État antérieur</th><th>Action</th></tr></thead>
              <tbody>{archived.data.data.map((product) => (
                <tr key={product.id}>
                  <td><strong>{product.name}</strong><span className="control-table-subtext">{product.brand?.name ?? 'Sans marque'} · {product.category?.name ?? 'Sans catégorie'}</span></td>
                  <td>{product.slug}</td>
                  <td>{product.variants.length}</td>
                  <td>{product.deleted_at ? new Date(product.deleted_at).toLocaleDateString('fr-FR') : '—'}</td>
                  <td><span className={`control-status-chip${product.is_active && product.published_at ? ' is-active' : ''}`}>{product.is_active && product.published_at ? 'Actif / publié' : 'Inactif ou brouillon'}</span></td>
                  <td className="control-row-actions"><button type="button" disabled={restore.isPending} onClick={() => {
                    if (window.confirm(`Restaurer « ${product.name} » dans son état précédent ? Le produit peut redevenir visible en boutique.`)) restore.mutate(product.id)
                  }}>Restaurer</button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <ControlPagination page={archived.data.meta.current_page} lastPage={archived.data.meta.last_page} onChange={setPage} />
        </section>
      )}
    </div>
  )
}
