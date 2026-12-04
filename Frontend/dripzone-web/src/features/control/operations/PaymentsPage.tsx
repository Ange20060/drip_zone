import { useState, type FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi, type OutstandingOrder } from '../../../services/control'
import { formatXof } from '../format'
import { ControlEmpty, ControlError, ControlField, ControlLoading, ControlModal, ControlPagination } from '../shared'

function localDateValue() {
  const date = new Date()
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function PaymentsPage() {
  const { token } = useAuth()
  const client = useQueryClient()
  const [query, setQuery] = useState('')
  const [outstandingPage, setOutstandingPage] = useState(1)
  const [paymentsPage, setPaymentsPage] = useState(1)
  const [selected, setSelected] = useState<OutstandingOrder | null>(null)
  const [idempotencyKey, setIdempotencyKey] = useState('')
  const [error, setError] = useState('')
  const today = localDateValue()

  const outstanding = useQuery({
    queryKey: ['control', 'payments', 'outstanding', query, outstandingPage],
    queryFn: ({ signal }) => controlApi.outstandingPayments(token!, { q: query || undefined, page: outstandingPage }, signal),
    enabled: Boolean(token),
  })
  const payments = useQuery({
    queryKey: ['control', 'payments', 'verified', query, paymentsPage],
    queryFn: ({ signal }) => controlApi.payments(token!, { q: query || undefined, page: paymentsPage }, signal),
    enabled: Boolean(token),
  })
  const record = useMutation({
    mutationFn: (data: { amount_xof: number; paid_at: string; reference: string; idempotency_key: string; statement_verified: true }) =>
      controlApi.recordBankTransfer(token!, selected!.id, data),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ['control', 'payments'] })
      await client.invalidateQueries({ queryKey: ['control', 'finance'] })
      setSelected(null)
      setError('')
    },
    onError: (cause: Error) => setError(cause.message),
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected) return
    const form = new FormData(event.currentTarget)
    record.mutate({
      amount_xof: Number(form.get('amount_xof')),
      paid_at: String(form.get('paid_at')),
      reference: String(form.get('reference')).trim(),
      idempotency_key: idempotencyKey,
      statement_verified: true,
    })
  }

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">FINANCE / ENCAISSEMENTS</p><h2>Paiements</h2><p>Enregistre les virements seulement après rapprochement de leur référence sur le relevé bancaire.</p></div>
      </section>
      <section className="control-panel control-payment-gateway-note">
        <strong>Mobile Money non activé</strong>
        <p>MTN Mobile Money, Moov Money et Celtiis resteront désactivés tant qu’un agrégateur compatible et sa configuration webhook ne sont pas choisis. Aucune capture d’écran ne peut confirmer un paiement.</p>
      </section>
      <div className="control-list-toolbar">
        <label className="control-search"><span aria-hidden="true">⌕</span><input aria-label="Rechercher un paiement" value={query} placeholder="Référence de commande ou client…" onChange={(event) => { setQuery(event.target.value); setOutstandingPage(1); setPaymentsPage(1) }} /></label>
      </div>
      <section className="control-panel control-table-panel">
        <div className="control-panel-heading"><div><p className="control-eyebrow">À RAPPROCHER / VIREMENTS</p><h3>Commandes avec solde</h3></div></div>
        {outstanding.isPending ? <ControlLoading rows={3} /> : outstanding.isError ? <ControlError message={outstanding.error.message} retry={() => outstanding.refetch()} /> : outstanding.data.data.length === 0 ? (
          <ControlEmpty title="Aucun solde encaissable" detail="Confirme d’abord les frais de livraison depuis Commandes si une commande est encore en attente de tarification." />
        ) : (
          <div className="control-table-scroll"><table className="control-table">
            <thead><tr><th>Commande</th><th>Client</th><th>Total</th><th>Déjà encaissé</th><th>Solde</th><th>Action</th></tr></thead>
            <tbody>{outstanding.data.data.map((order) => (
              <tr key={order.id}>
                <td><strong>{order.reference}</strong><span className="control-table-subtext">{new Date(order.created_at).toLocaleDateString('fr-FR')}</span></td>
                <td>{order.customer.name}<span className="control-table-subtext">{order.customer.phone}</span></td>
                <td>{formatXof(order.total_xof)}</td><td>{formatXof(order.paid_xof)}</td><td><strong>{formatXof(order.balance_xof)}</strong></td>
                <td className="control-row-actions"><button type="button" onClick={() => { setSelected(order); setIdempotencyKey(crypto.randomUUID()); setError('') }}>Enregistrer un virement</button></td>
              </tr>
            ))}</tbody>
          </table></div>
        )}
        {outstanding.data && <ControlPagination page={outstanding.data.meta.current_page} lastPage={outstanding.data.meta.last_page} onChange={setOutstandingPage} />}
      </section>
      <section className="control-panel control-table-panel control-payment-history">
        <div className="control-panel-heading"><div><p className="control-eyebrow">ENCAISSEMENTS / VÉRIFIÉS</p><h3>Journal des paiements clients</h3></div></div>
        {payments.isPending ? <ControlLoading rows={3} /> : payments.isError ? <ControlError message={payments.error.message} retry={() => payments.refetch()} /> : payments.data.data.length === 0 ? (
          <ControlEmpty title="Aucun encaissement confirmé" detail="Les virements rapprochés apparaîtront ici." />
        ) : (
          <div className="control-table-scroll"><table className="control-table">
            <thead><tr><th>Date valeur</th><th>Commande / client</th><th>Moyen</th><th>Référence bancaire</th><th>Montant</th><th>Vérifié par</th></tr></thead>
            <tbody>{payments.data.data.map((payment) => (
              <tr key={payment.id}><td>{new Date(`${payment.paid_at}T00:00:00`).toLocaleDateString('fr-FR')}</td><td><strong>{payment.order.reference}</strong><span className="control-table-subtext">{payment.order.customer}</span></td><td>Virement bancaire</td><td>{payment.reference}</td><td><strong>{formatXof(payment.amount_xof)}</strong></td><td>{payment.verified_by}</td></tr>
            ))}</tbody>
          </table></div>
        )}
        {payments.data && <ControlPagination page={payments.data.meta.current_page} lastPage={payments.data.meta.last_page} onChange={setPaymentsPage} />}
      </section>

      {selected && (
        <ControlModal title={`Virement · ${selected.reference}`} eyebrow="RAPPROCHEMENT BANCAIRE" onClose={() => setSelected(null)}>
          <form className="control-form" onSubmit={submit}>
            <div className="control-payment-order-summary"><span>{selected.customer.name} · {selected.customer.phone}</span><strong>Solde à régler : {formatXof(selected.balance_xof)}</strong></div>
            <ControlField label="Montant reçu (XOF)"><input name="amount_xof" type="number" min={1} max={selected.balance_xof} required defaultValue={selected.balance_xof} /></ControlField>
            <ControlField label="Date du virement"><input name="paid_at" type="date" required defaultValue={today} /></ControlField>
            <ControlField label="Référence affichée sur le relevé"><input name="reference" required minLength={3} maxLength={120} /></ControlField>
            <label className="control-payment-verification"><input name="statement_verified" type="checkbox" required /><span>J’ai vérifié le crédit et la référence dans le relevé ou l’interface bancaire. Une capture envoyée par le client ne suffit pas.</span></label>
            {error && <p className="control-inline-error" role="alert">{error}</p>}
            <div className="control-form-actions"><button type="button" className="control-button control-button-quiet" onClick={() => setSelected(null)}>Annuler</button><button type="submit" className="control-button" disabled={record.isPending}>{record.isPending ? 'Enregistrement…' : 'Confirmer le virement vérifié'}</button></div>
          </form>
        </ControlModal>
      )}
    </div>
  )
}
