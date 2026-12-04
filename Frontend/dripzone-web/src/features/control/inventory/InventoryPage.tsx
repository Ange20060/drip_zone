import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi, type InventoryRow } from '../../../services/control'
import { ControlEmpty, ControlError, ControlField, ControlLoading, ControlModal, ControlPagination } from '../shared'
import { displayDate } from '../format'

const reasons = [
  ['count_correction', 'Correction de comptage'],
  ['damage', 'Détérioré'],
  ['loss', 'Perdu'],
  ['found', 'Retrouvé'],
  ['other', 'Autre'],
]

export function InventoryPage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [tab, setTab] = useState<'stock' | 'movements'>('stock')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const [page, setPage] = useState(1)
  const [adjusting, setAdjusting] = useState<InventoryRow | null>(null)
  const [thresholdTarget, setThresholdTarget] = useState<InventoryRow | null>(null)
  const [adjustAttempt, setAdjustAttempt] = useState<{ variantId: number; key: string } | null>(null)
  const [error, setError] = useState('')
  const stock = useQuery({
    queryKey: ['control', 'inventory', query, status, page],
    queryFn: ({ signal }) => controlApi.inventory(token!, { q: query || undefined, status: status || undefined, page }, signal),
    enabled: Boolean(token) && tab === 'stock',
  })
  const movements = useQuery({
    queryKey: ['control', 'inventory-movements', page],
    queryFn: ({ signal }) => controlApi.inventoryMovements(token!, page, signal),
    enabled: Boolean(token) && tab === 'movements',
  })
  const adjust = useMutation({
    mutationFn: (data: { variant_id: number; quantity: number; reason: string; note?: string; idempotency_key: string }) => controlApi.adjustInventory(token!, data),
    onSuccess: async () => {
      await Promise.all([
        client.invalidateQueries({ queryKey: ['control', 'inventory'] }),
        client.invalidateQueries({ queryKey: ['control', 'inventory-movements'] }),
        client.invalidateQueries({ queryKey: ['control', 'overview'] }),
      ])
      setAdjusting(null)
      setAdjustAttempt(null)
      setError('')
    },
    onError: (cause: Error) => setError(cause.message),
  })
  const saveThreshold = useMutation({
    mutationFn: (threshold: number) => controlApi.updateInventoryThreshold(token!, thresholdTarget!.id, threshold),
    onSuccess: async () => { await client.invalidateQueries({ queryKey: ['control', 'inventory'] }); setThresholdTarget(null); setError('') },
    onError: (cause: Error) => setError(cause.message),
  })

  function submitAdjustment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!adjusting) return
    const form = new FormData(event.currentTarget)
    const reason = String(form.get('reason'))
    const note = String(form.get('note')).trim()
    const key = adjustAttempt?.variantId === adjusting.variant_id ? adjustAttempt.key : crypto.randomUUID()
    setAdjustAttempt({ variantId: adjusting.variant_id, key })
    adjust.mutate({
      variant_id: adjusting.variant_id,
      quantity: Number(form.get('quantity')),
      reason,
      note: note || undefined,
      idempotency_key: key,
    })
  }

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">OPÉRATIONS / STOCK</p><h2>Inventaire</h2><p>Stocks disponibles, seuils et historique des mouvements.</p></div>
      </section>
      <div className="control-tabs" role="tablist" aria-label="Vue inventaire">
        <button type="button" role="tab" aria-selected={tab === 'stock'} className={tab === 'stock' ? 'is-active' : ''} onClick={() => { setTab('stock'); setPage(1) }}>Niveaux de stock</button>
        <button type="button" role="tab" aria-selected={tab === 'movements'} className={tab === 'movements' ? 'is-active' : ''} onClick={() => { setTab('movements'); setPage(1) }}>Mouvements</button>
      </div>
      {tab === 'stock' && (
        <div className="control-list-toolbar">
          <label className="control-search"><span aria-hidden="true">⌕</span><input aria-label="Rechercher un produit ou SKU" value={query} placeholder="Produit ou SKU…" onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>
          <select aria-label="Filtrer par état" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1) }}>
            <option value="">Tous les états</option><option value="ok">En stock</option><option value="low">Stock bas</option><option value="out">Rupture</option>
          </select>
        </div>
      )}
      {error && !adjusting && !thresholdTarget && <p className="control-inline-error" role="alert">{error}</p>}
      {tab === 'stock' ? (
        stock.isPending ? <ControlLoading /> : stock.isError ? <ControlError message={stock.error.message} retry={() => stock.refetch()} /> : (
          <section className="control-panel control-table-panel">
            {stock.data.data.length === 0 ? <ControlEmpty title="Aucun stock correspondant" detail={query || status ? 'Modifie les filtres pour élargir la recherche.' : 'Le stock apparaîtra dès que des variantes seront créées.'} /> : (
              <div className="control-table-scroll"><table className="control-table">
                <thead><tr><th>Produit / SKU</th><th>Variante</th><th>En main</th><th>Réservé</th><th>Disponible</th><th>Seuil</th><th>État</th><th>Actions</th></tr></thead>
                <tbody>{stock.data.data.map((item) => (
                  <tr key={item.id}>
                    <td><strong>{item.product}</strong><small className="control-table-subtext">{item.sku}</small></td>
                    <td>{[item.size, item.color].filter(Boolean).join(' · ') || '—'}</td>
                    <td>{item.on_hand}</td><td>{item.reserved}</td><td><strong>{item.available}</strong></td><td>{item.low_stock_threshold}</td>
                    <td><span className={`control-status-chip is-${item.status}`}>{item.status === 'ok' ? 'En stock' : item.status === 'low' ? 'Stock bas' : 'Rupture'}</span></td>
                    <td className="control-row-actions">
                      <button type="button" onClick={() => { setAdjusting(item); setError('') }}>Ajuster</button>
                      <button type="button" onClick={() => { setThresholdTarget(item); setError('') }}>Seuil</button>
                    </td>
                  </tr>
                ))}</tbody>
              </table></div>
            )}
            <ControlPagination page={stock.data.meta.current_page} lastPage={stock.data.meta.last_page} onChange={setPage} />
          </section>
        )
      ) : movements.isPending ? <ControlLoading /> : movements.isError ? <ControlError message={movements.error.message} retry={() => movements.refetch()} /> : (
        <section className="control-panel control-table-panel">
          {movements.data.data.length === 0 ? <ControlEmpty title="Aucun mouvement enregistré" detail="Les ajustements et réceptions apparaîtront ici." /> : (
            <div className="control-table-scroll"><table className="control-table">
              <thead><tr><th>Date</th><th>Produit / SKU</th><th>Type</th><th>Motif</th><th>Quantité</th><th>Note</th></tr></thead>
              <tbody>{movements.data.data.map((movement) => (
                <tr key={movement.id}>
                  <td>{displayDate(movement.created_at)}</td><td><strong>{movement.product ?? 'Produit supprimé'}</strong><small className="control-table-subtext">{movement.sku ?? '—'}</small></td>
                  <td>{movement.type}</td><td>{movement.reason?.replaceAll('_', ' ') ?? '—'}</td>
                  <td className={movement.quantity < 0 ? 'control-quantity-negative' : 'control-quantity-positive'}>{movement.quantity > 0 ? '+' : ''}{movement.quantity}</td><td>{movement.note || '—'}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <ControlPagination page={movements.data.meta.current_page} lastPage={movements.data.meta.last_page} onChange={setPage} />
        </section>
      )}
      {adjusting && (
        <ControlModal title={`Ajuster · ${adjusting.sku}`} eyebrow="OPÉRATIONS / INVENTAIRE" onClose={() => setAdjusting(null)}>
          <form className="control-form" onSubmit={submitAdjustment}>
            <p className="control-form-note">Disponible : <strong>{adjusting.available}</strong> · Ajuste la quantité réellement en main. Un mouvement sera journalisé.</p>
            <ControlField label="Variation de quantité" hint="Utilise un nombre positif pour ajouter et négatif pour retirer."><input name="quantity" type="number" min={-10000} max={10000} required step={1} defaultValue={1} /></ControlField>
            <ControlField label="Motif"><select name="reason" required>{reasons.map(([value, label]) => <option value={value} key={value}>{label}</option>)}</select></ControlField>
            <ControlField label="Note (obligatoire pour « Autre »)"><textarea name="note" maxLength={500} rows={3} /></ControlField>
            {error && <p className="control-inline-error" role="alert">{error}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setAdjusting(null)}>Annuler</button><button className="control-button" disabled={adjust.isPending}>{adjust.isPending ? 'Enregistrement…' : 'Enregistrer le mouvement'}</button></div>
          </form>
        </ControlModal>
      )}
      {thresholdTarget && (
        <ControlModal title={`Seuil · ${thresholdTarget.sku}`} eyebrow="OPÉRATIONS / INVENTAIRE" onClose={() => setThresholdTarget(null)}>
          <form className="control-form" onSubmit={(event) => { event.preventDefault(); saveThreshold.mutate(Number(new FormData(event.currentTarget).get('threshold'))) }}>
            <ControlField label="Alerter lorsque le disponible atteint"><input name="threshold" type="number" min={0} max={1000} required defaultValue={thresholdTarget.low_stock_threshold} /></ControlField>
            {error && <p className="control-inline-error" role="alert">{error}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setThresholdTarget(null)}>Annuler</button><button className="control-button" disabled={saveThreshold.isPending}>{saveThreshold.isPending ? 'Enregistrement…' : 'Enregistrer le seuil'}</button></div>
          </form>
        </ControlModal>
      )}
    </div>
  )
}
