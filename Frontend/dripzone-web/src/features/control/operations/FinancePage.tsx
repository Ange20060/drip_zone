import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi } from '../../../services/control'
import { formatXof } from '../format'
import { ControlError } from '../shared'

function localDateValue(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function monthStart() {
  const date = new Date()
  return localDateValue(new Date(date.getFullYear(), date.getMonth(), 1))
}

function today() {
  return localDateValue(new Date())
}

export function FinancePage() {
  const { token } = useAuth()
  const [from, setFrom] = useState(monthStart)
  const [to, setTo] = useState(today)
  const summary = useQuery({
    queryKey: ['control', 'finance', from, to],
    queryFn: ({ signal }) => controlApi.financeSummary(token!, { from, to }, signal),
    enabled: Boolean(token && from && to),
  })

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">FINANCE / TRÉSORERIE</p><h2>Finances</h2><p>Flux de trésorerie basé sur les encaissements vérifiés et les paiements fournisseurs enregistrés.</p></div>
      </section>
      <section className="control-panel control-finance-filter">
        <label className="control-field"><span>Du</span><input type="date" value={from} max={to} onChange={(event) => setFrom(event.target.value)} /></label>
        <label className="control-field"><span>Au</span><input type="date" value={to} min={from} max={today()} onChange={(event) => setTo(event.target.value)} /></label>
      </section>
      {summary.isPending ? <div className="control-metric-grid"><div className="control-metric-skeleton" /><div className="control-metric-skeleton" /><div className="control-metric-skeleton" /></div> : summary.isError ? <ControlError message={summary.error.message} retry={() => summary.refetch()} /> : (
        <>
          <section className="control-metric-grid" aria-label="Flux financiers">
            <article className="control-metric-card"><div className="control-metric-top"><span>Encaissements clients vérifiés</span><small>01</small></div><strong>{formatXof(summary.data.verified_customer_payments_xof)}</strong><p>{summary.data.verified_customer_payment_count} paiement(s) confirmé(s)</p></article>
            <article className="control-metric-card"><div className="control-metric-top"><span>Paiements fournisseurs</span><small>02</small></div><strong>{formatXof(summary.data.supplier_payments_xof)}</strong><p>{summary.data.supplier_payment_count} règlement(s) enregistré(s)</p></article>
            <article className="control-metric-card"><div className="control-metric-top"><span>Flux net enregistré</span><small>03</small></div><strong>{formatXof(summary.data.net_cash_flow_xof)}</strong><p>Encaissements confirmés moins paiements fournisseurs</p></article>
          </section>
          <section className="control-panel control-finance-note">
            <p><strong>Période :</strong> {new Date(`${summary.data.from}T00:00:00`).toLocaleDateString('fr-FR')} – {new Date(`${summary.data.to}T00:00:00`).toLocaleDateString('fr-FR')}</p>
            <p>{summary.data.note}</p>
            <p>Ces indicateurs ne sont pas un compte de résultat : aucun chiffre de commande non encaissée, coût produit théorique ou dépense non enregistrée n’est estimé.</p>
          </section>
        </>
      )}
    </div>
  )
}
