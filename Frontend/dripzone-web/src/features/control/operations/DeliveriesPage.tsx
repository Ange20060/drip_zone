import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi, type AdminOrder, type OrderStatus } from '../../../services/control'
import { formatXof } from '../format'
import { ControlEmpty, ControlError, ControlField, ControlLoading, ControlModal, ControlPagination } from '../shared'

const deliveryStatuses: OrderStatus[] = ['new', 'confirmed', 'preparing', 'shipped', 'delivered', 'canceled']
const statusNames: Record<OrderStatus, string> = {
  new: 'Nouvelle',
  confirmed: 'Confirmée',
  preparing: 'À préparer',
  shipped: 'En livraison',
  delivered: 'Livrée',
  canceled: 'Annulée',
}

export function DeliveriesPage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<OrderStatus | ''>('preparing')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<AdminOrder | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const orders = useQuery({
    queryKey: ['control', 'deliveries', query, status, page],
    queryFn: ({ signal }) => controlApi.orders(token!, { q: query || undefined, status, page }, signal),
    enabled: Boolean(token),
  })
  const changeStatus = useMutation({
    mutationFn: ({ order, next }: { order: AdminOrder; next: OrderStatus }) =>
      controlApi.updateOrderStatus(token!, order.id, next, note.trim() || undefined),
    onSuccess: async (order) => {
      await client.invalidateQueries({ queryKey: ['control', 'deliveries'] })
      await client.invalidateQueries({ queryKey: ['control', 'orders'] })
      setSelected(order)
      setNote('')
      setError('')
    },
    onError: (cause: Error) => setError(cause.message),
  })

  function nextStatus(order: AdminOrder): OrderStatus | null {
    if (order.status === 'preparing') return 'shipped'
    if (order.status === 'shipped') return 'delivered'
    return null
  }

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">OPÉRATIONS / DERNIER KILOMÈTRE</p><h2>Livraisons</h2><p>Prépare les commandes confirmées, puis consigne l’expédition et la remise au client.</p></div>
      </section>
      <div className="control-list-toolbar">
        <label className="control-search"><span aria-hidden="true">⌕</span><input aria-label="Rechercher une livraison" value={query} placeholder="Référence, nom ou téléphone…" onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>
        <select aria-label="Filtrer les commandes par étape de livraison" value={status} onChange={(event) => { setStatus(event.target.value as OrderStatus | ''); setPage(1) }}>
          <option value="">Tous les statuts</option>
          {deliveryStatuses.map((value) => <option value={value} key={value}>{statusNames[value]}</option>)}
        </select>
      </div>
      {orders.isPending ? <ControlLoading /> : orders.isError ? <ControlError message={orders.error.message} retry={() => orders.refetch()} /> : (
        <section className="control-panel control-table-panel">
          {orders.data.data.length === 0 ? <ControlEmpty title="Aucune livraison à traiter" detail="Les commandes prêtes à expédier apparaîtront ici." /> : (
            <div className="control-table-scroll"><table className="control-table">
              <thead><tr><th>Commande</th><th>Destinataire</th><th>Adresse</th><th>Montant</th><th>Étape</th><th>Suivi</th></tr></thead>
              <tbody>{orders.data.data.map((order) => (
                <tr key={order.id}>
                  <td><strong>{order.reference}</strong><span className="control-table-subtext">{new Date(order.created_at).toLocaleDateString('fr-FR')}</span></td>
                  <td><strong>{order.customer.name}</strong><span className="control-table-subtext">{order.customer.phone}</span></td>
                  <td><span className="control-delivery-address">{order.delivery_address}{order.delivery_city ? `, ${order.delivery_city}` : ''}</span></td>
                  <td>{formatXof(order.total_xof)}</td>
                  <td><span className={`control-status-chip is-${order.status}`}>{statusNames[order.status]}</span></td>
                  <td className="control-row-actions"><button type="button" onClick={() => { setSelected(order); setError('') }}>Ouvrir</button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <ControlPagination page={orders.data.meta.current_page} lastPage={orders.data.meta.last_page} onChange={setPage} />
        </section>
      )}

      {selected && (
        <ControlModal title={selected.reference} eyebrow="SUIVI DE LIVRAISON" onClose={() => { setSelected(null); setError('') }}>
          <div className="control-order-detail">
            <div className="control-order-detail-head"><span className={`control-status-chip is-${selected.status}`}>{statusNames[selected.status]}</span><span>{selected.customer.name} · {selected.customer.phone}</span></div>
            <section className="control-delivery-destination">
              <h3>Adresse de livraison</h3>
              <p>{selected.delivery_address}{selected.delivery_city ? `, ${selected.delivery_city}` : ''}</p>
              {selected.delivery_instructions && <p className="control-delivery-instructions">Repère : {selected.delivery_instructions}</p>}
            </section>
            <div className="control-order-detail-lines">
              {selected.items.map((item) => <div key={item.id}><span>{item.quantity} × {item.product_name}<small>{item.sku}{item.size ? ` · ${item.size}` : ''}</small></span><strong>{formatXof(item.subtotal_xof)}</strong></div>)}
            </div>
            <div className="control-delivery-history">
              {selected.status_history.map((entry, index) => <div key={`${entry.created_at}-${index}`}><span className={`control-status-chip is-${entry.to_status}`}>{statusNames[entry.to_status]}</span><p>{new Date(entry.created_at).toLocaleString('fr-FR')}{entry.note ? ` · ${entry.note}` : ''}</p></div>)}
            </div>
            {nextStatus(selected) && (
              <>
                <ControlField label="Note de livraison (facultatif)"><input value={note} maxLength={1000} onChange={(event) => setNote(event.target.value)} placeholder="Transporteur, repère ou confirmation de remise…" /></ControlField>
                {error && <p className="control-inline-error" role="alert">{error}</p>}
                <button type="button" className="control-button" disabled={changeStatus.isPending} onClick={() => {
                  const next = nextStatus(selected)
                  if (!next) return
                  const action = next === 'shipped' ? 'Confirmer l’expédition' : 'Confirmer la livraison'
                  if (!window.confirm(`${action} de la commande ${selected.reference} ?`)) return
                  changeStatus.mutate({ order: selected, next })
                }}>{changeStatus.isPending ? 'Mise à jour…' : nextStatus(selected) === 'shipped' ? 'Marquer comme expédiée' : 'Marquer comme livrée'}</button>
              </>
            )}
          </div>
        </ControlModal>
      )}
    </div>
  )
}
