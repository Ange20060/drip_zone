import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi, type AdminProduct, type PurchaseOrder, type PurchaseOrderLine } from '../../../services/control'
import { ControlEmpty, ControlError, ControlField, ControlLoading, ControlModal, ControlPagination } from '../shared'
import { displayDate, formatXof, humanizeStatus } from '../format'

interface DraftLine {
  variant_id: number
  quantity: number
  unit_cost_xof: number
}

const orderStatuses = [
  ['', 'Tous les statuts'],
  ['draft', 'Brouillon'],
  ['ordered', 'Commandé'],
  ['partially_received', 'Partiellement reçu'],
  ['received', 'Reçu'],
  ['closed', 'Clôturé'],
  ['canceled', 'Annulé'],
]

export function ProcurementPage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [selected, setSelected] = useState<PurchaseOrder | null>(null)
  const [editing, setEditing] = useState<PurchaseOrder | 'new' | null>(null)
  const [action, setAction] = useState<'receive' | 'payment' | null>(null)
  const [receiveAttempt, setReceiveAttempt] = useState<{ orderId: number; key: string } | null>(null)
  const [draftLines, setDraftLines] = useState<DraftLine[]>([{ variant_id: 0, quantity: 1, unit_cost_xof: 0 }])
  const [productQuery, setProductQuery] = useState('')
  const [error, setError] = useState('')

  const orders = useQuery({
    queryKey: ['control', 'purchase-orders', status, page],
    queryFn: ({ signal }) => controlApi.purchaseOrders(token!, { status: status || undefined, page }, signal),
    enabled: Boolean(token),
  })
  const suppliers = useQuery({
    queryKey: ['control', 'suppliers', 'active'],
    queryFn: ({ signal }) => controlApi.suppliers(token!, { page: 1 }, signal),
    enabled: Boolean(token) && Boolean(editing),
  })
  const products = useQuery({
    queryKey: ['control', 'products', 'procurement', productQuery],
    queryFn: ({ signal }) => controlApi.products(token!, { q: productQuery || undefined, page: 1 }, signal),
    enabled: Boolean(token) && Boolean(editing),
  })

  async function refresh() {
    await Promise.all([
      client.invalidateQueries({ queryKey: ['control', 'purchase-orders'] }),
      client.invalidateQueries({ queryKey: ['control', 'inventory'] }),
      client.invalidateQueries({ queryKey: ['control', 'inventory-movements'] }),
      client.invalidateQueries({ queryKey: ['control', 'overview'] }),
    ])
  }

  const save = useMutation({
    mutationFn: async (data: { supplier_id?: number; expected_at: string | null; note: string; items: DraftLine[] }) => {
      const payload = {
        expected_at: data.expected_at,
        note: data.note || undefined,
        items: data.items.map((line) => ({
          variant_id: line.variant_id,
          quantity: line.quantity,
          unit_cost_xof: line.unit_cost_xof,
        })),
      }
      return editing && editing !== 'new'
        ? controlApi.updatePurchaseOrder(token!, editing.id, payload)
        : controlApi.savePurchaseOrder(token!, { ...payload, supplier_id: data.supplier_id! })
    },
    onSuccess: async () => { await refresh(); setEditing(null); setError('') },
    onError: (cause: Error) => setError(cause.message),
  })
  const transition = useMutation({
    mutationFn: ({ orderId, type }: { orderId: number; type: 'place' | 'cancel' | 'close' }) => controlApi.purchaseOrderAction(token!, orderId, type),
    onSuccess: async () => { await refresh(); setSelected(null); setError('') },
    onError: (cause: Error) => setError(cause.message),
  })
  const receive = useMutation({
    mutationFn: ({ orderId, idempotency_key, note, lines }: { orderId: number; idempotency_key: string; note: string; lines: { purchase_order_item_id: number; quantity: number }[] }) =>
      controlApi.receivePurchaseOrder(token!, orderId, { idempotency_key, note: note || undefined, lines }),
    onSuccess: async () => { await refresh(); setAction(null); setSelected(null); setReceiveAttempt(null); setError('') },
    onError: (cause: Error) => setError(cause.message),
  })
  const payment = useMutation({
    mutationFn: ({ orderId, amount_xof, paid_at, method, reference }: { orderId: number; amount_xof: number; paid_at: string; method: string; reference: string }) =>
      controlApi.addPurchaseOrderPayment(token!, orderId, { amount_xof, paid_at, method: method || undefined, reference: reference || undefined }),
    onSuccess: async () => { await refresh(); setAction(null); setSelected(null); setError('') },
    onError: (cause: Error) => setError(cause.message),
  })

  function startCreate() {
    setEditing('new')
    setDraftLines([{ variant_id: 0, quantity: 1, unit_cost_xof: 0 }])
    setError('')
  }

  function startEdit(order: PurchaseOrder) {
    setEditing(order)
    setDraftLines(order.items.map((item) => ({ variant_id: item.variant_id, quantity: item.quantity, unit_cost_xof: item.unit_cost_xof })))
    setError('')
  }

  function submitDraft(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    save.mutate({
      supplier_id: form.get('supplier_id') ? Number(form.get('supplier_id')) : undefined,
      expected_at: String(form.get('expected_at') || '') || null,
      note: String(form.get('note') || '').trim(),
      items: draftLines,
    })
  }

  function linesFromProducts() {
    return (products.data?.data ?? []).flatMap((product: AdminProduct) => product.variants.map((variant) => ({
      id: variant.id,
      label: `${product.name} · ${variant.sku}${[variant.size, variant.color].filter(Boolean).length ? ` · ${[variant.size, variant.color].filter(Boolean).join(' / ')}` : ''}`,
      cost: variant.cost_xof ?? 0,
    })))
  }

  function submitReceive(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected) return
    const form = new FormData(event.currentTarget)
    const lines = selected.items.flatMap((item) => {
      const quantity = Number(form.get(`line-${item.id}`) || 0)
      return quantity > 0 ? [{ purchase_order_item_id: item.id, quantity }] : []
    })
    if (!lines.length) {
      setError('Indique au moins une quantité reçue.')
      return
    }
    const idempotency_key = receiveAttempt?.orderId === selected.id ? receiveAttempt.key : crypto.randomUUID()
    setReceiveAttempt({ orderId: selected.id, key: idempotency_key })
    receive.mutate({ orderId: selected.id, idempotency_key, note: String(form.get('note') || '').trim(), lines })
  }

  const availableVariants = linesFromProducts()

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">OPÉRATIONS / ACHATS</p><h2>Approvisionnement</h2><p>Bons fournisseurs, réceptions de stock et paiements d’achat.</p></div>
        <button className="control-button" type="button" onClick={startCreate}>Nouveau bon d’achat <span>+</span></button>
      </section>
      <div className="control-list-toolbar">
        <select aria-label="Filtrer par statut" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
          {orderStatuses.map(([value, label]) => <option value={value} key={value}>{label}</option>)}
        </select>
      </div>
      {error && !editing && !action && <p className="control-inline-error" role="alert">{error}</p>}
      {orders.isPending ? <ControlLoading /> : orders.isError ? <ControlError message={orders.error.message} retry={() => orders.refetch()} /> : (
        <section className="control-panel control-table-panel">
          {orders.data.data.length === 0 ? <ControlEmpty title="Aucun bon d’achat" detail={status ? 'Aucun bon dans ce statut.' : 'Crée un brouillon pour préparer un approvisionnement.'} /> : (
            <div className="control-table-scroll"><table className="control-table">
              <thead><tr><th>Référence</th><th>Fournisseur</th><th>Statut</th><th>Échéance</th><th>Total</th><th>Réception</th><th>Actions</th></tr></thead>
              <tbody>{orders.data.data.map((order) => {
                const orderedQty = order.items.reduce((sum, item) => sum + item.quantity, 0)
                const receivedQty = order.items.reduce((sum, item) => sum + item.received_quantity, 0)
                return (
                  <tr key={order.id}>
                    <td><button className="control-table-link" type="button" onClick={() => { setSelected(order); setError('') }}>{order.reference}</button></td>
                    <td>{order.supplier.name}</td>
                    <td><span className={`control-status-chip is-${order.status}`}>{humanizeStatus(order.status)}</span></td>
                    <td>{displayDate(order.expected_at)}</td><td>{formatXof(order.total_xof)}</td>
                    <td>{receivedQty} / {orderedQty}</td>
                    <td className="control-row-actions">
                      <button type="button" onClick={() => { setSelected(order); setError('') }}>Détails</button>
                      {order.status === 'draft' && <button type="button" onClick={() => startEdit(order)}>Modifier</button>}
                      {(order.status === 'ordered' || order.status === 'partially_received') && <button type="button" onClick={() => { setSelected(order); setAction('receive'); setError('') }}>Réceptionner</button>}
                    </td>
                  </tr>
                )
              })}</tbody>
            </table></div>
          )}
          <ControlPagination page={orders.data.meta.current_page} lastPage={orders.data.meta.last_page} onChange={setPage} />
        </section>
      )}
      {editing && (
        <ControlModal title={editing !== 'new' ? `Modifier ${editing.reference}` : 'Préparer un bon'} eyebrow="OPÉRATIONS / APPROVISIONNEMENT" onClose={() => setEditing(null)}>
          <form className="control-form" onSubmit={submitDraft}>
            {editing === 'new' && <ControlField label="Fournisseur"><select name="supplier_id" required defaultValue=""><option value="" disabled>Choisir un fournisseur…</option>{(suppliers.data?.data ?? []).filter((supplier) => supplier.is_active).map((supplier) => <option value={supplier.id} key={supplier.id}>{supplier.name}</option>)}</select></ControlField>}
            <div className="control-form-grid">
                <ControlField label="Date attendue"><input name="expected_at" type="date" min={new Date().toISOString().slice(0, 10)} defaultValue={editing === 'new' ? '' : editing.expected_at ?? ''} /></ControlField>
                <ControlField label="Référence"><input value={editing === 'new' ? 'Générée automatiquement' : editing.reference} disabled /></ControlField>
            </div>
              <ControlField label="Note"><textarea name="note" rows={2} maxLength={2000} defaultValue={editing === 'new' ? '' : editing.note ?? ''} /></ControlField>
            <div className="control-form-section"><span>ARTICLES À COMMANDER</span></div>
            {products.isPending ? <ControlLoading rows={2} /> : products.isError ? <ControlError message={products.error.message} retry={() => products.refetch()} /> : <>
              <label className="control-search control-product-search"><span aria-hidden="true">⌕</span><input aria-label="Rechercher un produit" value={productQuery} placeholder="Filtrer les produits…" onChange={(event) => setProductQuery(event.target.value)} /></label>
              <div className="control-order-lines">
                {draftLines.map((line, index) => (
                  <div className="control-order-line" key={index}>
                    <select aria-label={`Variante ${index + 1}`} required value={line.variant_id || ''} onChange={(event) => {
                      const variant_id = Number(event.target.value)
                      const found = availableVariants.find((variant) => variant.id === variant_id)
                      setDraftLines((current) => current.map((item, lineIndex) => lineIndex === index ? { ...item, variant_id, unit_cost_xof: item.unit_cost_xof || found?.cost || 0 } : item))
                    }}>
                      <option value="" disabled>Choisir une variante…</option>
                      {availableVariants.map((variant) => <option value={variant.id} key={variant.id}>{variant.label}</option>)}
                    </select>
                    <input aria-label={`Quantité ${index + 1}`} type="number" min={1} max={10000} required value={line.quantity} onChange={(event) => setDraftLines((current) => current.map((item, lineIndex) => lineIndex === index ? { ...item, quantity: Number(event.target.value) } : item))} />
                    <input aria-label={`Coût unitaire ${index + 1} XOF`} type="number" min={0} max={100000000} required value={line.unit_cost_xof} onChange={(event) => setDraftLines((current) => current.map((item, lineIndex) => lineIndex === index ? { ...item, unit_cost_xof: Number(event.target.value) } : item))} />
                    <button type="button" className="control-remove-line" aria-label="Supprimer la ligne" disabled={draftLines.length === 1} onClick={() => setDraftLines((current) => current.filter((_, lineIndex) => lineIndex !== index))}>×</button>
                  </div>
                ))}
              </div>
              <button type="button" className="control-add-line" onClick={() => setDraftLines((current) => [...current, { variant_id: 0, quantity: 1, unit_cost_xof: 0 }])}>+ Ajouter une ligne</button>
              <p className="control-form-note">Le bon créé reste en brouillon. Le stock n’augmente qu’à la réception des marchandises.</p>
            </>}
            {error && <p className="control-inline-error" role="alert">{error}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setEditing(null)}>Annuler</button><button className="control-button" disabled={save.isPending || products.isPending}>{save.isPending ? 'Enregistrement…' : 'Enregistrer le brouillon'}</button></div>
          </form>
        </ControlModal>
      )}
      {selected && !action && (
        <ControlModal title={selected.reference} eyebrow="DÉTAIL DU BON D’ACHAT" onClose={() => setSelected(null)}>
          <div className="control-order-summary">
            <div><span>Fournisseur</span><strong>{selected.supplier.name}</strong></div>
            <div><span>Statut</span><strong className="control-status-chip">{humanizeStatus(selected.status)}</strong></div>
            <div><span>Total</span><strong>{formatXof(selected.total_xof)}</strong></div>
            <div><span>Payé / solde</span><strong>{formatXof(selected.paid_xof)} / {formatXof(selected.balance_xof)}</strong></div>
          </div>
          <div className="control-table-scroll control-modal-table"><table className="control-table">
            <thead><tr><th>Article</th><th>Commandé</th><th>Reçu</th><th>Coût unitaire</th></tr></thead>
            <tbody>{selected.items.map((item: PurchaseOrderLine) => <tr key={item.id}><td><strong>{item.product}</strong><small className="control-table-subtext">{item.sku} · {[item.size, item.color].filter(Boolean).join(' / ')}</small></td><td>{item.quantity}</td><td>{item.received_quantity}</td><td>{formatXof(item.unit_cost_xof)}</td></tr>)}</tbody>
          </table></div>
          {selected.payments.length > 0 && <div className="control-history"><strong>Paiements fournisseurs</strong>{selected.payments.map((entry) => <p key={entry.id}>{displayDate(entry.paid_at)} · {formatXof(entry.amount_xof)} · {entry.method || 'Méthode non précisée'}</p>)}</div>}
          {selected.receipts.length > 0 && <div className="control-history"><strong>Réceptions</strong>{selected.receipts.map((entry) => <p key={entry.id}>{displayDate(entry.received_at)} · {entry.items.reduce((sum, line) => sum + line.quantity, 0)} unité(s)</p>)}</div>}
          {error && <p className="control-inline-error" role="alert">{error}</p>}
          <div className="control-form-actions control-order-actions">
            {selected.status === 'draft' && <>
              <button type="button" className="control-button control-button-quiet" disabled={transition.isPending} onClick={() => {
                if (window.confirm(`Annuler ${selected.reference} ?`)) transition.mutate({ orderId: selected.id, type: 'cancel' })
              }}>Annuler le bon</button>
              <button type="button" className="control-button" disabled={transition.isPending} onClick={() => {
                if (window.confirm(`Passer ${selected.reference} en commande ?`)) transition.mutate({ orderId: selected.id, type: 'place' })
              }}>Passer la commande</button>
            </>}
            {(selected.status === 'ordered' || selected.status === 'partially_received') && <>
              <button type="button" className="control-button control-button-quiet" onClick={() => { setAction('receive'); setError('') }}>Réceptionner</button>
              <button type="button" className="control-button control-button-quiet" onClick={() => { setAction('payment'); setError('') }}>Enregistrer un paiement</button>
              {selected.status === 'ordered' && <button type="button" className="control-button control-button-quiet" disabled={transition.isPending} onClick={() => {
                if (window.confirm(`Annuler ${selected.reference} ? Aucun article ne doit avoir été réceptionné.`)) transition.mutate({ orderId: selected.id, type: 'cancel' })
              }}>Annuler le bon</button>}
              {selected.status === 'partially_received' && <button type="button" className="control-button" disabled={transition.isPending} onClick={() => {
                if (window.confirm(`Clôturer ${selected.reference} ? Les quantités restantes ne seront plus attendues.`)) transition.mutate({ orderId: selected.id, type: 'close' })
              }}>Clôturer le reliquat</button>}
            </>}
            {(selected.status === 'received' || selected.status === 'closed') && selected.balance_xof > 0 && <button type="button" className="control-button" onClick={() => { setAction('payment'); setError('') }}>Enregistrer un paiement</button>}
            {selected.status === 'received' && <button type="button" className="control-button control-button-quiet" disabled={transition.isPending} onClick={() => transition.mutate({ orderId: selected.id, type: 'close' })}>Clôturer</button>}
            {selected.status === 'canceled' && <span className="control-form-note">Ce bon est annulé ; aucune action n’est disponible.</span>}
          </div>
        </ControlModal>
      )}
      {selected && action === 'receive' && (
        <ControlModal title={`Réception · ${selected.reference}`} eyebrow="OPÉRATIONS / STOCK" onClose={() => setAction(null)}>
          <form className="control-form" onSubmit={submitReceive}>
            <p className="control-form-note">Le stock sera mis à jour uniquement pour les quantités réceptionnées. Une clé sécurise les nouvelles tentatives.</p>
            {selected.items.filter((item) => item.remaining_quantity > 0).map((item) => (
              <ControlField key={item.id} label={`${item.product} · ${item.sku} (reste ${item.remaining_quantity})`}>
                <input name={`line-${item.id}`} type="number" min={0} max={item.remaining_quantity} defaultValue={0} />
              </ControlField>
            ))}
            <ControlField label="Note de réception"><textarea name="note" rows={2} maxLength={1000} /></ControlField>
            {error && <p className="control-inline-error" role="alert">{error}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setAction(null)}>Retour</button><button className="control-button" disabled={receive.isPending}>{receive.isPending ? 'Réception…' : 'Confirmer la réception'}</button></div>
          </form>
        </ControlModal>
      )}
      {selected && action === 'payment' && (
        <ControlModal title={`Paiement · ${selected.reference}`} eyebrow="OPÉRATIONS / FOURNISSEUR" onClose={() => setAction(null)}>
          <form className="control-form" onSubmit={(event) => {
            event.preventDefault()
            const form = new FormData(event.currentTarget)
            payment.mutate({ orderId: selected.id, amount_xof: Number(form.get('amount_xof')), paid_at: String(form.get('paid_at')), method: String(form.get('method') || ''), reference: String(form.get('reference') || '') })
          }}>
            <p className="control-form-note">Solde restant : <strong>{formatXof(selected.balance_xof)}</strong></p>
            <ControlField label="Montant payé (XOF)"><input name="amount_xof" type="number" min={1} max={selected.balance_xof} required /></ControlField>
            <ControlField label="Date du paiement"><input name="paid_at" type="date" max={new Date().toISOString().slice(0, 10)} required defaultValue={new Date().toISOString().slice(0, 10)} /></ControlField>
            <div className="control-form-grid">
              <ControlField label="Méthode"><input name="method" maxLength={40} placeholder="Virement, espèces…" /></ControlField>
              <ControlField label="Référence"><input name="reference" maxLength={120} /></ControlField>
            </div>
            {error && <p className="control-inline-error" role="alert">{error}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setAction(null)}>Retour</button><button className="control-button" disabled={payment.isPending}>{payment.isPending ? 'Enregistrement…' : 'Enregistrer le paiement'}</button></div>
          </form>
        </ControlModal>
      )}
    </div>
  )
}
