import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/auth-context'
import { controlApi } from '../../../services/control'
import { ControlError, ControlLoading } from '../shared'

export function NotificationsPage() {
  const { token } = useAuth()
  const alerts = useQuery({
    queryKey: ['control', 'notifications'],
    queryFn: ({ signal }) => controlApi.inventoryAlerts(token!, signal),
    enabled: Boolean(token),
    refetchInterval: 60_000,
  })

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">SYSTÈME / SURVEILLANCE</p><h2>Notifications</h2><p>Alertes opérationnelles en direct. Elles se résolvent lorsque le stock ou le délai fournisseur est mis à jour.</p></div>
      </section>
      {alerts.isPending ? <ControlLoading rows={4} /> : alerts.isError ? <ControlError message={alerts.error.message} retry={() => alerts.refetch()} /> : (
        <>
          <section className="control-metric-grid" aria-label="Nombre d’alertes">
            <article className="control-metric-card"><div className="control-metric-top"><span>Ruptures</span><small>01</small></div><strong>{alerts.data.counts.out_of_stock}</strong><p>Variantes sans stock disponible</p></article>
            <article className="control-metric-card"><div className="control-metric-top"><span>Stocks faibles</span><small>02</small></div><strong>{alerts.data.counts.low_stock}</strong><p>Variantes sous le seuil défini</p></article>
            <article className="control-metric-card"><div className="control-metric-top"><span>Retards fournisseurs</span><small>03</small></div><strong>{alerts.data.counts.overdue_purchase_orders}</strong><p>Bons non reçus à la date prévue</p></article>
          </section>
          <section className="control-panel control-notification-panel">
            <div className="control-panel-heading"><div><p className="control-eyebrow">INVENTAIRE / ACTION REQUISE</p><h3>Ruptures et seuils bas</h3></div><Link to="/control/inventory" className="control-text-link">Ouvrir l’inventaire ↗</Link></div>
            {[...alerts.data.out_of_stock, ...alerts.data.low_stock].length === 0 ? <p className="control-empty-state">Aucune alerte de stock active.</p> : (
              <ul className="control-alert-list">{[...alerts.data.out_of_stock, ...alerts.data.low_stock].map((item) => (
                <li key={`${item.id}-${item.status}`}><span className={`control-alert-dot${item.status === 'out' ? ' is-critical' : ''}`} /><span className="control-alert-copy"><strong>{item.product}</strong><small>{item.sku}{item.size ? ` · taille ${item.size}` : ''}</small></span><span className={`control-alert-stock${item.status === 'out' ? ' is-critical' : ''}`}>{item.status === 'out' ? 'Rupture' : `${item.available} disponible(s)`}</span></li>
              ))}</ul>
            )}
          </section>
          <section className="control-panel control-notification-panel">
            <div className="control-panel-heading"><div><p className="control-eyebrow">APPROVISIONNEMENT / À RELANCER</p><h3>Bons fournisseurs en retard</h3></div><Link to="/control/procurement" className="control-text-link">Ouvrir les achats ↗</Link></div>
            {alerts.data.overdue_purchase_orders.length === 0 ? <p className="control-empty-state">Aucun retard fournisseur.</p> : (
              <ul className="control-alert-list">{alerts.data.overdue_purchase_orders.map((order) => (
                <li key={order.id}><span className="control-alert-dot is-critical" /><span className="control-alert-copy"><strong>{order.reference ?? `Bon #${order.id}`}</strong><small>{order.supplier} · {order.remaining_units} unité(s) à recevoir</small></span><span className="control-alert-stock is-critical">{order.days_late} j.</span></li>
              ))}</ul>
            )}
          </section>
        </>
      )}
    </div>
  )
}
