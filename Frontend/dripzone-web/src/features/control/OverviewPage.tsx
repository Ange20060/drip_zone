import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useAuth } from './auth/auth-context'
import { controlApi } from '../../services/control'

function MetricCard({
  label,
  value,
  detail,
  index,
}: {
  label: string
  value: number
  detail: string
  index: string
}) {
  return (
    <article className="control-metric-card">
      <div className="control-metric-top"><span>{label}</span><small>{index}</small></div>
      <strong>{value.toLocaleString('fr-FR')}</strong>
      <p>{detail}</p>
    </article>
  )
}

export function OverviewPage() {
  const { token, user } = useAuth()
  const overview = useQuery({
    queryKey: ['control', 'overview'],
    queryFn: ({ signal }) => controlApi.overview(token!, signal),
    enabled: Boolean(token),
    staleTime: 30_000,
  })

  return (
    <div className="control-overview">
      <section className="control-welcome">
        <div>
          <p className="control-eyebrow"><span /> VUE D’ENSEMBLE / AVENUE229</p>
          <h2>Bonjour{user?.name ? `, ${user.name.split(' ')[0]}` : ''}.</h2>
          <p>Voici les repères opérationnels de ton espace, actualisés depuis le catalogue et l’inventaire.</p>
        </div>
        <Link to="/control/products" className="control-button">Gérer le catalogue <span aria-hidden="true">↗</span></Link>
      </section>

      {overview.isPending && (
        <div className="control-metric-grid" aria-label="Chargement des indicateurs">
          {Array.from({ length: 4 }, (_, index) => <div className="control-metric-skeleton" key={index} />)}
        </div>
      )}

      {overview.isError && (
        <section className="control-panel control-error-panel" role="alert">
          <div><strong>Les indicateurs n’ont pas pu être chargés.</strong><p>{overview.error.message}</p></div>
          <button className="control-button control-button-quiet" type="button" onClick={() => overview.refetch()}>Réessayer</button>
        </section>
      )}

      {overview.data && (
        <>
          <section className="control-metric-grid" aria-label="Indicateurs opérationnels">
            <MetricCard label="Produits au catalogue" value={overview.data.products} detail="Produits enregistrés" index="01" />
            <MetricCard label="Stocks faibles" value={overview.data.alerts.counts.low_stock} detail="Variantes sous le seuil" index="02" />
            <MetricCard label="Ruptures" value={overview.data.alerts.counts.out_of_stock} detail="Variantes non disponibles" index="03" />
            <MetricCard label="Bons à réceptionner" value={overview.data.purchaseOrdersToReceive} detail="En cours ou partiellement reçus" index="04" />
          </section>

          <section className="control-panel control-data-note">
            <span className="control-note-mark">i</span>
            <p>
              Les commandes clients, encaissements et chiffres financiers ne sont pas encore exposés par l’API.
              Ils ne sont donc pas estimés ni affichés dans ce tableau.
            </p>
          </section>

          <section className="control-overview-columns">
            <div className="control-panel">
              <div className="control-panel-heading">
                <div><p className="control-eyebrow">INVENTAIRE / 01</p><h3>À surveiller</h3></div>
                <Link to="/control/inventory" className="control-text-link">Inventaire ↗</Link>
              </div>
              {overview.data.alerts.low_stock.length === 0 && overview.data.alerts.out_of_stock.length === 0 ? (
                <p className="control-empty-state">Aucune alerte de stock pour le moment.</p>
              ) : (
                <ul className="control-alert-list">
                  {[...overview.data.alerts.out_of_stock, ...overview.data.alerts.low_stock].slice(0, 5).map((item) => (
                    <li key={`${item.id}-${item.status}`}>
                      <span className={`control-alert-dot ${item.status === 'out' ? 'is-critical' : ''}`} />
                      <span className="control-alert-copy"><strong>{item.product}</strong><small>{item.sku}{item.size ? ` · ${item.size}` : ''}</small></span>
                      <span className={`control-alert-stock ${item.status === 'out' ? 'is-critical' : ''}`}>
                        {item.status === 'out' ? 'Rupture' : `${item.available} dispo.`}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="control-panel">
              <div className="control-panel-heading">
                <div><p className="control-eyebrow">APPROVISIONNEMENT / 02</p><h3>Réceptions en retard</h3></div>
                <Link to="/control/procurement" className="control-text-link">Bons d’achat ↗</Link>
              </div>
              {overview.data.alerts.overdue_purchase_orders.length === 0 ? (
                <p className="control-empty-state">Aucun bon fournisseur en retard.</p>
              ) : (
                <ul className="control-alert-list">
                  {overview.data.alerts.overdue_purchase_orders.slice(0, 5).map((order) => (
                    <li key={order.id}>
                      <span className="control-alert-dot is-critical" />
                      <span className="control-alert-copy"><strong>{order.reference ?? `Bon #${order.id}`}</strong><small>{order.supplier} · {order.remaining_units} unités restantes</small></span>
                      <span className="control-alert-stock is-critical">{order.days_late} j.</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>
        </>
      )}
    </div>
  )
}
