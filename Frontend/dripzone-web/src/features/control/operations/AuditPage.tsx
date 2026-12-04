import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useAuth } from '../auth/auth-context'
import { controlApi } from '../../../services/control'
import { ControlEmpty, ControlError, ControlLoading, ControlPagination } from '../shared'

const actionLabels: Record<string, string> = {
  'auth.login': 'Connexion',
  'auth.logout': 'Déconnexion',
  'customer.created': 'Client créé',
  'customer.updated': 'Client modifié',
  'order.created': 'Commande créée',
  'order.status_changed': 'Statut de commande modifié',
  'product.created': 'Produit créé',
  'product.updated': 'Produit modifié',
  'product.deleted': 'Produit archivé',
  'product.restored': 'Produit restauré',
  'inventory.adjusted': 'Stock ajusté',
  'inventory.threshold_updated': 'Seuil de stock modifié',
  'order.payment_verified': 'Virement bancaire rapproché',
  'order.delivery_fee_confirmed': 'Frais de livraison confirmés',
  'promo_code.created': 'Code promo créé',
  'promo_code.updated': 'Code promo modifié',
  'promo_code.deactivated': 'Code promo désactivé',
  'promo_code.deleted': 'Code promo supprimé',
  'settings.store_updated': 'Coordonnées boutique modifiées',
  'settings.delivery_zone_created': 'Zone de livraison créée',
  'settings.delivery_zone_updated': 'Zone de livraison modifiée',
  'settings.delivery_zone_deleted': 'Zone de livraison supprimée',
  'settings.password_updated': 'Mot de passe propriétaire modifié',
  'purchase_order.created': 'Bon fournisseur créé',
  'purchase_order.updated': 'Bon fournisseur modifié',
  'purchase_order.placed': 'Bon fournisseur commandé',
  'purchase_order.received': 'Réception enregistrée',
  'purchase_order.payment_added': 'Paiement fournisseur enregistré',
}

export function AuditPage() {
  const { token } = useAuth()
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const logs = useQuery({
    queryKey: ['control', 'audit', query, page],
    queryFn: ({ signal }) => controlApi.auditLogs(token!, { q: query || undefined, page }, signal),
    enabled: Boolean(token),
  })

  return (
    <div className="control-module">
      <section className="control-module-intro">
        <div><p className="control-eyebrow">SYSTÈME / TRAÇABILITÉ</p><h2>Journal d’activité</h2><p>Historique horodaté des opérations réalisées dans l’espace propriétaire.</p></div>
      </section>
      <div className="control-list-toolbar">
        <label className="control-search"><span aria-hidden="true">⌕</span><input aria-label="Rechercher dans le journal" value={query} placeholder="Action, utilisateur ou type d’objet…" onChange={(event) => { setQuery(event.target.value); setPage(1) }} /></label>
      </div>
      {logs.isPending ? <ControlLoading /> : logs.isError ? <ControlError message={logs.error.message} retry={() => logs.refetch()} /> : (
        <section className="control-panel control-table-panel">
          {logs.data.data.length === 0 ? <ControlEmpty title="Aucune activité" detail="Les opérations apparaîtront ici dès qu’elles seront effectuées." /> : (
            <div className="control-table-scroll"><table className="control-table">
              <thead><tr><th>Événement</th><th>Utilisateur</th><th>Objet</th><th>Date et heure</th></tr></thead>
              <tbody>{logs.data.data.map((entry) => (
                <tr key={entry.id}>
                  <td><strong>{actionLabels[entry.action] ?? entry.action.replaceAll('.', ' ')}</strong><span className="control-table-subtext">{entry.action}</span></td>
                  <td>{entry.actor}</td>
                  <td>{entry.subject_type ? `${entry.subject_type}${entry.subject_id ? ` #${entry.subject_id}` : ''}` : '—'}</td>
                  <td>{new Date(entry.created_at).toLocaleString('fr-FR')}</td>
                </tr>
              ))}</tbody>
            </table></div>
          )}
          <ControlPagination page={logs.data.meta.current_page} lastPage={logs.data.meta.last_page} onChange={setPage} />
        </section>
      )}
    </div>
  )
}
