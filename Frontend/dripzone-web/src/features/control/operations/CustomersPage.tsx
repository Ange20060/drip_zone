import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi, type AdminCustomer } from '../../../services/control'
import { formatXof } from '../format'
import { ControlEmpty, ControlError, ControlField, ControlLoading, ControlModal, ControlPagination } from '../shared'

export function CustomersPage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [editing, setEditing] = useState<AdminCustomer | null>(null)
  const [error, setError] = useState('')

  const customers = useQuery({
    queryKey: ['control', 'customers', query, page],
    queryFn: ({ signal }) => controlApi.customers(token!, { q: query || undefined, page }, signal),
    enabled: Boolean(token),
  })
  const selected = useQuery({
    queryKey: ['control', 'customer', selectedId],
    queryFn: ({ signal }) => controlApi.customer(token!, selectedId!, signal),
    enabled: Boolean(token && selectedId),
  })
  const save = useMutation({
    mutationFn: (data: Pick<AdminCustomer, 'name' | 'phone' | 'email' | 'notes'>) =>
      editing?.id ? controlApi.updateCustomer(token!, editing.id, data) : controlApi.createCustomer(token!, data),
    onSuccess: async (customer) => {
      await client.invalidateQueries({ queryKey: ['control', 'customers'] })
      if (editing?.id) await client.invalidateQueries({ queryKey: ['control', 'customer', editing.id] })
      setEditing(null)
      setError('')
      if (customer.id) setSelectedId(customer.id)
    },
    onError: (cause: Error) => setError(cause.message),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save.mutate({
      name: String(form.get('name')).trim(),
      phone: String(form.get('phone')).trim(),
      email: String(form.get('email')).trim() || null,
      notes: String(form.get('notes')).trim() || null,
    })
  }

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">VENTES / RELATION CLIENT</p><h2>Clients</h2><p>Coordonnées, historique des commandes et notes utiles à la livraison.</p></div>
        <button className="control-button" type="button" onClick={() => { setEditing({ id: 0, name: '', phone: '', email: null, notes: null, orders_count: 0, last_order_at: null, created_at: '' }); setError('') }}>Ajouter un client <span>+</span></button>
      </section>
      {error && !editing && <p className="control-inline-error" role="alert">{error}</p>}
      <div className="control-list-toolbar">
        <label className="control-search"><span aria-hidden="true">⌕</span><input aria-label="Rechercher un client" value={query} placeholder="Nom, téléphone ou e-mail…" onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>
      </div>
      {customers.isPending ? <ControlLoading /> : customers.isError ? <ControlError message={customers.error.message} retry={() => customers.refetch()} /> : (
        <section className="control-panel control-table-panel">
          {customers.data.data.length === 0 ? <ControlEmpty title="Aucun client" detail="Les clients apparaîtront ici après une commande ou une création manuelle." /> : (
            <div className="control-table-scroll"><table className="control-table">
              <thead><tr><th>Client</th><th>Contact</th><th>Commandes</th><th>Dernière commande</th><th>Inscription</th><th>Action</th></tr></thead>
              <tbody>{customers.data.data.map((customer) => (
                <tr key={customer.id}>
                  <td><strong>{customer.name}</strong>{customer.notes && <span className="control-table-subtext">Note disponible</span>}</td>
                  <td>{customer.phone}<span className="control-table-subtext">{customer.email ?? 'Pas d’e-mail'}</span></td>
                  <td>{customer.orders_count}</td>
                  <td>{customer.last_order_at ? new Date(customer.last_order_at).toLocaleDateString('fr-FR') : '—'}</td>
                  <td>{new Date(customer.created_at).toLocaleDateString('fr-FR')}</td>
                  <td className="control-row-actions"><button type="button" onClick={() => { setSelectedId(customer.id); setError('') }}>Fiche client</button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <ControlPagination page={customers.data.meta.current_page} lastPage={customers.data.meta.last_page} onChange={setPage} />
        </section>
      )}
      {editing && (
        <ControlModal title={editing.id ? 'Modifier le client' : 'Nouveau client'} eyebrow="VENTES / CLIENTS" onClose={() => setEditing(null)}>
          <form className="control-form" onSubmit={submit}>
            <ControlField label="Nom complet"><input name="name" required maxLength={150} defaultValue={editing.name} /></ControlField>
            <ControlField label="Téléphone"><input name="phone" required maxLength={30} defaultValue={editing.phone} /></ControlField>
            <ControlField label="E-mail (facultatif)"><input name="email" type="email" maxLength={255} defaultValue={editing.email ?? ''} /></ControlField>
            <ControlField label="Notes internes"><textarea name="notes" rows={3} maxLength={2000} defaultValue={editing.notes ?? ''} /></ControlField>
            {error && <p className="control-inline-error" role="alert">{error}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setEditing(null)}>Annuler</button><button className="control-button" disabled={save.isPending}>{save.isPending ? 'Enregistrement…' : 'Enregistrer'}</button></div>
          </form>
        </ControlModal>
      )}
      {selectedId !== null && (
        <ControlModal title={selected.data?.name ?? 'Fiche client'} eyebrow="RELATION CLIENT" onClose={() => setSelectedId(null)}>
          {selected.isPending ? <ControlLoading rows={3} /> : selected.isError ? <ControlError message={selected.error.message} retry={() => selected.refetch()} /> : selected.data && (
            <div className="control-customer-detail">
              <div className="control-customer-contact"><div><span>TÉLÉPHONE</span><strong>{selected.data.phone}</strong></div><div><span>E-MAIL</span><strong>{selected.data.email ?? 'Non renseigné'}</strong></div></div>
              <section><div className="control-section-heading"><h3>Notes internes</h3><button type="button" className="control-row-action-link" onClick={() => { setEditing(selected.data!); setSelectedId(null); setError('') }}>Modifier</button></div><p>{selected.data.notes || 'Aucune note pour le moment.'}</p></section>
              <section className="control-customer-orders"><h3>Commandes · {selected.data.orders_count}</h3>
                {!selected.data.orders?.length ? <p>Aucune commande enregistrée.</p> : selected.data.orders.map((order) => (
                  <article key={order.id}><div><strong>{order.reference}</strong><span>{new Date(order.created_at).toLocaleDateString('fr-FR')} · {order.status}</span></div><strong>{formatXof(order.total_xof)}</strong></article>
                ))}
              </section>
            </div>
          )}
        </ControlModal>
      )}
    </div>
  )
}
