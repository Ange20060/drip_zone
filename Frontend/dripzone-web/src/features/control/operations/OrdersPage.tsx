import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi, type AdminOrder, type AdminProduct, type OrderStatus } from '../../../services/control'
import { formatXof } from '../format'
import { ControlEmpty, ControlError, ControlField, ControlLoading, ControlModal, ControlPagination } from '../shared'

const statusNames: Record<OrderStatus, string> = {
  new: 'Nouvelle',
  confirmed: 'Confirmée',
  preparing: 'En préparation',
  shipped: 'Expédiée',
  delivered: 'Livrée',
  canceled: 'Annulée',
}

const nextStatuses: Partial<Record<OrderStatus, OrderStatus[]>> = {
  new: ['confirmed', 'canceled'],
  confirmed: ['preparing', 'canceled'],
  preparing: ['shipped', 'canceled'],
  shipped: ['delivered'],
}

interface ManualLine {
  variant_id: number
  quantity: number
}

export function OrdersPage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<OrderStatus | ''>('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<AdminOrder | null>(null)
  const [creating, setCreating] = useState(false)
  const [formError, setFormError] = useState('')
  const [statusNote, setStatusNote] = useState('')
  const [deliveryFee, setDeliveryFee] = useState(0)
  const [lines, setLines] = useState<ManualLine[]>([{ variant_id: 0, quantity: 1 }])

  const orders = useQuery({
    queryKey: ['control', 'orders', query, status, page],
    queryFn: ({ signal }) => controlApi.orders(token!, { q: query || undefined, status, page }, signal),
    enabled: Boolean(token),
  })
  const products = useQuery({
    queryKey: ['control', 'products', 'order-options'],
    queryFn: ({ signal }) => controlApi.products(token!, { per_page: 100 }, signal),
    enabled: Boolean(token && creating),
  })
  const create = useMutation({
    mutationFn: (data: Parameters<typeof controlApi.createOrder>[1]) => controlApi.createOrder(token!, data),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['control', 'orders'] })
      setCreating(false)
      setFormError('')
    },
    onError: (cause: Error) => setFormError(cause.message),
  })
  const changeStatus = useMutation({
    mutationFn: ({ id, next }: { id: number; next: OrderStatus }) => controlApi.updateOrderStatus(token!, id, next, statusNote.trim() || undefined),
    onSuccess: async (order) => {
      await client.invalidateQueries({ queryKey: ['control', 'orders'] })
      setSelected(order)
      setStatusNote('')
    },
    onError: (cause: Error) => setFormError(cause.message),
  })
  const setFee = useMutation({
    mutationFn: (fee: number) => controlApi.updateOrderDeliveryFee(token!, selected!.id, fee),
    onSuccess: async (order) => {
      await client.invalidateQueries({ queryKey: ['control', 'orders'] })
      await client.invalidateQueries({ queryKey: ['control', 'payments'] })
      setSelected(order)
      setDeliveryFee(order.delivery_fee_xof ?? 0)
      setFormError('')
    },
    onError: (cause: Error) => setFormError(cause.message),
  })

  const variants = (products.data?.data ?? []).flatMap((product: AdminProduct) =>
    product.variants.filter((variant) => variant.is_active).map((variant) => ({
      id: variant.id,
      label: `${product.name} · ${variant.sku}${variant.size ? ` · ${variant.size}` : ''}`,
    })),
  )

  function submitOrder(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const validLines = lines.filter((line) => line.variant_id > 0 && line.quantity > 0)
    if (!validLines.length || validLines.length !== lines.length) {
      setFormError('Choisis une variante et une quantité valide pour chaque ligne.')
      return
    }
    const fee = String(form.get('delivery_fee_xof') ?? '').trim()
    create.mutate({
      customer_name: String(form.get('name')).trim(),
      customer_phone: String(form.get('phone')).trim(),
      customer_email: String(form.get('email')).trim() || undefined,
      delivery_address: String(form.get('address')).trim(),
      delivery_city: String(form.get('city')).trim() || undefined,
      delivery_instructions: String(form.get('instructions')).trim() || undefined,
      delivery_fee_xof: fee ? Number(fee) : undefined,
      items: validLines,
    })
  }

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">VENTES / SUIVI</p><h2>Commandes</h2><p>De la demande à la livraison : chaque transition suit le cycle opérationnel.</p></div>
        <button className="control-button" type="button" onClick={() => { setCreating(true); setFormError(''); setLines([{ variant_id: 0, quantity: 1 }]) }}>Nouvelle commande <span>+</span></button>
      </section>
      {formError && !creating && <p className="control-inline-error" role="alert">{formError}</p>}
      <div className="control-list-toolbar">
        <label className="control-search"><span aria-hidden="true">⌕</span><input aria-label="Rechercher une commande" value={query} placeholder="Référence, nom ou téléphone…" onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>
        <select aria-label="Filtrer par statut" value={status} onChange={(event) => { setStatus(event.target.value as OrderStatus | ''); setPage(1) }}>
          <option value="">Tous les statuts</option>
          {Object.entries(statusNames).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </div>
      {orders.isPending ? <ControlLoading /> : orders.isError ? <ControlError message={orders.error.message} retry={() => orders.refetch()} /> : (
        <section className="control-panel control-table-panel">
          {orders.data.data.length === 0 ? <ControlEmpty title="Aucune commande" detail="Les commandes reçues ou créées apparaîtront ici." /> : (
            <div className="control-table-scroll"><table className="control-table">
              <thead><tr><th>Référence / date</th><th>Client</th><th>Articles</th><th>Total</th><th>Statut</th><th>Origine</th><th>Action</th></tr></thead>
              <tbody>{orders.data.data.map((order) => (
                <tr key={order.id}>
                  <td><strong>{order.reference}</strong><span className="control-table-subtext">{new Date(order.created_at).toLocaleDateString('fr-FR')}</span></td>
                  <td><strong>{order.customer.name}</strong><span className="control-table-subtext">{order.customer.phone}</span></td>
                  <td>{order.items.reduce((sum, item) => sum + item.quantity, 0)}</td>
                  <td>{formatXof(order.total_xof)}</td>
                  <td><span className={`control-status-chip is-${order.status}`}>{statusNames[order.status]}</span></td>
                  <td>{order.source === 'storefront' ? 'Boutique' : 'Control'}</td>
                  <td className="control-row-actions"><button type="button" onClick={() => { setSelected(order); setDeliveryFee(order.delivery_fee_xof ?? 0); setFormError('') }}>Détails</button></td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <ControlPagination page={orders.data.meta.current_page} lastPage={orders.data.meta.last_page} onChange={setPage} />
        </section>
      )}

      {creating && (
        <ControlModal title="Créer une commande" eyebrow="VENTES / SAISIE MANUELLE" onClose={() => setCreating(false)}>
          <form className="control-form" onSubmit={submitOrder}>
            <div className="control-form-grid">
              <ControlField label="Nom du client"><input name="name" required maxLength={150} /></ControlField>
              <ControlField label="Téléphone"><input name="phone" required maxLength={30} /></ControlField>
              <ControlField label="E-mail (facultatif)"><input name="email" type="email" maxLength={255} /></ControlField>
              <ControlField label="Ville"><input name="city" maxLength={120} /></ControlField>
            </div>
            <ControlField label="Adresse de livraison"><textarea name="address" required rows={2} maxLength={1000} /></ControlField>
            <ControlField label="Instructions (facultatif)"><input name="instructions" maxLength={1000} /></ControlField>
            <div className="control-section-heading"><h3>Articles</h3><button type="button" className="control-button control-button-quiet" disabled={lines.length >= 30} onClick={() => setLines((current) => [...current, { variant_id: 0, quantity: 1 }])}>Ajouter une ligne +</button></div>
            {lines.map((line, index) => (
              <div className="control-order-line" key={index}>
                <select aria-label={`Variante ${index + 1}`} required value={line.variant_id || ''} onChange={(event) => setLines((current) => current.map((item, lineIndex) => lineIndex === index ? { ...item, variant_id: Number(event.target.value) } : item))}>
                  <option value="">Choisir un produit / une taille</option>
                  {variants.filter((variant) => variant.id === line.variant_id || !lines.some((item, lineIndex) => lineIndex !== index && item.variant_id === variant.id)).map((variant) => <option value={variant.id} key={variant.id}>{variant.label}</option>)}
                </select>
                <input aria-label={`Quantité ligne ${index + 1}`} type="number" min={1} max={50} value={line.quantity} onChange={(event) => setLines((current) => current.map((item, lineIndex) => lineIndex === index ? { ...item, quantity: Number(event.target.value) } : item))} />
                {lines.length > 1 && <button type="button" className="control-remove-line" aria-label="Supprimer la ligne" onClick={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}>×</button>}
              </div>
            ))}
            <ControlField label="Frais de livraison XOF (facultatif)"><input name="delivery_fee_xof" type="number" min={0} step={1} /></ControlField>
            {formError && <p className="control-inline-error" role="alert">{formError}</p>}
            {products.isError && <p className="control-inline-error" role="alert">Impossible de charger les variantes : {products.error.message}</p>}
            <p className="control-form-hint">Les prix des articles sont déterminés par le serveur. Le stock est vérifié à la confirmation.</p>
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setCreating(false)}>Annuler</button><button className="control-button" disabled={create.isPending || products.isPending}>{create.isPending ? 'Création…' : 'Créer la commande'}</button></div>
          </form>
        </ControlModal>
      )}

      {selected && (
        <ControlModal title={selected.reference} eyebrow="DÉTAIL DE COMMANDE" onClose={() => { setSelected(null); setFormError('') }}>
          <div className="control-order-detail">
            <div className="control-order-detail-head">
              <span className={`control-status-chip is-${selected.status}`}>{statusNames[selected.status]}</span>
              <span>{new Date(selected.created_at).toLocaleString('fr-FR')}</span>
            </div>
            <div className="control-order-detail-grid">
              <section><h3>Client</h3><strong>{selected.customer.name}</strong><p>{selected.customer.phone}</p>{selected.customer.email && <p>{selected.customer.email}</p>}</section>
              <section><h3>Livraison</h3><p>{selected.delivery_address}</p>{selected.delivery_city && <p>{selected.delivery_city}</p>}{selected.delivery_instructions && <p>{selected.delivery_instructions}</p>}</section>
            </div>
            <div className="control-order-detail-lines">
              {selected.items.map((item) => <div key={item.id}><span>{item.quantity} × {item.product_name}<small>{item.sku}{item.size ? ` · ${item.size}` : ''}</small></span><strong>{formatXof(item.subtotal_xof)}</strong></div>)}
            </div>
            <div className="control-order-total"><span>Sous-total · livraison {selected.delivery_fee_xof === null ? 'à confirmer' : formatXof(selected.delivery_fee_xof)}</span><strong>{formatXof(selected.total_xof)}</strong></div>
            {selected.status === 'new' && (
              <div className="control-delivery-fee-edit">
                <ControlField label="Frais de livraison à confirmer (XOF)"><input type="number" min={0} max={10000000} value={deliveryFee} onChange={(event) => setDeliveryFee(Number(event.target.value))} /></ControlField>
                <button type="button" className="control-button control-button-quiet" disabled={setFee.isPending || !Number.isInteger(deliveryFee) || deliveryFee < 0} onClick={() => setFee.mutate(deliveryFee)}>{setFee.isPending ? 'Enregistrement…' : 'Confirmer les frais'}</button>
              </div>
            )}
            {!!nextStatuses[selected.status]?.length && (
              <>
                <ControlField label="Note de transition (facultatif)"><input value={statusNote} maxLength={1000} onChange={(event) => setStatusNote(event.target.value)} placeholder="Ajouter un contexte à l’historique…" /></ControlField>
                <div className="control-form-actions control-order-actions">
                  {nextStatuses[selected.status]?.map((next) => (
                    <button
                      key={next}
                      type="button"
                      className={`control-button${next === 'canceled' ? ' control-button-danger' : ''}`}
                      disabled={changeStatus.isPending}
                      onClick={() => {
                        if (next === 'canceled' && !window.confirm(`Annuler la commande ${selected.reference} ?`)) return
                        setFormError('')
                        changeStatus.mutate({ id: selected.id, next })
                      }}
                    >
                      {changeStatus.isPending ? 'Mise à jour…' : next === 'canceled' ? 'Annuler la commande' : `Passer à : ${statusNames[next]}`}
                    </button>
                  ))}
                </div>
              </>
            )}
            {formError && <p className="control-inline-error" role="alert">{formError}</p>}
            <section className="control-order-history"><h3>Historique</h3>{selected.status_history.map((entry, index) => <div key={`${entry.created_at}-${index}`}><span className={`control-status-chip is-${entry.to_status}`}>{statusNames[entry.to_status]}</span><p>{new Date(entry.created_at).toLocaleString('fr-FR')} · {entry.changed_by ?? 'Système'}{entry.note ? ` · ${entry.note}` : ''}</p></div>)}</section>
          </div>
        </ControlModal>
      )}
    </div>
  )
}
